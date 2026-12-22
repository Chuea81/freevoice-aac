import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { cancelSpeech, getDeviceOffer, isSpeaking, loadKokoro, speak, speakPreview } from '../src/hooks/useTTS.ts';
import { useTTSStore } from '../src/store/ttsStore.ts';
import { retryFailedMessage, speakMessage, useSpeechFeedback } from '../src/store/speechFeedbackStore.ts';

let clock, worker, audio, output, commands, native, cancelled, pendingDevice, deviceFailure;
const flush = () => new Promise(resolve => setImmediate(resolve));
const state = () => useTTSStore.getState();
const feedback = () => useSpeechFeedback.getState();
const sample = () => new Float32Array([0.3, 0.4]).buffer;

globalThis.Worker = class {
  constructor() { worker = this; }
  postMessage(message) {
    if (message.type === 'SPEAK') this.id = message.id;
    if (message.type !== 'RECACHE') commands.push(message.type);
  }
  emit(type, extra = {}) {
    this.onmessage({ data: { type, id: this.id, ...extra } });
  }
  pcm(pcm = sample()) { this.emit('AUDIO_READY', { pcm, sampleRate: 24000 }); }
  terminate() {}
};
globalThis.AudioContext = class {
  constructor() { audio = this; }
  sampleRate = 24000;
  state = 'running';
  createBuffer(_channels, frames, rate) {
    return { duration: frames / rate, copyToChannel() { this.message = true; } };
  }
  createGain() { return { gain: {}, connect() {}, disconnect() {} }; }
  createBufferSource() {
    const ctx = this;
    return {
      connect() {}, disconnect() {}, stop() { this.stopped = true; },
      start() {
        if (!this.buffer.message) {
          if (ctx.holdWarmup) ctx.warmup = this;
          else queueMicrotask(() => this.onended?.());
        } else if (ctx.throwStart) throw new Error('device busy');
        else output.push(this);
      },
    };
  }
  resume() { return new Promise(resolve => { this.wake = resolve; }); }
};

beforeEach(t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  clock = 0;
  t.mock.method(performance, 'now', () => clock);
  output = []; commands = []; native = []; cancelled = [];
  pendingDevice = null; deviceFailure = false;
  globalThis.crossOriginIsolated = true;
  globalThis.window = {
    Capacitor: { getPlatform: () => 'android', Plugins: { FreeVoiceSpeech: {
      speak(options) {
        native.push(options);
        if (deviceFailure) return Promise.reject(new Error('unavailable'));
        if (pendingDevice) return pendingDevice;
        return Promise.resolve();
      },
      async stop({ id }) { cancelled.push(id); },
    } } },
  };
  useTTSStore.setState({
    activeTier: 'kokoro', kokoroStatus: 'ready', kokoroDownloaded: true, kokoroDeclined: false,
    fallbackReason: null, kokoroVoice: 'af_bella', speechRate: 0.8, speechPitch: 1.2, speechVolume: 0.7,
    deviceChoices: { byLanguage: { en: 'en:1', es: 'es:2' }, unresolved: null },
  });
});
afterEach(() => {
  cancelSpeech();
  if (audio) audio.state = 'closed';
  delete globalThis.window;
});

for (const ms of [1499, 1500, 1501, 2900]) {
  test('a chosen voice ready at ' + ms + ' ms speaks once unless the user switched', async t => {
    const result = speakMessage('Please wait', undefined, undefined, 'en_GB');
    clock = ms;
    t.mock.timers.tick(ms);
    const offer = getDeviceOffer();
    assert.equal(!!offer, ms >= 1500);
    assert.equal(native.length, 0);
    worker.pcm();
    await flush();
    assert.equal(getDeviceOffer(), undefined);
    offer?.();
    assert.equal(output.length, 1);
    output[0].onended();
    assert.equal(await result, 'completed');
    assert.equal(native.length, 0);
    assert.equal(state().activeTier, 'kokoro');
    assert.equal(state().kokoroVoice, 'af_bella');
    assert.equal(feedback().usingDevice, false);
    assert.equal(feedback().failed, null);
  });
}

test('one manual switch spans loading and dispatch without changing the next voice', async t => {
  useTTSStore.setState({ kokoroStatus: 'idle' });
  const result = speakMessage('Water');
  t.mock.timers.tick(1400);
  clock = 1400;
  worker.emit('LOAD_PROGRESS', { progress: 70 });
  worker.emit('LOAD_COMPLETE');
  t.mock.timers.tick(99);
  assert.equal(getDeviceOffer(), undefined);
  t.mock.timers.tick(1);
  assert.equal(native.length, 0);
  const take = getDeviceOffer();
  take();
  take();
  assert.equal(getDeviceOffer(), undefined);
  assert.equal(await result, 'completed');
  worker.pcm();
  await flush();
  assert.deepEqual(commands, ['LOAD', 'SPEAK']);
  assert.equal(output.length, 0);
  assert.deepEqual(native.map(({ id, ...v }) => v), [{
    text: 'Water', language: 'en-US', voiceURI: 'en:1', rate: 0.8, pitch: 1.2, volume: 0.7,
  }]);
  assert.equal(state().fallbackReason, null);
  assert.equal(feedback().usingDevice, false);
  const next = speakMessage('Again');
  take();
  worker.pcm();
  await flush();
  output[0].onended();
  assert.equal(await next, 'completed');
  assert.equal(native.length, 1);
  assert.equal(feedback().usingDevice, false);
});

test('silence at the start of a buffer cannot change the voice', async t => {
  const result = speakMessage('Wait');
  const pcm = new Float32Array(2401);
  pcm[2400] = 0.8;
  clock = 1400;
  t.mock.timers.tick(1400);
  worker.pcm(pcm.buffer);
  await flush();
  t.mock.timers.tick(1500);
  assert.equal(getDeviceOffer(), undefined);
  output[0].onended();
  assert.equal(await result, 'completed');
  assert.equal(native.length, 0);
});

test('Stop or a replacement message invalidates an offer even while it is held', async t => {
  const first = speakMessage('Help');
  t.mock.timers.tick(1500);
  const stopped = getDeviceOffer();
  cancelSpeech();
  stopped();
  assert.equal(await first, 'cancelled');
  const second = speakMessage('Next');
  t.mock.timers.tick(1500);
  const replaced = getDeviceOffer();
  const final = speakMessage('Last');
  replaced();
  assert.equal(await second, 'cancelled');
  assert.equal(getDeviceOffer(), undefined);
  worker.pcm();
  await flush();
  output[0].onended();
  assert.equal(await final, 'completed');
  assert.equal(native.length, 0);
});

test('a real error after the offer hands off once, and a stale tap cannot repeat it', async t => {
  const result = speakMessage('Wait for me');
  t.mock.timers.tick(2000);
  const take = getDeviceOffer();
  worker.emit('SPEAK_ERROR');
  take();
  assert.equal(await result, 'completed');
  assert.deepEqual(native.map(v => v.text), ['Wait for me']);
  assert.equal(getDeviceOffer(), undefined);
  assert.equal(state().fallbackReason, 'error');
});

test('a stalled worker still times out, without losing the original message', async t => {
  const result = speakMessage('That hurts');
  t.mock.timers.tick(12000);
  assert.equal(typeof getDeviceOffer(), 'function');
  assert.equal(native.length, 0);
  t.mock.timers.tick(12000);
  assert.equal(await result, 'completed');
  assert.equal(state().kokoroStatus, 'error');
  assert.deepEqual(native.map(v => v.text), ['That hurts']);
});

for (const problem of ['empty', 'silent', 'invalid', 'synthesis', 'crash', 'load', 'start']) {
  test('Android ' + problem + ' failure hands off once and requires Settings Retry for AI', async () => {
    if (problem === 'load') useTTSStore.setState({ kokoroStatus: 'idle' });
    const result = speakMessage('Help');
    const failedWorker = worker;
    if (problem === 'empty') worker.pcm(new ArrayBuffer(0));
    if (problem === 'silent') worker.pcm(new Float32Array(12).buffer);
    if (problem === 'invalid') worker.pcm(new Float32Array([0.5, NaN]).buffer);
    if (problem === 'synthesis') worker.emit('SPEAK_ERROR');
    if (problem === 'crash') worker.onerror({ message: 'crash' });
    if (problem === 'load') worker.emit('LOAD_ERROR', { error: 'offline' });
    if (problem === 'start') { worker.pcm(); audio.throwStart = true; }
    assert.equal(await result, 'completed');
    assert.equal(state().kokoroStatus, 'error');
    assert.equal(state().fallbackReason, 'error');
    const count = commands.length;
    await speakMessage('Next');
    failedWorker.pcm();
    assert.equal(commands.length, count);
    assert.deepEqual(native.map(v => v.text), ['Help', 'Next']);
    loadKokoro();
    worker.emit('LOAD_COMPLETE');
    assert.equal(state().kokoroStatus, 'ready');
    assert.deepEqual(commands.slice(count), ['LOAD']);
    assert.equal(output.length, 0);
  });
}

test('Stop during loading, synthesis and device speech prevents late starts and stale errors', async t => {
  useTTSStore.setState({ kokoroStatus: 'idle' });
  const first = speakMessage('One');
  cancelSpeech();
  worker.emit('LOAD_COMPLETE');
  assert.equal(await first, 'cancelled');
  const second = speakMessage('Two');
  const stale = worker.id;
  const third = speakMessage('Three');
  worker.emit('AUDIO_READY', { id: stale, pcm: sample(), sampleRate: 24000 });
  assert.equal(await second, 'cancelled');
  let reject;
  pendingDevice = new Promise((_, fail) => { reject = fail; });
  t.mock.timers.tick(1500);
  assert.equal(isSpeaking(), true);
  getDeviceOffer()();
  assert.equal(feedback().usingDevice, true);
  cancelSpeech();
  reject(new Error('late rejection'));
  worker.pcm();
  assert.equal(await third, 'cancelled');
  await flush();
  assert.deepEqual(native.map(v => v.text), ['Three']);
  assert.deepEqual(cancelled, [native[0].id]);
  assert.equal(output.length, 0);
  assert.equal(feedback().failed, null);
  assert.equal(feedback().usingDevice, false);
});

test('late warm-up cannot start PCM after handoff, and Stop during resume prevents both paths', async t => {
  const first = speakMessage('One');
  worker.pcm();
  audio.holdWarmup = true;
  // Warm-up was already scheduled, so exercise a suspended context on the next request.
  cancelSpeech();
  assert.equal(await first, 'cancelled');
  await flush();
  audio.state = 'suspended';
  const second = speakMessage('Two');
  worker.pcm();
  cancelSpeech();
  audio.state = 'running';
  audio.wake();
  assert.equal(await second, 'cancelled');
  const third = speakMessage('Three');
  audio.state = 'suspended';
  worker.pcm();
  t.mock.timers.tick(1500);
  getDeviceOffer()();
  audio.state = 'running';
  audio.wake();
  assert.equal(await third, 'completed');
  await flush();
  assert.deepEqual(native.map(v => v.text), ['Three']);
  assert.equal(output.length, 0);
});

test('after PCM starts a stall cannot auto-repeat, even on later worker errors', async t => {
  const first = speakMessage('Wait');
  worker.pcm();
  await flush();
  worker.emit('SPEAK_ERROR');
  t.mock.timers.tick(6000);
  assert.equal(await first, 'failed');
  assert.equal(feedback().failed.retryDevice, false);
  assert.equal(native.length, 0);
  assert.equal(output[0].stopped, true);
  const retry = retryFailedMessage();
  worker.pcm();
  await flush();
  cancelSpeech();
  assert.equal(await retry, 'cancelled');
  assert.equal(output[1].stopped, true);
  assert.equal(native.length, 0);
});

test('device failure preserves the exact text and retries the device directly', async t => {
  deviceFailure = true;
  const result = speakMessage('Call Nora');
  t.mock.timers.tick(1500);
  getDeviceOffer()();
  assert.equal(await result, 'failed');
  assert.equal(feedback().failed.text, 'Call Nora');
  assert.equal(feedback().usingDevice, false);
  deviceFailure = false;
  assert.equal(await retryFailedMessage(), 'completed');
  assert.deepEqual(commands, ['SPEAK']);
  assert.deepEqual(native.map(v => v.text), ['Call Nora', 'Call Nora']);
  assert.equal(feedback().failed, null);
});

test('voice samples and auditory cues cannot switch engines, Spanish uses its own device choice', async t => {
  const preview = speak('Test', { voice: 'af_heart' });
  t.mock.timers.tick(1501);
  assert.equal(getDeviceOffer(), undefined);
  assert.equal(native.length, 0);
  speakPreview('Help');
  assert.equal(await preview, 'cancelled');
  t.mock.timers.tick(1501);
  assert.equal(getDeviceOffer(), undefined);
  assert.equal(native.length, 0);
  await speakMessage('Agua', undefined, undefined, 'es');
  assert.equal(native[0].voiceURI, 'es:2');
  assert.equal(feedback().usingDevice, false);
});
