import { worksheet } from '../review-worksheet.mjs';
// Build a standalone review file. No database reads, accounts or network.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { getDefaultBoards, getDefaultSymbols } from '../../src/data/defaultBoards.ts';
import { boardLabel, displaySymbol } from '../../src/data/boardVocabulary.ts';
import { packVersion } from '../../src/data/pilotPictures.ts';
import { ARASAAC_IDS, CUSTOM_SYMBOL_IMAGES } from '../../src/data/arasaacIds.ts';

const root = new URL('../../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const embed = (name, mime) => 'data:' + mime + ';base64,' + readFileSync(new URL(name, root)).toString('base64');
const source = 'docs/aac-review/sprint-12-review.csv';
const trial = 'public/symbols/' + packVersion + '/';

export function buildReview() {
  const plans = worksheet(read(source), 'Catalog ID');
  assert.equal(plans.size, 261);
  const boards = Object.fromEntries(getDefaultBoards().map(b => [
    b.id, [b.name, boardLabel(b.id, b.name, 'es')],
  ]));
  const symbols = getDefaultSymbols().filter(tile => displaySymbol(tile, 'es').language === 'es');
  const rows = symbols.map(tile => {
    const { id, boardId, order, emoji, targetBoardId } = tile;
    const en = displaySymbol(tile, 'en');
    const es = displaySymbol(tile, 'es');
    assert.equal(es.pictureId, id);
    assert.equal(es.language, 'es');
    const plan = plans.get(id);
    assert.equal(!plan, Boolean(en.pilot), id);
    if (plan) {
      const keys = ['Board', 'Current position (zero based)', 'Action', 'Destination',
        'English', 'English speech', 'Spanish', 'Spanish speech'];
      assert.deepEqual(keys.map(k => plan[k]), [boardId, String(order), targetBoardId ? 'category' : 'message',
        targetBoardId ?? '', en.label, en.phrase, es.label, es.phrase], id);
    }
    const proposed = plan?.['Proposed source ID'] || undefined;
    // A repeated copy of the same meaning is a reuse question, not a collision.
    const matches = symbols.filter(s => s.boardId === boardId && s.emoji === emoji &&
      (s.label !== tile.label || s.phrase !== tile.phrase)).map(s => s.id);
    const compare = plan?.['Compare with IDs']?.split(' ').filter(Boolean) ?? [];
    const artKey = tile.label.toUpperCase();
    const custom = ARASAAC_IDS[artKey] === -1 && CUSTOM_SYMBOL_IMAGES[artKey];
    const current = custom ? (custom.startsWith('data:') ? custom : embed('public' + custom, 'image/webp')) : undefined;
    const words = s => [s.label, s.phrase, s.word || s.label];
    return { id, boardId, order, emoji, targetBoardId, current, pilot: en.pilot,
      text: [words(en), words(es)], proposed, matches, compare };
  });
  assert.equal(rows.length, 285);
  assert.equal(new Set(rows.map(r => r.boardId)).size, 13);
  assert.equal(rows.filter(r => !r.pilot && r.matches.length).length, 52);
  assert.equal(rows.filter(r => r.proposed).length, 36);
  for (const row of rows) {
    for (const link of [row.proposed, ...row.compare].filter(Boolean)) {
      assert.ok(rows.some(r => r.id === link) || (row.id === 'default-54' && link === 'sample-54'), link);
    }
  }
  const art = Object.fromEntries([...new Set(rows.map(r => r.pilot).filter(Boolean))]
    .map(key => [key, embed(trial + key + '.webp', 'image/webp')]));
  const data = { rows, boards, art, credits: read(trial + 'CREDITS.md') };
  const dir = 'scripts/bilingual-review/';
  const css = read(dir + 'review.css')
    .replace('DRINK_SAMPLE', embed('docs/aac-review/symbol-samples-v1.png', 'image/png'));
  return read(dir + 'template.html')
    .replace('<!-- styles -->', () => '<style>' + css + '</style>')
    .replace('{{MARK}}', embed('landing/mark.svg', 'image/svg+xml'))
    .replace('<!-- data -->', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
    .replace('<!-- script -->', () => '<script>' + read(dir + 'review.js') + '</script>');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = new URL('review-results/bilingual/', root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), buildReview());
  console.log('Offline bilingual review written to review-results/bilingual/index.html');
}
