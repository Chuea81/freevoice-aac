// Android devices can report en_US while browsers elsewhere return en-US.
// Compare only the primary subtag, keeping the original device voice intact.
export function primarySpeechLanguage(tag?: string): string {
  return tag?.split(/[-_]/, 1)[0].toLowerCase() ?? '';
}

// Keep the order and labels supplied by the browser. Matching is independent
// of the display tag. Use a stable entry when the device repeats a URI.
export function classifyWebSpeechVoices(voices: SpeechSynthesisVoice[], language = 'en') {
  const primary = primarySpeechLanguage(language);
  const seen = new Set<string>();
  return voices.filter(voice => {
    if (!voice.voiceURI || seen.has(voice.voiceURI) || primarySpeechLanguage(voice.lang) !== primary) return false;
    seen.add(voice.voiceURI);
    return true;
  }).map(voice => ({ voice, local: voice.localService === true }));
}

/**
 * iOS SpeechSynthesis unlock.
 * CRITICAL: On iOS, Web Speech API is locked until a user gesture fires.
 * Call this on the first touchstart event or speech will silently fail.
 */
let unlockScheduled = false;

export function unlockIOSSpeech(): void {
  if (unlockScheduled || typeof window === 'undefined' || !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance !== 'function') return;
  unlockScheduled = true;
  window.addEventListener('touchstart', () => {
    try {
      const utterance = new SpeechSynthesisUtterance('');
      utterance.volume = 0;
      window.speechSynthesis.speak(utterance);
    } catch { /* Silent priming may be unavailable. */ }
  }, { once: true });
}
