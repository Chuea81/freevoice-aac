import assert from 'node:assert/strict';
import test from 'node:test';
import { deviceVoicesKey, identifyDeviceVoice, readDeviceChoices, savedDeviceVoice } from '../src/utils/deviceVoiceChoices';
import { capturePreferences, restorePreferences, validatePreferences } from '../src/utils/backupPreferences';

class MemoryStorage implements Storage {
  values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

test('copy language, avatar and voice choices while preserving device model status', () => {
  const source = new MemoryStorage();
  const destination = new MemoryStorage();
  source.setItem('fv_language', 'es');
  source.setItem('freevoice-character', JSON.stringify({ state: { selectedCharacterId: 'leah' } }));
  source.setItem('freevoice-tts', JSON.stringify({ state: { speechRate: 0.75, kokoroDownloaded: true, webVoiceInstalled: true } }));
  source.setItem('unrelated', 'omit');
  const prefs = capturePreferences(source);
  assert.deepEqual(prefs, { language: 'es', characterId: 'leah', voice: { speechRate: 0.75, deviceChoices: { byLanguage: {}, unresolved: null } } });
  destination.setItem('fv_language', 'de');
  const undo = restorePreferences(prefs, destination);
  assert.deepEqual(capturePreferences(destination), prefs);
  assert.equal(JSON.parse(destination.getItem('freevoice-tts')!).state.kokoroDownloaded, false);
  assert.equal(JSON.parse(destination.getItem('freevoice-tts')!).state.webVoiceInstalled, false);
  undo();
  assert.deepEqual([...destination.values], [['fv_language', 'de']]);
});

test('malformed portable preferences are rejected and partial storage writes are reversed', () => {
  assert.throws(() => validatePreferences({ language: 'es', characterId: null, voice: { speechRate: 'fast' } }));
  const storage = new MemoryStorage();
  storage.setItem('fv_language', 'en');
  const write = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === 'freevoice-tts') throw new Error('quota');
    write(key, value);
  };
  assert.throws(() => restorePreferences({ language: 'es', characterId: 'leah', voice: {} }, storage), /quota/);
  assert.deepEqual([...storage.values], [['fv_language', 'en']]);
});

test('portable choices survive restore and undo without the local recommendation', () => {
  const source = new MemoryStorage();
  const target = new MemoryStorage();
  const choices = { byLanguage: { en: 'voice:one', es: 'voice:two', fr: null }, unresolved: 'unknown' };
  source.setItem(deviceVoicesKey, JSON.stringify({ ...choices, lastURI: 'voice:two' }));
  source.setItem('freevoice-tts', JSON.stringify({ state: { webSpeechVoiceURI: 'voice:two', automaticVoiceURI: 'local' } }));
  const profile = capturePreferences(source);
  assert.deepEqual(profile.voice, { webSpeechVoiceURI: 'voice:two', deviceChoices: choices });
  target.setItem(deviceVoicesKey, JSON.stringify({ byLanguage: { de: 'voice:old' }, unresolved: null, lastURI: null }));
  const before = [...target.values];
  const undo = restorePreferences(profile, target);
  assert.deepEqual(capturePreferences(target), profile);
  undo();
  assert.deepEqual([...target.values], before);
  restorePreferences({ language: 'es', characterId: null, voice: { webSpeechVoiceURI: 'old' } }, target);
  assert.deepEqual(capturePreferences(target).voice.deviceChoices, { byLanguage: {}, unresolved: 'old' });
});

test('reject malformed language keys, voice lists, identifiers and unresolved values', () => {
  const verify = (byLanguage: unknown, unresolved: unknown = null) =>
    validatePreferences({ language: 'es', characterId: null, voice: { deviceChoices: { byLanguage, unresolved } } });
  for (const bad of [null, [], 'en', { EN: 'x' }, { en_US: 'x' }, { 'es-ES': 'y' }, { en: false },
    { es: ' ' }, { fr: 'x'.repeat(4097) }, { constructor: 'x' }, JSON.parse('{"__proto__":"x"}')]) {
    assert.throws(() => verify(bad));
  }
  assert.throws(() => verify({}, 12));
});

test('only an unambiguous live match assigns a legacy URI and a newer decision wins', () => {
  const original = readDeviceChoices(undefined, 'old');
  const voice = (lang: string) => ({ voiceURI: 'old', lang } as SpeechSynthesisVoice);
  assert.equal(identifyDeviceVoice(original, 'old', []), original);
  assert.equal(identifyDeviceVoice(original, 'old', [voice('en'), voice('es')]), original);
  const resolved = identifyDeviceVoice(original, 'old', [voice('EN_us'), voice('en-GB')]);
  assert.deepEqual(resolved, { byLanguage: { en: 'old' }, unresolved: null });
  assert.equal(savedDeviceVoice(resolved, 'en-AU'), 'old');
  assert.equal(savedDeviceVoice(resolved, 'es'), null);
  for (const choice of ['new', null]) {
    const updated = { ...original, byLanguage: { en: choice } };
    const late = identifyDeviceVoice(updated, choice, [voice('en_US')]);
    assert.equal(savedDeviceVoice(late, 'en'), choice);
    assert.equal(late.unresolved, null);
  }
});

test('a rollback changing the single selection updates only its matching language', () => {
  const storage = new MemoryStorage();
  storage.setItem(deviceVoicesKey, JSON.stringify({ byLanguage: { en: 'one', es: 'dos' }, unresolved: null, lastURI: 'dos' }));
  const pending = readDeviceChoices(storage, 'three');
  const next = identifyDeviceVoice(pending, 'three', [{ voiceURI: 'three', lang: 'en-CA' } as SpeechSynthesisVoice]);
  assert.deepEqual(next, { byLanguage: { en: 'three', es: 'dos' }, unresolved: null });
  storage.setItem('fv_language', 'en-US'); // Switched back after clearing Spanish.
  assert.deepEqual(readDeviceChoices(storage, null).byLanguage, { en: 'one', es: null });
  storage.setItem(deviceVoicesKey, JSON.stringify({ byLanguage: { en: 'one', es: 'dos' }, unresolved: null, lastURI: 'one' }));
  storage.setItem('fv_language', 'es-MX');
  assert.deepEqual(readDeviceChoices(storage, null).byLanguage, { en: null, es: 'dos' });
});
