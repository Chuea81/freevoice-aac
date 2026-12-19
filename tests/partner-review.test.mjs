import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { buildPartnerGuide, partnerCatalog } from '../scripts/partner-review/build.mjs';

test('partner guide keeps every position, navigation link and phrase in the inventory', () => {
  const rows = partnerCatalog();
  assert.equal(rows.length, 340);
  assert.equal(rows.filter(row => row.phrase).length, 334);
  assert.equal(rows.filter(row => row.same.length).length, 67);
  assert.equal(rows.filter(row => row.art).length, 1);
  for (const row of rows) {
    if (row.destination) {
      assert.ok(!row.phrase && !row.word);
      assert.ok(rows.some(r => r.boardId === row.targetBoardId));
    }
    for (const id of row.same) {
      const other = rows.find(r => r.id === id);
      assert.equal(other.boardId, row.boardId);
      assert.equal(other.emoji, row.emoji);
      assert.ok(other.same.includes(row.id));
    }
  }
});

test('partner examples, board lookup and comparisons work offline with touch and keyboard', async t => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, hasTouch: true, viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(5000);
  const issues = [];
  page.on('request', r => issues.push(r.url().slice(0, 80)));
  page.on('pageerror', err => issues.push(err.message));
  await page.setContent(buildPartnerGuide());
  const at = id => page.locator('[data-id="default-' + id + '"]');
  const search = page.locator('#search');
  const dialog = page.getByRole('dialog');
  const count = () => page.locator('.result').count();
  const escape = () => page.keyboard.press('Escape');
  const fits = () => page.evaluate(() => {
    const d = document.querySelector('dialog');
    return document.documentElement.scrollWidth <= innerWidth && (!d.open || d.scrollWidth <= d.clientWidth);
  });
  assert.equal(await page.locator('#topics button').count(), 8);
  for (const [i, phrase] of ['Dance', 'No thank you', 'Where is it', 'I do not understand',
    'It is my turn', 'Mommy', 'Yesterday', 'Clean'].entries()) {
    assert.equal(await page.locator('#pair dd').first().textContent(), phrase);
    assert.equal(await page.locator('#topic').inputValue(), String(i));
    await page.locator('#next').press('Enter');
  }
  assert.equal(await page.locator('#heading').textContent(), 'Choose an activity');
  await page.locator('#topics button').last().click();
  assert.match(await page.locator('#pair').innerText(), /Describing Words/);
  await page.locator('#catalog').press('Space');
  assert.equal(await count(), 340);
  assert.equal(await page.locator('#board option').count(), 20);
  await page.locator('#same').check();
  assert.equal(await count(), 67);
  await search.fill('DEFAULT-819');
  assert.equal(await count(), 0);
  await page.locator('#broaden').tap();
  assert.equal(await count(), 1);
  await at(819).press('Enter');
  assert.match(await dialog.innerText(), /Home → School → Supplies/);
  assert.deepEqual(await dialog.locator('dd').allTextContents(), ['I need a pencil', 'Pencil']);
  await escape();
  assert.ok(await at(819).evaluate(el => el === document.activeElement));
  await search.fill('default-783');
  await at(783).tap();
  assert.doesNotMatch(await dialog.innerText(), /Speaks on tap/);
  await dialog.getByRole('button', { name: 'Browse Supplies' }).tap();
  assert.equal(await count(), 14);
  await page.locator('#reset').tap();
  await search.fill('I want water');
  await at(842).tap();
  await dialog.locator('img').evaluate(img => img.decode());
  await page.locator('#close').tap();
  await search.fill('mommy');
  await at(556).tap();
  await page.locator('[data-related="default-564"]').tap();
  assert.equal(await page.locator('#title').textContent(), 'Aunt');
  assert.ok(await page.locator('#title').evaluate(el => document.activeElement === el));
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [422, 195], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await fits(), width);
  }
  await escape();
  await page.locator('#practice').tap();
  await page.locator('#topic').selectOption('3');
  assert.match(await page.locator('#model').innerText(), /Do Not Understand/);
  assert.ok(await fits());
  assert.deepEqual(issues, []);
});

test('offline food guide compares repeated names and fallback emoji across all 258 original positions', async t => {
  const rows = partnerCatalog(true);
  assert.equal(rows.length, 258);
  assert.equal(rows.filter(row => row.names.length).length, 27);
  assert.equal(rows.filter(row => row.art).length, 6);
  assert.equal(rows.filter(row => row.same.length).length, 98);
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('request', req => errors.push(req.url().slice(0, 60)));
  page.on('pageerror', err => errors.push(err.message));
  await page.setContent(buildPartnerGuide(rows));
  assert.equal(await page.locator('#topics button').count(), 8);
  for (let i = 0; i < 8; i++) {
    assert.equal(await page.locator('#pair .card').count(), 2);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (i === 7) assert.deepEqual(await page.locator('#pair dd').allTextContents(),
      ['Chopsticks, please', 'Chopsticks', 'Drink bubble tea', 'Bubble Tea']);
    await page.locator('#next').press('Enter');
  }
  await page.locator('#catalog').tap();
  assert.equal(await page.locator('.result').count(), 258);
  await page.locator('#same').check();
  assert.equal(await page.locator('.result').count(), 98);
  await page.locator('#reset').tap();
  const search = page.locator('#search');
  await search.fill('---');
  assert.equal(await page.locator('.result').count(), 0);
  await search.fill('phở');
  assert.equal(await page.locator('[data-id="default-256"]').count(), 1);
  await search.fill('mac & cheese');
  assert.equal(await page.locator('.result').count(), 2);
  await search.fill('Roti');
  await page.locator('[data-id="default-275"]').press('Enter');
  const dialog = page.getByRole('dialog');
  assert.match(await dialog.innerText(), /South Asian/);
  await page.setViewportSize({ width: 422, height: 195 });
  await dialog.locator('[data-related="default-333"]').tap();
  assert.match(await dialog.locator('.card').innerText(), /Caribbean/);
  assert.ok(await dialog.evaluate(el => el.scrollWidth === el.clientWidth));
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
});
