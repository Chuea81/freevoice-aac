// Build the silent guide entirely from project data, outside the installed app.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { worksheet } from '../review-worksheet.mjs';
import { getDefaultBoards, getDefaultSymbols } from '../../src/data/defaultBoards.ts';
import { currentMealSpeech, displaySymbol, educationBoards, foodBoards, localCatalogArt } from '../../src/data/boardVocabulary.ts';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const embed = (path, type) => 'data:image/' + type + ';base64,' + readFileSync(new URL(path, root)).toString('base64');

export function partnerCatalog(food = false) {
  const group = food ? foodBoards : educationBoards;
  const inventory = worksheet(read('docs/aac-review/symbol-inventory.csv'), 'catalog_id');
  const boards = new Map(getDefaultBoards().map(b => [b.id, b]));
  const catalog = getDefaultSymbols();
  const entries = catalog.filter(s => group.has(s.boardId));
  const planned = [...inventory.values()].filter(row => row.sprint === (food ? '14' : '13'));
  assert.equal(planned.length, food ? 258 : 340);
  assert.deepEqual(new Set(entries.map(s => s.id)), new Set(planned.map(r => r.catalog_id)));
  assert.equal(new Set(entries.map(s => s.boardId)).size, food ? 15 : 19);

  // Several boards have no default link or tab. Search reaches the message.
  function route(boardId) {
    const path = [];
    while (boardId !== 'home') {
      const board = boards.get(boardId);
      if (!board.parentId) return 'Search · ' + board.name;
      const link = catalog.find(s => s.boardId === board.parentId && s.targetBoardId === board.id && s.isCategory);
      assert.ok(link, boardId);
      path.unshift(link.label);
      boardId = board.parentId;
    }
    return ['Home', ...path].join(' → ');
  }

  const rows = entries.map(s => {
    const { id, boardId, order, emoji, isCategory, targetBoardId, label, phrase } = s;
    const expected = inventory.get(id);
    // The inventory is a record of the original speech, before eight
    // approved corrections. Apply exactly the same adapter as older installs.
    const approved = currentMealSpeech({ ...s, phrase: expected.phrase_en });
    const slot = displaySymbol(s, 'en');
    assert.equal(slot.pictureId, id);
    assert.equal(slot.pilot, undefined);
    const same = entries.filter(other => other.boardId === boardId && other.emoji === emoji &&
      other.label !== label).map(other => other.id);
    const local = localCatalogArt(slot.pictureId)?.replace(/^\/app\//, '/');
    assert.deepEqual([boardId, String(order), isCategory ? 'category' : 'message', targetBoardId ?? '',
      label, phrase, emoji, same.join(' '), local ?? ''], [expected.board_id, expected.slot_zero_based,
      expected.kind, expected.destination, expected.label_en, approved.phrase, expected.source_emoji,
      expected.same_board_emoji_check, expected.existing_custom_art], id);
    const board = boards.get(boardId).name;
    const entry = { id, boardId, board, path: route(boardId), position: order + 1, label, emoji, same };
    if (food) {
      entry.names = entries.filter(other => other.id !== id && other.label === label).map(other => other.id);
    }
    if (local) entry.art = embed('public' + local, 'webp');
    if (isCategory) return { ...entry, destination: boards.get(targetBoardId).name, targetBoardId };
    return { ...entry, phrase, word: s.word?.trim() || label };
  });
  assert.equal(rows.filter(r => r.destination).length, food ? 0 : 6);
  assert.equal(rows.filter(r => r.same.length).length, food ? 98 : 67);
  return rows;
}

export function buildPartnerGuide(rows = partnerCatalog()) {
  const food = foodBoards.has(rows[0].boardId);
  const dir = 'scripts/partner-review/';
  const data = { rows, food, lessons: JSON.parse(read(dir + (food ? 'food-examples.json' : 'examples.json'))) };
  for (const lesson of data.lessons) {
    for (const num of lesson.pair) assert.ok(rows.some(r => r.id === 'default-' + num), lesson.title);
  }
  return read(dir + 'template.html')
    .replace('{{COUNT}}', String(rows.length))
    .replace('{{TITLE}}', food ? 'Food and drinks' : 'Everyday conversations')
    .replace('{{GUIDE}}', food ? 'Food and drink guide' : 'Communication partner guide')
    .replace('{{INTRO}}', food
      ? 'Compare English buttons with your family. Keep your partner’s usual way to communicate close by. They can choose something else, say no or stop at any time. No tasting is needed.'
      : 'This silent guide shows what the English buttons do in FreeVoice. Use your own board to show an example. Keep your partner’s usual way to communicate within reach.')
    .replace('<!-- styles -->', () => '<style>' + read(dir + 'guide.css') + '</style>')
    .replace('{{MARK}}', embed('landing/mark.svg', 'svg+xml'))
    .replace('<!-- data -->', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
    .replace('<!-- script -->', () => '<script>' + read(dir + 'guide.js') + '</script>');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const food = process.argv.includes('--food');
  const output = food ? 'review-results/food/' : 'review-results/partners/';
  const dir = new URL(output, root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), buildPartnerGuide(partnerCatalog(food)));
  console.log('Private partner guide ready at ' + output + 'index.html');
}
