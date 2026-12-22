import { deviceVoicesKey, readDeviceChoices, validateDeviceChoices, type DeviceChoices } from './deviceVoiceChoices';

// Portable choices persisted outside IndexedDB by the language detector and Zustand.
// Model downloads and device capabilities belong to the destination device.
interface VoicePreferences {
  activeTier?: 'kokoro' | 'personal' | 'webspeech';
  kokoroVoice?: string;
  activeChildPreset?: string | null;
  webSpeechVoiceURI?: string | null;
  deviceChoices?: DeviceChoices;
  speechRate?: number;
  speechPitch?: number;
  speechVolume?: number;
}

export interface BackupPreferences {
  language: string | null;
  characterId: string | null;
  voice: VoicePreferences;
}

function object(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid profile preferences.');
  }
  return value as Record<string, unknown>;
}

function nullableString(value: unknown): string | null {
  if (value === null || typeof value === 'string') return value;
  throw new Error('Invalid text in profile preferences.');
}

export function validatePreferences(value: unknown, requireChoices = false): BackupPreferences {
  const prefs = object(value);
  const source = object(prefs.voice);
  const voice: VoicePreferences = {};
  if (requireChoices || 'deviceChoices' in source) {
    voice.deviceChoices = validateDeviceChoices(source.deviceChoices);
  }
  if ('activeTier' in source) {
    const tier = source.activeTier;
    if (tier !== 'kokoro' && tier !== 'personal' && tier !== 'webspeech') throw new Error('Invalid voice type.');
    voice.activeTier = tier;
  }
  if ('kokoroVoice' in source) {
    if (typeof source.kokoroVoice !== 'string') throw new Error('Invalid voice name.');
    voice.kokoroVoice = source.kokoroVoice;
  }
  for (const key of ['webSpeechVoiceURI', 'activeChildPreset'] as const) {
    if (key in source) voice[key] = nullableString(source[key]);
  }
  for (const [key, min, max] of [['speechRate', 0.5, 1.5], ['speechPitch', 0.5, 2], ['speechVolume', 0, 1]] as const) {
    if (!(key in source)) continue;
    const number = source[key];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < min || number > max) {
      throw new Error('Invalid voice settings.');
    }
    voice[key] = number;
  }
  return { language: nullableString(prefs.language), characterId: nullableString(prefs.characterId), voice };
}

function readState(storage: Storage | undefined, key: string) {
  const raw = storage?.getItem(key);
  return raw ? object(object(JSON.parse(raw)).state) : {};
}

function browserStorage() {
  return typeof window === 'undefined' ? undefined : window.localStorage;
}

export function capturePreferences(storage = browserStorage()): BackupPreferences {
  const voice = readState(storage, 'freevoice-tts');
  const deviceChoices = readDeviceChoices(storage, nullableString(voice.webSpeechVoiceURI ?? null));
  return validatePreferences({
    language: storage?.getItem('fv_language') ?? null,
    characterId: readState(storage, 'freevoice-character').selectedCharacterId ?? null,
    voice: { ...voice, deviceChoices },
  });
}

export function restorePreferences(prefs: BackupPreferences, storage = browserStorage()): () => void {
  if (!storage) return () => {};
  const localVoice = readState(storage, 'freevoice-tts');
  const { deviceChoices, ...voice } = prefs.voice;
  const values = new Map<string, string | null>([
    ['fv_language', prefs.language],
    ['freevoice-character', JSON.stringify({ version: 0, state: { selectedCharacterId: prefs.characterId } })],
    [deviceVoicesKey, deviceChoices ? JSON.stringify({ ...deviceChoices, lastURI: voice.webSpeechVoiceURI ?? null }) : null],
    ['freevoice-tts', JSON.stringify({ version: 0, state: {
      kokoroDownloaded: localVoice.kokoroDownloaded === true,
      kokoroDeclined: localVoice.kokoroDeclined === true,
      ...voice,
      webVoiceInstalled: localVoice.webVoiceInstalled === true,
    } })],
  ]);
  const previous = new Map<string, string | null>();
  const write = (key: string, value: string | null) => {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  };
  const undo = () => { for (const [key, value] of previous) write(key, value); };
  try {
    for (const [key, value] of values) {
      const original = storage.getItem(key);
      write(key, value);
      previous.set(key, original);
    }
  } catch (error) {
    undo();
    throw error;
  }
  return undo;
}
