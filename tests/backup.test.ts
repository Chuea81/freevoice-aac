import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { beforeEach, test } from 'node:test';
import Dexie from 'dexie';
import pako from 'pako';
import { displaySymbol } from '../src/data/boardVocabulary';
import { db, seedIfNeeded, type Symbol } from '../src/db';
import { exportProfile, prepareReplacement, mergeImport, prepareBoardShare, prepareBoardImport } from '../src/utils/backup';

const boards = [
  { id: 'home', name: 'Home', emoji: 'H', parentId: null, order: 0 },
  { id: 'board-family', name: 'Family', emoji: 'F', parentId: 'home', order: 90 },
];
const category: Symbol = {
  id: 'user-link', boardId: 'home', label: 'Family', phrase: 'Family', emoji: 'F', color: '#ccddaa',
  order: 29, isCategory: true, targetBoardId: 'board-family',
};
const sample = Uint8Array.from({ length: 150_000 }, (_, i) => i % 251).buffer;
const image = 'data:image/png;base64,AQID';
const custom: Symbol = {
  id: 'user-nora', boardId: 'board-family', emoji: '', label: 'Nora', phrase: 'I want to call Nora',
  word: 'Nora', color: '#eeeeee', order: 33, isCategory: false, hidden: false,
  highlightColor: '#aabbcc', audioMime: 'audio/webm;codecs=opus', audioBlob: sample, imageUrl: image,
};
const builtin: Symbol = {
  id: 'default-shifted', catalogId: 'default-3', boardId: 'board-family', label: 'Help', phrase: 'Help',
  emoji: 'H', color: '#abcdef', order: 40, isCategory: false, imageUrl: '/app/symbols/custom/help.png',
};
const override = { id: builtin.id, label: 'My voice', phrase: 'Please help me', imageUrl: image,
  audioMime: 'audio/ogg', audioBlob: Uint8Array.from([79, 103, 103, 83]).buffer };
let downloads: Blob[] = [];
const asFile = (value: unknown) => new File([JSON.stringify(value)], 'profile.json', { type: 'application/json' });

beforeEach(async () => {
  downloads = [];
  // The real export handler downloads through an object URL. Read that same File on import.
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement() {
      return { href: '', download: '', click() {
        const file = resolveObjectURL(this.href);
        assert.ok(file);
        downloads.push(file as Blob);
      } };
    },
  } });
  db.close();
  await Dexie.delete('FreeVoiceDB');
  await db.open();
});
async function makeProfile() {
  await db.boards.bulkAdd(boards);
  await db.symbols.bulkAdd([category, custom, builtin]);
  await db.symbolOverrides.add(override);
  await db.settings.bulkAdd([{ key: 'dataVersion', value: '100' }, { key: 'touchDelay', value: '500' }]);
}

async function replaceWithVerifiedBackup(file: File) {
  const prepared = await prepareReplacement(file);
  prepared.download();
  const commit = await prepared.verify(new File([downloads.at(-1)!], prepared.name));
  assert.ok(commit);
  await commit();
  return prepared;
}

test('Replace all needs the exact safety file and refuses a stale copy after an edit', async () => {
  await makeProfile();
  const incoming = asFile({ boards: [boards[0]], symbols: [] });
  const prepared = await prepareReplacement(incoming);
  prepared.download();
  const recovery = new File([downloads[0]], prepared.name);
  assert.equal(await prepared.verify(incoming), null);
  assert.equal(await prepared.verify(new File(['{}'], recovery.name)), null);
  const altered = JSON.parse(await recovery.text());
  altered.profile.symbols.find(s => s.id === custom.id).audioBlob.data = 'AA==';
  assert.equal(await prepared.verify(asFile(altered)), null);
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  const replace = await prepared.verify(recovery);
  assert.ok(replace);
  await db.symbols.update(custom.id, { label: 'Updated in another tab' });
  await assert.rejects(replace(), /profile changed/);
  assert.equal((await db.symbols.get(custom.id))?.label, 'Updated in another tab');
  await replaceWithVerifiedBackup(incoming);
  assert.equal(await db.symbols.count(), 0);
  await replaceWithVerifiedBackup(recovery);
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  assert.deepEqual(await db.symbolOverrides.get(builtin.id), override);
});

test('export and replace preserve media bytes, MIME, overrides, URLs, catalog identity and position', async () => {
  await makeProfile();
  await exportProfile();
  const saved = await downloads[0].text();
  const wire = JSON.parse(saved);
  assert.equal(wire.version, '3.0');
  assert.equal(wire.profile.symbols.find(s => s.id === custom.id).audioBlob.byteLength, sample.byteLength);
  await db.boards.delete(boards[1].id);
  await db.symbols.clear();
  await db.symbolOverrides.clear();
  await db.symbolOverrides.put({ id: 'default-obsolete', phrase: 'Other device' });
  await replaceWithVerifiedBackup(new File([saved], 'transfer.json'));
  assert.equal(downloads.length, 2);
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  assert.deepEqual(await db.symbols.get(builtin.id), builtin);
  assert.deepEqual(await db.symbolOverrides.toArray(), [override]);
  assert.deepEqual(await db.boards.get(boards[1].id), boards[1]);
  assert.equal((await db.settings.get('touchDelay'))?.value, '500');
});

test('old wrapped and root formats recover readable records and explain missing audio', async () => {
  await makeProfile();
  const rows = { boards, symbols: [{ ...custom, audioBlob: {} }], settings: [] };
  for (const payload of [rows, { version: '1.0', profile: rows }]) {
    const result = await replaceWithVerifiedBackup(asFile(payload));
    assert.match(result.warning ?? '', /1 recording/);
    assert.match(result.warning ?? '', /Nora \(user-nora\)/);
    const restored = await db.symbols.get(custom.id);
    assert.equal(restored?.label, 'Nora');
    assert.equal(restored?.imageUrl, image);
    assert.equal(restored?.audioBlob, undefined);
    assert.equal(restored?.audioMime, undefined);
  }
});

test('malformed or incompatible backups cannot replace an existing profile', async () => {
  await makeProfile();
  await exportProfile();
  const original = JSON.parse(await downloads[0].text());
  for (const change of [
    p => { p.version = '99.0'; },
    p => { delete p.profile.preferences.voice.deviceChoices; },
    p => { p.profile.preferences.voice.deviceChoices.byLanguage = { 'en_US': 'device' }; },
    p => { p.profile.preferences.voice.deviceChoices.unresolved = {}; },
    p => { Object.assign(p, p.profile); delete p.profile; },
    p => { p.profile.symbols[0].audioBlob = { encoding: 'base64', data: 'YWJj', byteLength: 20 }; },
    p => { p.profile.symbols[0].boardId = 'missing'; },
    p => { p.profile.boards.push(p.profile.boards[0]); },
    p => { delete p.profile.symbolOverrides; },
  ]) {
    const data = structuredClone(original);
    change(data);
    await assert.rejects(prepareReplacement(asFile(data)));
  }
  assert.equal(downloads.length, 1); // rejected during preflight
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  assert.deepEqual(await db.symbolOverrides.get(builtin.id), override);
});

test('a storage error partway through replace rolls back all profile tables', async () => {
  await makeProfile();
  const stopNewBoard = (_key: unknown, board: { id: string }) => {
    if (board.id === 'board-replacement') throw new Error('simulated quota error');
  };
  db.boards.hook('creating').subscribe(stopNewBoard);
  try {
    const file = asFile({ boards: [{ ...boards[0], id: 'board-replacement' }], symbols: [] });
    await assert.rejects(replaceWithVerifiedBackup(file), /quota/);
  } finally {
    db.boards.hook('creating').unsubscribe(stopNewBoard);
  }
  assert.deepEqual(await db.boards.count(), boards.length);
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  assert.deepEqual(await db.symbolOverrides.get(builtin.id), override);
  assert.equal((await db.settings.get('touchDelay'))?.value, '500');
});

test('merge remaps a colliding parent, child and navigation tile without changing local words', async () => {
  await makeProfile();
  await exportProfile();
  const file = new File([await downloads[0].text()], 'family.json');
  await db.symbolOverrides.put({ id: builtin.id, label: 'Destination edit' });
  const result = await mergeImport(file);
  assert.equal(result.success, true, result.error);
  const boardCopies = (await db.boards.toArray()).filter(b => b.id !== 'home' && b.id !== 'board-family');
  const copiedHome = boardCopies.find(b => b.name === 'Home')!;
  const copiedFamily = boardCopies.find(b => b.name === 'Family')!;
  assert.equal(copiedFamily.parentId, copiedHome.id);
  const homeLink = (await db.symbols.where('boardId').equals('home').toArray()).find(s => s.targetBoardId === copiedHome.id);
  assert.ok(homeLink);
  const familyLink = await db.symbols.where('boardId').equals(copiedHome.id).first();
  assert.equal(familyLink?.targetBoardId, copiedFamily.id);
  const copies = await db.symbols.where('boardId').equals(copiedFamily.id).toArray();
  const incoming = copies.find(b => b.label === override.label)!;
  assert.ok(incoming.id.startsWith('user-'));
  assert.deepEqual(incoming.audioBlob, override.audioBlob);
  assert.deepEqual(copies.find(b => b.label === custom.label)?.audioBlob, sample);
  assert.equal((await db.symbolOverrides.get(builtin.id))?.label, 'Destination edit');
});

test('new and old share links import into an editable board with a reachable Home tile', async () => {
  await makeProfile();
  const share = await prepareBoardShare('board-family');
  assert.ok(share);
  assert.deepEqual(share.summary, { name: 'Family', tiles: 2, words: 2, pictures: 2, recordings: 2, hidden: 0 });
  const url = new URL(share.url);
  assert.equal(url.search, '');
  const encoded = new URLSearchParams(url.hash.slice(1)).get('board')!;
  const result = prepareBoardImport(encoded);
  assert.deepEqual(result.summary, share.summary);
  assert.throws(() => prepareBoardImport('invalid'));
  assert.equal(await db.boards.count(), 2);
  assert.equal(await db.symbols.count(), 3);
  const failOnce = () => { throw new Error('simulated storage failure'); };
  db.boards.hook('creating').subscribe(failOnce);
  try {
    await assert.rejects(result.commit(), /simulated storage failure/);
  } finally {
    db.boards.hook('creating').unsubscribe(failOnce);
  }
  assert.equal(await db.boards.count(), 2);
  await Promise.all([result.commit(), result.commit()]);
  assert.equal(await db.boards.count(), 3);
  const copiedBoard = (await db.boards.toArray()).find(b => b.id.startsWith('board-') && b.id !== 'board-family')!;
  const copies = await db.symbols.where('boardId').equals(copiedBoard.id).toArray();
  assert.deepEqual(copies.find(s => s.label === 'Nora')?.audioBlob, sample);
  assert.deepEqual(copies.find(s => s.label === 'My voice')?.audioBlob, override.audioBlob);
  assert.ok((await db.symbols.where('boardId').equals('home').toArray()).some(s => s.targetBoardId === copiedBoard.id));
  const old = pako.deflate(JSON.stringify({ type: 'freevoice-board', version: '1.0', board: boards[1], symbols: [builtin] }));
  await prepareBoardImport(Buffer.from(old).toString('base64url')).commit();
  assert.equal(await db.boards.count(), 4);
});

test('temporary photo URLs are embedded before downloading the backup', async () => {
  await makeProfile();
  const source = URL.createObjectURL(new Blob([Uint8Array.from([1, 2, 3])], { type: 'image/png' }));
  try {
    await db.symbols.update(custom.id, { imageUrl: source });
    await exportProfile();
  } finally {
    URL.revokeObjectURL(source);
  }
  const saved = JSON.parse(await downloads[0].text());
  assert.equal(saved.profile.symbols.find(row => row.id === custom.id).imageUrl, image);
});

test('picture trial keeps the catalog reference in shared copies without reinterpreting edits', async () => {
  await seedIfNeeded();
  const share = await prepareBoardShare('home');
  assert.ok(share);
  const encoded = new URLSearchParams(new URL(share.url).hash.slice(1)).get('board')!;
  await prepareBoardImport(encoded).commit();
  const copy = (await db.symbols.toArray()).find(s => s.sharedPictureId === 'default-19')!;
  assert.ok(copy.id.startsWith('user-'));
  assert.equal(displaySymbol(copy, 'en').pilot, 'help');
  assert.equal(displaySymbol(copy, 'es').label, copy.label);
  assert.equal(displaySymbol({ ...copy, phrase: 'Call Lucas' }, 'en').pilot, undefined);
  assert.equal(displaySymbol({ ...copy, imageUrl: image }, 'es').pilot, undefined);
  assert.equal(displaySymbol({ ...copy, sharedPictureId: 'default-20' }, 'es').pilot, undefined);
});

test('shared and merged boards keep tracked picture IDs independent from row IDs', async () => {
  await seedIfNeeded();
  const rows = await db.symbols.toArray();
  const tracked = rows.filter(s => displaySymbol(s, 'en').pictureId);
  assert.equal(tracked.length, 884);
  assert.equal(tracked.filter(s => displaySymbol(s, 'es').language === 'es').length, 286);
  const expected = new Map(tracked.map(s => [s.id, s]));
  const transfer = async (board: string) => {
    const link = await prepareBoardShare(board);
    assert.ok(link);
    const payload = new URLSearchParams(new URL(link.url).hash.slice(1)).get('board')!;
    await prepareBoardImport(payload).commit();
  };
  await exportProfile();
  const saved = new File([downloads[0]], 'bilingual.json');
  for (const id of new Set(tracked.map(s => s.boardId))) await transfer(id);
  const shared = (await db.symbols.toArray()).filter(s => s.sharedPictureId);
  assert.equal(shared.length, tracked.length);
  assert.deepEqual(new Set(shared.map(s => s.sharedPictureId)), new Set(expected.keys()));
  for (const tile of shared) {
    assert.ok(tile.id.startsWith('user-'));
    assert.equal(displaySymbol(tile, 'es').pictureId, tile.sharedPictureId);
    const original = expected.get(tile.sharedPictureId!)!;
    assert.equal(tile.order, original.order);
    assert.equal(tile.targetBoardId, original.targetBoardId);
    assert.equal(displaySymbol(tile, 'es').label, tile.label);
    assert.equal(displaySymbol(tile, 'es').phrase, tile.phrase);
    if (tile.isCategory) assert.ok(await db.boards.get(tile.targetBoardId!));
  }
  const merged = await mergeImport(saved);
  assert.equal(merged.success, true, merged.error);
  const copies = (await db.symbols.toArray()).filter(s => s.sharedPictureId);
  assert.equal(copies.length, 2 * tracked.length);
  for (const tile of copies) {
    assert.equal(displaySymbol(tile, 'en').pictureId, tile.sharedPictureId);
    if (tile.isCategory) assert.ok(await db.boards.get(tile.targetBoardId!));
  }
  const drink = shared.find(s => s.sharedPictureId === 'default-54')!;
  await transfer(drink.boardId);
  const drinks = () => db.symbols.filter(s => s.sharedPictureId === 'default-54').count();
  assert.equal(await drinks(), 3);
  await db.symbols.update(drink.id, { phrase: 'My own words', imageUrl: image });
  await transfer(drink.boardId);
  assert.equal(await drinks(), 3);
  const mine = await db.symbols.filter(s => s.phrase === 'My own words').toArray();
  assert.equal(mine.length, 2);
  for (const tile of mine) {
    assert.equal(tile.imageUrl, image);
    assert.equal(displaySymbol(tile, 'es').pictureId, undefined);
  }
});

test('personal artwork and text-only Water remain personal across transfer and merge', async () => {
  await seedIfNeeded();
  for (const choice of [{ emoji: '😀' }, { emoji: '' }, { emoji: '', imageUrl: image }]) {
    await db.symbolOverrides.put({ id: 'default-842', ...choice });
    const prior = new Set(await db.symbols.toCollection().primaryKeys());
    const link = await prepareBoardShare('bedtime');
    assert.ok(link);
    const payload = new URLSearchParams(new URL(link.url).hash.slice(1)).get('board')!;
    await prepareBoardImport(payload).commit();
    const water = (await db.symbols.toArray()).find(s => !prior.has(s.id) && s.label === 'Water')!;
    assert.equal(water.emoji, choice.emoji);
    assert.equal(water.imageUrl, choice.imageUrl);
    assert.equal(water.sharedPictureId, undefined);
    assert.equal(displaySymbol(water, 'en').catalogArt, undefined);
  }
  const existing = new Set(await db.symbols.toCollection().primaryKeys());
  await exportProfile();
  const result = await mergeImport(new File([downloads[0]], 'choices.json'));
  assert.equal(result.success, true);
  const copies = (await db.symbols.toArray()).filter(s => !existing.has(s.id) && s.phrase === 'I want water');
  assert.equal(copies.length, 4);
  for (const copy of copies) {
    assert.equal(displaySymbol(copy, 'en').pictureId, undefined);
    assert.equal(displaySymbol(copy, 'en').catalogArt, undefined);
  }
});

test('an older cuisine board shares corrected speech, keeps family photos and never alters an explicit phrase', async () => {
  await seedIfNeeded();
  await db.symbols.update('default-248', { phrase: 'Eat chopsticks' });
  await db.symbols.update('default-263', { phrase: 'Eat green tea' });
  await db.symbols.update('default-264', { phrase: 'Eat bubble tea' });
  await db.symbolOverrides.put({ id: 'default-263', phrase: 'Our tea', imageUrl: image });
  await db.symbolOverrides.put({ id: 'default-264', phrase: 'Eat bubble tea' });
  await exportProfile();
  const file = new File([downloads[0]], 'family.json');
  const link = await prepareBoardShare('food_eastasian');
  assert.ok(link);
  await prepareBoardImport(new URLSearchParams(new URL(link.url).hash.slice(1)).get('board')!).commit();
  const result = await mergeImport(file);
  assert.equal(result.success, true);
  const copies = (await db.symbols.toArray()).filter(s => s.id.startsWith('user-'));
  for (const [label, phrase, photo, key] of [
    ['Chopsticks', 'Chopsticks, please', undefined, 'default-248'],
    ['Green Tea', 'Our tea', image, undefined],
    ['Bubble Tea', 'Eat bubble tea', undefined, undefined],
  ]) {
    const items = copies.filter(s => s.label === label);
    assert.equal(items.length, 2);
    for (const s of items) {
      assert.equal(s.phrase, phrase);
      assert.equal(s.imageUrl, photo);
      assert.equal(s.sharedPictureId, key);
    }
  }
  assert.equal((await db.symbols.get('default-248'))?.phrase, 'Eat chopsticks');
});

test('shared boards reject external images before preview or import in both wire versions', async () => {
  await makeProfile();
  const before = await db.symbols.count();
  for (const version of ['1.0', '2.0']) {
    const prepare = (imageUrl: string) => prepareBoardImport(Buffer.from(pako.deflate(JSON.stringify({
      type: 'freevoice-board', version, board: boards[1], symbols: [{ ...builtin, imageUrl }],
    }))).toString('base64url'));
    for (const src of ['https://outside.example/t', '//outside.example/t', '\\\\outside.example\\t',
      'h\ttPs://outside.example/t', 'data:text/plain,not-an-image', 'blob:other', 'file:///tmp/image.png',
      'javascript:noop', '/other/x', '../x', '/app/%2e%2e/outside', ' /app/img.png']) {
      assert.throws(() => prepare(src), /shared image/);
    }
    for (const src of [image, '/app/symbols/photo.png', 'symbols/image.webp', './symbols/image.webp']) {
      const summary = prepare(src).summary;
      assert.equal(summary.tiles, 1);
      // Only embedded photos count toward the private content warning.
      assert.equal(summary.pictures, src === image ? 1 : 0);
    }
  }
  assert.equal(await db.symbols.count(), before);
});

test('Replace all reports only a changed, newly enabled or removed Settings PIN', async () => {
  await makeProfile();
  const pin = (value: string, enabled = true) => [
    { key: 'parentPin', value }, { key: 'parentPinEnabled', value: String(enabled) },
  ];
  const warning = async (settings: ReturnType<typeof pin>) =>
    (await prepareReplacement(asFile({ boards: [boards[0]], symbols: [], settings }))).pinNotice;
  assert.equal(await warning([]), null);
  assert.equal(await warning(pin('new')), 'usePin');
  await db.settings.bulkPut(pin('old'));
  assert.equal(await warning(pin('old')), null);
  assert.equal(await warning(pin('new')), 'usePin');
  assert.equal(await warning(pin('old', false)), 'removePin');
  assert.equal(await warning([]), 'removePin');
  assert.equal((await db.settings.get('parentPin'))?.value, 'old');
});

test('version 2 full profiles with one device voice still pass replacement and merge', async () => {
  await makeProfile();
  await exportProfile();
  const prior = JSON.parse(await downloads[0].text());
  prior.version = '2.0';
  prior.profile.preferences.voice = { webSpeechVoiceURI: 'one:legacy' };
  const file = asFile(prior);
  await replaceWithVerifiedBackup(file);
  assert.deepEqual(await db.symbols.get(custom.id), custom);
  assert.equal((await mergeImport(file)).success, true);
});

test('Conversation startup and private phrases round-trip through full profiles but stay out of shared boards', async () => {
  await makeProfile();
  const settings = [{ key: 'startConversation', value: 'true' }, { key: 'conversation:es:123', value: 'Quiero cambiar mi cita.' }];
  await db.settings.bulkPut(settings);
  const link = await prepareBoardShare('board-family');
  assert.ok(link);
  const encoded = new URLSearchParams(new URL(link.url).hash.slice(1)).get('board')!;
  const shared = pako.inflate(Buffer.from(encoded, 'base64url'), { to: 'string' });
  assert.ok(!shared.includes(settings[1].value));
  assert.ok(!shared.includes(settings[0].key));
  await exportProfile();
  const file = new File([downloads[0]], 'full.json');
  const keys = settings.map(s => s.key);
  await db.settings.bulkDelete(keys);
  await replaceWithVerifiedBackup(file);
  assert.deepEqual(await db.settings.bulkGet(keys), settings);
});

test('full backup restores board speech overrides and a soft palette together', async () => {
  await makeProfile();
  const modes = JSON.stringify([['', 'words'], [boards[1].id, 'standalone']]);
  await db.settings.bulkPut([{ key: 'boardSpeech', value: modes }, { key: 'boardPalette', value: 'sage' }]);
  await exportProfile();
  const file = new File([downloads[0]], 'my-boards.json');
  await db.settings.bulkDelete(['boardSpeech', 'boardPalette']);
  await replaceWithVerifiedBackup(file);
  assert.equal((await db.settings.get('boardSpeech'))?.value, modes);
  assert.equal((await db.settings.get('boardPalette'))?.value, 'sage');
  assert.deepEqual(await db.symbols.get(custom.id), custom);
});
