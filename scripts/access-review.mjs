// Run with node --import tsx scripts/access-review.mjs [--check].
// Generate blank templates only. Never use the source directory for responses.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { getDefaultSymbols } from '../src/data/defaultBoards.ts';
import { displaySymbol, healthPictures } from '../src/data/boardVocabulary.ts';
import { spanishVocabulary } from '../src/data/spanishVocabulary.ts';

const originals = new Map(getDefaultSymbols().map(s => [s.id, s]));
const pilot = Object.keys(spanishVocabulary).map(id => originals.get('default-' + id));
assert.equal(pilot.length, 285);
assert.equal(new Set(pilot.map(s => s.boardId)).size, 13);
assert.equal(Object.keys(healthPictures).length, 13);

async function sheet(name, headers, rows) {
  const url = new URL('../docs/aac-review/access/' + name + '.csv', import.meta.url);
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  const csv = [headers, ...rows].map(row => {
    assert.equal(row.length, headers.length);
    return row.map(quote).join(',');
  }).join('\n') + '\n';
  if (process.argv.includes('--check')) {
    assert.equal((await readFile(url, 'utf8')).replaceAll('\r\n', '\n'), csv, name + ' template is stale');
  } else {
    await writeFile(url, csv);
  }
  console.log(name, rows.length);
}

await sheet('spanish', ['ID','Board','English caption','English phrase','Spanish caption','Spanish phrase',
  'Spanish message word','Search query','Search and location','Word or phrase feedback','Device pronunciation',
  'Regional usage or suggested change','Outcome'], pilot.map(s => {
  const es = displaySymbol(s, 'es');
  assert.equal(es.language, 'es');
  return [s.id, s.boardId, s.label, s.phrase, es.label, es.phrase, es.word, es.label, '', '', '', '', 'Pending'];
}));

await sheet('pictures', ['ID','Board','Caption','Alternative picture','Condition shown first','Tile width px',
  'Tile height px','Original response','Alternative response','Confused with','Preference','Outcome'],
  Object.entries(healthPictures).map(([id, picture]) => {
    const s = originals.get('default-' + id);
    assert.equal(displaySymbol(s, 'en', true).picture, picture);
    return [s.id, s.boardId, s.label, picture, '', '', '', '', '', '', '', 'Pending'];
  }));
