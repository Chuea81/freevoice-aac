import { create } from 'zustand';
import { useSettingsStore } from '../store/settingsStore';
import { dismissSpeechFailure } from '../store/speechFeedbackStore';
import { speakPreview } from './useTTS';
import { useTouchDelay } from './useTouchDelay';

// All communication surfaces share one pending choice. Include its surface so
// the same vocabulary item in two places cannot confirm an unrelated touch.
export const useWordPreview = create<{ key: string | null; expires: number }>(() => ({
  key: null, expires: 0,
}));
let timer: ReturnType<typeof setTimeout> | undefined;

export function clearWordPreview() {
  clearTimeout(timer);
  if (useWordPreview.getState().key !== null) {
    useWordPreview.setState({ key: null, expires: 0 });
  }
}

export function confirmWord(
  input: 'pointer' | 'click', key: string, label: string, language: string,
) {
  const previous = useWordPreview.getState();
  clearWordPreview();
  const { auditoryTouch, autoSpeak } = useSettingsStore.getState();
  if (input === 'pointer' && auditoryTouch &&
      (previous.key !== key || Date.now() >= previous.expires)) {
    useWordPreview.setState({ key, expires: Date.now() + 3000 });
    timer = setTimeout(clearWordPreview, 3000);
    speakPreview(label, language);
    return false;
  }
  // A silent edit also supersedes a failed utterance and its partner text.
  if (!autoSpeak) dismissSpeechFailure();
  return true;
}

export function useWordButton(key: string | null, label: string, language: string, activate: () => void) {
  const previewed = useWordPreview(s => key !== null && s.key === key);
  const props = useTouchDelay(input => {
    if (key === null) clearWordPreview();
    else if (!confirmWord(input, key, label, language)) return;
    activate();
  });
  return { props, previewed };
}
