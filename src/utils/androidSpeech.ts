// The native bridge is injected by Capacitor. An Android browser or installed
// PWA must retain the website's speech behavior.
interface AndroidSpeech {
  speak(options: {
    id: string; text: string; language: string; voiceURI: string | null;
    rate: number; pitch: number; volume: number;
  }): Promise<void>;
  stop(options: { id: string }): Promise<void>;
}

function bridge() {
  if (typeof window === 'undefined') return;
  const { Capacitor } = window as Window & {
    Capacitor?: { getPlatform?: () => string; Plugins?: { FreeVoiceSpeech?: AndroidSpeech } };
  };
  if (Capacitor?.getPlatform?.() === 'android') return Capacitor;
}

export const isAndroidApp = () => !!bridge();
export const nativeSpeech = () => bridge()?.Plugins?.FreeVoiceSpeech;
