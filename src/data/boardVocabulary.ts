import type { Symbol as BoardSymbol } from '../db';
import { getDefaultBoards, getDefaultSymbols } from './defaultBoards';
import { pilotForId, type PilotPicture } from './pilotPictures';
import { ARASAAC_IDS, CUSTOM_SYMBOL_IMAGES } from './arasaacIds';
import { spanishVocabulary } from './spanishVocabulary';

const originals = new Map(getDefaultSymbols().map(s => [s.id, s]));
// These boards have picture identities independent of translation or artwork.
// The inventory test checks every position against its assigned review group.
export const educationBoards: ReadonlySet<string> = new Set([
  'family', 'community', 'questions', 'social_greetings', 'social_phrases',
  'school', 'school_academic', 'school_supplies', 'bedtime', 'colors',
  'timewords', 'descriptors', 'verbs', 'numbers', 'routines',
  'routines_morning', 'routines_evening', 'routines_chores', 'routines_faith',
]);

export const foodBoards: ReadonlySet<string> = new Set([
  'juice-types', 'soda-types', 'food_american', 'food_latin', 'food_soul',
  'food_eastasian', 'food_southasian', 'food_middleeast', 'food_african',
  'food_caribbean', 'food_european', 'snacks', 'fruits', 'vegetables', 'desserts',
]);

// Resolve the old label-based table once against the original catalog.
// Never use a personal label to decide which picture someone meant.
const bundled = new Map<string, string>();
for (const original of originals.values()) {
  const key = original.label.toUpperCase();
  const path = ARASAAC_IDS[key] === -1 && CUSTOM_SYMBOL_IMAGES[key];
  if (path) bundled.set(original.id, path.startsWith('/symbols/')
    ? (import.meta.env?.BASE_URL ?? '/app/') + path.slice(1)
    : path);
}

// Only carry local drink art into drafts. Other legacy images stay on the board.
export function localCatalogArt(pictureId?: string) {
  const path = pictureId && bundled.get(pictureId);
  return path?.includes('/symbols/drinks/') ? path : undefined;
}

export const healthPictures: Record<number, string> = {
  674: 'health', 700: 'fever', 702: 'cold', 706: 'checkup', 708: 'breathing',
  711: 'inhaler', 715: 'feeding-tube', 716: 'oxygen',
  749: 'fever', 750: 'cold', 755: 'breathing', 759: 'checkup', 774: 'throat',
};

export type DisplaySymbol = BoardSymbol & { language: string; pictureId?: string; catalogArt?: string; picture?: string; pilot?: PilotPicture };

// Only project catalog data into the UI. Editors, backups and the database
// always use the original row, including its historical identity and position.
export function displaySymbol(
  symbol: BoardSymbol, language: string, alternatePictures = false,
): DisplaySymbol {
  const builtIn = symbol.id.startsWith('default-');
  const key = builtIn ? (symbol.catalogId === undefined ? symbol.id : symbol.catalogId) : symbol.sharedPictureId;
  const original = key && originals.get(key);
  const locale = language.split('-')[0];
  // Never use a serialized display field or infer a picture from a caption.
  const row: DisplaySymbol = { ...symbol, language: locale };
  delete row.pictureId;
  delete row.catalogArt;
  delete row.pilot;
  delete row.picture;
  if (!original || (builtIn && original.boardId !== symbol.boardId) || symbol.isCategory !== original.isCategory ||
      original.label !== symbol.label || original.phrase !== symbol.phrase ||
      original.word !== symbol.word || symbol.audioBlob || symbol.imageUrl || original.emoji !== symbol.emoji) {
    return row;
  }
  const id = Number(original.id.slice('default-'.length));
  // Identity belongs to a catalog slot even when two slots use the same art.
  // A full merge assigns new board IDs, while an original category must still
  // lead to its original destination. Never infer an identity from a caption.
  const sameTarget = symbol.targetBoardId === original.targetBoardId ||
    (!builtIn && original.isCategory && symbol.targetBoardId?.startsWith('board-'));
  if (sameTarget) {
    if (spanishVocabulary[id] || educationBoards.has(original.boardId) || foodBoards.has(original.boardId)) {
      row.pictureId = original.id;
    }
    const art = bundled.get(original.id);
    if (art) row.catalogArt = art;
  }
  row.pilot = pilotForId(id);
  if (!builtIn) return row;
  const picture = alternatePictures ? healthPictures[id] : undefined;
  const translation = locale === 'es' && spanishVocabulary[id];
  if (!translation) return { ...row, language: 'en', picture };
  const [label, phrase = label, word = label] = translation;
  return { ...row, label, phrase, word, language: 'es', picture };
}

// An older install keeps its seeded text in IndexedDB. Correct the eight
// original phrases on read, before the row becomes a message or a copy.
// A saved override (even the old wording) bypasses this adapter entirely.
const previousMealPhrases = new Map([
  ['default-209', 'Eat horchata'], ['default-210', 'Eat agua fresca'],
  ['default-248', 'Eat chopsticks'], ['default-263', 'Eat green tea'],
  ['default-264', 'Eat bubble tea'], ['default-289', 'Eat chai tea'],
  ['default-290', 'Eat lassi'], ['default-310', 'Eat mint tea'],
]);

export function currentMealSpeech(symbol: BoardSymbol): BoardSymbol {
  const id = symbol.catalogId === undefined ? symbol.id : symbol.catalogId;
  if (!id || previousMealPhrases.get(id) !== symbol.phrase || !symbol.id.startsWith('default-')) return symbol;
  const original = originals.get(id);
  if (!original || original.arasaacId !== symbol.arasaacId) return symbol;
  const updated = { ...symbol, phrase: original.phrase };
  return displaySymbol(updated, 'en').pictureId === id ? updated : symbol;
}

const boardDefaults = new Map(getDefaultBoards().map(b => [b.id, b.name]));
const categories = new Map([...originals.values()].filter(s => s.targetBoardId).map(s => [s.targetBoardId, s]));
const spanishBoards: Record<string, string> = {
  home: 'Inicio', custom: 'Mis palabras', quickfires: 'Frases rápidas', corewords: 'Palabras básicas', repairs: 'Aclaraciones',
};

export function boardLabel(id: string, name: string, language: string) {
  if (!language.startsWith('es') || boardDefaults.get(id) !== name) return name;
  if (spanishBoards[id]) return spanishBoards[id];
  const category = categories.get(id);
  const localized = category && displaySymbol(category, language);
  return localized?.language === 'es' ? localized.label : name;
}

// Search only. Keep the family's spelling and the exact-match order intact.
// Normalize separators and Latin accents without treating ñ as n.
export function normalizedSearchText(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/n\u0303/g, 'ñ')
    .replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ')
    .replace(/[-‐‑–\s]+/g, ' ').trim();
}

// Give both halves of the compound board name an exact search match.
// Keep ordinary words such as the Creative action “Coloring” in the results.
const colorsAndShapes = new Set([
  'color', 'colors', 'colour', 'colours', 'shape', 'shapes',
  'colors and shapes', 'colours and shapes', 'colores', 'forma', 'formas', 'colores y formas',
]);

function matchRank(symbol: BoardSymbol, query: string, language: string, normalizedQuery: string) {
  if (symbol.hidden) return -1;
  const localized = displaySymbol(symbol, language);
  const label = localized.label.trim().toLowerCase();
  if (label === query) return 0;
  if (symbol.targetBoardId === 'colors' && localized.pictureId === 'default-1222' &&
      colorsAndShapes.has(normalizedQuery)) return 0;
  if (symbol.label.trim().toLowerCase() === query) return 1;
  const fields = [label, localized.phrase, localized.word, symbol.label, symbol.phrase, symbol.word];
  const board = localized.pictureId && originals.get(localized.pictureId)?.boardId;
  const food = normalizedQuery && foodBoards.has(board || symbol.boardId);
  if (food && normalizedSearchText(label) === normalizedQuery) return 2;
  if (label.startsWith(query)) return 3;
  if (food && normalizedSearchText(label).startsWith(normalizedQuery)) return 4;
  if (fields.some(value => value?.toLowerCase().includes(query))) return 5;
  return food && fields.some(value => value && normalizedSearchText(value).includes(normalizedQuery)) ? 6 : -1;
}

export function matchesWord(symbol: BoardSymbol, query: string, language: string) {
  return matchRank(symbol, query.trim().toLowerCase(), language, normalizedSearchText(query)) >= 0;
}

export function rankedMatches(symbols: BoardSymbol[], query: string, language: string) {
  const groups: BoardSymbol[][] = Array.from({ length: 7 }, () => []);
  const term = query.trim().toLowerCase();
  const normalizedQuery = normalizedSearchText(term);
  if (!term) return [];
  for (const symbol of symbols) {
    const rank = matchRank(symbol, term, language, normalizedQuery);
    if (rank >= 0) groups[rank].push(symbol);
  }
  return groups.flat().slice(0, 50);
}
