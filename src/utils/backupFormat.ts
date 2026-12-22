import type { Board, Symbol, SymbolOverride, Setting } from '../db';

export interface ProfileRows {
  boards: Board[];
  symbols: Symbol[];
  settings: Setting[];
  symbolOverrides: SymbolOverride[];
}

type WithMedia = { id: string; audioBlob?: ArrayBuffer; audioMime?: string; imageUrl?: string };

export function toBase64(bytes: Uint8Array): string {
  // btoa accepts a byte string. Spread only small chunks, including on iOS.
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(chunks.join(''));
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

export async function encodeMedia<T extends WithMedia>(row: T) {
  const { audioBlob, ...result } = row;
  if (result.imageUrl?.startsWith('blob:')) {
    // An object URL is only valid in the exporting document.
    const response = await fetch(result.imageUrl);
    if (!response.ok) throw new Error('Could not read the photo on button ' + row.id);
    const blob = await response.blob();
    result.imageUrl = 'data:' + (blob.type || 'application/octet-stream') + ';base64,' +
      toBase64(new Uint8Array(await blob.arrayBuffer()));
  }
  if (audioBlob === undefined) return result;
  // Older clients could import their own JSON-corrupted ArrayBuffer as {}.
  // Keep that known missing-audio marker readable without blocking a future
  // export or the automatic snapshot preceding a replacement.
  if (isObject(audioBlob) && !(audioBlob instanceof ArrayBuffer) && !Object.keys(audioBlob).length) {
    return { ...result, audioBlob: { encoding: 'unavailable' } };
  }
  if (!(audioBlob instanceof ArrayBuffer)) throw new Error('Could not read the recording on button ' + row.id);
  return { ...result, audioBlob: { encoding: 'base64', data: toBase64(new Uint8Array(audioBlob)), byteLength: audioBlob.byteLength } };
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function invalid(message: string): never {
  throw new Error('Invalid backup: ' + message);
}

function strings(row: Record<string, unknown>, fields: string[], optional = false) {
  for (const key of fields) {
    if (optional && row[key] === undefined) continue;
    if (typeof row[key] !== 'string') invalid('expected text in ' + key + '.');
  }
}

function records(value: unknown, key: string): Record<string, unknown>[] {
  if (!Array.isArray(value)) invalid('missing ' + key + ' list.');
  const ids = new Set<string>();
  return value.map(row => {
    if (!isObject(row) || typeof row[key] !== 'string' || !row[key].trim()) invalid('missing ' + key + '.');
    const id = row[key] as string;
    if (ids.has(id)) invalid('duplicate ' + key + ' "' + id + '".');
    ids.add(id);
    return row;
  });
}

function order(row: Record<string, unknown>) {
  if (typeof row.order !== 'number' || !Number.isFinite(row.order)) invalid('invalid position.');
}

function decodeMedia(row: Record<string, unknown>, legacy: boolean, lost: string[]) {
  const { audioBlob, ...rest } = row;
  strings(row, ['imageUrl', 'audioMime'], true);
  if (audioBlob === undefined) return rest;
  if (isObject(audioBlob) && ((legacy && !Object.keys(audioBlob).length) || (!legacy && audioBlob.encoding === 'unavailable'))) {
    lost.push(typeof row.label === 'string' ? `${row.label} (${row.id})` : String(row.id));
    delete rest.audioMime;
    return rest;
  }
  if (!isObject(audioBlob) || audioBlob.encoding !== 'base64' || typeof audioBlob.data !== 'string' ||
      !Number.isSafeInteger(audioBlob.byteLength) || Number(audioBlob.byteLength) < 0) {
    invalid('invalid recording on ' + row.id + '.');
  }
  let bytes: Uint8Array<ArrayBuffer>;
  try { bytes = fromBase64(audioBlob.data); }
  catch { return invalid('invalid recording on ' + row.id + '.'); }
  if (bytes.length !== audioBlob.byteLength) invalid('incomplete recording on ' + row.id + '.');
  return { ...rest, audioBlob: bytes.buffer };
}

// Shared links can arrive from strangers. Never let a tile contact another
// origin. Full local backups keep their existing media compatibility.
function safeSharedImage(value: string) {
  if (/^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,.+/i.test(value)) return true;
  if (!value || value !== value.trim() || /[\\\t\r\n]|^\/\/|^[a-z][a-z\d+.-]*:/i.test(value)) return false;
  try {
    const base = new URL('https://freevoice.invalid/app/');
    const url = new URL(value, base);
    return url.origin === base.origin && url.pathname.startsWith(base.pathname)
      && !/%2f|%5c/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function decodeRows(input: unknown, legacy: boolean, sharedBoard = false) {
  if (!isObject(input)) invalid('missing profile.');
  const lost: string[] = [];
  const boards = records(input.boards, 'id').map(row => {
    strings(row, ['name', 'emoji']);
    if (row.parentId !== null && typeof row.parentId !== 'string') invalid('invalid parent board.');
    order(row);
    return row as unknown as Board;
  });
  if (!boards.length) invalid('no boards found.');
  const boardIds = new Set(boards.map(board => board.id));
  const symbols = records(input.symbols, 'id').map(row => {
    strings(row, ['boardId', 'label', 'phrase', 'emoji', 'color']);
    strings(row, ['word', 'wordType', 'targetBoardId', 'highlightColor', 'sharedPictureId'], true);
    if (row.catalogId != null && typeof row.catalogId !== 'string') invalid('invalid catalog ID.');
    if (row.hidden !== undefined && typeof row.hidden !== 'boolean') invalid('invalid button visibility.');
    if (row.arasaacId !== undefined && !Number.isSafeInteger(row.arasaacId)) invalid('invalid pictogram ID.');
    if (row.emptyBefore !== undefined &&
        (!Array.isArray(row.emptyBefore) || row.emptyBefore.some(height =>
          typeof height !== 'number' || !Number.isFinite(height) || height < 0 || height > 2048))) {
      invalid('invalid empty slot height.');
    }
    if (typeof row.isCategory !== 'boolean' || (row.isCategory && !row.targetBoardId)) invalid('invalid category.');
    if (!boardIds.has(row.boardId as string)) invalid('button belongs to a missing board.');
    if (!sharedBoard && row.targetBoardId && !boardIds.has(row.targetBoardId as string)) invalid('category points to a missing board.');
    order(row);
    const media = decodeMedia(row, legacy, lost);
    if (sharedBoard && typeof media.imageUrl === 'string' && !safeSharedImage(media.imageUrl)) {
      invalid('shared image must be embedded or inside the app.');
    }
    return media as unknown as Symbol;
  });
  if (!sharedBoard && boards.some(board => board.parentId !== null && !boardIds.has(board.parentId))) {
    invalid('missing parent board.');
  }
  const settings = records(legacy ? input.settings ?? [] : input.settings, 'key').map(row => {
    strings(row, ['value']);
    return { key: row.key as string, value: row.value as string };
  });
  const symbolOverrides = records(legacy ? input.symbolOverrides ?? [] : input.symbolOverrides, 'id').map(row => {
    strings(row, ['label', 'phrase', 'emoji'], true);
    const media = decodeMedia(row, legacy, lost);
    // Copy only editable fields. A backup override cannot redirect a button to a different board.
    const allowed = ['id', 'emoji', 'label', 'phrase', 'imageUrl', 'audioBlob', 'audioMime'];
    return Object.fromEntries(Object.entries(media).filter(([key]) => allowed.includes(key))) as unknown as SymbolOverride;
  });
  const warning = lost.length
    ? `${lost.length} recording(s) had no saved audio. Re-record the affected buttons: ${lost.join(', ')}.`
    : undefined;
  return { rows: { boards, symbols, settings, symbolOverrides }, warning };
}

export const profileVersion = '3.0';

export function decodeProfile(value: unknown) {
  if (!isObject(value)) invalid('missing profile.');
  const legacy = value.version === undefined || value.version === '1.0';
  if (!legacy && value.version !== '2.0' && value.version !== profileVersion) invalid('unsupported backup version.');
  if (!legacy && value.type !== 'freevoice-profile') invalid('unexpected file type.');
  if (!legacy && !isObject(value.profile)) invalid('missing profile.');
  return decodeRows(value.profile ?? value, legacy);
}
