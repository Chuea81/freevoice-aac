import Dexie, { type Table } from 'dexie';
import { getDefaultBoards, getDefaultSymbols } from '../data/defaultBoards';

// ── Types matching PRD Section 4.1 ──

export interface Board {
  id: string;
  name: string;
  emoji: string;
  parentId: string | null;
  order: number;
}

export interface Symbol {
  id: string;
  // Older releases assigned IDs by array position. A shifted historical row
  // keeps its original ID (and overrides); null denotes a retired/ambiguous row.
  catalogId?: string | null;
  // A shared copy remains editable and never takes over a catalog ID.
  sharedPictureId?: string;
  boardId: string;
  emoji: string;
  label: string;
  phrase: string;            // Full utterance spoken on a single tap (e.g. "Drink water please")
  word?: string;             // Composable word added to the sentence bar (defaults to label). Keeps multi-word sentences grammatical: "I want water" instead of "I want drink water please".
  imageUrl?: string;         // User-uploaded photos ONLY (data: or blob: URLs)
  arasaacId?: number;        // Hardcoded ARASAAC pictogram ID — resolved at render time
  color: string;
  order: number;
  // Heights of slots vacated by explicit moves, in CSS pixels.
  emptyBefore?: number[];
  isCategory: boolean;
  targetBoardId?: string;
  hidden?: boolean;
  highlightColor?: string;
  audioBlob?: ArrayBuffer;
  audioMime?: string;
  wordType?: string;
}

export interface Setting {
  key: string;
  value: string;
}

export interface SymbolCache {
  keyword: string;
  imageUrl: string;
  cachedAt: number;
}

// User edits to BUILT-IN symbols. Stored separately from db.symbols so the
// original seeded data stays untouched and "Reset to Default" is a single
// row delete. Keyed by the built-in symbol id (default-N). Custom (user-…)
// symbols are edited in place via db.symbols and never use this table.
export interface SymbolOverride {
  id: string;
  emoji?: string;
  label?: string;
  phrase?: string;
  imageUrl?: string;
  audioBlob?: ArrayBuffer;
  audioMime?: string;
}

// ── Database ──

const SCHEMA = {
  boards: 'id, parentId, order',
  symbols: 'id, boardId, order, [boardId+order]',
  settings: 'key',
  symbolCache: 'keyword, cachedAt',
};

const SCHEMA_V9 = {
  ...SCHEMA,
  symbolOverrides: 'id',
};

class FreeVoiceDB extends Dexie {
  boards!: Table<Board, string>;
  symbols!: Table<Symbol, string>;
  settings!: Table<Setting, string>;
  symbolCache!: Table<SymbolCache, string>;
  symbolOverrides!: Table<SymbolOverride, string>;

  constructor() {
    super('FreeVoiceDB');

    this.version(1).stores(SCHEMA);

    // Releases 2-8 used the same schema and rebuilt vocabulary during upgrades.
    // Discard obsolete automatic ARASAAC lookups, retaining uploaded media
    // and the vocabulary itself until seedIfNeeded merges the catalog.
    this.version(8).stores(SCHEMA).upgrade(async tx => {
      await tx.table('symbolCache').clear();
      await tx.table<Symbol>('symbols').where('id').startsWith('default-').modify(symbol => {
        if (symbol.imageUrl?.startsWith('https://static.arasaac.org/pictograms/')) {
          delete symbol.imageUrl;
        }
      });
    });
    this.version(9).stores(SCHEMA_V9);
  }
}

export const db = new FreeVoiceDB();

// ── Seed on first launch (PRD 4.2) ──

// Version 100 is the catalog whose numeric IDs are pinned in defaultBoards.
const PINNED_CATALOG_VERSION = 100;
// The released v100 client clears all boards if this legacy marker changes.
// Leave it at 100 so a cached copy can safely reopen the upgraded profile.
// Revision 2 appends the Colors & Shapes link after existing Home tiles.
const CATALOG_REVISION = 2;

function conceptKey(symbol: Symbol): string {
  return JSON.stringify([symbol.boardId, symbol.label.toLowerCase(), symbol.targetBoardId ?? '']);
}

export async function seedIfNeeded(): Promise<void> {
  await db.transaction('rw', db.boards, db.symbols, db.settings, db.symbolOverrides, async () => {
    const [marker, revisionMarker] = await db.settings.bulkGet(['dataVersion', 'catalogRevision']);
    const version = Number(marker?.value) || 0;
    const revision = Number(revisionMarker?.value) || 0;
    if (revision > CATALOG_REVISION || version > PINNED_CATALOG_VERSION) return;
    if (revision === CATALOG_REVISION && await db.boards.count() > 0) return;

    const existingBoards = await db.boards.toArray();
    const boardIds = new Set(existingBoards.map(board => board.id));
    let lastBoardOrder = existingBoards.reduce((max, board) => Math.max(max, board.order), -1);
    const newBoards = getDefaultBoards()
      .filter(board => !boardIds.has(board.id))
      .map(board => ({ ...board, order: ++lastBoardOrder }));
    if (newBoards.length) await db.boards.bulkAdd(newBoards);

    const defaults = getDefaultSymbols();
    const byId = new Map(defaults.map(symbol => [symbol.id, symbol]));
    // Repeated board/label pairs are ambiguous. Keep personal rows and their
    // voices together when the original concept cannot be identified.
    const byConcept = new Map<string, Symbol | null>();
    for (const symbol of defaults) {
      const key = conceptKey(symbol);
      byConcept.set(key, byConcept.has(key) ? null : symbol);
    }

    const represented = new Set<string>();
    const occupied = new Set(await db.symbolOverrides.toCollection().primaryKeys());
    const lastOrder = new Map<string, number>();
    const aliases: { key: string; changes: { catalogId: string | null } }[] = [];
    await db.symbols.each(symbol => {
      occupied.add(symbol.id);
      lastOrder.set(symbol.boardId, Math.max(lastOrder.get(symbol.boardId) ?? -1, symbol.order));
      if (!symbol.id.startsWith('default-')) return;

      let catalogId = symbol.catalogId;
      if (catalogId === undefined) {
        catalogId = symbol.id;
        if (version < PINNED_CATALOG_VERSION) {
          // A matching ID and label also recognizes a button moved by its user.
          // With different labels, the old ordinal alone proves nothing.
          const current = byId.get(symbol.id);
          if (current?.label.toLowerCase() !== symbol.label.toLowerCase()) {
            catalogId = byConcept.get(conceptKey(symbol))?.id ?? null;
            aliases.push({ key: symbol.id, changes: { catalogId } });
          }
        }
      }
      if (catalogId) represented.add(catalogId);
    });
    if (aliases.length) await db.symbols.bulkUpdate(aliases);

    const additions: Symbol[] = [];
    for (const symbol of defaults) {
      if (represented.has(symbol.id)) continue;
      // Append new words after personal words and learned positions. Retain
      // every existing base row because old versions allowed in-place edits.
      const order = (lastOrder.get(symbol.boardId) ?? -1) + 1;
      lastOrder.set(symbol.boardId, order);
      let id = symbol.id;
      if (occupied.has(id)) {
        // A retired row or its saved override still owns this ID.
        id = `default-catalog-${symbol.id.slice('default-'.length)}`;
        while (occupied.has(id) || byId.has(id)) id += '-new';
      }
      additions.push(id === symbol.id ? { ...symbol, order } : { ...symbol, id, catalogId: symbol.id, order });
      occupied.add(id);
    }
    if (additions.length) await db.symbols.bulkAdd(additions);
    await db.settings.bulkPut([
      { key: 'dataVersion', value: String(PINNED_CATALOG_VERSION) },
      { key: 'catalogRevision', value: String(CATALOG_REVISION) },
    ]);
  });
}
