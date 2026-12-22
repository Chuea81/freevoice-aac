import i18n from '../i18n';
import { create } from 'zustand';
import { useFirstThenStore } from './firstThenStore';
import { speak, playRecording } from '../hooks/useTTS';

interface MessagePlayback {
  text: string;
  recording?: ArrayBuffer;
  mime?: string;
  language?: string;
  retryDevice?: boolean;
}

export const usePartnerMessage = create<{ text: string | null }>(() => ({ text: null }));

export function setPartnerMessage(text: string | null) {
  usePartnerMessage.setState({ text });
}

// Recovery is transient. Keep the exact phrase or recording in memory only.
export const useSpeechFeedback = create<{
  failed: MessagePlayback | null;
  retrying: boolean;
  usingDevice: boolean;
}>(() => ({ failed: null, retrying: false, usingDevice: false }));

let latestAttempt = 0;

export function dismissSpeechFailure() {
  latestAttempt++;
  useSpeechFeedback.setState({ failed: null, retrying: false, usingDevice: false });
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
  let handedOff = false;
  useSpeechFeedback.setState({ failed: retrying ? message : null, retrying, usingDevice: false });
  const outcome = message.recording
    ? await playRecording(message.recording, message.mime)
    : await speak(message.text, {
        language: message.language,
        retryDevice: message.retryDevice,
        onHandoff: () => {
          handedOff = true;
          if (attempt === latestAttempt) useSpeechFeedback.setState({ usingDevice: true });
        },
      });
  // A superseded utterance must never clear recovery for a newer message.
  if (attempt === latestAttempt) {
    useSpeechFeedback.setState({
      failed: outcome === 'failed' ? { ...message, retryDevice: handedOff } : null,
      retrying: false,
      // The idle bar names the voice for the next message.
      usingDevice: false,
    });
  }
  return outcome;
}

export function retryFailedMessage() {
  const { failed, retrying } = useSpeechFeedback.getState();
  if (failed && !retrying) return playMessage(failed, true);
}

export function speakMessage(text: string, recording?: ArrayBuffer, mime?: string, language?: string) {
  return playMessage({ text, recording, mime, language: language ?? i18n.language });
}
