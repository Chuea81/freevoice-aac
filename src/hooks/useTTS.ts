import { useEffect, useSyncExternalStore } from 'react';
import { useTTSStore, type KokoroVoice } from '../store/ttsStore';
import { useBoardStore } from '../store/boardStore';
import { primarySpeechLanguage, unlockIOSSpeech } from '../utils/voiceDetection';
import i18n from '../i18n';
import { isAndroidApp, nativeSpeech } from '../utils/androidSpeech';
import { savedDeviceVoice } from '../utils/deviceVoiceChoices';

// I18N-02: Kokoro only has English voices. For any other UI language, route to
// the OS Web Speech engine AND tell it the language (BCP-47), or a Spanish/
// Arabic/Chinese sentence gets read aloud in an American accent.
function speechLangFor(uiLang: string): string {
  const base = primarySpeechLanguage(uiLang) || 'en';
  const map: Record<string, string> = {
    en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR',
    it: 'it-IT', nl: 'nl-NL', ar: 'ar-SA', zh: 'zh-CN', ja: 'ja-JP',
  };
  return map[base] || base;
}

export type SpeechOutcome = 'completed' | 'failed' | 'cancelled';

interface Playback {
  result: Promise<SpeechOutcome>;
  finish: (outcome: SpeechOutcome) => void;
  watch: (ms: number, timeout?: () => void) => void;
  cleanup?: (outcome: SpeechOutcome) => void;
  offerDevice?: () => void;
}

let activePlayback: Playback | null = null;
const speakingListeners = new Set<() => void>();
export const isSpeaking = () => activePlayback !== null;
function subscribeSpeaking(listener: () => void) {
  speakingListeners.add(listener);
  return () => { speakingListeners.delete(listener); };
}

// Subscribe to the identity of the active request, even when two
// consecutive requests are both speaking within the same render.
export function usePlaybackFinish() {
  return useSyncExternalStore(subscribeSpeaking, () => activePlayback?.finish);
}

// Only the currently pending message can offer a one-time voice change.
// A retained button handler still has to pass the request identity check.
export const getDeviceOffer = () => activePlayback?.offerDevice;
export function useDeviceOffer() {
  return useSyncExternalStore(subscribeSpeaking, getDeviceOffer);
}

export function useSpeechActive() {
  return useSyncExternalStore(subscribeSpeaking, isSpeaking);
}

export function cancelSpeech(): void {
  activePlayback?.finish('cancelled');
}

const START_TIMEOUT_MS = 8000;
const DEVICE_OFFER_MS = 1500;
function beginPlayback(): Playback {
  cancelSpeech();
  let timer: ReturnType<typeof setTimeout>;
  let resolveResult!: (outcome: SpeechOutcome) => void;
  const playback: Playback = {
    result: new Promise((resolve) => { resolveResult = resolve; }),
    finish(outcome) {
      if (activePlayback !== playback) return;
      activePlayback = null;
      clearTimeout(timer);
      try { playback.cleanup?.(outcome); } catch { /* Engine may already be stopped. */ }
      resolveResult(outcome);
      speakingListeners.forEach((listener) => listener());
    },
    watch(ms, timeout = () => playback.finish('failed')) {
      if (activePlayback !== playback) return;
      clearTimeout(timer);
      timer = setTimeout(timeout, ms);
    },
  };
  activePlayback = playback;
  playback.watch(START_TIMEOUT_MS);
  speakingListeners.forEach((listener) => listener());
  return playback;
}

let worker: Worker | null = null;
let speakBatch = 0;
interface Synthesis {
  withdrawOffer: () => void;
  handoff?: (reason: 'manual' | 'error') => void;
  id: string;
  playback: Playback;
  send: () => void;
  ready: (pcm: ArrayBuffer, sampleRate: number) => void;
}
let pendingSynthesis: Synthesis | null = null;

let loadTimer: ReturnType<typeof setTimeout> | undefined;

function discardWorker() {
  clearTimeout(loadTimer);
  const previous = worker;
  worker = null;
  previous?.terminate?.();
  const pending = pendingSynthesis;
  if (pending?.handoff) pending.handoff('error');
  else pending?.playback.finish('failed');
}

function workerFailed(error: string) {
  discardWorker();
  const { activeTier, fallbackReason } = useTTSStore.getState();
  useTTSStore.setState({
    kokoroStatus: 'error', kokoroError: error, kokoroLoadingFromCache: false,
    fallbackReason: activeTier === 'kokoro' ? 'error' : fallbackReason,
  });
}

export function chooseDeviceVoice(decline = false) {
  cancelSpeech();
  if (useTTSStore.getState().kokoroStatus === 'downloading') {
    discardWorker();
    useTTSStore.setState({ kokoroStatus: 'idle', kokoroLoadingFromCache: false });
  }
  useTTSStore.setState({ activeTier: 'webspeech', kokoroDeclined: decline, fallbackReason: null });
}

function watchLoad() {
  clearTimeout(loadTimer);
  loadTimer = setTimeout(() => workerFailed('Model loading timed out'), 90000);
}

// Native Android still needs its isolated WebView. Website voices use
// single-threaded WebAssembly, including on hosts without COOP/COEP.
export function canLoadKokoro() {
  return !isAndroidApp() || globalThis.crossOriginIsolated;
}

// Downloads are explicit. Only a previously installed, selected voice may
// start loading in the background or on a board Retry.
export function loadKokoro(download = false) {
  const state = useTTSStore.getState();
  if (state.kokoroStatus === 'downloading' || state.kokoroStatus === 'ready') return;
  if (!canLoadKokoro() || (!download && (!state.kokoroDownloaded || state.kokoroDeclined ||
      (!isAndroidApp() && !state.webVoiceInstalled)))) {
    workerFailed('Voice unavailable');
    return;
  }
  useTTSStore.setState({
    kokoroStatus: 'downloading', kokoroProgress: 0, kokoroDeclined: false,
    kokoroError: null, kokoroLoadingFromCache: state.kokoroDownloaded,
  });
  try {
    watchLoad();
    getWorker().postMessage({
      type: 'LOAD', voice: state.kokoroVoice, speed: state.speechRate,
      cachedOnly: !download && !isAndroidApp(), android: isAndroidApp(),
    });
  } catch {
    workerFailed('Speech worker could not start');
  }
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/tts.worker.ts', import.meta.url), {
      type: 'module',
    });
    const current = worker;
    worker.onmessage = (e) => {
      if (current !== worker) return;
      const msg = e.data;
      const pending = pendingSynthesis;
      if (pending && msg.id === pending.id) {
        if (msg.type === 'AUDIO_READY') {
          pending.ready(msg.pcm, msg.sampleRate);
        } else if (msg.type === 'SPEAK_ERROR') {
          if (pending.handoff) workerFailed('Speech synthesis failed');
          else pending.playback.finish('failed');
        }
      }
      if (msg.type === 'LOAD_PROGRESS') {
        watchLoad();
        useTTSStore.getState().setKokoroProgress(Math.max(0, Math.min(100, Math.round(msg.progress) || 0)));
        useTTSStore.getState().setKokoroLoadingFromCache(msg.status === 'cached' || msg.status === 'restored');
      }
      if (msg.type === 'LOAD_COMPLETE') {
        clearTimeout(loadTimer);
        useTTSStore.setState({
          kokoroStatus: 'ready', kokoroDownloaded: true, kokoroDevice: msg.device,
          webVoiceInstalled: !isAndroidApp(),
          kokoroLoadingFromCache: false,
          ...(useTTSStore.getState().fallbackReason === 'error' && { fallbackReason: null }),
        });
        pendingSynthesis?.send();
      }
      if (msg.type === 'LOAD_ERROR') {
        workerFailed(msg.error);
      }
    };
    worker.onerror = (event) => current === worker && workerFailed(event.message || 'Speech worker failed');
    worker.onmessageerror = () => current === worker && workerFailed('Invalid speech worker response');
  }
  return worker;
}

// Shared AudioContext — reuse across playbacks to avoid init screech
let sharedAudioCtx: AudioContext | null = null;
let audioCtxWarmed = false;

// Web Speech voice resolution: do NOT cache voice objects across calls.
// Browsers (esp. Chrome / Android) invalidate SpeechSynthesisVoice references
// whenever the underlying voice list refreshes — a stale ref silently makes
// the utterance fall back to the system default ("robotic") voice. We always
// re-query getVoices() inside resolveVoice() so the assignment uses a live
// reference. We still subscribe to voiceschanged because on Chrome the first
// getVoices() call returns [] until that event fires.
let voicesListenerAttached = false;

function pokeVoices(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  // Just touch the API so the engine populates its internal list.
  try { window.speechSynthesis.getVoices(); } catch { /* Unavailable on this device. */ }
}

/** Pick the best-sounding English voice available on this device.
 *  Priority: Personal Voice → Siri/known iOS voices → local (offline) → network.
 *  Never returns null unless the voice list is completely empty. */
function bestAvailableVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const english = voices.filter((v) => primarySpeechLanguage(v.lang) === 'en');
  const pool = english.length ? english : voices;
  const lower = (v: SpeechSynthesisVoice) => v.name.toLowerCase();
  return (
    pool.find((v) => lower(v).includes('personal voice') || lower(v).includes('personalvoice')) ??
    pool.find((v) => v.localService && /siri|samantha|karen|daniel|moira|google us english|microsoft/.test(lower(v))) ??
    pool.find((v) => v.localService) ??
    pool[0] ??
    null
  );
}

export function resolveDeviceVoice(voices: SpeechSynthesisVoice[], voiceURI: string | null, language: string): SpeechSynthesisVoice | null {
  // A replacement in one language must never force that voice onto a
  // sentence in another language. Re-read the live list for every request.
  const matching = voices.filter(v => primarySpeechLanguage(v.lang) === language);
  const saved = matching.find(v => v.voiceURI === voiceURI);
  if (saved) return saved;
  if (language === 'en' && !voiceURI) return bestAvailableVoice(matching);
  // Leave the URI untouched so a previously unavailable voice can return.
  return matching.find(v => v.default) ?? bestAvailableVoice(matching);
}

// Keep pre-existing saved URIs intact. Cache the same recommendation that
// fresh profiles used before the picker, separately from a deliberate choice.
function seedVoiceURIIfMissing(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const { automaticVoiceURI, identifySavedVoice } = useTTSStore.getState();
  const voices = window.speechSynthesis.getVoices();
  identifySavedVoice(voices);
  if (automaticVoiceURI) return;
  const best = bestAvailableVoice(voices);
  if (best) useTTSStore.setState({ automaticVoiceURI: best.voiceURI });
}

function onVoicesChanged(): void {
  try { seedVoiceURIIfMissing(); } catch { /* Engine access may be blocked. */ }
}

function attachVoicesListener(): void {
  if (voicesListenerAttached) return;
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  voicesListenerAttached = true;
  onVoicesChanged();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
  } catch {
    (window.speechSynthesis as unknown as { onvoiceschanged: () => void }).onvoiceschanged = onVoicesChanged;
  }
}

attachVoicesListener();

// When the user changes speech rate or voice, re-run the worker's Help
// precache for the new (voice, speed) pair. Debounced 1s so dragging the
// slider doesn't fire dozens of precache jobs — only the settled value does.
// Module-level so we have exactly one subscription per app, not one per
// useTTS consumer.
let recacheTimer: ReturnType<typeof setTimeout> | null = null;
let lastRecacheSig = '';

useTTSStore.subscribe((state) => {
  if (state.kokoroStatus !== 'ready' || state.activeTier !== 'kokoro') return;
  if (!worker) return; // Worker not initialized yet — LOAD will handle initial precache
  const sig = `${state.kokoroVoice}:${state.speechRate.toFixed(2)}`;
  if (sig === lastRecacheSig) return;
  lastRecacheSig = sig;
  if (recacheTimer) clearTimeout(recacheTimer);
  recacheTimer = setTimeout(() => {
    if (useTTSStore.getState().kokoroStatus !== 'ready' || useTTSStore.getState().activeTier !== 'kokoro') return;
    try {
      worker?.postMessage({ type: 'RECACHE', voice: state.kokoroVoice, speed: state.speechRate });
    } catch { /* Background caching is optional. */ }
  }, 1000);
});

/** Check if device is Samsung/older Android that needs audio buffer */
function isSamsungOldAndroid(): boolean {
  const ua = navigator.userAgent.toLowerCase();
  const isSamsung = ua.includes('samsung') || ua.includes('galaxys') || ua.includes('samsungbrowser');
  const androidMatch = ua.match(/android\s+(\d+)/);
  const androidVersion = androidMatch ? parseInt(androidMatch[1], 10) : 0;
  return isSamsung && androidVersion < 12;
}

function getAudioContext(): AudioContext {
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    // Match Kokoro's 24kHz output so no resample happens (belt-and-suspenders
    // alongside the raw-PCM playback below). Falls back to the device default
    // if a fixed rate is rejected.
    try {
      sharedAudioCtx = new AudioContext({ sampleRate: 24000 });
    } catch {
      sharedAudioCtx = new AudioContext();
    }
    audioCtxWarmed = false;
  }
  return sharedAudioCtx;
}

/** Warm the AudioContext with a tiny silent buffer to flush any init garbage */
async function warmAudioContext(ctx: AudioContext): Promise<void> {
  if (audioCtxWarmed) return;
  const silenceDuration = isSamsungOldAndroid() ? 0.1 : 0.05;
  const source = ctx.createBufferSource();
  source.buffer = ctx.createBuffer(1, ctx.sampleRate * silenceDuration, ctx.sampleRate);
  source.connect(ctx.destination);
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Audio warm-up timed out')), 1500);
      source.onended = () => { clearTimeout(timer); resolve(); };
      try { source.start(); } catch (error) { clearTimeout(timer); reject(error); }
    });
    audioCtxWarmed = true;
  } finally {
    source.onended = null;
    try { source.stop(); } catch { /* Already stopped. */ }
    source.disconnect();
  }
}

// Keep ownership through resume and warm-up. Handoff retains the same
// playback (and Stop button) but invalidates every AI continuation.
async function playPcm(request: Synthesis, pcm: ArrayBuffer, sampleRate: number, volume: number, pitch: number) {
  const { playback } = request;
  const current = () => pendingSynthesis === request && activePlayback === playback;
  const fail = () => {
    if (!current()) return;
    if (request.handoff) workerFailed('Voice audio unavailable');
    else playback.finish('failed');
  };
  playback.watch(START_TIMEOUT_MS, fail);
  try {
    if (!(pcm instanceof ArrayBuffer) || !pcm.byteLength || !Number.isFinite(sampleRate) || sampleRate <= 0) return fail();
    const samples = new Float32Array(pcm);
    if (request.handoff && (!samples.every(Number.isFinite) ||
        !samples.some(value => Math.abs(value) > 0.0001))) return fail();
    const ctx = getAudioContext();
    if (ctx.state !== 'running') await ctx.resume();
    if (!current()) return;
    if (ctx.state !== 'running') return fail();
    await warmAudioContext(ctx);
    if (!current()) return;
    if (ctx.state !== 'running') return fail();

    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const detach = playback.cleanup;
    playback.cleanup = (outcome) => {
      detach?.(outcome);
      source.onended = null;
      if (outcome !== 'completed') {
        try { source.stop(); } catch { /* Not started or already ended. */ }
      }
      source.disconnect();
      gain.disconnect();
    };
    source.buffer = buffer;
    gain.gain.value = volume;
    const speed = source.detune && Number.isFinite(pitch) && pitch > 0 ? pitch : 1;
    if (speed !== 1) source.detune.value = Math.log2(speed) * 1200;
    source.connect(gain);
    gain.connect(ctx.destination);
    // After start succeeds, an interruption can only fail this request.
    // It must never repeat potentially audible words on another engine.
    source.onended = () => playback.finish('completed');
    source.start(0);
    pendingSynthesis = null;
    request.withdrawOffer();
    playback.watch(5000 + 1000 * buffer.duration / Math.min(speed, 1));
    if (request.handoff && useTTSStore.getState().fallbackReason) useTTSStore.setState({ fallbackReason: null });
  } catch {
    fail();
  }
}

let deviceRequest = 0;
function startWebSpeech(
  playback: Playback, text: string, previewURI: string | undefined,
  rate: number, pitch: number, volume: number, lang: string,
) {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance !== 'function') {
    const engine = nativeSpeech();
    // A named preview must never demonstrate the default voice.
    if (!engine || previewURI) return playback.finish('failed');
    const id = String(++deviceRequest);
    const voiceURI = savedDeviceVoice(useTTSStore.getState().deviceChoices, lang);
    playback.cleanup = outcome => {
      if (outcome !== 'completed') void engine.stop({ id }).catch(() => {});
    };
    playback.watch(10000 + 400 * text.length / Math.max(0.1, rate));
    void engine.speak({ id, text, language: lang, voiceURI, rate, pitch, volume })
      .then(() => playback.finish('completed'), () => playback.finish('failed'));
    return;
  }
  const voices = synth.getVoices();
  useTTSStore.getState().identifySavedVoice(voices);
  const { deviceChoices, automaticVoiceURI } = useTTSStore.getState();
  const uri = previewURI ?? savedDeviceVoice(deviceChoices, lang) ?? automaticVoiceURI;
  const voice = resolveDeviceVoice(voices, uri, primarySpeechLanguage(lang));
  // A requested sample must never demonstrate a different voice if its
  // device entry disappears between rendering the row and tapping Preview.
  if (previewURI && voice?.voiceURI !== previewURI) {
    playback.finish('failed');
    return;
  }
  // An empty list is common on the first tap. Leaving voice unset lets
  // the engine speak immediately with its default for the requested language.
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = rate;
  utterance.pitch = pitch;
  utterance.volume = volume;
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang?.replace(/_/g, '-') || lang;
  // Once speaking starts, allow long messages and slow voices time to finish.
  // Events from an engine we stopped cannot settle a newer request.
  utterance.onstart = () => playback.watch(10000 + 400 * text.length / Math.max(0.1, rate));
  utterance.onend = () => playback.finish('completed');
  utterance.onerror = () => playback.finish('failed');
  playback.cleanup = (outcome) => {
    utterance.onstart = null;
    utterance.onend = null;
    utterance.onerror = null;
    if (outcome !== 'completed') synth.cancel();
  };
  try { synth.resume(); } catch { /* Some engines do not need resuming. */ }
  synth.speak(utterance);
}

interface SpeechOptions {
  voice?: KokoroVoice;
  deviceVoiceURI?: string;
  pitch?: number;
  rate?: number;
  volume?: number;
  language?: string;
  // Only committed messages opt in. Samples, recordings and auditory cues
  // remain faithful to their source even when the selected voice fails.
  onHandoff?: () => void;
  retryDevice?: boolean;
}

export function speak(text: string, overrides?: SpeechOptions): Promise<SpeechOutcome> {
  if (!text.trim()) return Promise.resolve('cancelled');
  const started = performance.now();
  const playback = beginPlayback();
  try {
    const state = useTTSStore.getState();
    const voice = overrides?.voice ?? state.kokoroVoice;
    const rate = overrides?.rate ?? state.speechRate;
    const pitch = overrides?.pitch ?? state.speechPitch;
    const volume = overrides?.volume ?? state.speechVolume;
    const lang = speechLangFor(overrides?.language ?? i18n.language);
    const selected = state.activeTier === 'kokoro' && primarySpeechLanguage(lang) === 'en';
    const canHandoff = selected && !!overrides?.onHandoff && !overrides.voice && !overrides.deviceVoiceURI;
    const model = (canLoadKokoro() || canHandoff) && !overrides?.deviceVoiceURI &&
      primarySpeechLanguage(lang) === 'en' && (state.activeTier === 'kokoro' || !!overrides?.voice);
    const deviceText = useBoardStore.getState().getPronunciation(text);
    if (overrides?.retryDevice || !model) {
      if (overrides?.retryDevice) overrides.onHandoff?.();
      if (selected && !overrides?.retryDevice && !canLoadKokoro()) playback.finish('failed');
      else startWebSpeech(playback, deviceText, overrides?.deviceVoiceURI, rate, pitch, volume, lang);
      return playback.result;
    }

    const processed = useBoardStore.getState().getPronunciation(text, voice);
    const id = String(++speakBatch);
    let offerTimer: ReturnType<typeof setTimeout> | undefined;
    let sent = false;
    let received = false;
    const request: Synthesis = {
      id, playback,
      withdrawOffer() {
        clearTimeout(offerTimer);
        if (playback.offerDevice) {
          playback.offerDevice = undefined;
          speakingListeners.forEach(listener => listener());
        }
      },
      handoff: canHandoff ? reason => {
        if (activePlayback !== playback || pendingSynthesis !== request) return;
        pendingSynthesis = null;
        try { playback.cleanup?.('cancelled'); } catch { /* Unstarted source. */ }
        playback.cleanup = undefined;
        playback.watch(START_TIMEOUT_MS);
        try {
          overrides.onHandoff?.();
          useTTSStore.setState({ fallbackReason: reason === 'error' ? 'error' : null });
          startWebSpeech(playback, deviceText, undefined, rate, pitch, volume, lang);
        } catch { playback.finish('failed'); }
      } : undefined,
      send: () => {
        if (sent || pendingSynthesis !== request) return;
        sent = true;
        // A nonresponsive worker is a failure. Ordinary slow synthesis
        // keeps the selected voice and leaves the choice on the board.
        playback.watch(20000 + 150 * processed.length, canHandoff
          ? () => workerFailed('Speech synthesis timed out') : undefined);
        try {
          getWorker().postMessage({ type: 'SPEAK', text: processed, voice, speed: rate, id, batch: speakBatch });
        } catch {
          workerFailed('Speech worker could not synthesize');
        }
      },
      ready: (pcm, sampleRate) => {
        if (received || !sent) return;
        received = true;
        void playPcm(request, pcm, sampleRate, volume, pitch);
      },
    };
    pendingSynthesis = request;
    playback.cleanup = () => {
      if (pendingSynthesis === request) pendingSynthesis = null;
      request.withdrawOffer();
    };
    if (canHandoff) {
      // The offer spans model loading, rendering and audio startup. It is
      // independent of the watchdogs for stalled or failed operations.
      playback.watch(90000, () => workerFailed('Model loading timed out'));
      offerTimer = setTimeout(() => {
        if (activePlayback !== playback || pendingSynthesis !== request) return;
        playback.offerDevice = () => request.handoff?.('manual');
        speakingListeners.forEach(listener => listener());
      }, Math.max(0, Math.ceil(started + DEVICE_OFFER_MS - performance.now())));
    }
    if (selected && state.kokoroStatus === 'error') {
      if (request.handoff) request.handoff('error');
      else playback.finish('failed');
    } else if (state.kokoroStatus === 'ready') request.send();
    else loadKokoro();
  } catch {
    playback.finish('failed');
  }
  return playback.result;
}

// An auditory cue uses the chosen engine without changing the sentence or
// offering the preview label as a message to retry.
export function speakPreview(text: string, language = i18n.language): void {
  const { speechRate, speechVolume } = useTTSStore.getState();
  void speak(text, { language, rate: speechRate * 1.05, volume: speechVolume * 0.85 });
}

export function playRecording(audioBlob: ArrayBuffer, audioMime = 'audio/webm'): Promise<SpeechOutcome> {
  const playback = beginPlayback();
  try {
    const url = URL.createObjectURL(new Blob([audioBlob], { type: audioMime }));
    playback.cleanup = () => URL.revokeObjectURL(url);
    const audio = new Audio(url);
    playback.cleanup = (outcome) => {
      audio.onended = audio.onerror = audio.onabort = audio.onpause = audio.ontimeupdate = null;
      try {
        if (outcome !== 'completed') audio.pause();
        audio.removeAttribute('src');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    audio.volume = Math.max(0, Math.min(1, useTTSStore.getState().speechVolume));
    audio.onended = () => playback.finish('completed');
    audio.onerror = audio.onabort = () => playback.finish('failed');
    audio.onpause = () => { if (!audio.ended) playback.finish('failed'); };
    // MediaRecorder clips may omit a duration. Actual progress keeps a long
    // clip alive, while blocked play() and stalled clips still settle.
    let lastPosition = -1;
    audio.ontimeupdate = () => {
      if (audio.currentTime > lastPosition) playback.watch(10000);
      lastPosition = audio.currentTime;
    };
    void audio.play().then(() => playback.watch(10000), () => playback.finish('failed'));
  } catch {
    playback.finish('failed');
  }
  return playback.result;
}

export function useTTS() {
  // Unlock iOS speech synthesis + eagerly resume AudioContext on first user interaction
  // This prevents Web Audio API from blocking on first tap
  useEffect(() => {
    unlockIOSSpeech();
    // Touch the voice list in case it arrived after module init.
    pokeVoices();
    const warmOnInteraction = async () => {
      try {
        const ctx = getAudioContext();
        if (ctx.state !== 'running') await ctx.resume();
        await warmAudioContext(ctx);
      } catch { /* Web Audio warm-up is optional for OS speech. */ }
    };
    document.addEventListener('pointerdown', warmOnInteraction, { once: true });
    return () => document.removeEventListener('pointerdown', warmOnInteraction);
  }, []);

  useEffect(() => {
    const { activeTier, kokoroDownloaded, kokoroStatus, kokoroDeclined } = useTTSStore.getState();
    if (canLoadKokoro() && activeTier === 'kokoro' && kokoroDownloaded && !kokoroDeclined && kokoroStatus === 'idle') {
      loadKokoro();
    }
  }, []);

  const speaking = useSpeechActive();
  return { speak, speakPreview, playRecording, cancel: cancelSpeech, isSpeaking: speaking };
}
