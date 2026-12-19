// Compile the original atlas sheets into the same local WebP format used for avatars.
// From the project root run node --import tsx scripts/slice-pilot.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { pilotKeys, packVersion } from '../src/data/pilotPictures.ts';

const docs = 'docs/aac-review';
const out = 'public/symbols/' + packVersion;
await mkdir(out, { recursive: true });
const tiles = new Map();
// Only the art portion of the approved sample. Drink belongs to the next batch.
for (const [key, left, top, width, height] of [
  ['help', 36, 24, 457, 385], ['stop', 553, 30, 430, 382],
  ['feeling-cold', 46, 529, 444, 386], ['inhaler', 555, 529, 428, 383],
  ['oxygen', 1043, 529, 450, 384],
]) {
  tiles.set(key, [docs + '/symbol-samples-v1.png', { left, top, width, height }]);
}
const sheets = {
  choices: ['yes', 'no', 'more', 'wait', 'done', 'break'],
  people: ['i', 'you', 'want', 'go', 'need', 'not'],
  needs: ['bathroom', 'dont-understand', 'physical-hurt', 'hurt-feelings', 'having-a-cold', 'hard-to-breathe'],
};
for (const [sheet, keys] of Object.entries(sheets)) {
  keys.forEach((key, i) => tiles.set(key, [docs + '/pilot/sources/' + sheet + '.png', {
    left: (i % 3) * 512, top: Math.floor(i / 3) * 512, width: 512, height: 512,
  }]));
}
assert.deepEqual(new Set(tiles.keys()), new Set(pilotKeys));
let bytes = 0;
for (const [key, [sheet, rect]] of tiles) {
  const info = await sharp(sheet).extract(rect).resize(256, 256, { fit: 'contain', background: 'white' })
    .webp({ quality: 92, smartSubsample: true }).toFile(out + '/' + key + '.webp');
  bytes += info.size;
}
console.log(tiles.size, 'pictures,', bytes, 'bytes');
