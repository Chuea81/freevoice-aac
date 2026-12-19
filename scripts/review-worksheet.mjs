import assert from 'node:assert/strict';

// The checked worksheet quotes every field, including phrases containing commas.
export function worksheet(text, idField) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cells = line => [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m => m[1].replaceAll('""', '"'));
  const keys = cells(lines.shift());
  const entries = new Map();
  for (const line of lines) {
    const values = cells(line);
    assert.equal(values.length, keys.length, line);
    const row = Object.fromEntries(keys.map((key, i) => [key, values[i]]));
    const id = row[idField];
    assert.ok(id && !entries.has(id), 'Missing or duplicate ID on ' + line);
    entries.set(id, row);
  }
  return entries;
}
