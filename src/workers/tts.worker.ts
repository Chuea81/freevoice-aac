// TTS Web Worker — Kokoro inference runs here, never on main thread.

import { KokoroTTS } from 'kokoro-js';
import { ENGLISH_VOICE_IDS } from '../utils/kokoroVoices';
import { env } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

// Use the matching, locally built runtime instead of the Transformers CDN.
// The service worker caches this asset only when a voice is requested.
env.wasm.wasmPaths = { wasm: new URL(wasmUrl, self.location.href).href };
type Voice = keyof KokoroTTS['voices'];

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ctx = self as any;

let tts: InstanceType<typeof KokoroTTS> | null = null;
let loadingPromise: Promise<void> | null = null;

function post(msg: Record<string, unknown>, transfer?: Transferable[]) {
  if (transfer) {
    ctx.postMessage(msg, transfer);
  } else {
    ctx.postMessage(msg);
  }
}


// ── IndexedDB model cache (Android-safe, won't be evicted) ──
const IDB_NAME = 'FreeVoiceModelCache';
const IDB_STORE = 'models';
const IDB_VERSION = 1;

function openModelIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet(db: IDBDatabase, key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Copy model files from Cache Storage → IndexedDB for Android persistence */
async function backupCacheToIDB(): Promise<void> {
  try {
    const cacheNames = await caches.keys();
    const tfCacheName = cacheNames.find(n => n.includes('transformers'));
    if (!tfCacheName) return;

    const cache = await caches.open(tfCacheName);
    const keys = await cache.keys();
    const kokoroKeys = keys.filter(req => req.url.includes('Kokoro'));
    if (kokoroKeys.length === 0) return;

    const db = await openModelIDB();

    // Check if already backed up
    const marker = await idbGet(db, '__kokoro_cached');
    if (marker) { db.close(); return; }

    for (const req of kokoroKeys) {
      const resp = await cache.match(req);
      if (!resp) continue;
      const blob = await resp.blob();
      await idbPut(db, req.url, {
        blob,
        headers: Object.fromEntries(resp.headers.entries()),
      });
    }
    await idbPut(db, '__kokoro_cached', true);
    db.close();
  } catch {
    // Non-fatal
  }
}

/** Restore model files from IndexedDB → Cache Storage (for Android re-sessions) */
async function restoreCacheFromIDB(): Promise<boolean> {
  try {
    const db = await openModelIDB();
    const marker = await idbGet(db, '__kokoro_cached');
    if (!marker) { db.close(); return false; }

    // Check if Cache Storage already has the model
    const cacheNames = await caches.keys();
    const tfCacheName = cacheNames.find(n => n.includes('transformers'));
    if (tfCacheName) {
      const cache = await caches.open(tfCacheName);
      const keys = await cache.keys();
      if (keys.some(req => req.url.includes('Kokoro'))) {
        db.close();
        return true; // Already in Cache Storage
      }
    }

    // Restore from IDB to Cache Storage
    const cacheName = tfCacheName || 'transformers-cache';
    const cache = await caches.open(cacheName);

    // Get all keys from IDB
    const allKeys: string[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAllKeys();
      req.onsuccess = () => resolve(req.result as string[]);
      req.onerror = () => reject(req.error);
    });

    const urlKeys = allKeys.filter(k => k.startsWith('http'));
    for (const url of urlKeys) {
      const entry = await idbGet(db, url) as { blob: Blob; headers: Record<string, string> } | null;
      if (!entry) continue;
      const resp = new Response(entry.blob, { headers: entry.headers });
      await cache.put(new Request(url), resp);
    }

    db.close();
    return urlKeys.length > 0;
  } catch {
    return false;
  }
}

/** Check if model is available (Cache Storage or IndexedDB) */
async function isModelCached(android: boolean): Promise<boolean> {
  try {
    // First check Cache Storage
    const cacheNames = await caches.keys();
    const tfCache = cacheNames.find(n => n.includes('transformers'));
    if (tfCache) {
      const cache = await caches.open(tfCache);
      const keys = await cache.keys();
      if (keys.some(req => req.url.includes(MODEL_ID) && req.url.endsWith('/model_quantized.onnx'))) return true;
    }
    if (!android) return false;
    // Then check IndexedDB backup
    const db = await openModelIDB();
    const marker = await idbGet(db, '__kokoro_cached');
    db.close();
    return !!marker;
  } catch {
    return false;
  }
}

/** Request persistent storage so the browser doesn't evict caches */
async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist) {
      const persisted = await navigator.storage.persisted();
      if (!persisted) {
        await navigator.storage.persist();
      }
    }
  } catch {
    // Non-fatal
  }
}

// kokoro-js normally fetches a 510 KiB style file on the first use of
// each voice. Fill its own cache on explicit install so changing voices
// doesn't require a connection. Resume interrupted downloads file by file.
async function installVoices() {
  // A first visit may start this worker before the app's service worker
  // controls the page. Cover that race for the next offline start.
  if (import.meta.env.PROD) {
    const engine = await caches.open('voice-engine');
    for (const asset of [self.location.href, new URL(wasmUrl, self.location.href).href]) {
      if (!await engine.match(asset)) await engine.add(asset);
    }
  }
  const cache = await caches.open('kokoro-voices');
  const queue = [...ENGLISH_VOICE_IDS];
  let complete = 0;
  async function nextVoice() {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const url = `https://huggingface.co/${MODEL_ID}/resolve/main/voices/${id}.bin`;
      const cached = await cache.match(url);
      if (!cached || (await cached.arrayBuffer()).byteLength !== 522240) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Voice download failed');
        const data = await response.arrayBuffer();
        if (data.byteLength !== 522240) throw new Error('Incomplete voice');
        await cache.put(url, new Response(data));
      }
      post({ type: 'LOAD_PROGRESS', progress: 85 + Math.floor(13 * ++complete / ENGLISH_VOICE_IDS.length) });
    }
  }
  await Promise.all([nextVoice(), nextVoice(), nextVoice()]);
}

async function loadModel({ voice, speed, cachedOnly, android }: {
  voice: Voice; speed: number; cachedOnly: boolean; android: boolean;
}) {
  if (tts) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      await requestPersistentStorage();

      const device = 'wasm';
      const restoredFromIDB = android && await restoreCacheFromIDB();
      const cached = restoredFromIDB || await isModelCached(android);
      if (cachedOnly && !cached) throw new Error('Saved model no longer cached');
      if (cached) {
        post({ type: 'LOAD_PROGRESS', progress: 95, status: restoredFromIDB ? 'restored' : 'cached', device });
      }

      let reported = 0;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const progressCb = (progress: any) => {
        if (!progress.file?.endsWith('.onnx') || typeof progress.progress !== 'number') return;
        const pct = Math.min(85, Math.round(progress.progress * 0.85));
        if (pct <= reported) return;
        reported = pct;
        post({
          type: 'LOAD_PROGRESS',
          progress: Math.round(pct),
          status: cached ? 'cached' : (progress.status || 'loading'),
          device,
        });
      };

      tts = await KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: 'q8',
        device,
        progress_callback: progressCb,
      });

      if (!android && !cachedOnly) await installVoices();
      // Exercise a real voice file before reporting Ready. Keep the first
      // Help tap out of the synthesis queue, even after an offline restart.
      await renderSpeech(voice, speed, 'I need help');
      post({ type: 'LOAD_COMPLETE', device });
      if (android) backupCacheToIDB().catch(() => {});
    } catch (err) {
      tts = null;
      post({ type: 'LOAD_ERROR', error: String(err) });
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

// ── Audio cache ──
const audioCache = new Map<string, ArrayBuffer>();

// Cache keys must include speed — otherwise changing the rate slider returns
// stale audio at the old speed because the cache hits before re-synthesis.
function cacheKey(voice: string, speed: number, text: string): string {
  return `${voice}:${speed.toFixed(2)}:${text}`;
}

// Cache only in this worker. A bounded cache avoids retaining an entire
// day's sentences or exhausting memory on a tablet.
const MAX_CACHE_BYTES = 12 * 1024 * 1024;
let cacheBytes = 0;
const SAMPLE_RATE = 24000;

async function renderSpeech(voice: Voice, speed: number, text: string): Promise<ArrayBuffer> {
  const key = cacheKey(voice, speed, text);
  const cached = audioCache.get(key);
  if (cached) return cached;
  if (!tts) throw new Error('Model not loaded');
  const { audio } = await tts.generate(text, { voice, speed });
  // Drop only leading near-silence. Preserve 50 ms before the first
  // sample over the same quiet threshold the playback deadline uses.
  const first = audio.findIndex(value => Math.abs(value) > 0.0001);
  if (first < 0 || !audio.every(Number.isFinite)) throw new Error('Invalid voice audio');
  const pcm = new Float32Array(audio.subarray(Math.max(0, first - SAMPLE_RATE / 20))).buffer;
  if (pcm.byteLength <= MAX_CACHE_BYTES && !audioCache.has(key)) {
    for (const [oldKey, data] of audioCache) {
      if (cacheBytes + pcm.byteLength <= MAX_CACHE_BYTES) break;
      audioCache.delete(oldKey);
      cacheBytes -= data.byteLength;
    }
    audioCache.set(key, pcm);
    cacheBytes += pcm.byteLength;
  }
  return pcm;
}

/** Delete Kokoro model from Cache Storage and IndexedDB */
async function deleteModel(): Promise<void> {
  try {
    await caches.delete('kokoro-voices');
    // Clear Cache Storage
    const cacheNames = await caches.keys();
    const tfCacheName = cacheNames.find(n => n.includes('transformers'));
    if (tfCacheName) {
      const cache = await caches.open(tfCacheName);
      const keys = await cache.keys();
      const kokoroKeys = keys.filter(req => req.url.includes('Kokoro'));
      for (const req of kokoroKeys) {
        await cache.delete(req);
      }
    }
    // Clear IndexedDB
    const db = await openModelIDB();
    const allKeys: string[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAllKeys();
      req.onsuccess = () => resolve(req.result as string[]);
      req.onerror = () => reject(tx.error);
    });
    const deleteTx = db.transaction(IDB_STORE, 'readwrite');
    for (const key of allKeys) {
      deleteTx.objectStore(IDB_STORE).delete(key);
    }
    await new Promise<void>((resolve, reject) => {
      deleteTx.oncomplete = () => resolve();
      deleteTx.onerror = () => reject(deleteTx.error);
    });
    db.close();
    // Clear audio cache
    audioCache.clear();
    cacheBytes = 0;
    // Unload model
    tts = null;
  } catch (err) {
    console.error('Error deleting model:', err);
  }
}

// ── Message handler ──
ctx.onmessage = async (e: MessageEvent) => {
  const msg = e.data;

  switch (msg.type) {
    case 'LOAD': {
      await loadModel(msg);
      break;
    }
    case 'SPEAK': {
      try {
        const pcm = (await renderSpeech(msg.voice, msg.speed, msg.text)).slice(0);
        post({ type: 'AUDIO_READY', id: msg.id, pcm, sampleRate: SAMPLE_RATE }, [pcm]);
      } catch (err) {
        post({ type: 'SPEAK_ERROR', id: msg.id, error: String(err) });
      }
      break;
    }
    case 'CLEAR_CACHE': {
      audioCache.clear();
      cacheBytes = 0;
      break;
    }
    case 'RECACHE': {
      // Never enqueue dozens of background jobs ahead of a user's next tap.
      if (tts) await renderSpeech(msg.voice, msg.speed, 'I need help').catch(() => {});
      break;
    }
    case 'LIST_VOICES': {
      if (!tts) return;
      const voices = tts.list_voices();
      post({ type: 'VOICES_LIST', voices });
      break;
    }

    case 'DELETE_MODEL': {
      await deleteModel();
      post({ type: 'MODEL_DELETED' });
      break;
    }
  }
};
