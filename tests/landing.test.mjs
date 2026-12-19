import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import sharp from 'sharp';

let server, origin, browser;
const appLink = 'https://freevoiceaac.app/app/';
const layouts = [[390, 844], [844, 390], [768, 1024], [1366, 768], [422, 195]];

before(async () => {
  server = await preview({
    configFile: false, build: { outDir: 'dist' }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
  });
  origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
after(async () => {
  try { await browser?.close(); } finally { await server?.close(); }
});

async function visit(t, options = {}, mode = 'denied') {
  const context = await browser.newContext({
    locale: 'en-US', reducedMotion: 'reduce', hasTouch: true, ...options,
  });
  t.after(() => context.close());
  // Never read or overwrite the system clipboard, or speak on the host.
  await context.addInitScript(mode => {
    window.copied = [];
    window.spoken = [];
    Object.defineProperty(navigator, 'clipboard', { value: mode === 'missing' ? undefined : {
      async writeText(text) {
        if (mode !== 'success') throw new Error('denied');
        window.copied.push(text);
      },
    } });
    document.execCommand = command => {
      if (mode === 'throws') throw new Error('disabled');
      if (command !== 'copy' || mode !== 'fallback') return false;
      window.copied.push(window.getSelection().toString());
      return true;
    };
    speechSynthesis.speak = u => {
      if (u.text) window.spoken.push(u.text);
      queueMicrotask(() => u.onend?.());
    };
  }, mode);
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const problems = [];
  page.on('response', r => { if (r.status() >= 400) problems.push(r.url()); });
  page.on('request', r => { if (!r.url().startsWith(origin + '/')) problems.push(r.url()); });
  page.on('pageerror', e => problems.push(e.message));
  await page.goto(origin);
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(problems, []);
  return page;
}

test('homepage keeps Open first and visible, with real local images, keyboard destinations and no motion', async t => {
  for (const [width, height] of layouts) {
    const page = await visit(t, { viewport: { width, height } });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.keyboard.press('Tab');
    const first = page.locator(':focus');
    assert.equal(await first.getAttribute('href'), '/app/');
    assert.equal((await first.innerText()).trim(), 'Open FreeVoice');
    assert.ok(await first.evaluate(n => {
      const r = n.getBoundingClientRect();
      return scrollY === 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth && r.height >= 44;
    }), 'Launch must fit at ' + width);
    const board = page.locator('img[src="/landing/board.png"]');
    await board.scrollIntoViewIfNeeded();
    await board.evaluate(img => img.decode());
    assert.equal(await board.evaluate(img => img.naturalWidth), 1512);
    assert.ok(await board.evaluate(img => img.alt && !img.closest('a, button, [tabindex]') && getComputedStyle(img).cursor !== 'pointer'));
    const story = page.locator('a[href="#story"]').first();
    await story.press('Enter');
    await page.locator('h2#story:focus').waitFor();
    await page.locator('summary').first().tap();
    assert.ok(await page.locator('details').first().evaluate(d => d.open));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.close();
  }
});

test('homepage still has launch, instructions, manual sharing and a real social preview without scripting', async t => {
  const page = await visit(t, { javaScriptEnabled: false, viewport: { width: 320, height: 600 } });
  assert.ok(await page.locator('a[href="/app/"]').first().isVisible());
  assert.ok(await page.locator('#how').isVisible());
  assert.equal(await page.locator('#app-link').inputValue(), appLink);
  assert.equal(await page.locator('#copy').isVisible(), false);
  const url = await page.locator('meta[property="og:image"]').getAttribute('content');
  assert.equal(await page.locator('meta[name="twitter:image"]').getAttribute('content'), url);
  const image = await sharp('dist' + new URL(url).pathname).metadata();
  assert.deepEqual([image.width, image.height], [1200, 630]);
  const worker = await readFile('dist/app/sw.js', 'utf8');
  assert.doesNotMatch(worker, /landing\/(board|family|share|home)\./);
});

test('copy only announces success after writing the exact app link, otherwise selects it for manual copying', async t => {
  for (const mode of ['success', 'fallback', 'missing', 'denied', 'throws']) {
    const page = await visit(t, { viewport: { width: 390, height: 844 } }, mode);
    await page.locator('#copy').tap();
    const worked = mode === 'success' || mode === 'fallback';
    const status = page.locator('#copy-status[role=status]');
    await status.filter({ hasText: worked ? /copied/i : /manually/i }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.copied), worked ? [appLink] : []);
    if (!worked) {
      assert.doesNotMatch(await status.innerText(), /copied/i);
      assert.equal(await page.locator('#app-link:focus').evaluate(el =>
        el.value.slice(el.selectionStart, el.selectionEnd)), appLink);
    }
  }
});

test('launch reaches Help once and the saved board reopens offline with its existing settings', async t => {
  const page = await visit(t, { viewport: { width: 390, height: 844 } });
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForURL(origin + '/app/');
  await page.locator('.welcome-start').tap();
  await page.locator('.quickfire-btn').first().tap();
  await page.waitForFunction(() => window.spoken.length > 0 && navigator.serviceWorker.controller);
  assert.deepEqual(await page.evaluate(() => window.spoken), ['I need help']);
  await page.locator('#btn-settings').tap();
  await page.locator('#theme-ocean').tap();
  await page.locator('#theme-ocean[aria-pressed=true]').waitFor();
  const context = page.context();
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(origin + '/app/');
  await offline.locator('[data-ocean] #symbol-grid').waitFor({ timeout: 6500 });
  assert.equal(await offline.locator('.welcome-start').count(), 0);
  assert.deepEqual(await offline.evaluate(() => window.spoken), []);
  await offline.locator('#btn-settings').tap();
  await offline.getByRole('button', { name: 'Test Voice', exact: true }).tap();
  await offline.waitForFunction(() => window.spoken.length > 0, undefined, { timeout: 4500 });
  assert.equal(await offline.evaluate(() => window.spoken.length), 1);
});

test('double-size text keeps the launch link and navigation inside the screen', async t => {
  const page = await visit(t);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  for (const [width, height] of [...layouts, [320, 640]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await page.evaluate(() => {
      const launch = document.querySelector('header a[href="/app/"]').getBoundingClientRect();
      const nav = document.querySelector('nav').getBoundingClientRect();
      return launch.left >= 0 && launch.right <= innerWidth && launch.bottom <= innerHeight &&
        (nav.bottom <= launch.top || nav.top >= launch.bottom || nav.right <= launch.left) &&
        document.documentElement.scrollWidth === innerWidth;
    }), 'Header at ' + width);
  }
});

test('keyboard copy feedback stays in view on a short screen', async t => {
  for (const mode of ['success', 'denied']) {
    const page = await visit(t, { viewport: { width: 422, height: 195 } }, mode);
    for (let i = 0; i < 35 && !await page.locator('#copy:focus').count(); ++i) {
      await page.keyboard.press('Tab');
    }
    assert.equal(await page.locator('#copy:focus').count(), 1);
    await page.keyboard.press('Space');
    await page.locator('#copy-status').filter({ hasText: mode === 'success' ? /copied/i : /manually/i }).waitFor();
    assert.ok(await page.evaluate(() => ['#app-link', '#copy', '#copy-status'].every(selector => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight;
    })), mode);
  }
});
