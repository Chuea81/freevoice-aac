import assert from 'node:assert/strict';
import test from 'node:test';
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
  source.setItem('freevoice-tts', JSON.stringify({ state: { speechRate: 0.75, kokoroDownloaded: true } }));
  source.setItem('unrelated', 'omit');
  const prefs = capturePreferences(source);
  assert.deepEqual(prefs, { language: 'es', characterId: 'leah', voice: { speechRate: 0.75 } });
  destination.setItem('fv_language', 'de');
  const undo = restorePreferences(prefs, destination);
  assert.deepEqual(capturePreferences(destination), prefs);
  assert.equal(JSON.parse(destination.getItem('freevoice-tts')!).state.kokoroDownloaded, false);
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
