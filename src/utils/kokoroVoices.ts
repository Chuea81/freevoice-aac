import type { KokoroVoice } from '../store/ttsStore';

export interface VoiceTile {
  id: KokoroVoice;
  label: string;
  description: string;
}

export const AMERICAN_FEMALE: VoiceTile[] = [
  { id: 'af_heart',   label: 'Heart',   description: 'Warm · Recommended' },
  { id: 'af_bella',   label: 'Bella',   description: 'Bright' },
  { id: 'af_nicole',  label: 'Nicole',  description: 'Calm · ASMR-style' },
  { id: 'af_aoede',   label: 'Aoede',   description: 'Smooth' },
  { id: 'af_kore',    label: 'Kore',    description: 'Clear' },
  { id: 'af_sarah',   label: 'Sarah',   description: 'Natural' },
  { id: 'af_alloy',   label: 'Alloy',   description: 'Bright' },
  { id: 'af_nova',    label: 'Nova',    description: 'Energetic' },
  { id: 'af_sky',     label: 'Sky',     description: 'Soft, airy' },
  { id: 'af_jessica', label: 'Jessica', description: 'Light' },
  { id: 'af_river',   label: 'River',   description: 'Mellow' },
];

export const AMERICAN_MALE: VoiceTile[] = [
  { id: 'am_michael', label: 'Michael', description: 'Deep' },
  { id: 'am_adam',    label: 'Adam',    description: 'Warm' },
  { id: 'am_fenrir',  label: 'Fenrir',  description: 'Strong' },
  { id: 'am_puck',    label: 'Puck',    description: 'Energetic' },
  { id: 'am_echo',    label: 'Echo',    description: 'Smooth' },
  { id: 'am_eric',    label: 'Eric',    description: 'Clear' },
  { id: 'am_liam',    label: 'Liam',    description: 'Friendly' },
  { id: 'am_onyx',    label: 'Onyx',    description: 'Resonant' },
];

export const BRITISH_FEMALE: VoiceTile[] = [
  { id: 'bf_emma',     label: 'Emma',     description: 'Clear' },
  { id: 'bf_isabella', label: 'Isabella', description: 'Polished' },
  { id: 'bf_alice',    label: 'Alice',    description: 'Soft' },
  { id: 'bf_lily',     label: 'Lily',     description: 'Light' },
];

export const BRITISH_MALE: VoiceTile[] = [
  { id: 'bm_george', label: 'George', description: 'Warm' },
  { id: 'bm_fable',  label: 'Fable',  description: 'Narrator' },
  { id: 'bm_daniel', label: 'Daniel', description: 'Friendly' },
  { id: 'bm_lewis',  label: 'Lewis',  description: 'Deep' },
];

export const ENGLISH_VOICES = [
  ...AMERICAN_FEMALE, ...AMERICAN_MALE, ...BRITISH_FEMALE, ...BRITISH_MALE,
];
export const ENGLISH_VOICE_IDS = ENGLISH_VOICES.map(tile => tile.id);
