import type { PilotPicture } from '../data/pilotPictures';
import { create } from 'zustand';
import { db, seedIfNeeded, type Symbol as DbSymbol, type Board as DbBoard } from '../db';
import { displaySymbol, rankedMatches } from '../data/boardVocabulary';
import { cardColor } from '../data/defaultBoards';
import { getBritishVoiceOverride } from '../data/britishVoiceOverrides';
import { applyOverrides, useSymbolOverridesStore } from './symbolOverridesStore';

interface NavStep {
  boardId: string;
  category: DbSymbol;
}

export interface SpeechToken {
  emoji: string;
  text: string;
  language?: string;
  typed?: boolean;
  pictureId?: string;
  picture?: string;
  pilot?: PilotPicture;
  imageUrl?: string;
}

interface BoardState {
  currentBoardId: string;
  displayedBoardId: string | null;
  navStack: NavStep[];
  activeTab: string;
  outputTokens: SpeechToken[];
  draft: string;
  draftLanguage?: string;
  keyboardOpen: boolean;
  setDraft: (text: string, language: string) => void;
  setKeyboardOpen: (open: boolean) => void;
  commitDraft: () => void;
  symbols: DbSymbol[];
  isSeeded: boolean;

  // Persistent strips
  quickFireSymbols: DbSymbol[];
  coreWordSymbols: DbSymbol[];

  // Search
  searchResults: DbSymbol[];
  searchQuery: string;
  searchBoards: Map<string, string>;

  // Pronunciation dictionary
  pronunciations: Map<string, string>;

  // Actions
  setActiveTab: (tabId: string) => Promise<void>;
  navigateToBoard: (boardId: string, category: DbSymbol) => void;
  navigateToCrumb: (index: number) => void;
  loadSymbols: (boardId: string) => Promise<void>;
  addToken: (emoji: string, text: string, language?: string, visual?: Pick<SpeechToken, 'pictureId' | 'picture' | 'imageUrl' | 'pilot'>) => void;
  removeLastToken: () => void;
  clearTokens: () => void;
  seedDatabase: () => Promise<void>;

  // Custom symbol CRUD — works on ANY board
  addSymbolToBoard: (
    boardId: string,
    emoji: string,
    label: string,
    phrase: string,
    imageUrl?: string,
    wordType?: string,
    audioBlob?: ArrayBuffer,
    audioMime?: string,
  ) => Promise<void>;
  updateCustomSymbol: (id: string, emoji: string, label: string, phrase: string, imageUrl?: string) => Promise<void>;
  deleteCustomSymbol: (id: string) => Promise<void>;
  // Legacy alias
  addCustomSymbol: (emoji: string, label: string, phrase: string, imageUrl?: string) => Promise<void>;

  // Board management
  createBoard: (name: string, emoji: string, parentId: string | null) => Promise<string>;
  // Atomically creates a board AND its category-tile symbol on the parent so
  // the new board both exists and is reachable from the parent's grid in one
  // write. Returns the new board's id.
  createCustomBoard: (
    name: string,
    emoji: string,
    color: string,
    imageUrl: string | undefined,
    parentId?: string,
  ) => Promise<string>;
  restoreBoard: (boardId: string) => Promise<void>;
  deleteBoard: (boardId: string) => Promise<void>;

  // Move symbol between boards
  moveSymbolToBoard: (symbolId: string, targetBoardId: string) => Promise<void>;

  // Get all boards for picker
  getAllBoards: () => Promise<DbBoard[]>;

  // ── Phase 3: management actions ──
  // Update a custom button. If `updates.boardId` differs from the current
  // board, the symbol is moved (and its order is set to the end of the new
  // board so it doesn't collide with existing positions).
  updateCustomButton: (
    id: string,
    updates: Partial<{
      emoji: string;
      label: string;
      phrase: string;
      imageUrl?: string;
      boardId: string;
      audioBlob?: ArrayBuffer;
      audioMime?: string;
    }>,
  ) => Promise<void>;
  // Update a custom board's metadata. Writes to both the Board record and
  // its category-tile Symbol on the parent so they stay in sync.
  updateCustomBoardMeta: (
    boardId: string,
    updates: { name?: string; emoji?: string; color?: string; imageUrl?: string },
  ) => Promise<void>;
  // Delete a custom board AND every symbol inside it AND its category tile.
  deleteCustomBoardCascade: (boardId: string) => Promise<void>;
  // Move every symbol inside a custom board to the target board, then delete
  // the now-empty board and its category tile.
  deleteCustomBoardMoveContents: (boardId: string, moveToBoardId: string) => Promise<void>;
  // Copy a custom button into the same board with " (copy)" suffix.
  duplicateCustomButton: (id: string) => Promise<void>;
  // Reorder personal items within their existing slots.
  reorderSymbolsInBoard: (boardId: string, customIdsInOrder: string[]) => Promise<void>;
  // Reorder custom category-tile symbols on the home grid, plus the matching
  // Board.order so the data stays consistent.
  reorderCustomBoardsOnHome: (customCategorySymbolIdsInOrder: string[]) => Promise<void>;

  // Vocab filter
  toggleSymbolHidden: (id: string) => Promise<void>;

  // Favorite highlight
  setSymbolHighlight: (id: string, color: string | null) => Promise<void>;

  // Sort
  sortBoardAlphabetically: (boardId: string, language: string) => Promise<void>;

  // Search
  searchSymbols: (query: string, language: string) => Promise<void>;
  clearSearch: () => void;

  // Pronunciation
  loadPronunciations: () => Promise<void>;
  setPronunciation: (word: string, phonetic: string) => Promise<void>;
  deletePronunciation: (word: string) => Promise<void>;
  getPronunciation: (text: string, voice?: string) => string;

  // Persistent strips
  loadQuickFires: () => Promise<void>;
  loadCoreWords: () => Promise<void>;
}

const systemBoards = new Set(['quickfires', 'corewords', 'repairs']);

async function nextOrder(boardId: string) {
  if (systemBoards.has(boardId) || !await db.boards.get(boardId)) throw new Error('Choose a board first.');
  const last = await db.symbols.where('[boardId+order]')
    .between([boardId, -Infinity], [boardId, Infinity]).last();
  return (last?.order ?? -1) + 1;
}

async function linkBoard(board: DbBoard, parentId: string, color: string, imageUrl?: string) {
  await db.symbols.add({
    id: `user-${crypto.randomUUID()}`,
    boardId: parentId, isCategory: true, targetBoardId: board.id,
    label: board.name, phrase: board.name, emoji: board.emoji, color, imageUrl,
    order: await nextOrder(parentId),
  });
}

// Only cache tile IDs and CSS heights on this device. Settings may move a
// word before the source board has been opened again after a restart.
const tileHeightKey = 'fv_tile_heights';
const personalTileHeights = new Map<string, number>();
try {
  const saved = JSON.parse(window.localStorage.getItem(tileHeightKey) ?? '[]');
  if (Array.isArray(saved)) {
    for (const pair of saved) {
      if (!Array.isArray(pair)) continue;
      const [id, height] = pair;
      if (typeof id === 'string' && typeof height === 'number' && height > 0 && height <= 2048) {
        personalTileHeights.set(id, height);
      }
    }
  }
} catch { /* A blocked or invalid layout cache must never prevent communication. */ }

export function rememberTileHeights(sizes: [string, number][]) {
  let changed = false;
  for (const [id, height] of sizes) {
    if (height <= 0 || personalTileHeights.get(id) === height) continue;
    personalTileHeights.set(id, Math.min(height, 2048));
    changed = true;
  }
  if (!changed) return;
  try {
    window.localStorage.setItem(tileHeightKey, JSON.stringify([...personalTileHeights]));
  } catch { /* Retain this session's measurements if storage is unavailable. */ }
}

let searchGeneration = 0;

export const useBoardStore = create<BoardState>((set, get) => ({
  currentBoardId: 'home',
  displayedBoardId: null,
  navStack: [],
  activeTab: 'home',
  outputTokens: [],
  draft: '',
  keyboardOpen: false,
  setDraft: (draft, language) => set(s => ({
    draft, draftLanguage: draft.trim() ? s.draftLanguage || language : undefined,
  })),
  setKeyboardOpen: keyboardOpen => set({ keyboardOpen }),
  commitDraft: () => set(({ draft, draftLanguage, outputTokens }) => ({
    outputTokens: draft.trim()
      ? [...outputTokens, { emoji: '⌨️', text: draft.trim(), language: draftLanguage, typed: true }]
      : outputTokens,
    draft: '', draftLanguage: undefined,
  })),
  symbols: [],
  isSeeded: false,
  quickFireSymbols: [],
  coreWordSymbols: [],
  searchResults: [],
  searchQuery: '',
  searchBoards: new Map(),
  pronunciations: new Map(),

  setActiveTab: (tabId: string) => {
    set({ activeTab: tabId, navStack: [], currentBoardId: tabId });
    return get().loadSymbols(tabId);
  },

  navigateToBoard: (boardId: string, category: DbSymbol) => {
    const { navStack } = get();
    set({
      currentBoardId: boardId,
      navStack: [...navStack, { boardId, category }],
    });
    get().loadSymbols(boardId);
  },

  navigateToCrumb: (index: number) => {
    const { navStack, activeTab } = get();
    if (index < 0) {
      set({ navStack: [], currentBoardId: activeTab });
      get().loadSymbols(activeTab);
    } else {
      const step = navStack[index];
      set({
        navStack: navStack.slice(0, index + 1),
        currentBoardId: step.boardId,
      });
      get().loadSymbols(step.boardId);
    }
  },

  loadSymbols: async (boardId: string) => {
    const raw = await db.symbols
      .where('boardId')
      .equals(boardId)
      .sortBy('order');
    if (get().currentBoardId === boardId) {
      set({ displayedBoardId: boardId, symbols: applyOverrides(raw) });
    }
  },

  addToken: (emoji, text, language, visual) => {
    set((state) => ({
      outputTokens: [...state.outputTokens, {
        emoji, text, language, pictureId: visual?.pictureId,
        picture: visual?.picture, pilot: visual?.pilot, imageUrl: visual?.imageUrl,
      }],
    }));
  },

  removeLastToken: () => set(({ outputTokens, draft, draftLanguage }) => {
    const dropWord = (text: string) => text.replace(/\s*\S+\s*$/u, '');
    if (draft.trim()) {
      const rest = dropWord(draft);
      return { draft: rest, draftLanguage: rest ? draftLanguage : undefined };
    }
    const last = outputTokens.at(-1);
    const remaining = outputTokens.slice(0, -1);
    if (last?.typed) {
      const text = dropWord(last.text);
      if (text) remaining.push({ ...last, text });
    }
    return { outputTokens: remaining, draft: '', draftLanguage: undefined };
  }),

  clearTokens: () => set({ outputTokens: [], draft: '', draftLanguage: undefined }),

  seedDatabase: async () => {
    // Never expose default phrases while an edited tile or recording is loading.
    await Promise.all([seedIfNeeded(), useSymbolOverridesStore.getState().loadFromDb()]);
    await Promise.all([
      get().loadSymbols(get().currentBoardId), get().loadQuickFires(),
      get().loadCoreWords(), get().loadPronunciations(),
    ]);
    set({ isSeeded: true });
  },

  // Add symbol to ANY board (TDSnap: not just My Words)
  addSymbolToBoard: async (boardId, emoji, label, phrase, imageUrl, wordType, audioBlob, audioMime) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const order = await nextOrder(boardId);
      await db.symbols.add({
        id: `user-${crypto.randomUUID()}`, boardId, emoji, label, phrase: phrase || label,
        color: cardColor(order + 2), order, isCategory: false, imageUrl, audioBlob, audioMime, wordType,
      });
    });
    if (get().currentBoardId === boardId) await get().loadSymbols(boardId);
  },

  addCustomSymbol: async (emoji, label, phrase, imageUrl) => {
    await get().addSymbolToBoard('custom', emoji, label, phrase, imageUrl);
  },

  updateCustomSymbol: async (id, emoji, label, phrase, imageUrl) => {
    await db.symbols.update(id, {
      emoji,
      label,
      phrase: phrase || label,
      imageUrl,
    });
    const { currentBoardId } = get();
    get().loadSymbols(currentBoardId);
  },

  deleteCustomSymbol: async (id) => {
    await db.symbols.delete(id);
    const { currentBoardId } = get();
    get().loadSymbols(currentBoardId);
  },

  // Board management
  createBoard: (name, emoji, parentId) =>
    get().createCustomBoard(name, emoji, '#64B5F6', undefined, parentId ?? 'home'),

  createCustomBoard: async (name, emoji, color, imageUrl, parentId = 'home') => {
    const id = `board-${crypto.randomUUID()}`;
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const last = await db.boards.orderBy('order').last();
      const board = { id, name, emoji, parentId, order: (last?.order ?? -1) + 1 };
      await db.boards.add(board);
      await linkBoard(board, parentId, color, imageUrl);
    });
    if (get().currentBoardId === parentId) await get().loadSymbols(parentId);
    return id;
  },

  restoreBoard: async (id) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const board = await db.boards.get(id);
      if (!board || !id.startsWith('board-')) throw new Error('Board no longer available.');
      const link = await db.symbols.filter(s => s.isCategory && s.targetBoardId === id).first();
      if (link) return;
      await db.boards.update(id, { parentId: 'home' });
      await linkBoard(board, 'home', '#64B5F6');
    });
    if (get().currentBoardId === 'home') await get().loadSymbols('home');
  },

  deleteBoard: async (boardId) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      await db.boards.delete(boardId);
      await db.symbols.where('boardId').equals(boardId).delete();
    });
  },

  // ── Phase 3: management actions ──
  updateCustomButton: async (id, updates) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const existing = await db.symbols.get(id);
      if (!existing || existing.isCategory || !id.startsWith('user-')) throw new Error('Choose a custom word.');
      const patch: Partial<DbSymbol> = { ...updates };
      if (patch.label !== undefined && patch.phrase === undefined) patch.phrase = patch.label;
      if (patch.boardId !== undefined && patch.boardId !== existing.boardId) {
        patch.order = await nextOrder(patch.boardId);
        // Keep the following tile at its learned position, even on older boards
        // whose order values were sparse or repeated before this edit.
        const source = await db.symbols.where('boardId').equals(existing.boardId).sortBy('order');
        const next = source[source.findIndex(s => s.id === id) + 1];
        if (next) {
          const emptyBefore = [
            ...(existing.emptyBefore ?? []), personalTileHeights.get(id) ?? 0, ...(next.emptyBefore ?? []),
          ];
          await db.symbols.update(next.id, { emptyBefore });
        }
        patch.emptyBefore = undefined;
      }
      await db.symbols.update(id, patch);
    });
    await get().loadSymbols(get().currentBoardId);
  },

  updateCustomBoardMeta: async (boardId, updates) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const boardPatch: Partial<DbBoard> = {};
      if (updates.name !== undefined) boardPatch.name = updates.name;
      if (updates.emoji !== undefined) boardPatch.emoji = updates.emoji;
      if (Object.keys(boardPatch).length) await db.boards.update(boardId, boardPatch);

      const allSyms = await db.symbols.toArray();
      const categorySym = allSyms.find((s) => s.isCategory && s.targetBoardId === boardId && s.id.startsWith('user-'));
      if (categorySym) {
        const symPatch: Partial<DbSymbol> = {};
        if (updates.name !== undefined)     { symPatch.label = updates.name; symPatch.phrase = updates.name; }
        if (updates.emoji !== undefined)    symPatch.emoji = updates.emoji;
        if (updates.color !== undefined)    symPatch.color = updates.color;
        if (updates.imageUrl !== undefined) symPatch.imageUrl = updates.imageUrl;
        if (Object.keys(symPatch).length)   await db.symbols.update(categorySym.id, symPatch);
      }
    });
    set(state => ({
      navStack: state.navStack.map(step => step.boardId === boardId ? {
        ...step, category: { ...step.category, label: updates.name ?? step.category.label, emoji: updates.emoji ?? step.category.emoji },
      } : step),
    }));
    await get().loadSymbols(get().currentBoardId);
  },

  deleteCustomBoardCascade: async (boardId) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      // Remove the category tile pointing to this board
      const allSyms = await db.symbols.toArray();
      const categorySym = allSyms.find((s) => s.isCategory && s.targetBoardId === boardId && s.id.startsWith('user-'));
      if (categorySym) await db.symbols.delete(categorySym.id);
      await db.symbols.where('boardId').equals(boardId).delete();
      await db.boards.delete(boardId);
    });
    const cur = get().currentBoardId;
    if (cur === boardId) {
      // The board the user was on no longer exists — bounce back to home.
      set({ currentBoardId: 'home', navStack: [] });
      get().loadSymbols('home');
    } else if (cur === 'home') {
      get().loadSymbols('home');
    }
  },

  deleteCustomBoardMoveContents: async (boardId, moveToBoardId) => {
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const symsInBoard = await db.symbols.where('boardId').equals(boardId).toArray();
      const targetCount = await nextOrder(moveToBoardId);
      // Move each symbol to the target board, appending after existing items.
      for (let i = 0; i < symsInBoard.length; i++) {
        await db.symbols.update(symsInBoard[i].id, { boardId: moveToBoardId, order: targetCount + i });
      }
      const allSyms = await db.symbols.toArray();
      const categorySym = allSyms.find((s) => s.isCategory && s.targetBoardId === boardId && s.id.startsWith('user-'));
      if (categorySym) await db.symbols.delete(categorySym.id);
      await db.boards.delete(boardId);
    });
    const cur = get().currentBoardId;
    if (cur === boardId) {
      set({ currentBoardId: 'home', navStack: [] });
      get().loadSymbols('home');
    } else if (cur === 'home' || cur === moveToBoardId) {
      get().loadSymbols(cur);
    }
  },

  duplicateCustomButton: async (id) => {
    const src = await db.symbols.get(id);
    if (!src) return;
    const count = await nextOrder(src.boardId);
    const copy: DbSymbol = {
      ...src,
      emptyBefore: undefined,
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: `${src.label} (copy)`,
      order: count,
    };
    await db.symbols.add(copy);
    if (get().currentBoardId === src.boardId) get().loadSymbols(src.boardId);
  },

  reorderSymbolsInBoard: async (boardId, ids) => {
    // Reuse only the selected slots so reordering words leaves boards in place
    // and reordering boards leaves words in place.
    await db.transaction('rw', db.boards, db.symbols, async () => {
      const selected = new Set(ids);
      const slots = (await db.symbols.where('boardId').equals(boardId).sortBy('order'))
        .filter(s => s.id.startsWith('user-') && selected.has(s.id));
      if (slots.length !== ids.length) throw new Error('The board has changed. Try again.');
      for (const [i, id] of ids.entries()) {
        const { order, emptyBefore } = slots[i];
        await db.symbols.update(id, { order, emptyBefore });
        const target = slots.find(s => s.id === id)?.targetBoardId;
        if (target?.startsWith('board-')) await db.boards.update(target, { order });
      }
    });
    if (get().currentBoardId === boardId) await get().loadSymbols(boardId);
  },

  reorderCustomBoardsOnHome: ids => get().reorderSymbolsInBoard('home', ids),

  // Move symbol between boards
  moveSymbolToBoard: (id, boardId) => get().updateCustomButton(id, { boardId }),

  // Get all boards for picker
  getAllBoards: async () => {
    return db.boards.orderBy('order').toArray();
  },

  // Vocab filter
  toggleSymbolHidden: async (id) => {
    const sym = await db.symbols.get(id);
    if (sym && !sym.isCategory) {
      await db.symbols.update(id, { hidden: !sym.hidden });
      if (sym.boardId === 'quickfires') await get().loadQuickFires();
      if (sym.boardId === 'corewords') await get().loadCoreWords();
      if (sym.boardId === get().currentBoardId) await get().loadSymbols(sym.boardId);
    }
  },

  // Favorite highlight
  setSymbolHighlight: async (id, color) => {
    const sym = await db.symbols.get(id);
    if (sym) {
      await db.symbols.update(id, { highlightColor: color ?? undefined });
      get().loadSymbols(get().currentBoardId);
    }
  },

  // Sort
  sortBoardAlphabetically: async (boardId, language) => {
    const collator = new Intl.Collator(language, { sensitivity: 'base', numeric: true });
    await db.transaction('rw', db.symbols, async () => {
      const rows = await db.symbols.where('boardId').equals(boardId).sortBy('order');
      const visible = applyOverrides(rows).filter(row => !row.hidden)
        .map(row => ({ id: row.id, caption: displaySymbol(row, language).label }))
        .sort((a, b) => collator.compare(a.caption, b.caption));
      // Vacancies and hidden buttons keep their slots. Never persist the
      // translated projection or overwrite a caregiver's separate override.
      let index = 0;
      for (const [order, slot] of rows.entries()) {
        const id = slot.hidden ? slot.id : visible[index++].id;
        await db.symbols.update(id, { order, emptyBefore: slot.emptyBefore });
      }
    });
    if (get().currentBoardId === boardId) await get().loadSymbols(boardId);
  },

  // Search
  searchSymbols: async (query, language) => {
    const generation = ++searchGeneration;
    if (!query.trim()) return get().clearSearch();
    const [raw, boards] = await Promise.all([db.symbols.toArray(), db.boards.toArray()]);
    if (generation !== searchGeneration) return;
    set({
      searchQuery: query, searchResults: rankedMatches(applyOverrides(raw), query, language),
      searchBoards: new Map(boards.map(b => [b.id, b.name])),
    });
  },

  clearSearch: () => {
    searchGeneration++;
    set({ searchResults: [], searchQuery: '' });
  },

  // Pronunciation dictionary
  loadPronunciations: async () => {
    const all = await db.settings.toArray();
    const map = new Map<string, string>();
    for (const s of all) {
      if (s.key.startsWith('pron:')) {
        map.set(s.key.slice(5), s.value);
      }
    }
    set({ pronunciations: map });
  },

  setPronunciation: async (word, phonetic) => {
    await db.settings.put({ key: `pron:${word.toLowerCase()}`, value: phonetic });
    get().loadPronunciations();
  },

  deletePronunciation: async (word) => {
    await db.settings.delete(`pron:${word.toLowerCase()}`);
    get().loadPronunciations();
  },

  getPronunciation: (text, voice = '') => {
    let result = text;

    // Apply British voice overrides first (if applicable)
    result = getBritishVoiceOverride(result, voice);

    // Then apply custom user pronunciations (which can override built-in rules)
    const { pronunciations } = get();
    for (const [word, phonetic] of pronunciations) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
      result = result.replace(regex, () => phonetic);
    }
    return result;
  },

  // Persistent strips
  loadQuickFires: async () => {
    const raw = await db.symbols
      .where('boardId')
      .equals('quickfires')
      .sortBy('order');
    set({ quickFireSymbols: applyOverrides(raw) });
  },

  loadCoreWords: async () => {
    const raw = await db.symbols
      .where('boardId')
      .equals('corewords')
      .sortBy('order');
    set({ coreWordSymbols: applyOverrides(raw) });
  },
}));
