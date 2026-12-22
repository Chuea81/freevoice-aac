import { ENGLISH_VOICES } from '../utils/kokoroVoices';
import { isAndroidApp } from '../utils/androidSpeech';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { deviceVoicesKey, identifyDeviceVoice, readDeviceChoices, validateDeviceChoices, type DeviceChoices } from '../utils/deviceVoiceChoices';
import { primarySpeechLanguage } from '../utils/voiceDetection';

export type VoiceTier = 'kokoro' | 'personal' | 'webspeech';

export type KokoroVoice =
  // American Female
  | 'af_heart' | 'af_bella' | 'af_nicole' | 'af_aoede' | 'af_kore'
  | 'af_sarah' | 'af_alloy' | 'af_nova'   | 'af_sky'   | 'af_jessica' | 'af_river'
  // American Male
  | 'am_michael' | 'am_adam' | 'am_fenrir' | 'am_puck'
  | 'am_echo'    | 'am_eric' | 'am_liam'   | 'am_onyx'
  // British Female
  | 'bf_emma' | 'bf_isabella' | 'bf_alice' | 'bf_lily'
  // British Male
  | 'bm_george' | 'bm_fable' | 'bm_daniel' | 'bm_lewis';

// Children's voice presets — bundle (base voice + pitch + rate) so caregivers
// can pick a "young" voice without manually tuning the sliders. Selecting a
// preset writes all three values into the store; manual fine-tuning of pitch
// or rate afterward is preserved (the preset stays "active" for highlighting),
// but switching to any non-preset voice clears the preset marker.
export interface ChildVoicePreset {
  id: string;
  label: string;
  description: string;
  voice: KokoroVoice;
  pitch: number;
  rate: number;
}

export const CHILD_VOICE_PRESETS: ChildVoicePreset[] = [
  { id: 'child_lily',  label: 'Lily (Child)',  description: 'Bright young girl · American', voice: 'af_alloy', pitch: 1.30, rate: 0.85 },
  { id: 'child_nova',  label: 'Nova (Child)',  description: 'Energetic young girl · American', voice: 'af_nova',  pitch: 1.30, rate: 0.85 },
  { id: 'child_sky',   label: 'Sky (Child)',   description: 'Soft young girl · American',   voice: 'af_sky',   pitch: 1.30, rate: 0.85 },
  { id: 'child_rosie', label: 'Rosie (Child)', description: 'Light young girl · British',   voice: 'bf_lily',  pitch: 1.30, rate: 0.85 },
  { id: 'child_puck',  label: 'Puck (Child)',  description: 'Lively young boy · American',  voice: 'am_puck',  pitch: 1.25, rate: 0.85 },
  { id: 'child_fable', label: 'Fable (Child)', description: 'Storyteller boy · British',    voice: 'bm_fable', pitch: 1.25, rate: 0.85 },
];

export interface TTSState {
  // Kokoro model state
  kokoroStatus: 'idle' | 'downloading' | 'ready' | 'error';
  kokoroProgress: number; // 0-100
  kokoroError: string | null;
  fallbackReason: 'error' | null; // Session only
  kokoroDeclined: boolean; // User said "not now" to download prompt
  kokoroDownloaded: boolean; // Model was successfully downloaded (persisted)
  webVoiceInstalled: boolean; // This browser completed an explicit download after the website relaunch
  kokoroDevice: 'webgpu' | 'wasm' | null; // Which device loaded
  kokoroLoadingFromCache: boolean; // True when reloading cached model (not fresh download)

  // Voice selection
  activeTier: VoiceTier;
  kokoroVoice: KokoroVoice;
  webSpeechVoiceURI: string | null; // compatibility with single-voice clients
  deviceChoices: DeviceChoices;
  // Keep the original automatic recommendation stable on this device without
  // turning it into a manual selection or copying it to another device.
  automaticVoiceURI: string | null;
  personalVoiceAvailable: boolean;
  activeChildPreset: string | null; // null when no child preset is selected

  // Settings
  speechRate: number;   // 0.5-1.5, default 0.9
  speechPitch: number;  // 0.5-2.0, default 1.1
  speechVolume: number; // 0-1, default 1.0

  // Initialization state (runtime only, not persisted)
  hydrated: boolean; // True when localStorage has been loaded

  // Actions
  setKokoroStatus: (status: TTSState['kokoroStatus']) => void;
  setKokoroProgress: (p: number) => void;
  setKokoroError: (e: string | null) => void;
  setKokoroDeclined: (v: boolean) => void;
  setKokoroDownloaded: (v: boolean) => void;
  setKokoroDevice: (d: 'webgpu' | 'wasm') => void;
  setKokoroLoadingFromCache: (v: boolean) => void;
  setActiveTier: (tier: VoiceTier) => void;
  setKokoroVoice: (voice: KokoroVoice) => void;
  setChildPreset: (presetId: string) => void;
  setWebSpeechVoiceURI: (language: string, uri: string | null) => void;
  identifySavedVoice: (voices: SpeechSynthesisVoice[]) => void;
  setPersonalVoiceAvailable: (v: boolean) => void;
  setSpeechRate: (r: number) => void;
  setSpeechPitch: (p: number) => void;
  setSpeechVolume: (v: number) => void;
  hydrateVoices: () => void;
}

export function selectedVoiceName({ activeChildPreset, kokoroVoice }: TTSState) {
  return CHILD_VOICE_PRESETS.find(preset => preset.id === activeChildPreset)?.label ??
    ENGLISH_VOICES.find(voice => voice.id === kokoroVoice)?.label ?? kokoroVoice;
}

// An older tab must merge its edit into the latest choices, even when a
// storage event is still queued. Runtime audio state stays in this tab.
function latestSelection(state: TTSState) {
  try {
    // A live edit publishes both values in one write. The older client's
    // separate URI can still be one write behind when the event arrives.
    const raw = localStorage.getItem(deviceVoicesKey);
    if (!raw) return state;
    const stored = JSON.parse(raw);
    const deviceChoices = validateDeviceChoices(stored);
    const webSpeechVoiceURI = typeof stored.lastURI === 'string' ? stored.lastURI : null;
    return { deviceChoices, webSpeechVoiceURI };
  } catch {
    return state;
  }
}

export const useTTSStore = create<TTSState>()(
  persist(
    (set, get) => ({
      kokoroStatus: 'idle',
      kokoroProgress: 0,
      kokoroError: null,
      fallbackReason: null,
      kokoroDeclined: false,
      kokoroDownloaded: false,
      webVoiceInstalled: false,
      kokoroDevice: null,
      kokoroLoadingFromCache: false,
      activeTier: 'webspeech',
      kokoroVoice: 'af_heart', // Warmest, most natural — best default for a child's AAC
      webSpeechVoiceURI: null,
      deviceChoices: { byLanguage: {}, unresolved: null },
      automaticVoiceURI: null,
      personalVoiceAvailable: false,
      activeChildPreset: null,
      speechRate: 0.9,
      speechPitch: 1.1,
      speechVolume: 1.0,
      hydrated: false,

      setKokoroStatus: (status) => set({ kokoroStatus: status }),
      setKokoroProgress: (p) => set({ kokoroProgress: p }),
      setKokoroError: (e) => set({ kokoroError: e }),
      setKokoroDeclined: (v) => set({ kokoroDeclined: v }),
      setKokoroDownloaded: (v) => set({ kokoroDownloaded: v }),
      setKokoroDevice: (d) => set({ kokoroDevice: d }),
      setKokoroLoadingFromCache: (v) => set({ kokoroLoadingFromCache: v }),
      setActiveTier: (tier) => set({ activeTier: tier, fallbackReason: null }),
      // Direct voice selection clears any active child-preset marker because
      // the user is intentionally leaving the preset's bundled pitch/rate.
      setKokoroVoice: (voice) => set({ kokoroVoice: voice, activeChildPreset: null }),
      setChildPreset: (presetId) => {
        const preset = CHILD_VOICE_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        set({
          kokoroVoice: preset.voice,
          speechPitch: preset.pitch,
          speechRate: preset.rate,
          activeChildPreset: preset.id,
        });
      },
      setWebSpeechVoiceURI: (language, uri) => {
        const { deviceChoices } = latestSelection(get());
        const byLanguage = { ...deviceChoices.byLanguage, [primarySpeechLanguage(language)]: uri };
        const next = { ...deviceChoices, byLanguage };
        localStorage.setItem(deviceVoicesKey, JSON.stringify({ ...next, lastURI: uri }));
        set({ deviceChoices: next, webSpeechVoiceURI: uri });
      },
      identifySavedVoice: (voices) => {
        if (!get().deviceChoices.unresolved) return;
        const { deviceChoices, webSpeechVoiceURI } = latestSelection(get());
        const next = identifyDeviceVoice(deviceChoices, webSpeechVoiceURI, voices);
        if (next === deviceChoices) return;
        try {
          localStorage.setItem(deviceVoicesKey, JSON.stringify({ ...next, lastURI: webSpeechVoiceURI }));
          set({ deviceChoices: next, webSpeechVoiceURI });
        } catch { /* Retry migration later without interrupting speech. */ }
      },
      setPersonalVoiceAvailable: (v) => set({ personalVoiceAvailable: v }),
      setSpeechRate: (r) => set({ speechRate: r }),
      setSpeechPitch: (p) => set({ speechPitch: p }),
      setSpeechVolume: (v) => set({ speechVolume: v }),
      hydrateVoices: () => {
        const legacy = get().webSpeechVoiceURI;
        let choices: DeviceChoices = { byLanguage: {}, unresolved: legacy };
        try {
          choices = readDeviceChoices(localStorage, legacy);
          // Record a rollback edit once. Otherwise an old Automatic choice
          // could clear another language each time the interface changes.
          if (localStorage.getItem(deviceVoicesKey)) {
            localStorage.setItem(deviceVoicesKey, JSON.stringify({ ...choices, lastURI: legacy }));
          }
        } catch { /* A damaged language list must not silence the board. */ }
        set({ deviceChoices: choices, hydrated: true });
      },
    }),
    {
      name: 'freevoice-tts',
      // Don't persist runtime state
      partialize: (s) => ({
        activeTier: s.activeTier,
        kokoroVoice: s.kokoroVoice,
        activeChildPreset: s.activeChildPreset,
        webSpeechVoiceURI: s.webSpeechVoiceURI,
        automaticVoiceURI: s.automaticVoiceURI,
        kokoroDeclined: s.kokoroDeclined,
        kokoroDownloaded: s.kokoroDownloaded,
        webVoiceInstalled: s.webVoiceInstalled,
        speechRate: s.speechRate,
        speechPitch: s.speechPitch,
        speechVolume: s.speechVolume,
      }),
      // Only a cold launch reconciles old-client changes. In a live tab,
      // use Zustand's read-only merge so an event never echoes a stale URI.
      merge: (persisted, current) => current.hydrated
        ? { ...current, ...latestSelection(current) }
        : { ...current, ...(persisted as Partial<TTSState>) },
      onRehydrateStorage: () => (state) => {
        if (state && !state.hydrated) {
          // Pre-June websites installed and selected Kokoro automatically.
          // A legacy download or a restored backup is not browser consent.
          if (state.activeTier === 'kokoro' &&
              ((!isAndroidApp() && state.webVoiceInstalled !== true) || state.kokoroDeclined || !state.kokoroDownloaded)) {
            state.setActiveTier('webspeech');
          }
          state.hydrateVoices();
        }
      },
    }
  )
);

// Refresh open pickers and the compatibility URI when another tab edits a
// language. Listening only to the language map avoids echoing TTS writes.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key === deviceVoicesKey) void useTTSStore.persist.rehydrate();
  });
}
