import { create } from 'zustand';
import { useFirstThenStore } from './firstThenStore';
import { speak, playRecording } from '../hooks/useTTS';

interface MessagePlayback {
  text: string;
  recording?: ArrayBuffer;
  mime?: string;
  language?: string;
}

export const usePartnerMessage = create<{ text: string | null }>(() => ({ text: null }));

export function setPartnerMessage(text: string | null) {
  usePartnerMessage.setState({ text });
}

// Recovery is transient. Keep the exact phrase or recording in memory only.
export const useSpeechFeedback = create<{
  failed: MessagePlayback | null;
  retrying: boolean;
}>(() => ({ failed: null, retrying: false }));

let latestAttempt = 0;

export function dismissSpeechFailure() {
  latestAttempt++;
  useSpeechFeedback.setState({ failed: null, retrying: false });
}

// A failed utterance belongs to the composition that produced it. Invalidate
// late failures too, including edits made from a slot or the Settings screen.
useFirstThenStore.subscribe((next, previous) => {
  if (next.mode !== previous.mode || next.firstSlot !== previous.firstSlot || next.thenSlot !== previous.thenSlot) {
    dismissSpeechFailure();
  }
});

async function playMessage(message: MessagePlayback, retrying = false) {
  const attempt = ++latestAttempt;
  useSpeechFeedback.setState({ failed: retrying ? message : null, retrying });
  const outcome = message.recording
    ? await playRecording(message.recording, message.mime)
    : await speak(message.text, { language: message.language });
  // A superseded utterance must never clear recovery for a newer message.
  if (attempt === latestAttempt) {
    useSpeechFeedback.setState({ failed: outcome === 'failed' ? message : null, retrying: false });
  }
  return outcome;
}

export function retryFailedMessage() {
  const { failed, retrying } = useSpeechFeedback.getState();
  if (failed && !retrying) return playMessage(failed, true);
}

export function speakMessage(text: string, recording?: ArrayBuffer, mime?: string, language?: string) {
  return playMessage({ text, recording, mime, language });
}
