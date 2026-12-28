import sharp from 'sharp';
import { draftPicture, pilotPictures, pilotKeys, packVersion, suggestionPicture } from '../src/data/pilotPictures';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getDefaultSymbols } from '../src/data/defaultBoards';
import { modeFor, readBoardSpeech, speechTile } from '../src/data/boardSpeech';
import { displaySymbol, educationBoards, foodBoards, healthPictures, matchesWord, rankedMatches, boardLabel } from '../src/data/boardVocabulary';
import { spanishVocabulary, spanishPredictions } from '../src/data/spanishVocabulary';
import { getPredictions } from '../src/data/wordPredictions';

const catalog = getDefaultSymbols();
const symbol = (id: number) => catalog.find(row => row.id === 'default-' + id)!;

test('all published Spanish pilot boards are covered by stable IDs and retain their layout', () => {
  const boards = ['home', 'quickfires', 'corewords', 'repairs', 'feelings', 'food', 'drinks',
    'social', 'body', 'hygiene', 'medical', 'body_parts', 'body_health'];
  const pilot = catalog.filter(row => boards.includes(row.boardId));
  assert.equal(pilot.length, 286);
  assert.deepEqual(new Set(Object.keys(spanishVocabulary).map(n => 'default-' + n)), new Set(pilot.map(s => s.id)));
  for (const original of catalog) {
    const localized = displaySymbol(original, 'es-MX');
    assert.equal(localized.language, boards.includes(original.boardId) ? 'es' : 'en', original.id);
    assert.ok(localized.label && localized.phrase);
    assert.equal(localized.id, original.id);
    assert.equal(localized.order, original.order);
    assert.equal(localized.targetBoardId, original.targetBoardId);
    assert.equal(localized.emoji, original.emoji);
    assert.equal(displaySymbol(original, 'en').phrase, original.phrase);
  }
});

test('catalog aliases translate correctly and personal words, hidden words and recordings stay personal', () => {
  const help = symbol(19);
  const shifted = { ...help, id: 'default-123', catalogId: help.id };
  const spanish = displaySymbol(shifted, 'es');
  assert.equal(spanish.label, 'Ayuda');
  assert.equal(spanish.word, 'Ayuda');
  assert.equal(spanish.phrase, 'Necesito ayuda');
  assert.equal(shifted.phrase, 'I need help');
  assert.ok(matchesWord(shifted, 'necesito', 'es'));
  assert.ok(matchesWord(shifted, 'help', 'es'));
  assert.ok(!matchesWord({ ...shifted, hidden: true }, 'ayuda', 'es'));
  for (const change of [
    { id: 'user-home' }, { catalogId: null }, { label: 'My signal' }, { phrase: 'Find Nora' },
    { word: 'Support' }, { audioBlob: new ArrayBuffer(8) }, { imageUrl: 'data:image/png;base64,AQID' },
  ]) {
    const saved = { ...help, ...change };
    assert.deepEqual(displaySymbol(saved, 'es', true), { ...saved, language: 'es' });
  }
});

test('Spanish predictions follow a chosen word and handle arbitrary typed words', () => {
  assert.ok(spanishPredictions(null).includes('Necesito'));
  assert.ok(spanishPredictions('Necesito').includes('ayuda'));
  for (const predict of [spanishPredictions, getPredictions]) {
    assert.ok(Array.isArray(predict('constructor')));
    assert.ok(Array.isArray(predict('__proto__')));
  }
});

test('picture pilot uses local artwork and respects personal images, edits and unchanged positions', async () => {
  for (const [id, picture] of Object.entries(healthPictures)) {
    const original = symbol(Number(id));
    assert.ok(['body', 'body_health', 'medical'].includes(original.boardId));
    assert.equal(displaySymbol(original, 'en').picture, undefined);
    const alternate = displaySymbol(original, 'en', true);
    assert.equal(alternate.picture, picture);
    assert.equal(alternate.phrase, original.phrase);
    assert.equal(alternate.order, original.order);
    assert.equal(displaySymbol({ ...original, imageUrl: 'data:image/png;base64,AQID' }, 'es', true).picture, undefined);
    const svg = await readFile(new URL('../public/symbols/health/' + picture + '.svg', import.meta.url), 'utf8');
    assert.doesNotMatch(svg, /href=|<script/);
  }
});

test('exact displayed words outrank partial matches before the result limit and ignore hidden entries', () => {
  for (const term of ['I', 'In', 'On', 'No', 'Ayuda']) {
    const language = term === 'Ayuda' ? 'es-MX' : 'en-US';
    const matches = rankedMatches(catalog, ' ' + term.toLowerCase() + ' ', language);
    assert.ok(matches.length && matches.length <= 50);
    assert.equal(displaySymbol(matches[0], language).label.toLowerCase(), term.toLowerCase());
    const hidden = { ...matches[0], hidden: true };
    assert.equal(rankedMatches([hidden], term, language).length, 0);
  }
  assert.equal(boardLabel('body_health', 'Health', 'es'), 'Salud');
  assert.equal(boardLabel('board-family', 'Family', 'es'), 'Family');
  assert.equal(boardLabel('body_health', 'Grandma', 'es'), 'Grandma');
});

test('picture trial uses only 24 exact catalog slots, preserving personal choices and language', async () => {
  const ids = [14, 15, 18, 19, 20, 21, 23, 24, 27, 30, 34, 36, 37, 46, 47, 64, 77, 88, 118, 680, 711, 716, 750, 755];
  assert.deepEqual(Object.keys(pilotPictures).map(Number), ids);
  assert.equal(pilotKeys.length, 23);
  assert.equal(pilotPictures[19], pilotPictures[24]);
  for (const [id, key] of Object.entries(pilotPictures)) {
    const tile = symbol(Number(id));
    assert.equal(displaySymbol(tile, 'en').pilot, key);
    assert.equal(displaySymbol(tile, 'es-MX', true).pilot, key);
    assert.equal(displaySymbol({ ...tile, id: 'default-old', catalogId: tile.id }, 'es').pilot, key);
    for (const edit of [{ catalogId: null }, { label: 'Mine' }, { emoji: 'X' }, { imageUrl: 'mine.png' },
      { audioBlob: new ArrayBuffer(10) }, { phrase: 'My words' }, { id: 'user-1' }]) {
      assert.equal(displaySymbol({ ...tile, ...edit }, 'en').pilot, undefined);
    }
  }
  assert.equal(suggestionPicture('Cold', false), undefined);
  assert.equal(suggestionPicture('No', true), undefined);
  assert.equal(suggestionPicture('Ayuda', true), 'help');
  const images = new Set<string>();
  for (const key of pilotKeys) {
    const data = await readFile('public/symbols/' + packVersion + '/' + key + '.webp');
    const { info, data: pixels } = await sharp(data).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [256, 256]);
    images.add(pixels.toString('base64'));
  }
  assert.equal(images.size, 23);
});

test('each tracked slot keeps its own picture ID through language, order and historical aliases', () => {
  const ids = new Set(Object.keys(spanishVocabulary).map(n => 'default-' + n));
  assert.equal(ids.size, 286);
  const education = catalog.filter(s => educationBoards.has(s.boardId));
  assert.equal(education.length, 340);
  const meals = catalog.filter(s => foodBoards.has(s.boardId));
  assert.equal(meals.length, 258);
  for (const s of [...education, ...meals]) {
    ids.add(s.id);
    assert.equal(displaySymbol(s, 'es').language, 'en');
    assert.equal(displaySymbol(s, 'es').pilot, undefined);
  }
  for (const tile of catalog) {
    const expected = ids.has(tile.id) ? tile.id : undefined;
    for (const language of ['en', 'es-MX']) {
      assert.equal(displaySymbol(tile, language).pictureId, expected, tile.id);
      const alias = { ...tile, id: 'default-old', catalogId: tile.id, order: 999, hidden: true };
      assert.equal(displaySymbol(alias, language).pictureId, expected);
    }
  }
  assert.equal(ids.size, 884);
  assert.equal(draftPicture({ pictureId: 'default-19', pilot: 'stop' }), 'help');
  assert.equal(draftPicture({ pictureId: 'default-54', pilot: 'help' }), undefined);
  assert.equal(draftPicture({ pilot: 'wait' }), 'wait');
  const food = symbol(0);
  assert.equal(displaySymbol({ ...food, targetBoardId: 'medical' }, 'es').pictureId, undefined);
  const drink = symbol(54);
  const injected = { ...drink, id: 'user-drink', pictureId: drink.id, pilot: 'help' };
  assert.equal(displaySymbol(injected, 'en').pictureId, undefined);
  for (const edit of [{ label: 'My drink' }, { phrase: 'Pass it' }, { emoji: 'X' }, { word: 'soda' },
    { imageUrl: 'mine.png' }, { audioBlob: new ArrayBuffer(2) }, { catalogId: null }]) {
    assert.equal(displaySymbol({ ...drink, ...edit }, 'es').pictureId, undefined);
  }
  assert.equal(displaySymbol(drink, 'es').pilot, undefined);
  assert.equal(displaySymbol(symbol(19), 'es').pilot, displaySymbol(symbol(24), 'en').pilot);
  assert.notEqual(displaySymbol(symbol(19), 'es').pictureId, displaySymbol(symbol(24), 'en').pictureId);
});

test('food search accepts accent, separator and ampersand variants without changing labels, exact priority or hidden choices', () => {
  for (const [query, id] of [['phở', 256], ['crêpe', 350], ['black eyed peas', 223], ['mac & cheese', 179],
    ['PB and J', 172], ['red beans and rice', 231], ['tres   leches', 213]] as const) {
    const item = symbol(id);
    const results = rankedMatches(catalog, query, 'es');
    assert.ok(results.some(s => s.id === item.id), query);
    assert.equal(matchesWord({ ...item, hidden: true }, query, 'en'), false);
    assert.equal(displaySymbol(item, 'es').label, item.label);
  }
  const mine = { ...symbol(256), id: 'user-soup', label: 'Phở', phrase: 'My family recipe' };
  assert.equal(rankedMatches([symbol(256), mine], 'phở', 'en')[0].id, mine.id);
  assert.equal(rankedMatches([mine, symbol(256)], 'pho', 'en')[0].id, 'default-256');
  assert.deepEqual(rankedMatches([mine], '---', 'en'), []);
  assert.deepEqual(rankedMatches([mine], 'recipe', 'en'), [mine]);
  assert.deepEqual(rankedMatches(catalog, 'mac & cheese', 'en').map(r => r.id), ['default-179', 'default-222']);
});

test('Colors & Shapes opens from either half of the name without changing word matches', () => {
  const link = symbol(1222);
  assert.equal(link.targetBoardId, 'colors');
  assert.equal(link.isCategory, true);
  assert.equal(boardLabel('colors', 'Colors & Shapes', 'es-MX'), 'Colores y formas');
  for (const language of ['en', 'es-MX']) {
    for (const query of ['colors', 'colour', 'COLOURS', 'shapes', 'shape', 'colors & shapes',
        'colors and shapes', 'Colours and Shapes', 'colores', 'formas', 'Colores y formas']) {
      assert.equal(rankedMatches(catalog, query, language)[0]?.id, link.id, query);
      assert.equal(matchesWord({ ...link, hidden: true }, query, language), false);
    }
    const color = rankedMatches(catalog, 'color', language);
    assert.ok(color.some(s => s.id === link.id));
    assert.ok(color.some(s => s.phrase === 'I want to color'));
    for (const n of [998, 1002, 1009, 1011]) {
      assert.equal(rankedMatches(catalog, symbol(n).label, language)[0]?.id, symbol(n).id);
    }
  }
  assert.equal(matchesWord({ ...link, label: 'My palette' }, 'colours', 'en'), false);
  assert.equal(matchesWord({ ...link, targetBoardId: 'board-copy' }, 'colours', 'en'), false);
});

test('board speech modes resolve on the source board without changing a caption, voice clip or navigation target', () => {
  const choices = readBoardSpeech(JSON.stringify([['', 'words'], ['body', 'phrases'], ['medical', 'standalone']]));
  assert.equal(modeFor(choices, 'quickfires'), 'standalone');
  for (const language of ['en', 'es']) {
    for (const row of catalog) {
      const from = displaySymbol(row, language);
      const tile = speechTile(row, language, choices);
      assert.equal(tile.pictureId, from.pictureId);
      assert.equal(tile.id, from.id);
      if (tile.isCategory) {
        assert.equal(tile.label, from.label);
        assert.equal(tile.targetBoardId, from.targetBoardId);
        assert.equal(tile.standalone, false);
      } else {
        const mode = modeFor(choices, row.boardId);
        assert.equal(tile.label, mode === 'words' ? from.word || from.label : from.phrase);
        assert.equal(tile.label, tile.word);
        assert.equal(tile.label, tile.phrase);
        assert.equal(tile.standalone, mode === 'standalone');
      }
    }
  }
  for (const raw of [undefined, 'null', 'oops', '[["body","bogus"]]']) {
    const tile = speechTile(symbol(678), 'en', readBoardSpeech(raw));
    assert.equal(tile.label, 'Sleepy');
    assert.equal(tile.phrase, 'I am sleepy');
  }
  const personal = { ...symbol(681), boardId: 'board-a', label: 'Soap', phrase: 'Please bring my soap' };
  const clip = new ArrayBuffer(20);
  const recorded = speechTile({ ...personal, audioBlob: clip }, 'en', choices);
  assert.equal(recorded.audioBlob, clip);
  assert.equal(recorded.label, personal.phrase);
  assert.equal(speechTile(personal, 'en', choices).label, 'Soap');
  assert.equal(personal.phrase, 'Please bring my soap');
});
