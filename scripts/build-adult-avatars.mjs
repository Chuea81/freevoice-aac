// Convert the approved review artwork to the WebP sizes used by FreeVoice.
// Run from the repository root with node scripts/build-adult-avatars.mjs.
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';

const sources = 'docs/aac-review/design/adults';
const dest = 'public/characters';
const { characters } = JSON.parse(await readFile(dest + '/manifest.json', 'utf8'));
const expressions = [
  'happy', 'sad', 'angry', 'scared', 'tired', 'sick',
  'bored', 'love', 'frustrated', 'good', 'worried', 'excited',
  'nervous', 'calm', 'confused', 'surprised', 'proud', 'lonely',
  'embarrassed', 'hurt_feelings', 'shy', 'silly', 'grateful', 'disappointed',
];
for (const id of ['char_028', 'char_029', 'char_030']) {
  const person = characters.find(c => c.id === id);
  assert.equal(person.ageGroup, 'adult');
  const name = person.name.toLowerCase();
  const portrait = sharp(sources + '/simple/' + name + '.png');
  await portrait.clone().resize(384).webp({ quality: 92 }).toFile(dest + '/preview/' + id + '.webp');
  // Small local copies travel with the app so even a first offline visit has distinct adults.
  await portrait.clone().resize(112).webp({ quality: 86 }).toFile('src/components/Avatar/' + id + '.webp');
  const out = dest + '/symbols/' + id + '/emotions';
  await mkdir(out, { recursive: true });
  for (let n = 0; n < 4; n++) {
    const file = sources + '/sprites/' + name + '-' + (n + 1) + '.png';
    const sheet = sharp(file);
    const { width, height, hasAlpha } = await sheet.metadata();
    assert.deepEqual([width, height, hasAlpha], [1536, 1024, true], file);
    for (let i = 0; i < 6; i++) {
      const cell = { left: (i % 3) * 512, top: Math.floor(i / 3) * 512, width: 512, height: 512 };
      const target = out + '/' + expressions[n * 6 + i] + '.webp';
      await sheet.clone().extract(cell).resize(500).webp({ quality: 90 }).toFile(target);
    }
  }
  console.log(id, name, 'portrait, offline fallback and', expressions.length, 'expressions');
}
