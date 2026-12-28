import { displaySymbol } from './boardVocabulary';
import type { Symbol as BoardSymbol } from '../db';

export const speechModes = ['words', 'phrases', 'standalone', 'original'] as const;
export type SpeechMode = typeof speechModes[number];
// The empty key is the profile default. An absent board inherits it.
export type BoardSpeech = ReadonlyMap<string, SpeechMode>;

export function readBoardSpeech(raw?: string): BoardSpeech {
  if (!raw) return new Map();
  try {
    const entries: unknown = JSON.parse(raw);
    if (Array.isArray(entries)) {
      return new Map(entries.filter(entry => Array.isArray(entry) && typeof entry[0] === 'string' &&
        speechModes.includes(entry[1])));
    }
  } catch { /* A damaged preference must not block the board. */ }
  return new Map();
}

export function modeFor(modes: BoardSpeech, boardId: string): SpeechMode {
  if (boardId === 'quickfires') return 'standalone';
  return modes.get(boardId) ?? modes.get('') ?? 'original';
}

// Resolve language, customizations and picture identity BEFORE choosing text.
// Do not rewrite vocabulary, recordings or tokens that have already been sent.
export function speechTile(original: BoardSymbol, language: string, modes: BoardSpeech, pictures = false) {
  const tile = displaySymbol(original, language, pictures);
  const mode = modeFor(modes, original.boardId);
  if (tile.isCategory || mode === 'original') return { ...tile, standalone: false };
  // A recording can't be shortened to a word. Keep its saved transcript.
  const text = mode === 'words' && !tile.audioBlob
    ? tile.word?.trim() || tile.label
    : tile.phrase.trim() || tile.label;
  return { ...tile, label: text, phrase: text, word: text, standalone: mode === 'standalone' };
}
