/** Local AAC profile backups and single-board share links. */
import Dexie from 'dexie';
import { currentMealSpeech, displaySymbol } from '../data/boardVocabulary';
import pako from 'pako';
import { db, type Board, type Symbol, type SymbolOverride } from '../db';
import { decodeProfile, decodeRows, encodeMedia, fromBase64, isObject, profileVersion, toBase64, type ProfileRows } from './backupFormat';
import { capturePreferences, restorePreferences, validatePreferences } from './backupPreferences';

const tables = [db.boards, db.symbols, db.settings, db.symbolOverrides];
const errorText = (error: unknown) => error instanceof Error ? error.message : 'The operation could not be completed.';

async function readProfile(): Promise<ProfileRows> {
  const [boards, symbols, settings, symbolOverrides] = await Promise.all([
    db.boards.toArray(), db.symbols.toArray(), db.settings.toArray(), db.symbolOverrides.toArray(),
  ]);
  return { boards, symbols, settings, symbolOverrides };
}

async function serializeProfile(rows: ProfileRows, exportedAt: string) {
  const data = {
    type: 'freevoice-profile',
    version: profileVersion,
    exportedAt,
    appVersion: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0',
    profile: {
      ...rows,
      preferences: capturePreferences(),
      symbols: await Promise.all(rows.symbols.map(encodeMedia)),
      symbolOverrides: await Promise.all(rows.symbolOverrides.map(encodeMedia)),
    },
  };
  return JSON.stringify(data);
}

function downloadProfile(contents: string, name: string) {
  const blob = new Blob([contents], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  } finally {
    // Leave the URL alive until the browser has started its download.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

export async function exportProfile(): Promise<void> {
  const rows = await db.transaction('r', tables, readProfile);
  const timestamp = new Date().toISOString();
  downloadProfile(await serializeProfile(rows, timestamp), `freevoice-backup-${timestamp.slice(0, 10)}.json`);
}

async function readBackup(file: File) {
  const data: unknown = JSON.parse(await file.text());
  const decoded = decodeProfile(data);
  const preferences = isObject(data) && (data.version === '2.0' || data.version === profileVersion) && isObject(data.profile)
    ? validatePreferences(data.profile.preferences, data.version === profileVersion) : undefined;
  return { ...decoded, preferences };
}

function replacementPinNotice(before: ProfileRows, after: ProfileRows) {
  const pin = (profile: ProfileRows) => profile.settings.find(s => s.key === 'parentPin')?.value;
  const locked = (profile: ProfileRows) => profile.settings.some(s => s.key === 'parentPinEnabled' && s.value === 'true');
  // The PIN also protects destructive actions independently of the Settings lock.
  if (pin(after) === undefined) return pin(before) === undefined ? null : 'removePin';
  if (pin(before) !== undefined && locked(before) && !locked(after)) return 'removePin';
  if (pin(before) !== pin(after) || locked(before) !== locked(after)) return 'usePin';
  return null;
}

// File selection takes place outside the write transaction. The only way to
// obtain the replace action is to read back the exact, restorable safety copy.
export async function prepareReplacement(file: File) {
  const { rows, warning, preferences } = await readBackup(file);
  const previous = await db.transaction('r', tables, readProfile);
  const timestamp = new Date().toISOString();
  const snapshot = await serializeProfile(previous, timestamp);
  const name = 'freevoice-before-replace-' + timestamp.replace(/[:.]/g, '-') + '.json';
  const recovery = decodeProfile(JSON.parse(snapshot));
  if (recovery.warning) throw new Error(recovery.warning);

  async function verify(copy: File) {
    if (await copy.text() !== snapshot) return null;
    // Check again under a write lock so a newer edit can never be lost.
    return async () => {
      let undoPreferences: (() => void) | undefined;
      try {
        await db.transaction('rw', tables, async () => {
          const current = await readProfile();
          if (await Dexie.waitFor(serializeProfile(current, timestamp)) !== snapshot) {
            throw new Error('The current profile changed. Start again with a new safety copy.');
          }
          await Promise.all(tables.map(table => table.clear()));
          await db.boards.bulkAdd(rows.boards);
          await db.symbols.bulkAdd(rows.symbols);
          await db.settings.bulkAdd(rows.settings);
          await db.symbolOverrides.bulkAdd(rows.symbolOverrides);
          if (preferences !== undefined) undoPreferences = restorePreferences(preferences);
        });
      } catch (error) {
        undoPreferences?.();
        throw error;
      }
    };
  }

  return { name, pinNotice: replacementPinNotice(previous, rows), download: () => downloadProfile(snapshot, name), verify, warning };
}

// The legacy Merge action imports a separate copy of colliding boards, leaving
// the destination layout and settings intact. Remap the whole graph together,
// including category targets, so the copy remains navigable and editable.
async function addBoards(rows: ProfileRows, shared: boolean) {
  return db.transaction('rw', db.boards, db.symbols, db.symbolOverrides, async () => {
    const existingBoards = new Set(await db.boards.toCollection().primaryKeys());
    const existingSymbols = new Set(await db.symbols.toCollection().primaryKeys());
    const localOverrideIds = new Set(await db.symbolOverrides.toCollection().primaryKeys());
    const boardIds = new Map(rows.boards.map(board => [
      board.id, shared || existingBoards.has(board.id) ? 'board-' + crypto.randomUUID() : board.id,
    ]));
    const importedHome = boardIds.get('home');
    const anchor = importedHome ?? 'home';
    const overrides = new Map(rows.symbolOverrides.map(row => [row.id, row]));
    const hasParentTile = new Set<string>();
    const newSymbols: Symbol[] = [];
    const newOverrides: SymbolOverride[] = [];
    for (const symbol of rows.symbols) {
      const target = symbol.targetBoardId;
      if (target && !boardIds.has(target) && !existingBoards.has(target)) {
        throw new Error('This board links to a missing board. Export a full profile to include the linked boards.');
      }
      const copying = shared || existingSymbols.has(symbol.id) || localOverrideIds.has(symbol.id) ||
        boardIds.get(symbol.boardId) !== symbol.boardId;
      const override = overrides.get(symbol.id);
      // A link already contains the sender’s chosen speech. Only full
      // profiles distinguish an old untouched seed from a personal override.
      const sourceRow = copying && !shared && !override ? currentMealSpeech(symbol) : symbol;
      const copy = {
        ...sourceRow, ...(copying && override),
        id: copying ? 'user-' + crypto.randomUUID() : symbol.id,
        boardId: boardIds.get(symbol.boardId)!,
        ...(target && { targetBoardId: boardIds.get(target) ?? target }),
      };
      if (copying) {
        // Check the source before remapping IDs. Recheck even on a second
        // share so edited copies never inherit the previous picture reference.
        const source = displaySymbol({ ...sourceRow, ...override }, 'en');
        if (source.pictureId) copy.sharedPictureId = source.pictureId;
        else delete copy.sharedPictureId;
        delete copy.catalogId;
      }
      else if (override) newOverrides.push(override);
      if (copy.isCategory && copy.targetBoardId) hasParentTile.add(copy.targetBoardId);
      newSymbols.push(copy);
    }

    const newBoards: Board[] = rows.boards.map(board => {
      const id = boardIds.get(board.id)!;
      const parentId = shared ? 'home' : boardIds.get(board.parentId ?? '') ??
        (board.parentId && existingBoards.has(board.parentId) ? board.parentId : (id === anchor ? 'home' : anchor));
      return { ...board, id, parentId: id === 'home' ? null : parentId };
    });
    // Attach imported roots to an existing board. Previously both URL imports
    // and full-profile merges could succeed without creating a visible tile.
    const tail = new Map<string, number>();
    for (const symbol of newSymbols) {
      tail.set(symbol.boardId, Math.max(tail.get(symbol.boardId) ?? -1, symbol.order));
    }
    const count = newSymbols.length;
    for (const board of newBoards) {
      if (!board.parentId || hasParentTile.has(board.id)) continue;
      const parent = board.parentId;
      if (!existingBoards.has(parent) && !newBoards.some(b => b.id === parent)) continue;
      const existingLast = await db.symbols.where('[boardId+order]').between(
        [parent, Dexie.minKey], [parent, Dexie.maxKey], true, true,
      ).last();
      const order = Math.max(tail.get(parent) ?? -1, existingLast?.order ?? -1) + 1;
      tail.set(parent, order);
      newSymbols.push({
        id: 'user-' + crypto.randomUUID(), boardId: parent, targetBoardId: board.id, isCategory: true,
        label: board.name, phrase: board.name, emoji: board.emoji, color: '#64B5F6', order,
      });
    }
    await db.boards.bulkAdd(newBoards);
    await db.symbols.bulkAdd(newSymbols);
    await db.symbolOverrides.bulkAdd(newOverrides);
    return count;
  });
}

export async function mergeImport(file: File) {
  try {
    const { rows, warning } = await readBackup(file);
    return { success: true, count: await addBoards(rows, false), warning };
  } catch (error) {
    return { success: false, count: 0, error: errorText(error) };
  }
}

function boardSummary(board: Board, symbols: Symbol[]) {
  return {
    name: board.name,
    tiles: symbols.length,
    words: symbols.filter(s => !s.isCategory).length,
    pictures: symbols.filter(s => s.imageUrl?.startsWith('data:') || s.imageUrl?.startsWith('blob:')).length,
    recordings: symbols.filter(s => s.audioBlob?.byteLength).length,
    hidden: symbols.filter(s => s.hidden).length,
  };
}

export async function prepareBoardShare(boardId: string) {
  const snapshot = await db.transaction('r', db.boards, db.symbols, db.symbolOverrides, async () => {
    const board = await db.boards.get(boardId);
    if (!board) return null;
    const symbols = await db.symbols.where('boardId').equals(boardId).sortBy('order');
    const overrides = await db.symbolOverrides.bulkGet(symbols.map(symbol => symbol.id));
    return { board, symbols: symbols.map((symbol, i) =>
      overrides[i] ? { ...symbol, ...overrides[i] } : currentMealSpeech(symbol)) };
  });
  if (!snapshot) return null;
  const data = { type: 'freevoice-board', version: '2.0', board: snapshot.board,
    symbols: await Promise.all(snapshot.symbols.map(encodeMedia)) };
  const compressed = pako.deflate(new TextEncoder().encode(JSON.stringify(data)));
  const base64 = toBase64(compressed).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://freevoiceaac.app';
  // Personal photos and recordings stay in the fragment of the shared URL.
  const url = `${origin}/app/#board=${base64}`;
  return { url, summary: boardSummary(snapshot.board, snapshot.symbols) };
}

export function prepareBoardImport(encoded: string) {
  const compressed = fromBase64(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  const data: unknown = JSON.parse(new TextDecoder().decode(pako.inflate(compressed)));
  if (!isObject(data) || data.type !== 'freevoice-board' || !isObject(data.board) ||
      (data.version !== '1.0' && data.version !== '2.0')) throw new Error('Invalid board share link.');
  const { rows, warning } = decodeRows({
    boards: [data.board], symbols: data.symbols, settings: [], symbolOverrides: [],
  }, data.version === '1.0', true);
  if (!rows.boards[0].name.trim()) throw new Error('Missing board name.');
  // Keep the validated snapshot private. Repeated activation shares the
  // same transaction, including while IndexedDB is still committing it.
  let pending: Promise<number> | undefined;
  return {
    summary: boardSummary(rows.boards[0], rows.symbols),
    warning,
    commit: () => pending ??= addBoards(rows, true).catch(error => {
      // The transaction rolled back. A deliberate retry may start a new one.
      pending = undefined;
      throw error;
    }),
  };
}

export type BoardLink =
  | NonNullable<Awaited<ReturnType<typeof prepareBoardShare>>>
  | ReturnType<typeof prepareBoardImport>;
