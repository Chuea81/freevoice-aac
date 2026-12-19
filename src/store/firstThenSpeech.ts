import i18n from '../i18n';
import { useFirstThenStore, type FirstThenToken } from './firstThenStore';
import { speakMessage } from './speechFeedbackStore';
import { useSettingsStore } from './settingsStore';

export function pairMessage(first: FirstThenToken | null, then: FirstThenToken | null) {
  const language = first && then && first.language !== then.language
    ? i18n.language : first?.language ?? then?.language ?? i18n.language;
  const t = i18n.getFixedT(language);
  const text = [
    first && `${t('speech.first')} ${first.phrase}`,
    then && `${t('speech.then')} ${then.phrase}`,
  ].filter(Boolean).join(', ');
  return { text, language };
}

// Only copy display fields. A search result can also contain a large recording.
export function fillPair({ emoji, label, phrase, language, pictureId, picture, pilot, imageUrl }: Omit<FirstThenToken, 'imageUrl'> & { imageUrl?: string | null }) {
  const pair = useFirstThenStore.getState();
  if (!pair.mode) return false;
  const { bothFilled } = pair.fillActive({ emoji, label, phrase, language, pictureId, picture, pilot, imageUrl: imageUrl ?? null });
  if (bothFilled && useSettingsStore.getState().autoSpeak) {
    const { firstSlot, thenSlot } = useFirstThenStore.getState();
    const { text, language } = pairMessage(firstSlot, thenSlot);
    void speakMessage(text, undefined, undefined, language);
  }
  return true;
}
