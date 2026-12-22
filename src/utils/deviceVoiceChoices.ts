import { primarySpeechLanguage } from './voiceDetection';

// The previous app rewrites freevoice-tts on launch, dropping unknown fields.
// Store the full selection separately and keep the last URI for that app.
export const deviceVoicesKey = 'freevoice-device-voices-v1';
export interface DeviceChoices {
  // null explicitly selects Automatic, even if a legacy voice appears later.
  byLanguage: Record<string, string | null>;
  unresolved: string | null;
}

export function validateDeviceChoices(value: unknown): DeviceChoices {
  const invalid = () => new Error('Invalid voice settings.');
  if (!value || typeof value !== 'object' || !('byLanguage' in value) || !('unresolved' in value)) throw invalid();
  const { byLanguage, unresolved } = value;
  if (!byLanguage || typeof byLanguage !== 'object' || Array.isArray(byLanguage)) throw invalid();
  function uri(v: unknown) {
    if (v === null || (typeof v === 'string' && v.trim() && v.length <= 4096)) return v;
    throw invalid();
  }
  const choices: DeviceChoices = { byLanguage: {}, unresolved: uri(unresolved) };
  for (const [key, id] of Object.entries(byLanguage)) {
    if (!/^[a-z]{2,3}$/.test(key)) throw invalid();
    choices.byLanguage[key] = uri(id);
  }
  return choices;
}

export function readDeviceChoices(storage: Storage | undefined, legacy: string | null): DeviceChoices {
  const raw = storage?.getItem(deviceVoicesKey);
  if (!raw) return { byLanguage: {}, unresolved: legacy };
  const stored = JSON.parse(raw);
  const choices = validateDeviceChoices(stored);
  if (stored.lastURI === legacy) return choices;
  // A selection changed during rollback. Wait for an actual voice match
  // before assigning it. Never guess its language from the interface.
  if (legacy) choices.unresolved = legacy;
  else {
    // The older app cleared its one URI. The interface language may have
    // changed again since that tap, so only clear an identifiable selection.
    const matches = Object.keys(choices.byLanguage).filter(key => choices.byLanguage[key] === stored.lastURI);
    if (matches.length === 1) choices.byLanguage[matches[0]] = null;
    if (choices.unresolved === stored.lastURI) choices.unresolved = null;
  }
  return choices;
}

export function savedDeviceVoice(choices: DeviceChoices, language: string) {
  const key = primarySpeechLanguage(language);
  return Object.hasOwn(choices.byLanguage, key) ? choices.byLanguage[key] : choices.unresolved;
}

export function identifyDeviceVoice(choices: DeviceChoices, lastURI: string | null, voices: SpeechSynthesisVoice[]) {
  const { unresolved, byLanguage } = choices;
  if (!unresolved) return choices;
  const matches = new Set(voices.filter(v => v.voiceURI === unresolved).map(v => primarySpeechLanguage(v.lang)));
  const [language] = matches;
  if (matches.size !== 1 || !/^[a-z]{2,3}$/.test(language)) return choices;
  // An explicit selection made while the old URI was missing wins.
  if (lastURI !== unresolved && Object.hasOwn(byLanguage, language)) return { byLanguage, unresolved: null };
  return { byLanguage: { ...byLanguage, [language]: unresolved }, unresolved: null };
}
