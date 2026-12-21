import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cancelSpeech, playRecording, speak } from '../src/hooks/useTTS.ts';
import { classifyWebSpeechVoices, primarySpeechLanguage } from '../src/utils/voiceDetection.ts';
import { useTTSStore } from '../src/store/ttsStore.ts';

// No model download or audio hardware is required. Drive the same engine
// callbacks used for actual worker messages, audio nodes and recorded clips.
let worker;
globalThis.Worker = class {
  constructor() { worker = this; }
  postMessage(message) { if (message.type === 'SPEAK') this.request = message; }
  reply(type, fields = {}) {
    this.onmessage({ data: { type, id: this.request.id, ...fields } });
  }
};

function useKokoro() {
  globalThis.crossOriginIsolated = true;
  useTTSStore.setState({ activeTier: 'kokoro', kokoroStatus: 'ready' });
}

afterEach(cancelSpeech);

test('worker request errors, invalid PCM and a worker crash settle the intended message', async () => {
  useKokoro();
  const first = speak('Help');
  worker.reply('SPEAK_ERROR');
  assert.equal(await first, 'failed');

  const retry = speak('Help');
  worker.reply('AUDIO_READY', { pcm: new ArrayBuffer(0), sampleRate: 24000 });
  assert.equal(await retry, 'failed');

  const next = speak('Wait');
  worker.onerror({ message: 'Worker stopped' });
  assert.equal(await next, 'failed');
  assert.equal(useTTSStore.getState().activeTier, 'kokoro');
  assert.equal(useTTSStore.getState().kokoroStatus, 'error');
});

test('a cancelled worker response cannot play or finish a later request', async () => {
  useKokoro();
  const first = speak('Stop');
  const previousId = worker.request.id;
  const later = speak('Wait');
  assert.equal(await first, 'cancelled');
  worker.reply('AUDIO_READY', { id: previousId, pcm: new ArrayBuffer(0), sampleRate: 24000 });
  cancelSpeech();
  assert.equal(await later, 'cancelled');
});

test('a worker with no response times out and discards late audio', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  useKokoro();
  const result = speak('Yes');
  t.mock.timers.tick(30000);
  assert.equal(await result, 'failed');
  worker.reply('AUDIO_READY', { pcm: new ArrayBuffer(4), sampleRate: 24000 });
});

test('PCM completion waits for the actual audio source to end', async () => {
  const sources = [];
  globalThis.AudioContext = class {
    state = 'running';
    sampleRate = 24000;
    createBuffer(_channels, frames, rate) {
      return { duration: frames / rate, copyToChannel() {} };
    }
    createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
    createBufferSource() {
      const isWarmup = sources.length === 0;
      const source = {
        connect() {}, disconnect() {}, stop() {},
        start() { if (isWarmup) queueMicrotask(() => this.onended?.()); },
      };
      sources.push(source);
      return source;
    }
  };
  useKokoro();
  const result = speak('Help');
  worker.reply('AUDIO_READY', { pcm: new Float32Array(100).buffer, sampleRate: 24000 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sources.length, 2);
  sources[1].onended();
  assert.equal(await result, 'completed');
});

test('recordings report playback errors, interruption, completion and release every object URL', async (t) => {
  const urls = t.mock.method(URL, 'revokeObjectURL');
  let clip;
  let blocked = true;
  globalThis.Audio = class {
    constructor() { clip = this; }
    play() { return blocked ? Promise.reject(new Error('Playback blocked')) : Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute() {}
  };
  const bytes = Uint8Array.from([1, 2, 3]).buffer;
  assert.equal(await playRecording(bytes), 'failed');
  blocked = false;
  const first = playRecording(bytes);
  const interrupted = clip;
  const staleEnd = interrupted.onended;
  const second = playRecording(bytes);
  assert.equal(await first, 'cancelled');
  assert.equal(interrupted.paused, true);
  staleEnd();
  clip.onended();
  assert.equal(await second, 'completed');

  const corrupt = playRecording(bytes);
  clip.onerror();
  assert.equal(await corrupt, 'failed');
  assert.equal(urls.mock.callCount(), 4);
});

test('voice matching accepts both separators and compares the whole primary language', () => {
  const tags = ['en_US', 'en_us', 'EN-GB', 'en', 'es_ES', 'ES-MX', 'eng-US-f000', ''];
  assert.deepEqual(tags.map(primarySpeechLanguage), ['en', 'en', 'en', 'en', 'es', 'es', 'eng', '']);
  assert.equal(primarySpeechLanguage(undefined), '');
  const voices = tags.map(lang => ({ name: lang, lang, voiceURI: lang, localService: true }));
  assert.deepEqual(classifyWebSpeechVoices(voices).map(row => row.voice.lang), tags.slice(0, 4));
  assert.deepEqual(classifyWebSpeechVoices([...voices, voices[4]], 'es-MX').map(row => row.voice.lang),
    ['es_ES', 'ES-MX']);
  assert.deepEqual(classifyWebSpeechVoices(voices, 'fr'), []);
});
