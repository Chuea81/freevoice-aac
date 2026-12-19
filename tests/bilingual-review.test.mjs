import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { buildReview } from '../scripts/bilingual-review/build.mjs';

test('the private picture comparison works offline in both languages with keyboard and touch', async t => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const issues = [];
  page.on('request', request => issues.push(request.url().slice(0, 64)));
  page.on('pageerror', error => issues.push(error.message));
  await page.setContent(buildReview());
  const count = () => page.locator('.tile').count();
  const tile = n => page.locator('[data-id="default-' + n + '"]');
  const search = page.locator('#search');
  const dialog = page.getByRole('dialog');
  const dismiss = () => page.keyboard.press('Escape');
  assert.equal(await count(), 24);
  assert.equal(await page.locator('#board option').count(), 14);
  await search.fill('DEFAULT-1');
  assert.equal(await count(), 0);
  assert.ok(await page.locator('#broaden').isVisible());
  await search.fill('frio');
  assert.equal(await tile(680).count(), 1);
  await search.fill('agua');
  assert.equal(await count(), 0);
  await page.getByRole('button', { name: 'Search all entries' }).tap();
  assert.equal(await tile(137).count(), 1);
  await page.getByRole('button', { name: 'Español' }).tap();
  assert.equal(await search.inputValue(), 'agua');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await tile(137).focus();
  await page.keyboard.press('Enter');
  const detail = await dialog.innerText();
  for (const value of ['Agua, por favor', 'Drink water please', 'Palabra del mensaje', 'default-137']) {
    assert.ok(detail.includes(value), value);
  }
  await dismiss();
  assert.ok(await tile(137).evaluate(el => document.activeElement === el));
  await page.locator('#reset').tap();
  for (const [view, total] of Object.entries({ next: 261, matches: 52, reuse: 36, all: 285 })) {
    await page.locator('[data-view=' + view + ']').tap();
    assert.equal(await count(), total);
  }
  await page.evaluate(() => Promise.all(Array.from(document.images, img => img.decode())));
  await page.locator('#board').selectOption('home');
  assert.ok(await count() < 285);
  await tile(0).tap();
  assert.match(await dialog.innerText(), /Abre/);
  assert.doesNotMatch(await dialog.innerText(), /Frase hablada/);
  await page.locator('#close').tap();
  await page.locator('#reset').tap();
  await search.fill('default-752');
  await tile(752).tap();
  await page.locator('[data-related="default-761"]').tap();
  assert.match(await dialog.innerText(), /default-761/);
  await dismiss();
  await search.fill('default-1');
  assert.equal(await count(), 1);
  assert.equal(await tile(1).count(), 1);
  await search.fill('default-54');
  assert.equal(await count(), 1);
  await tile(54).tap();
  const drink = dialog.locator('.drink');
  await drink.evaluate(el => {
    const image = new Image();
    image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
    return image.decode();
  });
  assert.match(await dialog.innerText(), /Muestra/);
  for (const [width, height] of [[320, 568], [390, 844], [422, 195], [844, 390], [768, 1024], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    for (const size of [48, 96, 128]) {
      const control = page.locator('[data-size="' + size + '"]');
      if (size === 96) {
        await control.focus();
        await page.keyboard.press('Space');
        assert.ok(await control.evaluate(el => document.activeElement === el));
      } else await control.tap();
      const metrics = await page.evaluate(() => {
        const modal = document.querySelector('dialog');
        return [document.documentElement.scrollWidth <= window.innerWidth, modal.scrollWidth <= modal.clientWidth,
          ...Array.from(modal.querySelectorAll('.icon'), icon => icon.offsetWidth)];
      });
      assert.deepEqual(metrics, [true, true, size, size], width + 'px, ' + size);
      const visible = await dialog.evaluate(el => {
        const bounds = el.getBoundingClientRect();
        const header = el.querySelector('.dialog-top').getBoundingClientRect();
        return [...el.querySelectorAll('.icon, [data-size]')].every(item => {
          const box = item.getBoundingClientRect();
          return box.top >= Math.max(bounds.top, header.bottom) - 1 && box.bottom <= bounds.bottom + 1;
        });
      });
      assert.ok(visible, 'Pictures and controls after resize at ' + width + ' × ' + height + ' / ' + size);
    }
  }
  await dismiss();
  assert.deepEqual(issues, []);
});
