import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { applyOverride, applyOverrides, useSymbolOverridesStore } from '../src/store/symbolOverridesStore';
import { useBoardStore } from '../src/store/boardStore';
import Dexie from 'dexie';
import { getDefaultBoards, getDefaultSymbols } from '../src/data/defaultBoards';
import { db, seedIfNeeded, type Symbol } from '../src/db';

const catalog = getDefaultSymbols();
const food = catalog.find(symbol => symbol.boardId === 'home' && symbol.label === 'Food')!;
const help = catalog.find(symbol => symbol.boardId === 'home' && symbol.label === 'Help')!;
const family = { id: 'board-family', name: 'Family', emoji: 'F', parentId: 'home', order: 70 };
const photo = 'data:image/png;base64,AQID';
const recording = Uint8Array.from([82, 73, 70, 70]).buffer;
const relative: Symbol = {
  id: 'user-relative', boardId: family.id, label: 'Nora', phrase: 'Call Nora',
  emoji: 'N', color: '#abcdab', order: 5, isCategory: false, imageUrl: photo,
  audioBlob: recording, audioMime: 'audio/wav',
};

beforeEach(async () => {
  db.close();
  await Dexie.delete('FreeVoiceDB');
  // Explicit open also re-enables the singleton after close().
  await db.open();
});

test('fresh concurrent launches seed the complete catalog once with released IDs and source order', async () => {
  await Promise.all([seedIfNeeded(), seedIfNeeded()]);
  assert.equal(new Set(catalog.map(s => s.id)).size, catalog.length);
  assert.equal(await db.boards.count(), getDefaultBoards().length);
  assert.equal(await db.symbols.count(), catalog.length);
  assert.equal(food.id, 'default-0');
  assert.equal(help.id, 'default-19');
  assert.deepEqual(await db.symbols.get(food.id), food);
  assert.deepEqual(await db.symbols.where('boardId').equals('home').sortBy('order'),
    catalog.filter(symbol => symbol.boardId === 'home'));
});

test('an old profile keeps its board, recordings, moved words, hidden state, layout and overrides', async () => {
  const home = { ...getDefaultBoards()[0], name: 'My board', order: 28 };
  const editedFood = { ...food, order: 6, hidden: true, highlightColor: '#eeaadd' };
  const movedHelp = { ...help, boardId: family.id, order: 9 };
  const familyTile = { ...food, id: 'user-family-tile', targetBoardId: family.id, order: 22 };
  const override = { id: help.id, label: 'Get my attention', imageUrl: photo, audioBlob: recording };
  await db.boards.bulkPut([home, family]);
  await db.symbols.bulkPut([editedFood, movedHelp, familyTile, relative]);
  await db.symbolOverrides.put(override);
  await db.settings.bulkPut([{ key: 'dataVersion', value: '99' }, { key: 'touchDelay', value: '750' }]);

  await seedIfNeeded();
  assert.deepEqual(await db.boards.get('home'), home);
  assert.deepEqual(await db.boards.get(family.id), family);
  assert.deepEqual(await db.symbols.get(relative.id), relative);
  assert.deepEqual(await db.symbols.get(food.id), editedFood);
  assert.deepEqual(await db.symbols.get(help.id), movedHelp);
  assert.deepEqual(await db.symbols.get(familyTile.id), familyTile);
  assert.deepEqual(await db.symbolOverrides.get(help.id), override);
  assert.equal((await db.settings.get('touchDelay'))?.value, '750');
  const visibleHome = await db.symbols.where('boardId').equals('home').sortBy('order');
  assert.deepEqual(visibleHome.slice(0, 2), [editedFood, familyTile]);
  assert.equal(visibleHome.some(symbol => symbol.label === 'Help'), false);
  assert.equal(visibleHome[2].order, 23);
  // This is the released v100 client's actual guard against clearing all tables.
  assert.equal(Number((await db.settings.get('dataVersion'))?.value), 100);
  assert.ok(await db.boards.count() > 0);
  db.close();
  await db.open();
  await seedIfNeeded();
  assert.deepEqual(await db.symbols.where('boardId').equals('home').sortBy('order'), visibleHome);
  assert.deepEqual(await db.symbolOverrides.get(help.id), override);
});

test('a shifted historic ordinal never applies a personal recording to the next concept', async () => {
  // Before the extra Bottom tile was removed, Bottom Hurts was at today's
  // Private Parts ordinal. Old IDs must still refer to the speaker's original intent.
  const hurts = catalog.find(symbol => symbol.label === 'Bottom Hurts')!;
  const privateParts = catalog.find(symbol => symbol.id === 'default-747')!;
  assert.equal(privateParts.label, 'Private Parts');
  const shifted = { ...hurts, id: privateParts.id };
  await db.symbols.put(shifted);
  const override = { id: shifted.id, label: 'My painful spot', audioBlob: recording };
  await db.symbolOverrides.put(override);
  await db.settings.put({ key: 'dataVersion', value: '9' });
  await seedIfNeeded();

  assert.deepEqual(await db.symbols.get(shifted.id), { ...shifted, catalogId: hurts.id });
  assert.deepEqual(await db.symbolOverrides.get(shifted.id), override);
  const body = await db.symbols.where('boardId').equals(shifted.boardId).toArray();
  assert.equal(body.filter(symbol => symbol.label === hurts.label).length, 1);
  const added = body.find(symbol => symbol.label === privateParts.label)!;
  assert.notEqual(added.id, shifted.id);
  assert.equal(added.catalogId, privateParts.id);
  assert.equal(await db.symbolOverrides.get(added.id), undefined);
  const count = await db.symbols.count();
  await db.settings.delete('catalogRevision');
  await seedIfNeeded();
  assert.equal(await db.symbols.count(), count);
});

test('updating directly from the original database schema retains existing photos and layout', async () => {
  db.close();
  await Dexie.delete('FreeVoiceDB');
  const original = new Dexie('FreeVoiceDB');
  original.version(1).stores({
    boards: 'id, parentId, order', symbols: 'id, boardId, order, [boardId+order]',
    settings: 'key', symbolCache: 'keyword, cachedAt',
  });
  const earlyWord = { ...help, imageUrl: photo, order: 50 };
  const cachedFood = { ...food, imageUrl: 'https://static.arasaac.org/pictograms/1/1_500.png' };
  await original.table('boards').add(family);
  await original.table('symbols').bulkAdd([earlyWord, relative, cachedFood]);
  await original.table('symbolCache').add({ keyword: 'food', imageUrl: cachedFood.imageUrl, cachedAt: 1 });
  original.close();
  await db.open();
  await seedIfNeeded();
  assert.deepEqual(await db.symbols.get(earlyWord.id), earlyWord);
  assert.deepEqual(await db.symbols.get(relative.id), relative);
  assert.deepEqual(await db.symbols.get(food.id), food);
  assert.equal(await db.symbolCache.count(), 0);
});

test('a client opening a newer catalog revision leaves the profile untouched', async () => {
  await db.boards.put(family);
  await db.symbols.put(relative);
  await db.settings.bulkPut([{ key: 'dataVersion', value: '100' }, { key: 'catalogRevision', value: '200' }]);
  await seedIfNeeded();
  assert.deepEqual(await db.symbols.toArray(), [relative]);
  assert.deepEqual(await db.boards.toArray(), [family]);
  assert.equal((await db.settings.get('catalogRevision'))?.value, '200');
});

test('a failed seed rolls everything back and a retry succeeds', async () => {
  await db.boards.put(family);
  await db.symbols.put(relative);
  await db.settings.put({ key: 'dataVersion', value: '99' });
  const failMarker = (key: unknown) => {
    if (key === 'catalogRevision') throw new Error('simulated storage failure');
  };
  db.settings.hook('creating').subscribe(failMarker);
  try {
    await assert.rejects(seedIfNeeded(), /simulated storage failure/);
  } finally {
    db.settings.hook('creating').unsubscribe(failMarker);
  }
  assert.deepEqual(await db.boards.toArray(), [family]);
  assert.deepEqual(await db.symbols.toArray(), [relative]);
  assert.equal((await db.settings.get('dataVersion'))?.value, '99');
  assert.equal(await db.settings.get('catalogRevision'), undefined);
  await seedIfNeeded();
  assert.equal(await db.symbols.count(), catalog.length + 1);
});

test('board creation and Home recovery are atomic, idempotent and append after gaps', async () => {
  await seedIfNeeded();
  const store = useBoardStore.getState();
  const before = await db.boards.count();
  const failLink = () => { throw new Error('simulated link failure'); };
  db.symbols.hook('creating', failLink);
  try {
    await assert.rejects(store.createBoard('School bus', 'B', null), /simulated link failure/);
  } finally {
    db.symbols.hook('creating').unsubscribe(failLink);
  }
  assert.equal(await db.boards.count(), before);
  await db.boards.add({ ...family, parentId: null });
  await db.symbols.bulkAdd([relative, { ...help, id: 'user-end', order: 75 }]);
  await Promise.all([store.restoreBoard(family.id), store.restoreBoard(family.id)]);
  const links = await db.symbols.filter(s => s.targetBoardId === family.id).toArray();
  assert.equal(links.length, 1);
  assert.equal(links[0].order, 76);
  assert.equal((await db.boards.get(family.id))?.parentId, 'home');
  assert.deepEqual(await db.symbols.get(relative.id), relative);
  const neighbor = { ...relative, id: 'user-neighbor', order: 9 };
  await db.symbols.add(neighbor);
  await assert.rejects(store.moveSymbolToBoard(relative.id, 'missing'));
  await assert.rejects(store.moveSymbolToBoard(help.id, family.id));
  await store.moveSymbolToBoard(relative.id, 'home');
  assert.deepEqual(await db.symbols.get(relative.id), { ...relative, boardId: 'home', order: 77 });
  assert.deepEqual(await db.symbols.get(neighbor.id), { ...neighbor, emptyBefore: [0] });
  await store.toggleSymbolHidden(help.id);
  assert.equal((await db.symbols.get(help.id))?.hidden, true);
  await store.toggleSymbolHidden(help.id);
  assert.deepEqual(await db.symbols.get(help.id), { ...help, hidden: false });
});

test('explicit sort moves captions while preserving links, media, hidden slots and gaps', async () => {
  await seedIfNeeded();
  const board = useBoardStore.getState();
  await db.symbols.update(food.id, { hidden: true });
  await db.symbols.update(help.id, { emptyBefore: [123] });
  const edit = { id: help.id, label: 'ZZ basket', phrase: 'Test', imageUrl: photo, audioBlob: recording };
  await db.symbolOverrides.add(edit);
  await board.seedDatabase();
  const readRows = () => db.symbols.where('boardId').equals('home').sortBy('order');
  const before = await readRows();
  await board.sortBoardAlphabetically('home', 'es');
  const after = await readRows();
  assert.equal(after.at(-1)?.id, help.id);
  assert.equal(after[0].id, food.id);
  assert.deepEqual(after.map(s => s.emptyBefore), before.map(s => s.emptyBefore));
  for (const row of before) {
    const sorted = after.find(s => s.id === row.id)!;
    assert.deepEqual({ ...sorted, order: row.order, emptyBefore: row.emptyBefore },
      { ...row, emptyBefore: row.emptyBefore });
  }
  assert.deepEqual(await db.symbolOverrides.get(help.id), edit);
});

test('only the eight untouched legacy meal phrases are corrected without changing a stored profile', async () => {
  await seedIfNeeded();
  const corrections = new Map([
    [209, 'Drink horchata'], [210, 'Drink agua fresca'], [248, 'Chopsticks, please'],
    [263, 'Drink green tea'], [264, 'Drink bubble tea'], [289, 'Drink chai tea'],
    [290, 'Drink lassi'], [310, 'Drink mint tea'],
  ]);
  const old: Symbol[] = [];
  for (const [id, phrase] of corrections) {
    const today = catalog.find(s => s.id === 'default-' + id)!;
    assert.equal(today.phrase, phrase);
    const before = { ...today, phrase: 'Eat ' + today.label.toLowerCase(), order: 78, hidden: true };
    old.push(before);
    const alias = { ...before, id: 'default-old-' + id, catalogId: today.id };
    assert.deepEqual(applyOverride(alias), { ...alias, phrase });
    for (const edit of [{ id: 'user-1' }, { catalogId: null }, { boardId: 'other' }, { label: 'Chai' },
      { phrase: 'Our favorite' }, { word: 'Cup' }, { audioBlob: recording }, { imageUrl: photo }, { emoji: '🌟' }]) {
      const changed = { ...before, ...edit };
      assert.deepEqual(applyOverride(changed), changed);
    }
  }
  await db.symbols.bulkPut(old);
  await seedIfNeeded();
  const saved = await db.symbols.bulkGet(old.map(s => s.id)) as Symbol[];
  assert.deepEqual(saved, old);
  assert.deepEqual(applyOverrides(saved).map(s => s.phrase), [...corrections.values()]);
  const store = useSymbolOverridesStore.getState();
  const chopsticks = old[2];
  await store.setOverride(chopsticks.id, { phrase: chopsticks.phrase });
  assert.equal(applyOverride(chopsticks).phrase, 'Eat chopsticks');
  await store.setOverride(chopsticks.id, { phrase: 'My chopsticks', imageUrl: photo, audioBlob: recording });
  const mine = applyOverride(chopsticks);
  assert.equal(mine.phrase, 'My chopsticks');
  assert.equal(mine.imageUrl, photo);
  assert.deepEqual(mine.audioBlob, recording);
  await store.deleteOverride(chopsticks.id);
  assert.equal(applyOverride(chopsticks).phrase, 'Chopsticks, please');
  assert.deepEqual(await db.symbols.get(chopsticks.id), chopsticks);
});

test('the live catalog upgrades with one Colors & Shapes link after personal Home tiles', async () => {
  const previous = getDefaultSymbols().filter(s => s.id !== 'default-1222');
  const personal = { ...relative, boardId: 'home', order: 30, emptyBefore: [75] };
  const blue = previous.find(s => s.id === 'default-1002')!;
  blue.hidden = true;
  const override = { id: 'default-998', label: 'My red', audioBlob: recording };
  await db.boards.bulkAdd(getDefaultBoards());
  await db.symbols.bulkAdd([...previous, personal]);
  await db.symbolOverrides.put(override);
  await db.settings.bulkPut([{ key: 'dataVersion', value: '100' }, { key: 'catalogRevision', value: '1' }]);
  await Promise.all([seedIfNeeded(), seedIfNeeded()]);
  const home = await db.symbols.where('boardId').equals('home').sortBy('order');
  assert.deepEqual(home.slice(0, -1), [...previous.filter(s => s.boardId === 'home'), personal]);
  assert.equal(home.at(-1)?.order, 31);
  assert.equal(home.at(-1)?.targetBoardId, 'colors');
  assert.deepEqual(await db.symbols.get(blue.id), blue);
  assert.deepEqual(await db.symbolOverrides.get(override.id), override);
  assert.equal(await db.symbols.count(), catalog.length + 1);
  assert.equal((await db.settings.get('dataVersion'))?.value, '100');
  assert.equal((await db.settings.get('catalogRevision'))?.value, '2');
});
