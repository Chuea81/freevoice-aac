import { create } from 'zustand';
import { db } from '../db';
import { dismissSpeechFailure, setPartnerMessage } from './speechFeedbackStore';
import { clearWordPreview } from '../hooks/useWordButton';
import { cancelSpeech } from '../hooks/useTTS';
import { SUPPORTED_LANGUAGES } from '../i18n';

// The two communication views have independent drafts. Only a deliberate
// app update takes an in-memory snapshot across a reload.
export const useConversation = create<{
  open?: boolean;
  text: string;
  language: string;
}>(() => ({ text: '', language: '' }));

export function changeSurface(open: boolean) {
  clearWordPreview();
  cancelSpeech();
  dismissSpeechFailure();
  setPartnerMessage(null);
  useConversation.setState({ open });
}

export interface Phrase {
  key: string;
  text: string;
  language: string;
}

const prefix = 'conversation:';
export async function personalPhrases(): Promise<Phrase[]> {
  const entries = await db.settings.where('key').startsWith(prefix).toArray();
  return entries.flatMap(({ key, value }) => {
    const language = key.split(':')[1];
    if (!SUPPORTED_LANGUAGES.some(l => l === language) || !value.trim()) return [];
    return [{ key, language, text: value }];
  });
}

// Keep each phrase in a separate setting so a second tab cannot overwrite a
// whole list. Full backups include settings. Shared boards do not.
export async function savePhrase(text: string, language: string) {
  return db.transaction('rw', db.settings, async () => {
    const old = (await personalPhrases()).find(p => p.text === text && p.language === language);
    if (old) return;
    const key = prefix + language + ':' + Date.now() + ':' + crypto.getRandomValues(new Uint32Array(1))[0];
    await db.settings.add({ key, value: text });
  });
}
