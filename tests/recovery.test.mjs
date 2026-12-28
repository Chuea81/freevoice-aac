import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { preview } from 'vite';

let browser, server, origin;
let previousBuild = false;
let productionServer;
let missingPilotFile = false;

before(async () => {
  const worker = await readFile(new URL('../dist/app/sw.js', import.meta.url), 'utf8');
  server = await preview({
    plugins: [{
      name: 'two-worker-releases',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (missingPilotFile && req.url.startsWith('/app/symbols/pilot-v1/yes.webp')) {
            res.statusCode = 503;
            res.end();
            return;
          }
          if (productionServer) return productionServer.middlewares(req, res, next);
          if (!previousBuild || req.url !== '/app/sw.js') return next();
          res.setHeader('Content-Type', 'application/javascript');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(worker + '\n// Previous build');
        });
      },
    }],
    configFile: false, root: fileURLToPath(new URL('../', import.meta.url)),
    build: { outDir: 'dist' }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
  });
  origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
after(async () => {
  try { await browser?.close(); } finally { await server?.close(); }
});

async function newDevice(t, options = {}) {
  const context = await browser.newContext({ locale: 'en-US', ...options });
  t.after(() => context.close());
  await context.addInitScript(() => {
    // Synthesized speech can be made unavailable without relying on installed OS voices.
    // Recorded audio still goes through Chromium's media decoder.
    window.speechMode = 'complete';
    window.utterances = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(new EventTarget(), {
      cancel() {}, resume() {},
      getVoices: () => [{ name: 'Test', voiceURI: 'test:en', lang: 'en-US', localService: true, default: true }],
      speak(u) {
        // First contact primes the browser with an empty, muted utterance.
        if (u.volume === 0 && u.text === '') return;
        window.utterances.push(u);
        if (window.speechMode === 'fail') queueMicrotask(() => u.onerror?.({ error: 'voice-unavailable' }));
        if (window.speechMode === 'complete') queueMicrotask(() => u.onend?.());
      },
    }) });
    window.finishedRecordings = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (window.failRecording) return Promise.reject(new Error('Test playback failure'));
      this.addEventListener('ended', () => ++window.finishedRecordings, { once: true });
      return play.call(this);
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + '/app/');
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await next.click();
  await page.getByRole('button', { name: 'Start FreeVoice' }).click();
  return { context, page };
}

test('a failed sentence stays available to show or retry, and Stop clears a pending attempt', async t => {
  const { page } = await newDevice(t);
  const message = 'Please call Nora';
  await page.getByRole('button', { name: /^type$/i }).click();
  const input = page.getByRole('textbox', { name: 'Type words to add to message' });
  await input.fill(message);
  await page.evaluate(() => { window.speechMode = 'fail'; });
  await page.getByRole('button', { name: 'Speak sentence' }).click();
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.waitFor();
  assert.equal(await input.inputValue(), message);
  await page.getByRole('button', { name: 'Show message', exact: true }).last().click();
  const display = page.getByRole('dialog', { name: 'Message in large text' });
  await display.getByText(message, { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.speechMode = 'complete'; });
  await retry.click();
  await retry.waitFor({ state: 'hidden' });
  assert.deepEqual(await page.evaluate(() => window.utterances.map(u => u.text)), [message, message]);
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await page.getByRole('button', { name: 'Speak sentence' }).click();
  await page.getByRole('button', { name: 'Stop speaking' }).click();
  // Some OS voices deliver the interrupted request's error after Stop returns.
  await page.evaluate(() => window.utterances.at(-1).onerror?.({ error: 'interrupted' }));
  await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
  assert.equal(await retry.count(), 0);
  assert.equal(await input.inputValue(), message);
});

test('Stop interrupts a fast phrase and closing Type keeps only the typed message', async t => {
  const { page } = await newDevice(t);
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await page.locator('.quickfire-btn').first().click();
  await page.getByRole('button', { name: 'Stop speaking' }).click();
  await page.evaluate(() => {
    window.utterances.at(-1).onerror?.({ error: 'interrupted' });
    window.speechMode = 'complete';
  });
  assert.equal(await page.getByRole('button', { name: 'Try again' }).count(), 0);
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('please');
  await page.locator('#btn-keyboard').click();
  assert.equal(await page.locator('#speech-output').getAttribute('aria-label'), 'Message: please');
  assert.equal(await page.locator('.speech-token').count(), 1);
  await page.getByRole('button', { name: 'Speak sentence' }).click();
  assert.deepEqual(await page.evaluate(() => window.utterances.map(u => u.text)), ['I need help', 'please']);
});

test('a language-specific voice that never responds offers recovery without losing the quick phrase', async t => {
  const { page } = await newDevice(t);
  await page.evaluate(() => localStorage.setItem('fv_language', 'es'));
  await page.reload();
  const help = page.getByRole('toolbar', { name: 'Frases rápidas' }).getByRole('button', { name: 'Decir Necesito ayuda', exact: true });
  await help.waitFor();
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await page.clock.install();
  await help.click();
  assert.equal(await page.evaluate(() => window.utterances.at(-1).lang.slice(0, 2)), 'es');
  await page.clock.fastForward(30000);
  const retry = page.getByRole('button', { name: 'Volver a intentar' });
  await retry.waitFor();
  await page.evaluate(() => { window.speechMode = 'complete'; });
  await retry.click();
  await retry.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#speech-output .speech-token').count(), 0);
  assert.deepEqual(await page.evaluate(() => window.utterances.map(u => u.text)), ['Necesito ayuda', 'Necesito ayuda']);
});

// A small, valid PCM sample for testing media transport and decoding.
function makeWav() {
  const samples = 1600;
  const bytes = Buffer.alloc(44 + samples * 2);
  bytes.write('RIFF'); bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(8000, 24); bytes.writeUInt32LE(16000, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36); bytes.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) bytes.writeInt16LE(Math.round(1200 * Math.sin(i / 5)), 44 + 2 * i);
  return Array.from(bytes);
}

test('a fresh profile restores through Settings and its photo and recording work after an offline restart', async t => {
  const source = await newDevice(t);
  const photo = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="red"/></svg>');
  await source.page.evaluate(async ({ photo, bytes }) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('FreeVoiceDB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction(['symbolOverrides', 'symbols', 'boards'], 'readwrite');
    const symbols = tx.objectStore('symbols');
    const tile = { id: 'user-nora', boardId: 'board-family-test', emoji: 'N', label: 'Nora', phrase: 'Call Nora',
      order: 0, isCategory: false, color: '#eef', imageUrl: photo, audioMime: 'audio/wav',
      audioBlob: Uint8Array.from(bytes).buffer };
    tx.objectStore('boards').put({ id: tile.boardId, name: 'Family test', order: 99, emoji: 'F', parentId: 'home' });
    symbols.put(tile);
    symbols.put({ id: 'user-family-test', boardId: 'home', targetBoardId: tile.boardId, isCategory: true,
      order: 99, color: '#def', emoji: 'F', label: 'Family test', phrase: 'Family test' });
    tx.objectStore('symbolOverrides').put({ id: 'default-19', label: 'Support', phrase: 'Support please', imageUrl: photo });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); });
    db.close();
  }, { photo, bytes: makeWav() });
  await source.page.evaluate(() => {
    const voice = JSON.parse(localStorage.getItem('freevoice-tts'));
    voice.state.speechRate = 0.75;
    voice.state.webSpeechVoiceURI = 'test:source-device-only';
    localStorage.setItem('freevoice-tts', JSON.stringify(voice));
    localStorage.setItem('freevoice-character', JSON.stringify({ state: { selectedCharacterId: 'char_001' }, version: 0 }));
  });
  await source.page.reload();
  await source.page.getByRole('button', { name: 'Settings', exact: true }).click();
  await source.page.locator('#healthPictures').click();
  await source.page.locator('#fixedWords').click();
  const download = source.page.waitForEvent('download');
  await source.page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await (await download).path();
  assert.equal(JSON.parse(await readFile(file, 'utf8')).profile.preferences.voice.speechRate, 0.75);

  const { context, page } = await newDevice(t);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await chooseJson(page, 'Replace all', file);
  const safety = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety copy' }).click();
  const copy = await (await safety).path();
  await chooseJson(page, 'Verify safety copy', copy);
  await page.getByRole('dialog').getByRole('button', { name: 'Replace all' }).click();
  await page.getByRole('button', { name: 'Speak Support please' }).waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.close();
  const offline = await context.newPage();
  await offline.goto(origin + '/app/');
  const support = offline.getByRole('button', { name: 'Speak Support please' });
  await offline.locator('.fixed-words button').first().waitFor();
  await support.click();
  assert.equal(await offline.evaluate(() => JSON.parse(localStorage.getItem('freevoice-character')).state.selectedCharacterId), 'char_001');
  assert.equal(await offline.evaluate(() => window.utterances.at(-1).rate), 0.75);
  assert.equal(await offline.evaluate(() => window.utterances.at(-1).voice.voiceURI), 'test:en');
  assert.equal(await offline.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI),
    'test:source-device-only');
  assert.deepEqual(await offline.evaluate(() => window.utterances.map(u => u.text)), ['Support please']);
  await offline.locator('.search-trigger-btn').click();
  await offline.locator('.search-modal input').fill('Nora');
  assert.equal(await offline.locator('.search-result-item img').first().getAttribute('src'), photo);
  await offline.keyboard.press('Escape');
  await offline.getByRole('button', { name: 'Family test category' }).click();
  const nora = offline.getByRole('button', { name: 'Speak Call Nora' });
  assert.equal(await nora.locator('img').getAttribute('src'), photo);
  await offline.evaluate(() => { window.failRecording = true; });
  await nora.click();
  assert.equal(await offline.locator('.speech-token img').last().getAttribute('src'), photo);
  const retry = offline.getByRole('button', { name: 'Try again' });
  await retry.waitFor();
  await offline.getByRole('button', { name: 'Show message', exact: true }).last().click();
  await offline.getByRole('dialog').getByText('Call Nora', { exact: true }).waitFor();
  await offline.getByRole('button', { name: 'Close message' }).click();
  await offline.evaluate(() => { window.failRecording = false; });
  await retry.click();
  await offline.waitForFunction(() => window.finishedRecordings === 1);
  assert.equal(await offline.locator('#speech-output .speech-token').count(), 2);
  assert.deepEqual(await offline.evaluate(() => window.utterances.map(u => u.text)), ['Support please']);
  await offline.getByRole('tab', { name: 'BODY', exact: true }).click();
  await offline.getByRole('button', { name: 'Health category' }).click();
  await offline.getByRole('button', { name: 'Speak I have a fever' }).locator('img').evaluate(img => img.decode());
  await offline.getByRole('button', { name: 'Speak My throat hurts' }).locator('img').evaluate(img => img.decode());
});

test('Stop cannot replay a finished utterance or stop a newer one', async t => {
  const { page, context } = await newDevice(t, { hasTouch: true });
  await page.setViewportSize({ width: 844, height: 390 });
  const cdp = await context.newCDPSession(page);
  const speak = page.locator('#btn-speak');
  const stop = page.getByRole('button', { name: 'Stop speaking' });
  const end = () => page.evaluate(() => window.utterances.at(-1).onend());
  const count = () => page.evaluate(() => window.utterances.length);
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await page.locator('.symbol-card[data-picture-id="default-19"]').press('Enter');
  await stop.focus();
  await page.keyboard.down('Space');
  await end();
  await page.keyboard.up('Space');
  assert.equal(await count(), 1);
  for (const delay of [0, 250, 500]) {
    if (delay) {
      await page.locator('#btn-settings').press('Enter');
      await page.getByRole('slider', { name: 'Touch delay duration' }).press('ArrowRight');
      await page.locator('.settings-back-btn').press('Enter');
    }
    for (const control of [speak, page.locator('#speech-output')]) {
      await speak.press('Enter');
      await stop.waitFor();
      const before = await count();
      if (control === speak) {
        const box = await control.boundingBox();
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [
          {x: box.x + box.width / 2, y: box.y + box.height / 2},
        ]});
      } else {
        await control.hover();
        await page.mouse.down();
      }
      await end();
      await page.waitForTimeout(delay + 75);
      if (control === speak) await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
      else await page.mouse.up();
      assert.equal(await count(), before);
      await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
    }
  }
  await speak.press('Enter');
  await stop.hover();
  await page.mouse.down();
  await page.locator('.quickfire-btn').nth(1).press('Enter');
  await page.waitForTimeout(600);
  await page.mouse.up();
  assert.equal(await stop.count(), 1);
  await end();
});

test('silent edits clear old failures before showing a partner the current sentence', async t => {
  const { page } = await newDevice(t);
  await page.locator('#btn-settings').click();
  await page.locator('.settings-row').filter({hasText:'Speak on Tap'}).getByRole('button').click();
  await page.locator('#fixedWords').click();
  await page.locator('.settings-back-btn').click();
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('No');
  await page.locator('#btn-keyboard').click();
  await page.evaluate(() => { window.speechMode = 'fail'; });
  for (const selector of ['.quickfire-btn', '.fixed-words button', '.predictions button', '.search-result-item']) {
    await page.locator('#btn-speak').click();
    await page.locator('.speech-failure').waitFor();
    if (selector === '.search-result-item') {
      await page.locator('.search-trigger-btn').click();
      await page.locator('.search-input').fill('happy');
    }
    await page.locator(selector).first().click();
    if (selector === '.quickfire-btn') {
      assert.equal(await page.locator('#partner-message-text').innerText(), 'I need help');
      await page.locator('.partner-message-close').click();
      assert.equal(await message(page), 'Message: No');
    }
    if (selector === '.search-result-item') await page.keyboard.press('Escape');
    assert.equal(await page.locator('.speech-failure').count(), 0);
    const text = await page.locator('#speech-output').getAttribute('aria-label');
    await page.locator('.show-message-button').click();
    assert.equal(await page.locator('#partner-message-text').innerText(), text.slice('Message: '.length));
    await page.keyboard.press('Escape');
  }
});

async function enterPin(page, digits) {
  for (const digit of digits) await page.locator('.pin-key').filter({hasText:digit}).click();
}

async function openProtectedSettings(page) {
  await page.locator('#btn-settings').click();
  const toggle = page.locator('.settings-row').filter({hasText:'Require PIN'}).getByRole('button');
  await toggle.click();
  await enterPin(page, '1538');
  await enterPin(page, '1538');
  await page.locator('.pin-modal').waitFor({state:'hidden'});
  await page.reload();
  await page.locator('#btn-settings').click();
  await enterPin(page, '1538');
  await page.locator('.pin-modal').waitFor({state:'hidden'});
}

test('Reset needs fresh authorization and leaving Settings locks it again', async t => {
  const { page } = await newDevice(t);
  await openProtectedSettings(page);
  const reset = page.getByRole('button', {name:/Reset Everything/});
  await reset.click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.pin-modal').count(), 1);
  assert.equal(await page.locator('.pin-dot.filled').count(), 0);
  await enterPin(page, '1111');
  await page.locator('.pin-error').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.settings-back-btn').click();
  await page.locator('#btn-settings').click();
  await page.locator('.pin-modal').waitFor();
  assert.equal(await reset.count(), 0);
  await enterPin(page, '1538');
  await reset.click();
  await enterPin(page, '1538');
  await page.locator('.welcome-start').waitFor();
});

test('Change and Remove PIN never inherit digits from an earlier operation', async t => {
  const { page } = await newDevice(t);
  await openProtectedSettings(page);
  const remove = page.getByRole('button', { name:'Remove PIN', exact:true });
  await remove.click();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.pin-modal').count(), 1);
  await page.locator('.pin-cancel').click();
  await page.getByRole('button', {name:'Change PIN', exact:true}).click();
  await enterPin(page, '1538');
  await page.locator('.pin-title').filter({hasText:'New PIN'}).waitFor();
  await enterPin(page, '7953');
  await enterPin(page, '7954');
  await page.locator('.pin-error').waitFor();
  await enterPin(page, '7953');
  await remove.click();
  await enterPin(page, '1538');
  await page.locator('.pin-error').waitFor();
  await enterPin(page, '7953');
  await remove.waitFor({state:'hidden'});
  await page.reload();
  await page.locator('#btn-settings').click();
  await page.locator('.settings-scroll').waitFor();
});

async function chooseJson(page, name, file) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name, exact: true }).click();
  await (await chooser).setFiles(file);
}

test('a blocked safety download or wrong file cannot replace personal vocabulary', async t => {
  const { page, context } = await newDevice(t);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#btn-settings').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const oldProfile = await (await download).path();
  await page.locator('#fixedWords').click();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.setDownloadBehavior', { behavior: 'deny' });
  await chooseJson(page, 'Replace all', oldProfile);
  const blocked = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety copy' }).click();
  assert.ok(await (await blocked).failure());
  await chooseJson(page, 'Verify safety copy', oldProfile);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('alert').waitFor();
  assert.equal(await dialog.getByRole('button', {name: 'Replace all'}).count(), 0);
  await dialog.getByRole('button', {name: 'Cancel'}).click();
  await page.reload();
  await page.locator('.fixed-words button').first().waitFor();
});

async function checkBackdropTab(page, dialog) {
  for (const key of ['Tab', 'Shift+Tab']) {
    await page.mouse.click(2, 2);
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
    await page.keyboard.press(key);
    assert.ok(await dialog.evaluate(node => node.contains(document.activeElement)), key + ' stays in the dialog');
  }
}

test('a verified replacement still needs fresh PIN confirmation and can be canceled', async t => {
  const { page } = await newDevice(t);
  await openProtectedSettings(page);
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const original = await (await exported).path();
  await page.locator('#fixedWords').click();
  await chooseJson(page, 'Replace all', original);
  await page.locator('.safety-copy').waitFor();
  await checkBackdropTab(page, page.locator('.safety-copy'));
  const safety = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety copy' }).click();
  await chooseJson(page, 'Verify safety copy', await (await safety).path());
  const replace = page.getByRole('dialog').getByRole('button', { name: 'Replace all' });
  await replace.click();
  await page.locator('.pin-modal').waitFor();
  assert.equal(await page.locator('.pin-dot.filled').count(), 0);
  await page.keyboard.press('Escape');
  await replace.waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.settings-back-btn').click();
  await page.reload();
  await page.locator('.fixed-words button').first().waitFor();
});

test('recording requires playable audio, survives interrupted replacement, moves intact and only clears on TTS save', async t => {
  const { page } = await newDevice(t, { hasTouch: true, viewport: { width: 390, height: 844 } });
  const button = name => page.getByRole('button', { name, exact: true });
  const tile = page.locator('#symbol-grid .symbol-card').filter({ hasText: 'Clap twice' });
  const file = page.locator('.voice-recorder input[type=file]');
  const upload = buffer => file.setInputFiles({ name: 'sample.wav', mimeType: 'audio/wav', buffer });
  const save = page.locator('.custom-button-modal .primary');
  await button('Add custom button').click();
  await page.locator('#cbm-name').fill('Clap twice');
  await page.getByRole('radio', { name: /Custom Recording/ }).click();
  assert.ok(await save.isDisabled());
  await upload(Buffer.alloc(0));
  await page.getByText(/recording was empty/).waitFor();
  assert.ok(await save.isDisabled());
  await upload(Buffer.from('Invalid wav'));
  await page.getByText(/cannot be played/).waitFor();
  assert.ok(await save.isDisabled());
  await upload(Buffer.from(makeWav()));
  await button('Play preview').click();
  await page.waitForFunction(() => window.finishedRecordings === 1);
  await save.click();
  await tile.waitFor();
  await page.reload();
  await tile.click({ button: 'right' });
  await button('Play preview').waitFor();
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('blocked', 'NotAllowedError'); };
  });
  await button('Re-record').click();
  await page.getByText(/Allow microphone access/).waitFor();
  assert.ok(await save.isDisabled());
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => new MediaStream();
    window.MediaRecorder = class {
      start() { this.state = 'recording'; window.testRecorder = this; }
      stop() { this.state = 'inactive'; queueMicrotask(() => this.onstop()); }
    };
  });
  await button('Start recording').click();
  await button('Stop recording').waitFor();
  assert.ok(await save.isDisabled());
  await page.evaluate(() => window.testRecorder.stop());
  await page.getByText(/recording was interrupted/i).waitFor();
  assert.ok(await save.isDisabled());
  await button('Start recording').click();
  await button('Stop recording').click();
  await page.getByText(/recording was empty/).waitFor();
  assert.ok(await save.isDisabled());
  await page.keyboard.press('Escape');
  await tile.tap();
  await page.waitForFunction(() => window.finishedRecordings === 1);
  await button('Add custom button').click();
  await page.locator('#cbm-name').fill('My neighbor');
  await save.click();
  const neighborIndex = () => page.locator('#symbol-grid .grid-cell').evaluateAll(cells =>
    cells.findIndex(cell => cell.textContent.includes('My neighbor')));
  await page.locator('#symbol-grid').getByText('My neighbor', { exact: true }).waitFor();
  const foodTop = () => page.locator('#symbol-grid .grid-cell').first().evaluate(cell => cell.offsetTop);
  const beforeTop = await foodTop();
  const before = await neighborIndex();
  assert.ok(before >= 0);
  await page.locator('#btn-settings').click();
  await page.locator('.vocabulary-manager summary').click();
  await page.getByRole('button', { name: /^Move Clap twice/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Feelings/ }).click();
  await page.getByText(/Clap twice moved to Feelings/).waitFor();
  await page.locator('.settings-back-btn').click();
  await page.locator('#symbol-grid').getByText('My neighbor', { exact: true }).waitFor();
  assert.equal(await tile.count(), 0);
  assert.equal(await neighborIndex(), before);
  assert.equal(await foodTop(), beforeTop);
  await page.getByRole('tab', { name: /feelings/i }).click();
  await tile.tap();
  await page.waitForFunction(() => window.finishedRecordings === 2);
  await tile.click({ button: 'right' });
  await button('Play preview').waitFor();
  await page.getByRole('radio', { name: /Use TTS/ }).click();
  await save.click();
  await tile.locator('.symbol-card-audio-badge').waitFor({ state: 'detached' });
  await tile.tap();
  await page.waitForFunction(() => window.utterances.some(u => u.text === 'Clap twice'));
});

test('all three board creators link from Home and Settings can restore, hide and add inside a category', async t => {
  const { page } = await newDevice(t, { hasTouch: true, viewport: { width: 390, height: 844 } });
  const button = name => page.getByRole('button', { name, exact: true });
  const settings = page.locator('#btn-settings');
  const back = page.locator('.settings-back-btn');
  await button('Create new board').tap();
  const boardDialog = page.getByRole('dialog', { name: /Create New Board/i });
  await boardDialog.waitFor();
  await boardDialog.locator('#cbmod-name').press('Shift+Tab');
  assert.ok(await boardDialog.evaluate(dialog => dialog.contains(document.activeElement)));
  await page.keyboard.press('Escape');
  await boardDialog.waitFor({ state: 'hidden' });
  await button('Create new board').tap();
  await page.locator('#cbmod-name').fill('Kitchen');
  await page.locator('.modal .primary').tap();
  await button('Kitchen category').waitFor();
  await page.getByRole('tab', { name: /my words/i }).click();
  await page.getByRole('tab', { name: 'Create a new board' }).click();
  await page.locator('.modal input').first().fill('Garden');
  await page.locator('.modal .primary').click();
  await page.locator('#breadcrumb .active').filter({ hasText: 'Garden' }).waitFor();
  await page.evaluate(async () => {
    const db = await new Promise(resolve => {
      const request = indexedDB.open('FreeVoiceDB');
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction('boards', 'readwrite');
    tx.objectStore('boards').add({ id: 'board-unlinked', parentId: null, order: 99, name: 'Grandpa', emoji: 'G' });
    await new Promise(resolve => { tx.oncomplete = resolve; });
    db.close();
  });
  await settings.click();
  await page.getByPlaceholder('Board name', { exact: true }).fill('Zoo day');
  await button('Create').click();
  await button('Add to Home · Grandpa').click();
  await page.getByText('Grandpa added to Home.').waitFor();
  await page.locator('.vocabulary-manager summary').click();
  await button('Add inside Kitchen').click();
  await page.locator('#cbm-name').fill('Whisk');
  await button('Save Button').click();
  const checkCancel = async label => {
    const trigger = button(label);
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    await page.keyboard.press('Shift+Tab');
    assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await trigger.evaluate(el => document.activeElement === el));
  };
  await checkCancel('Delete · Whisk · Kitchen');
  await page.getByRole('tab', { name: /My Boards/ }).click();
  await checkCancel('Delete · Kitchen');
  await button('Hide Help · Home').click();
  await button('Show Help · Home').waitFor();
  await back.click();
  await page.reload();
  for (const name of ['Kitchen', 'Garden', 'Zoo day', 'Grandpa']) await button(name + ' category').waitFor();
  const help = page.locator('#symbol-grid .symbol-card').filter({ hasText: /^Help$/ });
  assert.equal(await help.count(), 0);
  const emptySlot = page.locator('.grid-cell').nth(19);
  assert.equal(await emptySlot.locator('button').count(), 0);
  await settings.click();
  await page.locator('.vocabulary-manager summary').click();
  await page.locator('#vocab-board').selectOption('hidden');
  await button('Show Help · Home').click();
  await page.getByText('Help shown.').waitFor();
  await back.click();
  await emptySlot.getByText('Help').waitFor();
  await button('Kitchen category').tap();
  await button('Speak Whisk').waitFor();
  await page.locator('.search-trigger-btn').click();
  await page.locator('.search-input').fill('whisk');
  await button('Speak Whisk · Kitchen').waitFor();
});

test('dense board vacancies hold their height after hiding, moving and restarting', async t => {
  const { page } = await newDevice(t, { viewport: { width: 390, height: 844 } });
  await page.evaluate(async () => {
    const db = await new Promise(resolve => {
      const request = indexedDB.open('FreeVoiceDB');
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction(['symbols', 'settings'], 'readwrite');
    for (const [key, value] of [['gridColumns', '8'], ['symbolSize', 'large']]) {
      tx.objectStore('settings').put({ key, value });
    }
    for (let i = 0; i < 14; i++) {
      const label = i ? 'Oak ' + i : 'I want my favorite blanket';
      tx.objectStore('symbols').add({
        id: 'user-oak-' + i, boardId: 'feelings', order: 24 + i, label, phrase: label, emoji: '⭐',
        color: '#357023', isCategory: false,
      });
    }
    await new Promise(resolve => { tx.oncomplete = resolve; });
    db.close();
  });
  await page.reload();
  const visit = () => page.getByRole('tab', { name: /feelings/i }).click();
  await visit();
  const positions = async () => {
    await page.getByRole('button', { name: 'Speak Oak 13', exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page.locator('#symbol-grid.cols-8 .grid-cell').evaluateAll(cells =>
      cells.map(cell => [cell.offsetLeft, cell.offsetTop, cell.offsetHeight]));
  };
  const before = await positions();
  assert.equal(before.length, 38);
  const manage = async () => {
    await page.locator('#btn-settings').click();
    await page.locator('.vocabulary-manager summary').click();
    await page.locator('#vocab-board').selectOption('feelings');
  };
  await manage();
  await page.getByRole('button', { name: /^Hide I want my/ }).click();
  await page.getByRole('button', { name: /^Show I want my/ }).waitFor();
  await page.locator('.settings-back-btn').click();
  assert.deepEqual(await positions(), before);
  // Move from Settings before revisiting the original board in this session.
  await page.reload();
  await manage();
  await page.getByRole('button', { name: /^Move I want my/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: '🏠 Home', exact: true }).click();
  await page.getByText(/blanket moved to Home/).waitFor();
  await page.reload();
  await visit();
  assert.deepEqual(await positions(), before);
});

const phone = { width: 390, height: 844 };
const landscape = { width: 844, height: 390 };
const sizes = [phone, landscape, { width: 768, height: 1024 }, { width: 1366, height: 768 }, { width: 422, height: 195 }];
const spoken = page => page.evaluate(() => window.utterances.map(u => [u.text, u.lang]));
const setting = (page, name) => page.locator('.settings-row').filter({ has: page.getByText(name, { exact: true }) }).getByRole('button');
const message = page => page.locator('#speech-output').getAttribute('aria-label');

// These scenarios need a composable multiword token. Fast Phrases are standalone.
async function composeHelp(page) {
  await page.locator('#btn-settings').click();
  await page.locator('#speech-board').selectOption('home');
  await page.locator('[data-mode=phrases]').click();
  await page.locator('[data-mode=phrases][aria-pressed=true]').waitFor();
  await page.locator('.settings-back-btn').click();
  await page.locator('.symbol-card[data-picture-id="default-19"]').click();
}

test('communication keeps unsent words through Settings and Profile and deletes a word or one tile', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  await page.locator('#btn-settings').click();
  await page.locator('.settings-avatar-change-btn').click();
  await page.locator('.settings-avatar-picker').getByText('Alex', { exact: true }).click();
  await page.locator('.settings-back-btn').click();
  await composeHelp(page);
  await page.locator('#btn-keyboard').click();
  const input = page.locator('.speech-keyboard-input');
  await input.fill('please wait');
  await page.locator('#btn-settings').click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.speech-bar-identity').click();
  await page.locator('.profile-back-btn').click();
  assert.equal(await input.inputValue(), 'please wait');
  assert.equal(await message(page), 'Message: I need help please wait');
  await page.locator('#btn-speak').click();
  assert.deepEqual((await spoken(page)).map(([s]) => s), ['I need help', 'I need help please wait']);
  for (const [width, height] of [[390, 844], [422, 195]]) {
    await page.setViewportSize({ width, height });
    for (const commit of ['draft', 'enter', 'close']) {
      await input.fill('please wait until after    lunch  ');
      if (commit === 'enter') await input.press('Enter');
      if (commit === 'close') await page.locator('#btn-keyboard').click();
      await page.locator('#btn-delete').click();
      assert.equal(await message(page), 'Message: I need help please wait until after');
      assert.ok((await page.locator('#speech-output').boundingBox()).height <= 80);
      const earlier = page.locator('.sentence-edge:not(.end)');
      await earlier.waitFor();
      assert.ok(await earlier.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a > 0));
      await page.locator('.show-message-button').click();
      assert.equal(await page.locator('#partner-message-text').innerText(), 'I need help please wait until after');
      await page.locator('.partner-message-close').click();
      if (commit === 'close') await page.locator('#btn-keyboard').click();
      for (let w = 0; w < 4; w++) await page.locator('#btn-delete').click();
      assert.equal(await message(page), 'Message: I need help');
    }
  }
  await page.locator('#btn-delete').click();
  assert.equal(await page.locator('.speech-token').count(), 0);
  await composeHelp(page);
  await input.fill('some words');
  await page.locator('#btn-clear').click();
  assert.equal(await input.inputValue(), '');
  assert.equal(await page.locator('.speech-token').count(), 0);
});

for (const automatic of [true, false]) {
  test('communication separates First/Then from the sentence with Speak on Tap ' + automatic, async t => {
    const { page } = await newDevice(t, { viewport: phone });
    await composeHelp(page);
    await page.locator('#btn-keyboard').click();
    await page.locator('.speech-keyboard-input').fill('please wait');
    await page.locator('#btn-settings').click();
    if (!automatic) await setting(page, 'Speak on Tap').click();
    await setting(page, 'First, Then Mode').click();
    await page.locator('#fixedWords').click();
    await page.locator('.settings-back-btn').click();
    await page.evaluate(() => { window.utterances = []; });
    const filled = page.locator('.ft-slot-filled');
    await page.locator('.quickfire-btn').first().click();
    if (!automatic) {
      assert.equal(await page.locator('#partner-message-text').innerText(), 'I need help');
      await page.locator('.partner-message-close').click();
    }
    assert.equal(await filled.count(), 0);
    await page.locator('.predictions button').first().click();
    assert.equal(await filled.count(), 1);
    await page.locator('#btn-delete').click();
    assert.equal(await filled.count(), 0);
    await page.locator('.fixed-words button').first().click();
    await page.locator('.search-trigger-btn').click();
    await page.getByRole('dialog').getByRole('searchbox').fill('help');
    await page.locator('.search-result-item').first().click();
    await page.locator('.search-modal').waitFor({ state: 'hidden' });
    assert.equal(await filled.count(), 2);
    const before = await spoken(page);
    assert.equal(before.length, automatic ? 2 : 0);
    if (automatic) assert.equal(before[0][0], 'I need help');
    await page.locator('#btn-settings').click();
    await page.getByRole('button', { name: /Español/ }).click();
    await page.locator('.settings-back-btn').click();
    await page.locator('#btn-speak').click();
    const last = (await spoken(page)).at(-1);
    assert.match(last[0], /^First .+, Then .+/i);
    assert.equal(last[1], 'en-US');
    if (automatic) assert.deepEqual(last, before[1]);
    await page.locator('#btn-delete').click();
    assert.equal(await filled.count(), 1);
    await page.locator('#btn-clear').click();
    assert.equal(await filled.count(), 0);
    await page.locator('#btn-keyboard').click();
    assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'please wait');
    assert.equal(await page.locator('.speech-token').count(), 1);
    await page.locator('#btn-speak').click();
    assert.deepEqual((await spoken(page)).at(-1), ['I need help please wait', 'en-US']);
  });
}

test('communication labels slider values, previews Spanish and retries a failed device voice', async t => {
  const { page } = await newDevice(t);
  await page.locator('#btn-settings').click();
  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const [name, value] of [['Speed', '0.90×'], ['Pitch', '1.10'], ['Volume', '100%']]) {
      const slider = page.getByRole('slider', { name, exact: true });
      assert.equal(await slider.getAttribute('aria-valuetext'), value);
      const box = await slider.boundingBox();
      assert.ok(box.height >= 44 && box.width > 80 && box.x >= 0 && box.x + box.width <= size.width);
    }
  }
  await page.getByRole('button', { name: /Español/ }).click();
  await page.evaluate(() => { window.speechMode = 'fail'; });
  await page.locator('.voice-test-btn').click();
  const retry = page.locator('.voice-actions[role=alert] button');
  await retry.waitFor();
  await page.evaluate(() => { window.speechMode = 'complete'; });
  await retry.click();
  await retry.waitFor({ state: 'hidden' });
  assert.deepEqual(await spoken(page), Array(2).fill(['Quiero ir al parque, por favor.', 'es-ES']));
});

// The release gate can serve the real previous dist at the same origin.
// CI exercises the worker transition with an earlier cache fixture.
async function servePreviousBuild(previous) {
  previousBuild = previous;
  await productionServer?.close();
  productionServer = undefined;
  if (previous && process.env.AAC_PREVIOUS_DIST) {
    productionServer = await preview({
      configFile: false, build: { outDir: process.env.AAC_PREVIOUS_DIST },
      preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
    });
  }
}

async function applyBuildUpdate(page, previous) {
  await servePreviousBuild(previous);
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await Promise.all([
    page.waitForEvent('framenavigated', frame => frame === page.mainFrame()),
    page.getByRole('button', { name: 'Update', exact: true }).tap(),
  ]);
  await page.locator('#btn-settings').waitFor();
}

const savedAI = {
  activeTier: 'kokoro', kokoroVoice: 'af_heart', activeChildPreset: null,
  webSpeechVoiceURI: null, kokoroDeclined: false, kokoroDownloaded: true,
  speechRate: 0.9, speechPitch: 1.1, speechVolume: 1,
};

for (const upgrade of [false, true]) {
  test('saved AI voice uses device speech on first tap ' + (upgrade ? 'after Update' : 'offline'), async t => {
    await servePreviousBuild(upgrade);
    t.after(() => servePreviousBuild(false));
    const { context, page } = await newDevice(t, { viewport: phone, hasTouch: true });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(state => localStorage.setItem('freevoice-tts', JSON.stringify({ state, version: 0 })), savedAI);
    const workers = [];
    page.on('worker', worker => workers.push(worker.url()));
    if (upgrade) {
      await applyBuildUpdate(page, false);
    } else {
      await context.setOffline(true);
      await page.reload();
    }
    await page.locator('.symbol-card[data-picture-id="default-19"]').tap();
    assert.equal(await page.evaluate(() => self.crossOriginIsolated), false);
    assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
    assert.equal(await page.locator('.speech-failure').count(), 0);
    await page.locator('#btn-settings').tap();
    assert.equal(await page.locator('.voice-current').innerText(), 'Device voice');
    await page.locator('.device-voices .device-choice').first().waitFor();
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state);
    assert.equal(settings.activeTier, 'webspeech');
    assert.equal(settings.kokoroVoice, savedAI.kokoroVoice);
    assert.equal(settings.speechPitch, savedAI.speechPitch);
    // Newly available isolation is not a new opt-in.
    await page.addInitScript(() => Object.defineProperty(window, 'crossOriginIsolated', { value: true }));
    await page.reload();
    await page.locator('.quickfire-btn').first().tap();
    assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
    assert.deepEqual(workers, []);
  });
}

test('website voice installation needs consent, previews keep the selection and failed messages hand off once', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  await page.addInitScript(() => {
    window.commands = [];
    window.Worker = class {
      constructor() { window.voiceWorker = this; }
      postMessage(message) { if (message.type !== 'RECACHE') window.commands.push(message); }
      terminate() { this.terminated = true; }
    };
    window.emit = (type, fields = {}) => window.voiceWorker.onmessage({ data: { type, device: 'wasm', ...fields } });
  });
  await page.reload();
  await page.locator('#btn-settings').click();
  const actions = page.locator('.voice-actions');
  assert.equal(await page.evaluate(() => self.crossOriginIsolated), false);
  const download = actions.getByText('Download Free Voices');
  await actions.getByText('Not Now').click();
  await page.reload();
  await page.locator('#btn-settings').click();
  assert.equal(await actions.getByText('Not Now').count(), 0);
  const commands = () => page.evaluate(() => window.commands.map(m => m.type));
  assert.deepEqual(await commands(), []);
  await download.click();
  await page.evaluate(() => window.emit('LOAD_PROGRESS', { progress: 33 }));
  await actions.getByText(/33%/).waitFor();
  await actions.getByText('Cancel').click();
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  await download.click();
  await page.evaluate(() => window.emit('LOAD_ERROR', { error: 'interrupted' }));
  await actions.getByText('Retry').click();
  assert.deepEqual(await commands(), ['LOAD', 'LOAD', 'LOAD']);
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  assert.equal(await page.locator('.voice-option-body').count(), 33);
  assert.equal(await page.locator('.voice-option-child').count(), 6);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.activeTier), 'webspeech');
  // A delayed frame from selecting Bella must not move Retry out of
  // view when a different sample fails before the frame is painted.
  await page.evaluate(() => {
    const raf = window.requestAnimationFrame;
    const queued = [];
    window.requestAnimationFrame = callback => queued.push(callback);
    window.releaseFrame = () => {
      window.requestAnimationFrame = raf;
      for (const cb of queued) cb(performance.now());
    };
  });
  await page.getByRole('button', { name: 'Select Bella voice' }).press('Enter');
  assert.equal(await page.evaluate(() => window.commands.at(-1).voice), 'af_bella');
  const last = page.getByRole('button', { name: 'Preview Lewis voice' });
  await last.press('Enter');
  await page.evaluate(() => window.emit('SPEAK_ERROR', { id: window.commands.at(-1).id }));
  const near = page.locator('.voice-option').filter({ has: last }).getByText('Retry');
  await near.evaluate(() => window.releaseFrame());
  assert.ok(await near.evaluate(el => el === document.activeElement &&
    el.getBoundingClientRect().bottom <= innerHeight && el.getBoundingClientRect().top >= 0));
  await near.press('Enter');
  assert.equal(await page.evaluate(() => window.commands.at(-1).voice), 'bm_lewis');
  const stopSample = page.getByRole('button', { name: 'STOP Lewis voice', exact: true });
  assert.ok(await stopSample.evaluate(el => el === document.activeElement));
  await page.evaluate(() => window.voiceWorker.onerror({ message: 'preview interrupted' }));
  const reload = actions.getByText('Retry');
  assert.ok(await reload.evaluate(el => el === document.activeElement &&
    el.getBoundingClientRect().bottom <= innerHeight && el.getBoundingClientRect().top >= 0));
  await reload.press('Enter');
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  assert.deepEqual((await commands()).slice(-3), ['SPEAK', 'LOAD', 'SPEAK']);
  assert.equal(await page.evaluate(() => window.commands.at(-1).voice), 'bm_lewis');
  assert.ok(await stopSample.evaluate(el => el === document.activeElement));
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.kokoroVoice), 'af_bella');
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  assert.deepEqual(await commands(), ['LOAD']);
  const help = page.locator('.quickfire-btn').first();
  await help.click();
  assert.deepEqual(await commands(), ['LOAD']);
  await page.locator('#btn-speak').click();
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  assert.deepEqual(await commands(), ['LOAD']);
  await help.click();
  await page.evaluate(() => window.voiceWorker.onerror({ message: 'worker stopped' }));
  await page.locator('.speech-voice-name').filter({ hasText: 'Device voice' }).waitFor();
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  assert.equal(await page.locator('.speech-failure').count(), 0);
  assert.deepEqual(await commands(), ['LOAD', 'SPEAK']);
  await page.locator('#btn-settings').click();
  await actions.getByText('Retry').click();
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  assert.deepEqual(await commands(), ['LOAD', 'SPEAK', 'LOAD']);
  assert.equal(await page.getByRole('button', { name: 'Select Bella voice' }).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  await page.reload();
  await help.click();
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  assert.deepEqual(await commands(), ['LOAD', 'SPEAK']);
  assert.equal(await page.evaluate(() => window.commands[0].cachedOnly), true);
  assert.equal(await page.evaluate(() => window.commands.at(-1).voice), 'af_bella');
  const offer = page.getByRole('button', { name: 'Use device voice now', exact: true });
  const stop = page.locator('#btn-speak');
  const beforeOffer = await stop.boundingBox();
  await offer.waitFor();
  assert.deepEqual(await spoken(page), []);
  assert.deepEqual(await stop.boundingBox(), beforeOffer);
  await page.evaluate(() => window.emit('AUDIO_READY', {
    id: window.commands.at(-1).id, sampleRate: 24000, pcm: new Float32Array(2400).fill(0.12).buffer,
  }));
  await offer.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
  assert.deepEqual(await spoken(page), []);
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await help.click();
  await offer.press('Enter');
  await page.locator('.speech-device-status:visible').waitFor();
  await page.evaluate(() => {
    window.utterances.at(-1).onend();
    window.speechMode = 'complete';
  });
  await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
  assert.equal(await page.locator('.speech-voice-name').innerText(), 'Bella');
  assert.equal(await page.locator('.speech-device-status').isVisible(), false);
  await page.evaluate(() => window.emit('AUDIO_READY', {
    id: window.commands.at(-1).id, sampleRate: 24000, pcm: new Float32Array([0.2, 0.4]).buffer,
  }));
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: 'Select Puck (Child)' }).click();
  await page.getByRole('button', { name: 'STOP Puck (Child)', exact: true }).click();
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  assert.deepEqual(await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('freevoice-tts')).state;
    return [s.kokoroVoice, s.activeChildPreset, s.speechPitch, s.speechRate, window.commands[0].voice];
  }), ['am_puck', 'child_puck', 1.25, 0.85, 'am_puck']);
  await page.evaluate(() => window.emit('LOAD_COMPLETE'));
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: 'Use device voice' }).click();
  await page.reload();
  await help.click();
  assert.deepEqual(await commands(), []);
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
});

test('communication waits for Update, defers during speech and restores the message once and avatars offline', async t => {
  previousBuild = true;
  t.after(() => { previousBuild = false; });
  const { page, context } = await newDevice(t, { viewport: landscape, userAgent: 'Android Chrome/130.0 Mobile Safari/537.36' });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.locator('#btn-settings').click();
  await page.locator('#fixedWords').click();
  await page.locator('.settings-back-btn').click();
  await composeHelp(page);
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('please wait');
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await page.locator('#btn-speak').click();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
  const install = page.locator('.android-install-banner');
  await install.waitFor();
  let reloads = 0;
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) reloads++; });
  previousBuild = false;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  const update = page.getByRole('button', { name: 'Update', exact: true });
  await update.waitFor();
  assert.ok(await update.isDisabled());
  assert.equal(await install.isVisible(), false);
  const checkRow = async () => {
    const tabs = await page.locator('#tab-bar').boundingBox();
    for (const card of (await page.locator('#symbol-grid .symbol-card').all()).slice(0, 5)) {
      const box = await card.boundingBox();
      assert.ok(box.y + box.height <= tabs.y, JSON.stringify({ box, tabs }));
    }
  };
  await checkRow();
  await page.getByRole('button', { name: 'Later', exact: true }).press('Enter');
  await install.waitFor();
  await checkRow();
  await update.waitFor({ state: 'hidden' });
  assert.equal(await message(page), 'Message: I need help please wait');
  assert.equal(reloads, 0);
  await page.getByRole('button', { name: 'Stop speaking' }).click();
  await page.locator('#btn-settings').click();
  await page.locator('.settings-back-btn').click();
  await update.waitFor();
  const navigation = page.waitForEvent('framenavigated');
  await update.click();
  await navigation;
  await page.locator('.fixed-words button').first().waitFor();
  assert.equal(await message(page), 'Message: I need help please wait');
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'please wait');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('fv-pending-update-v1')), null);
  assert.deepEqual(await spoken(page), []);
  assert.equal(reloads, 1);
  const characters = await page.evaluate(async () => (await (await fetch('/app/characters/manifest.json')).json()).characters);
  const precached = await page.evaluate(async () => {
    const key = (await caches.keys()).find(k => k.includes('precache'));
    return (await (await caches.open(key)).keys()).filter(r => r.url.includes('/characters/')).map(r => new URL(r.url).pathname);
  });
  assert.deepEqual(precached, ['/app/characters/manifest.json']);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  offline.setDefaultTimeout(10000);
  await offline.goto(origin + '/app/');
  await offline.locator('.fixed-words button').first().waitFor();
  await offline.locator('#btn-settings').click();
  await offline.locator('.settings-avatar-change-btn').click();
  const picker = offline.locator('.settings-avatar-picker');
  // Names need not be unique. Both Marcus portraits should still be available offline.
  for (const { id, name } of characters) {
    await picker.locator(`[data-character="${id}"]`).getByText(name, { exact: true }).waitFor({ state: 'attached' });
  }
  await picker.locator(`[data-character="${characters.at(-1).id}"]`).click();
  await offline.locator('.settings-avatar-frame svg').waitFor();
  assert.equal(await offline.locator('.settings-avatar-name').innerText(), characters.at(-1).name);
});

test('communication install actions work with a keyboard, leave landscape cards and serve all images', async t => {
  for (const android of [true, false]) {
    const userAgent = android ? 'Android Chrome/130.0 Mobile Safari/537.36' : 'iPhone Version/17.0 Mobile Safari/604.1';
    const { page } = await newDevice(t, { userAgent, viewport: phone });
    if (android) {
      await page.locator('#btn-settings').waitFor();
      await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
    } else {
      await page.reload();
    }
    const banner = page.locator(android ? '.android-install-banner' : '.ios-install-banner');
    await banner.waitFor();
    for (const size of sizes.slice(0, 3)) {
      await page.setViewportSize(size);
      for (const action of await banner.locator('button').all()) {
        const box = await action.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44 && box.x >= 0 && box.x + box.width <= size.width);
      }
      if (size === landscape) {
        const grid = await page.locator('#grid-area').boundingBox();
        for (const card of (await page.locator('#symbol-grid .symbol-card').all()).slice(0, 5)) {
          const box = await card.boundingBox();
          assert.ok(box.y >= grid.y && box.y + box.height <= Math.min(size.height, grid.y + grid.height) + 1,
            JSON.stringify({ box, grid, android }));
        }
      }
    }
    await banner.getByRole('button', { name: android ? 'Not Now' : 'Dismiss install instructions' }).press('Enter');
    await banner.waitFor({ state: 'hidden' });
    const results = await page.evaluate(async () => {
      const m = await (await fetch('/app/manifest.json')).json();
      const files = [...m.icons, ...(m.screenshots ?? []), ...m.shortcuts.flatMap(s => s.icons)];
      return Promise.all(files.map(async ({ src }) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        return img.naturalWidth;
      }));
    });
    assert.ok(results.length >= 8 && results.every(n => n > 0));
  }
});

test('a saved device voice survives an empty first list, fallback to default and return of the original', async t => {
  const { page } = await newDevice(t);
  await page.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('freevoice-tts'));
    prefs.state.webSpeechVoiceURI = 'test:saved';
    localStorage.setItem('freevoice-tts', JSON.stringify(prefs));
  });
  await page.addInitScript(() => {
    // Both the launch list and the first user gesture can race voiceschanged.
    window.addEventListener('DOMContentLoaded', () => { speechSynthesis.getVoices = () => []; });
  });
  await page.reload();
  const help = page.locator('.quickfire-btn').first();
  const selected = () => page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI);
  await help.click();
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  assert.equal(await page.evaluate(() => window.utterances[0].voice), undefined);
  const update = async saved => page.evaluate(saved => {
    const list = [
      { voiceURI: 'test:other', name: 'Other', lang: 'en-US', localService: true },
      { voiceURI: 'test:default', name: 'Default', lang: 'en-US', default: true },
    ];
    if (saved) list.push({ voiceURI: 'test:saved', name: 'Saved', lang: 'en-US' });
    speechSynthesis.getVoices = () => list;
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  }, saved);
  for (const saved of [false, true, false, true]) {
    await update(saved);
    await help.click();
    assert.equal(await page.evaluate(() => window.utterances.at(-1).voice.voiceURI), saved ? 'test:saved' : 'test:default');
    assert.equal(await selected(), 'test:saved');
    assert.equal(await page.getByRole('button', { name: 'Try again' }).count(), 0);
    await page.locator('#btn-settings').click();
    await page.locator('.settings-scroll').waitFor();
    await page.locator('.missing-voice').waitFor({ state: saved ? 'hidden' : 'visible' });
    await page.locator('.settings-back-btn').click();
  }
  assert.equal((await spoken(page)).length, 5);
});

test('communication removes stale paired speech when clearing slots and exiting via Type, the indicator or Settings', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  await composeHelp(page);
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('please wait');
  const toggleMode = async () => {
    await page.locator('#btn-settings').click();
    await setting(page, 'First, Then Mode').click();
    await page.locator('.settings-back-btn').click();
  };
  await page.evaluate(() => { window.speechMode = 'fail'; });
  for (const exit of ['type', 'indicator', 'settings']) {
    await toggleMode();
    const words = page.locator('.predictions button');
    const retry = page.getByRole('button', { name: 'Try again' });
    await words.first().click();
    await words.nth(1).click();
    await retry.waitFor();
    if (exit === 'type') {
      await page.locator('.ft-slot-filled').first().click();
      assert.equal(await retry.count(), 0);
      await page.locator('#btn-keyboard').click();
    } else if (exit === 'settings') await toggleMode();
    else await page.locator('.firstthen-indicator').click();
    assert.equal(await retry.count(), 0);
    await page.locator('.show-message-button').click();
    assert.equal(await page.locator('#partner-message-text').innerText(), 'I need help please wait');
    await page.locator('.partner-message-close').click();
  }
});

test('communication keeps a single language and uses the interface voice for mixed text and tiles', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  await page.locator('#btn-keyboard').click();
  const input = page.locator('.speech-keyboard-input');
  await input.fill('I want to go to the park before we sit down for lunch');
  await page.locator('.sentence-edge:not(.end)').waitFor();
  await input.fill('');
  await composeHelp(page);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /Español/ }).click();
  await page.locator('.settings-back-btn').click();
  const speak = page.locator('#btn-speak');
  await speak.click();
  assert.deepEqual((await spoken(page)).at(-1), ['I need help', 'en-US']);
  await input.fill('por favor');
  await speak.click();
  assert.deepEqual((await spoken(page)).at(-1), ['I need help por favor', 'es-ES']);
  await input.fill('');
  await page.locator('.symbol-card[data-picture-id="default-23"]').click();
  await speak.click();
  assert.deepEqual((await spoken(page)).at(-1), ['I need help Espera', 'es-ES']);
});

test('sprint four edits a profile without an avatar and exports the disclosed details after a successful retry', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  const open = async () => {
    await page.locator('#btn-settings').click();
    await page.getByRole('button', { name: 'My Profile', exact: true }).click();
    await page.locator('.profile-scroll').waitFor();
  };
  assert.equal(await page.locator('.speech-bar-identity').count(), 0);
  await open();
  await page.getByText(/Full backups include/).waitFor();
  const region = page.getByLabel('State, province or region');
  const email = page.getByLabel('Caregiver Email');
  const save = page.getByRole('button', { name: 'Save Changes', exact: true });
  const saved = page.locator('.profile-saved-flash.on');
  await page.getByLabel('Country').selectOption('Canada');
  await region.fill('British Columbia');
  await page.getByRole('radio', { name: /Beginner/ }).press('ArrowDown');
  assert.equal(await page.getByRole('radio', { name: /Intermediate/ }).getAttribute('aria-checked'), 'true');
  await email.fill('incorrect@');
  await page.locator('.profile-back-btn').click();
  await page.getByRole('alert').getByText(/valid caregiver email/).waitFor();
  assert.equal(await saved.count(), 0);
  assert.ok(await email.evaluate(input => input === document.activeElement));
  for (const invalid of ['user@bad!domain.example', 'a@-invalid.test']) {
    await email.fill(invalid);
    await page.locator('.profile-error').waitFor();
    assert.equal(await saved.count(), 0);
    assert.ok(await email.evaluate(input => input.validity.typeMismatch));
  }
  await email.fill('');
  await save.click();
  await saved.waitFor();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, ...args) {
      if (value.key === 'userProfile') throw new DOMException('Synthetic failure', 'QuotaExceededError');
      return put.call(this, value, ...args);
    };
    window.resumeWrites = () => { IDBObjectStore.prototype.put = put; };
  });
  await email.fill('contact+care@example.invalid');
  await page.getByText(/Could not save\. Your edits/).waitFor();
  assert.equal(await saved.count(), 0);
  await page.locator('.profile-back-btn').click();
  assert.equal(await email.inputValue(), 'contact+care@example.invalid');
  await page.getByRole('button', { name: 'Return to board with unsaved edits' }).click();
  await open();
  assert.equal(await email.inputValue(), 'contact+care@example.invalid');
  await page.evaluate(() => window.resumeWrites());
  await save.click();
  await saved.waitFor();
  await page.locator('.profile-back-btn').click();
  await page.reload();
  await open();
  assert.equal(await region.inputValue(), 'British Columbia');
  assert.equal(await email.inputValue(), 'contact+care@example.invalid');
  await page.locator('.profile-back-btn').click();
  await page.locator('#btn-settings').click();
  await page.getByText(/Full backups include/).waitFor();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const rows = JSON.parse(await readFile(await (await file).path(), 'utf8')).profile;
  const details = JSON.parse(rows.settings.find(s => s.key === 'userProfile').value);
  assert.equal(details.state, 'British Columbia');
  assert.equal(details.country, 'Canada');
  assert.equal(details.caregiverEmail, 'contact+care@example.invalid');
  assert.equal(details.communicationLevel, 'intermediate');
  await page.getByRole('button', { name: 'My Profile', exact: true }).click();
  await region.fill('');
  await page.locator('.profile-back-btn').click();
  await page.locator('#btn-settings').waitFor();
  await page.reload();
  await open();
  assert.equal(await region.inputValue(), '');
});

test('sprint four keeps a missing device voice through Cancel and previews a confirmed replacement once', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await page.evaluate(() => {
    const voice = JSON.parse(localStorage.getItem('freevoice-tts'));
    voice.state.webSpeechVoiceURI = 'test:missing';
    localStorage.setItem('freevoice-tts', JSON.stringify(voice));
  });
  await page.reload();
  const selected = () => page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI);
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await page.getByRole('button', { name: 'Try again' }).count(), 0);
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  await page.locator('#btn-settings').click();
  await page.getByText('Your saved voice is unavailable. FreeVoice will use a device voice until it returns.').waitFor();
  const choose = page.getByRole('button', { name: 'Choose another device voice' });
  await choose.click();
  await page.locator('.missing-voice select').selectOption('test:en');
  await page.locator('.missing-voice').getByText('Cancel').click();
  assert.equal(await selected(), 'test:missing');
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  await choose.click();
  await page.locator('.missing-voice select').selectOption('test:en');
  await page.locator('.missing-voice').getByRole('button', { name: 'Use this voice', exact: true }).click();
  assert.equal(await selected(), 'test:en');
  assert.deepEqual(await spoken(page), [['I need help', 'en-US'], ['I want to go to the park, please.', 'en-US']]);
  await page.reload();
  await page.locator('.quickfire-btn').first().click();
  assert.equal(await selected(), 'test:en');
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
});

test('sprint four shows silent Help over a full pair without changing words or requesting speech', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('please wait');
  await page.locator('#btn-settings').click();
  await setting(page, 'Speak on Tap').click();
  await setting(page, 'First, Then Mode').click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.predictions button').first().tap();
  await page.locator('.predictions button').nth(1).tap();
  const pair = page.locator('.ft-slot-label');
  const labels = await pair.allTextContents();
  assert.equal(labels.length, 2);
  const help = page.locator('.quickfire-btn').first();
  await help.tap();
  await page.getByRole('dialog').getByText('I need help', { exact: true }).waitFor();
  await page.locator('.partner-message-close').click();
  assert.deepEqual(await pair.allTextContents(), labels);
  await help.press('Enter');
  await page.getByRole('dialog').waitFor();
  for (const index of [0, 1]) {
    const text = await page.evaluate(async index => {
      const dialog = document.querySelector('.partner-message');
      const closed = new Promise(resolve => dialog.addEventListener('close', () => resolve(), { once: true }));
      dialog.querySelector('.partner-message-close').click();
      document.querySelectorAll('.quickfire-btn')[index].click();
      await closed;
      await new Promise(resolve => requestAnimationFrame(resolve));
      return dialog.open && dialog.querySelector('p').textContent;
    }, index);
    assert.equal(text, index === 0 ? 'I need help' : 'Wait');
  }
  await page.keyboard.press('Escape');
  await page.locator('#btn-keyboard').tap();
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'please wait');
  assert.deepEqual(await spoken(page), []);
});

test('sprint five gives Settings named controls, visible PIN keys and single keyboard entry', async t => {
  const { page } = await newDevice(t, { viewport: landscape, hasTouch: true });
  await page.locator('#btn-settings').click();
  await page.getByRole('slider', { name: /Dwell Time/ }).waitFor();
  await page.getByRole('group', { name: 'Grid Columns' }).getByRole('button', { name: '7' }).click();
  assert.equal(await page.getByRole('button', { name: '7', exact: true }).getAttribute('aria-pressed'), 'true');
  for (const size of [landscape, sizes[4]]) {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: 'Require PIN to access Settings' }).click();
    const modal = page.locator('.pin-modal');
    const zero = modal.getByRole('button', { name: '0', exact: true });
    const cancel = modal.getByRole('button', { name: 'Cancel' });
    for (const key of [zero, cancel]) {
      const bounds = await key.boundingBox();
      assert.ok(bounds.height >= 44 && bounds.width >= 44 && bounds.y >= 0 && bounds.y + bounds.height <= size.height);
    }
    await zero.tap();
    await page.keyboard.down('4');
    await page.keyboard.down('4');
    await page.keyboard.up('4');
    assert.equal(await modal.locator('.pin-dot.filled').count(), 2);
    await page.keyboard.press('Backspace');
    assert.equal(await modal.locator('.pin-dot.filled').count(), 1);
    await zero.focus();
    await page.keyboard.press('Tab');
    assert.ok(await modal.getByRole('button', { name: 'Backspace' }).evaluate(n => n.matches(':focus-visible')));
    await page.keyboard.press('Tab');
    assert.ok(await cancel.evaluate(n => n.matches(':focus-visible')));
    await page.keyboard.press('Enter');
    await modal.waitFor({ state: 'hidden' });
  }
  await page.locator('#control-requirePin').click();
  await page.locator('.pin-modal :focus').waitFor();
  for (const digit of '15381538') await page.keyboard.press(digit);
  await page.locator('.pin-modal').waitFor({ state: 'hidden' });
  await page.locator('.settings-back-btn').click();
  await page.locator('#btn-settings').click();
  await page.locator('.pin-modal :focus').waitFor();
  for (const digit of '1538') await page.keyboard.press(digit);
  await page.locator('.settings-scroll').waitFor();
});

test('sprint five fits highlight colors, both word strips, First/Then and an install banner in landscape', async t => {
  const { page } = await newDevice(t, { viewport: landscape, hasTouch: true, userAgent: 'Android Chrome/130.0 Mobile' });
  await page.locator('#btn-settings').click();
  await page.locator('#fixedWords').click();
  await page.locator('#control-firstThenMode').click();
  await page.locator('.settings-back-btn').click();
  await page.getByRole('tab', { name: 'FEELINGS' }).tap();
  for (const word of ['Disappointed', 'Embarrassed']) {
    await page.locator('.symbol-label').filter({ hasText: word }).tap();
  }
  await page.getByRole('tab', { name: 'HOME', exact: true }).tap();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true })));
  await page.locator('.android-install-banner').waitFor();
  await page.locator('#btn-highlight').press('Enter');
  const palette = page.locator('.palette-swatch');
  assert.equal(await palette.count(), 7);
  assert.deepEqual(await page.locator('.ft-slot-label').allTextContents(), ['Disappointed', 'Embarrassed']);
  for (const size of [landscape, phone, sizes[4]]) {
    await page.setViewportSize(size);
    for (const label of await page.locator('.ft-slot-label').all()) {
      assert.ok(await label.evaluate(n => n.clientWidth >= n.scrollWidth && n.clientHeight >= n.scrollHeight));
    }
    if (size !== sizes[4]) {
      for (const sel of ['.fixed-words button', '.predictions button', '.quickfire-btn', '#symbol-grid .symbol-card']) {
        assert.ok(await page.locator(sel).first().evaluate(n => {
          const r = n.getBoundingClientRect();
          return n.contains(document.elementFromPoint(r.left + 12, r.bottom - 6));
        }), sel);
      }
    }
    for (const color of await palette.all()) {
      await color.scrollIntoViewIfNeeded();
      const b = await color.boundingBox();
      assert.ok(b.x >= 0 && b.y >= 0 && b.width >= 44 && b.x + b.width <= size.width && b.y + b.height <= size.height);
    }
    await palette.first().tap();
    await palette.last().press('Enter');
    assert.equal(await palette.last().getAttribute('aria-pressed'), 'true');
  }
});

async function editedFeelings(page) {
  await page.evaluate(async bytes => {
    const db = await new Promise(resolve => {
      const req = indexedDB.open('FreeVoiceDB');
      req.onsuccess = () => resolve(req.result);
    });
    const tx = db.transaction('symbolOverrides', 'readwrite');
    tx.objectStore('symbolOverrides').put({ id: 'default-99', label: 'ZZ basket', phrase: 'Test recording',
      imageUrl: 'data:image/png;base64,AQID', audioMime: 'audio/wav', audioBlob: Uint8Array.from(bytes).buffer });
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); });
    db.close();
  }, makeWav());
  await page.reload();
  await page.getByRole('tab', { name: 'FEELINGS' }).click();
  await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
}

test('sprint five sorts edited captions only by explicit request in the displayed language', async t => {
  const { page } = await newDevice(t);
  await editedFeelings(page);
  const labels = () => page.locator('#symbol-grid .grid-cell .symbol-label span').allTextContents();
  const sort = async language => {
    await page.locator('#btn-settings').click();
    const notice = page.waitForEvent('dialog').then(d => d.accept());
    await page.getByRole('button', { name: /^(Sort|Ordenar) A-Z$/ }).click();
    await notice;
    await page.locator('.settings-back-btn').click();
    await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
    const captions = await labels();
    assert.deepEqual(captions, [...captions].sort(new Intl.Collator(language, { sensitivity: 'base', numeric: true }).compare));
    assert.equal(captions.at(-1), 'ZZ basket');
    return captions;
  };
  const english = await sort('en');
  await page.reload();
  await page.getByRole('tab', { name: 'FEELINGS' }).click();
  await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
  assert.deepEqual(await labels(), english);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /Español/ }).click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
  const before = await labels();
  assert.notDeepEqual(before, english);
  assert.notDeepEqual(await sort('es'), before);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /English/ }).click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
  assert.notDeepEqual(await labels(), english);
});

test('sprint five previews a shared board before handoff or import, without changing a draft', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await editedFeelings(page);
  await page.evaluate(() => {
    window.localShares = [];
    Object.defineProperty(navigator, 'share', { configurable: true, value: async data => window.localShares.push(data.url) });
  });
  await page.locator('#btn-settings').click();
  const share = page.getByRole('button', { name: 'Share Link', exact: true });
  const dialog = page.locator('.board-link-dialog');
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  await share.tap();
  await dialog.getByRole('heading', { name: /Feelings/i }).waitFor();
  await checkBackdropTab(page, dialog);
  const counts = await dialog.locator('dd').allTextContents();
  assert.deepEqual(counts.slice(2), ['1', '1', '0']);
  await cancel.tap();
  assert.equal(await page.evaluate(() => window.localShares.length), 0);
  await share.tap();
  await dialog.getByRole('button', { name: 'Share', exact: true }).press('Enter');
  const urls = await page.evaluate(() => window.localShares);
  assert.equal(urls.length, 1);
  const fragment = new URL(urls[0]).hash;
  assert.ok(fragment.startsWith('#board='));
  await page.locator('.settings-back-btn').click();
  await page.getByRole('tab', { name: 'HOME', exact: true }).click();
  await page.locator('#btn-keyboard').click();
  await page.locator('.speech-keyboard-input').fill('unsent draft');
  const copies = page.locator('#symbol-grid .symbol-label').filter({ hasText: /^Feelings$/i });
  const open = async hash => {
    await page.evaluate(hash => { location.hash = hash; }, hash);
    await dialog.waitFor();
    assert.equal(new URL(page.url()).hash, '');
  };
  await open('#board=malformed');
  assert.equal(await dialog.getByRole('button', { name: 'Import' }).count(), 0);
  await page.keyboard.press('Escape');
  await open(fragment);
  assert.deepEqual(await dialog.locator('dd').allTextContents(), counts);
  await cancel.tap();
  assert.equal(await copies.count(), 1);
  await open(fragment);
  await dialog.getByRole('button', { name: 'Import' }).tap();
  await dialog.getByText('Added a copy to Home.').waitFor();
  await page.keyboard.press('Shift+Tab');
  const close = dialog.getByRole('button', { name: 'Close' });
  assert.ok(await close.evaluate(b => document.activeElement === b));
  await close.tap();
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'unsent draft');
  await page.reload();
  await copies.nth(1).waitFor();
  assert.equal(await copies.count(), 2);
  assert.equal(await dialog.count(), 0);
  await copies.last().click();
  await page.locator('.symbol-label').filter({ hasText: 'ZZ basket' }).waitFor();
  await page.goto(origin + '/app/?keep=yes&board=' + fragment.slice(7));
  await dialog.waitFor();
  assert.equal(new URL(page.url()).search, '?keep=yes');
  await cancel.click();
  await page.reload();
  await copies.nth(1).waitFor();
  assert.equal(await copies.count(), 2);
});

test('sprint five keeps failed and successful clipboard feedback visible after zoom', async t => {
  const { page } = await newDevice(t, { viewport: sizes[4], hasTouch: true });
  await page.evaluate(() => {
    window.attempts = 0;
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText() { if (window.attempts++ === 0) throw new Error('Clipboard unavailable'); },
    } });
  });
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: 'Share Link' }).click();
  const dialog = page.locator('.board-link-dialog');
  const copy = dialog.getByRole('button', { name: 'Copy link' });
  await dialog.locator('h2:focus').waitFor();
  assert.ok(await dialog.locator('dd').last().evaluate(n => n.getBoundingClientRect().bottom <= innerHeight));
  for (const role of ['alert', 'status']) {
    await copy.tap();
    const feedback = dialog.getByRole(role);
    await feedback.waitFor();
    assert.ok(await feedback.evaluate(n => {
      const rect = n.getBoundingClientRect();
      return n === document.activeElement && rect.top >= 0 && rect.bottom <= innerHeight;
    }));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await dialog.locator('button').last().evaluate(b => document.activeElement === b));
    await page.keyboard.press('Tab');
    assert.ok(await dialog.locator('button').first().evaluate(b => document.activeElement === b));
  }
  assert.equal(await page.evaluate(() => window.attempts), 2);
});

test('sprint five leaves personal words tappable while editing at 200% layout zoom', async t => {
  const { page } = await newDevice(t, { viewport: sizes[4], hasTouch: true });
  await page.evaluate(async () => {
    const db = await new Promise(resolve => {
      const request = indexedDB.open('FreeVoiceDB');
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction('symbols', 'readwrite');
    for (const [i, suffix] of ['East', 'West'].entries()) {
      const label = 'A long personal caption ' + suffix;
      tx.objectStore('symbols').add({
        id: 'user-' + suffix, boardId: 'home', order: 24 + i, label, phrase: label, emoji: '⭐',
        color: '#357023', isCategory: false,
      });
    }
    await new Promise(resolve => { tx.oncomplete = resolve; });
    db.close();
  });
  await page.reload();
  await page.locator('#btn-settings').click();
  await page.locator('#control-editMode').click();
  await page.locator('.settings-back-btn').click();
  const word = page.locator('.symbol-card').filter({ hasText: 'A long personal caption East' });
  await word.evaluate(n => n.scrollIntoView({ block: 'center' }));
  await word.tap();
  await page.locator('#cbm-name').waitFor();
  // The editor mounts with empty fields and fills them in an effect. Wait for the value.
  await page.waitForFunction(() => document.querySelector('#cbm-name')?.value === 'A long personal caption East');
  assert.deepEqual(await spoken(page), []);
});

test('picture trial reopens with every image available offline and rolls back without a network', async t => {
  const { context, page } = await newDevice(t, { viewport: phone });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.locator('#btn-settings').click();
  await page.locator('#picture-pack').click();
  await page.locator('#picture-pack[aria-checked=true][aria-disabled=false]').waitFor();
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  offline.setDefaultTimeout(10000);
  await offline.goto(origin + '/app/');
  await offline.locator('#symbol-grid [data-picture=help]').waitFor();
  const files = await offline.evaluate(async () => {
    const cache = await Promise.all((await caches.keys()).map(async k => (await caches.open(k)).keys()));
    const pictures = cache.flat().filter(req => req.url.includes('/symbols/pilot-v1/') && req.url.includes('.webp'));
    return Promise.all(pictures.map(async req => {
      const img = new Image();
      img.src = req.url.split('?')[0];
      await img.decode();
      return img.naturalWidth;
    }));
  });
  assert.deepEqual(files, Array(23).fill(256));
  await offline.locator('#btn-settings').click();
  await offline.locator('#picture-pack').click();
  await offline.locator('#picture-pack[aria-checked=false][aria-disabled=false]').waitFor();
  await offline.reload();
  await offline.locator('#symbol-grid .symbol-card').first().waitFor();
  assert.equal(await offline.locator('.pilot-image').count(), 0);
});

test('picture trial repairs an evicted cache file on retry before the next offline restart', async t => {
  const { context, page } = await newDevice(t, { viewport: { width: 422, height: 195 } });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.locator('#btn-settings').click();
  await page.locator('#picture-pack').click();
  await page.locator('#picture-pack[aria-checked=true][aria-disabled=false]').waitFor();
  const removed = await page.evaluate(async () => {
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      const req = (await cache.keys()).find(req => req.url.includes('/symbols/pilot-v1/yes.webp'));
      if (req) return cache.delete(req);
    }
    return false;
  });
  assert.equal(removed, true);
  await page.close();
  await context.setOffline(true);
  const cold = await context.newPage();
  cold.setDefaultTimeout(9000);
  await cold.goto(origin + '/app/');
  await cold.locator('#btn-settings').click();
  await cold.locator('.picture-trial [role=alert]').waitFor();
  assert.equal(await cold.locator('#picture-pack').getAttribute('aria-checked'), 'false');
  await context.setOffline(false);
  await cold.locator('.picture-actions button').first().click();
  await cold.locator('#picture-pack[aria-checked=true][aria-disabled=false]').waitFor();
  await cold.close();
  await context.setOffline(true);
  const repaired = await context.newPage();
  repaired.setDefaultTimeout(9000);
  await repaired.goto(origin + '/app/');
  await repaired.locator('#symbol-grid [data-picture=yes]').waitFor();
});

test('unavailable picture trial cannot prevent a first offline board install', { timeout: 30000 }, async t => {
  missingPilotFile = true;
  t.after(() => { missingPilotFile = false; });
  const { context, page } = await newDevice(t, { viewport: phone });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.locator('#btn-settings').click();
  await page.locator('#picture-pack').click();
  const alert = page.locator('.picture-trial [role=alert]');
  await alert.waitFor();
  assert.equal(await page.locator('#picture-pack').getAttribute('aria-checked'), 'false');
  await context.setOffline(true);
  await page.reload();
  await page.locator('#symbol-grid .symbol-card').first().waitFor();
  assert.equal(await page.locator('.pilot-image').count(), 0);
  missingPilotFile = false;
  await context.setOffline(false);
  await page.locator('#btn-settings').click();
  await page.locator('#picture-pack').click();
  await page.locator('#picture-pack[aria-checked=true]').waitFor();
  await context.setOffline(true);
  await page.reload();
  await page.locator('#symbol-grid [data-picture=yes]').waitFor();
});

test('Ocean at high zoom reveals failed speech from Type and Search and starts each partner reading at the beginning', async t => {
  const { page } = await newDevice(t, { hasTouch: true, viewport: { width: 422, height: 195 } });
  const tap = selector => page.locator(selector).first().tap();
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await tap('.settings-back-btn');
  await tap('#btn-keyboard');
  const input = page.locator('.speech-keyboard-input');
  const message = 'I need a break. '.repeat(12);
  await input.fill(message);
  await tap('.show-message-button');
  const text = page.locator('#partner-message-text');
  await text.evaluate(p => { p.scrollTop = p.scrollHeight; });
  assert.ok(await text.evaluate(p => p.scrollTop > 0));
  await tap('.partner-message-close');
  await input.fill('Another message. ' + message);
  await tap('.show-message-button');
  assert.equal(await text.evaluate(p => p.scrollTop), 0);
  await tap('.partner-message-close');
  await input.fill('My message');
  await page.evaluate(() => { window.speechMode = 'fail'; });
  for (const control of ['#btn-speak', '.search-trigger-btn']) {
    await tap(control);
    if (control === '.search-trigger-btn') {
      await page.locator('.search-input').fill('cold');
      await tap('.search-result-item');
    }
    await page.waitForFunction(() => {
      const box = document.querySelector('.speech-failure')?.getBoundingClientRect();
      return box && box.top >= 0 && box.bottom <= document.querySelector('#tab-bar').getBoundingClientRect().top;
    });
    await tap('.speech-failure button:last-child');
  }
});

test('Ocean shows the backup warning before actions even with a long filename at high zoom', async t => {
  const { page } = await newDevice(t, { viewport: { width: 422, height: 195 } });
  await page.locator('#btn-settings').click();
  await page.locator('#theme-ocean').click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const json = await readFile(await (await download).path());
  await chooseJson(page, 'Replace all', { name: 'School profile for testing '.repeat(8) + '.json', mimeType: 'application/json', buffer: json });
  const checkWarning = async () => {
    await page.waitForFunction(() => document.activeElement.id === 'replace-title');
    const warning = await page.locator('#replace-step p').first().boundingBox();
    assert.ok(warning.y >= 0 && warning.y + warning.height <= 195);
    const cancel = await page.locator('.replace-buttons .cancel').boundingBox();
    assert.ok(cancel.y >= 0 && cancel.y + cancel.height <= 195);
  };
  await checkWarning();
  const safety = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety copy' }).click();
  const verified = await (await safety).path();
  await chooseJson(page, 'Verify safety copy', { name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForFunction(() => document.activeElement.id === 'replace-error');
  await chooseJson(page, 'Verify safety copy', verified);
  await page.locator('.replace-buttons .replace-action').waitFor();
  await checkWarning();
  await page.locator('.replace-buttons .cancel').click();
});

test('verified Replace all warns about the message before fresh PIN approval in English and Spanish', async t => {
  for (const theme of ['classic', 'ocean', 'high-contrast']) {
    const es = theme === 'high-contrast';
    const notice = es ? 'Se borrarán el mensaje actual y el borrador escrito.'
      : 'This will clear the current message and typed draft.';
    const replace = es ? 'Reemplazar todo' : 'Replace all';
    const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
    await openProtectedSettings(page);
    if (es) {
      await page.evaluate(() => localStorage.setItem('fv_language', 'es'));
      await page.reload();
    } else {
      await page.locator('.settings-back-btn').click();
    }

    const word = page.locator('#symbol-grid .symbol-card:not(:has(.symbol-card-nav-indicator))').first();
    await word.tap();
    const tokens = page.locator('#speech-output .speech-token');
    const selected = await tokens.first().innerText();
    const typed = es ? 'un momento' : 'one moment';
    await page.locator('#btn-keyboard').click();
    const input = page.locator('.speech-keyboard-input');
    await input.fill(typed);
    const settings = async () => {
      await page.locator('#btn-settings').click();
      await enterPin(page, '1538');
      await page.locator('.pin-modal').waitFor({ state: 'hidden' });
    };
    await settings();
    if (theme === 'classic') {
      await page.locator('#theme-classic').click();
      await page.locator('#theme-classic[aria-pressed=true]').waitFor();
    } else {
      await page.locator('#theme-ocean[aria-pressed=true]').waitFor();
    }
    if (es) {
      await page.getByRole('button', { name: 'Alto Contraste', exact: true }).click();
      await page.locator('[data-ocean].card-style-high-contrast').waitFor();
    }
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: es ? 'Exportar JSON' : 'Export JSON' }).click();
    const buffer = await readFile(await (await download).path());
    const file = { name: 'School profile for testing '.repeat(8) + '.json', mimeType: 'application/json', buffer };
    await page.locator('#fixedWords').click();
    const dialog = page.locator('.safety-copy');
    const warning = dialog.locator('#replace-message-warning');
    const submit = dialog.getByRole('button', { name: replace, exact: true });
    const verify = async () => {
      await chooseJson(page, replace, file);
      await dialog.waitFor();
      assert.equal(await warning.count(), 0);
      const safety = page.waitForEvent('download');
      await dialog.getByRole('button', { name: es ? 'Descargar copia de seguridad' : 'Download safety copy' }).click();
      const copy = await (await safety).path();
      assert.equal(await warning.count(), 0);
      await chooseJson(page, es ? 'Verificar copia' : 'Verify safety copy', copy);
      await submit.waitFor();
      await page.waitForFunction(() => document.activeElement.id === 'replace-title');
      assert.equal(await warning.innerText(), notice);
      assert.equal(await submit.getAttribute('aria-describedby'), 'replace-message-warning');
      assert.ok(await warning.evaluate(node => {
        const panel = node.closest('.safety-copy');
        const box = node.getBoundingClientRect();
        const bounds = panel.getBoundingClientRect();
        return box.top >= bounds.top && box.bottom <= bounds.bottom &&
          box.bottom <= panel.querySelector('strong').getBoundingClientRect().top &&
          panel.scrollWidth === panel.clientWidth;
      }));
    };

    await page.setViewportSize({ width: 422, height: 195 });
    await verify();
    await submit.press('Enter');
    const pin = page.locator('.pin-modal');
    await pin.waitFor();
    assert.equal(await pin.getAttribute('aria-describedby'), 'pin-instruction');
    const pinTitle = es ? 'Se requiere el PIN' : 'Parent PIN Required';
    assert.equal(await pin.getAttribute('aria-label'), pinTitle);
    assert.equal(await pin.locator('.pin-title').innerText(), pinTitle);
    assert.equal(await pin.locator('#pin-instruction').innerText(), es
      ? 'Introduce tu PIN para confirmar esta acción.' : 'Enter your PIN to confirm this action');
    // Classic uses translucent ink. Composite it over each control and dialog surface.
    const ratios = await pin.evaluate(node => {
      const over = (color, base) => {
        const [r, g, b, alpha = 1] = color.match(/[\d.]+/g).map(Number);
        return [r, g, b].map((c, i) => c * alpha + base[i] * (1 - alpha));
      };
      const luminance = rgb => {
        const [r, g, b] = rgb.map(n => n / 255)
          .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const panel = over(getComputedStyle(node).backgroundColor, [255, 255, 255]);
      return ['.pin-title', '#pin-instruction', '.pin-cancel', '.pin-dot'].map(selector => {
        const css = getComputedStyle(node.querySelector(selector));
        const surface = over(css.backgroundColor, panel);
        const ink = luminance(over(selector === '.pin-dot' ? css.borderColor : css.color, surface));
        const paper = luminance(surface);
        return (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
      });
    });
    assert.ok(ratios.every(ratio => ratio >= 4.5), ratios.join(', '));
    assert.equal(await page.locator('.pin-dot.filled').count(), 0);
    await page.keyboard.press('Escape');
    await warning.waitFor();
    assert.equal(await warning.innerText(), notice);
    await dialog.locator('.cancel').tap();
    await page.locator('.settings-back-btn').tap();
    assert.equal(await tokens.count(), 1);
    assert.equal(await tokens.first().innerText(), selected);
    assert.equal(await input.inputValue(), typed);
    await page.locator('.fixed-words button').first().waitFor();

    await settings();
    await verify();
    await submit.tap();
    await page.locator('.pin-modal').waitFor();
    assert.equal(await page.locator('.pin-dot.filled').count(), 0);
    await enterPin(page, '1538');
    await page.locator('#btn-settings').waitFor();
    assert.equal(await page.locator('.fixed-words').count(), 0);
    assert.equal(await tokens.count(), 0);
    await page.locator('#btn-keyboard').click();
    assert.equal(await input.inputValue(), '');
  }
});

test('Ocean shows editor errors after invalid audio and a failed Enter save without discarding edits', async t => {
  const { page } = await newDevice(t, { viewport: { width: 422, height: 195 } });
  await page.locator('#btn-settings').click();
  await page.locator('#theme-ocean').click();
  await page.locator('.settings-back-btn').click();
  await page.locator('#symbol-grid button:not([aria-label*=category])').first().click({ button: 'right' });
  await page.locator('.cbm-voice-option:nth-child(2)').click();
  await page.locator('.voice-recorder input[type=file]').setInputFiles({
    name: 'broken.wav', mimeType: 'audio/wav', buffer: Buffer.from('invalid'),
  });
  await page.waitForFunction(() => {
    const box = document.querySelector('.voice-rec-error')?.getBoundingClientRect();
    return box && box.top >= 0 && box.bottom <= innerHeight;
  });
  await page.locator('.cbm-voice-option').first().click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'symbolOverrides') throw new DOMException('Unavailable', 'QuotaExceededError');
      return put.apply(this, args);
    };
  });
  await page.locator('#cbm-phrase').fill('Test phrase');
  await page.locator('#cbm-phrase').press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('.editor-footer [role=alert]'));
  const box = await page.locator('.editor-footer').boundingBox();
  assert.ok(box.y >= 0 && box.y + box.height <= 195);
  assert.equal(await page.locator('#cbm-phrase').inputValue(), 'Test phrase');
});

test('full backups restore the two Marcus identities and no avatar on a new offline device', async t => {
  const source = await newDevice(t);
  await source.page.locator('#btn-settings').click();
  for (const id of ['char_011', 'char_029', null]) {
    await source.page.locator('.settings-avatar-change-btn').click();
    if (id) await source.page.locator(`[data-character="${id}"]`).click();
    else await source.page.locator('.character-skip').click();
    const download = source.page.waitForEvent('download');
    await source.page.getByRole('button', { name: 'Export JSON' }).click();
    const file = await (await download).path();
    assert.equal(JSON.parse(await readFile(file, 'utf8')).profile.preferences.characterId, id);

    const { page, context } = await newDevice(t);
    await page.locator('#btn-settings').click();
    if (id === null) {
      await page.locator('.settings-avatar-change-btn').click();
      await page.locator('[data-character=char_028]').click();
    }
    await chooseJson(page, 'Replace all', file);
    const safety = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download safety copy' }).click();
    await chooseJson(page, 'Verify safety copy', await (await safety).path());
    await page.getByRole('dialog').getByRole('button', { name: 'Replace all' }).click();
    await page.waitForFunction(value =>
      JSON.parse(localStorage.getItem('freevoice-character'))?.state.selectedCharacterId === value, id);
    await page.locator('#btn-settings').waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.close();
    await context.setOffline(true);
    const offline = await context.newPage();
    offline.setDefaultTimeout(8000);
    await offline.goto(origin + '/app/');
    await offline.locator('#btn-settings').waitFor();
    const restored = await offline.evaluate(() => JSON.parse(localStorage.getItem('freevoice-character')));
    assert.deepEqual(restored, { state: { selectedCharacterId: id }, version: 0 });
    if (id) {
      await offline.locator('.speech-bar-avatar :is(img, svg)').first().waitFor();
      await offline.locator('#btn-settings').click();
      await offline.locator('.settings-avatar-change-btn').click();
      assert.equal(await offline.locator('.character-choice[aria-pressed=true]').getAttribute('data-character'), id);
    } else {
      assert.equal(await offline.locator('.speech-bar-identity').count(), 0);
    }
    await context.close();
  }
});

test('adult expression files match the 24 labels, keep transparent margins and stay out of the shell', async () => {
  const root = new URL('../dist/app/characters/', import.meta.url);
  const { characters } = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  assert.equal(new Set(characters.map(c => c.id)).size, characters.length);
  const worker = await readFile(new URL('../sw.js', root), 'utf8');
  const previous = new Set();
  for (const id of ['char_028', 'char_029', 'char_030']) {
    assert.equal(characters.find(c => c.id === id).ageGroup, 'adult');
    const portrait = sharp(await readFile(new URL('preview/' + id + '.webp', root)));
    assert.equal((await portrait.metadata()).width, 384);
    const dir = new URL('symbols/' + id + '/emotions/', root);
    const files = await readdir(dir);
    const reference = new URL('symbols/char_001/emotions/', root);
    const expected = (await readdir(reference)).filter(f => f.endsWith('.webp'));
    assert.equal(expected.length, 24);
    assert.deepEqual(files.sort(), expected.sort());
    for (const file of files) {
      const bytes = await readFile(new URL(file, dir));
      previous.add(bytes.toString('base64'));
      const { data, info } = await sharp(bytes).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height], [500, 500]);
      assert.ok(data.filter(a => a > 200).length > 50000, file + ' is mostly empty');
      for (let j = 0; j < 500; j++) {
        assert.ok(Math.max(data[j], data[499 * 500 + j], data[j * 500], data[j * 500 + 499]) < 128, file);
      }
    }
    assert.ok(worker.includes('assets/' + id + '-'));
    assert.ok(!worker.includes('/symbols/' + id + '/emotions'));
  }
  assert.equal(previous.size, 72);
});

test('the six bundled juice and soda images work after a cold offline reopen', async t => {
  const { context, page } = await newDevice(t, { viewport: { width: 768, height: 1024 }, hasTouch: true });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  offline.setDefaultTimeout(8000);
  await offline.goto(origin + '/app/');
  const at = (surface, n) => offline.locator(surface + '[data-picture-id="default-' + n + '"]');
  const card = id => at('.symbol-card', id);
  const verify = async (location, name) => {
    const img = location.locator('img');
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(image => image.decode());
    assert.equal(await img.getAttribute('src'), '/app/symbols/drinks/' + name + '.webp');
  };
  for (const [category, choices] of [[139, [[148, 'orange_juice'], [149, 'apple_juice'], [150, 'grape_juice'],
    [151, 'pineapple_juice'], [153, 'cranberry_juice']]], [140, [[158, 'root_beer']]]]) {
    await offline.getByRole('tab', { name: /food/i }).press('Enter');
    await card(132).tap();
    await card(category).tap();
    for (const [id, name] of choices) {
      await verify(card(id), name);
      await card(id).tap();
      await verify(at('.speech-token', id), name);
    }
  }
  assert.deepEqual(await spoken(offline), ['Drink orange juice please', 'Drink apple juice please',
    'Drink grape juice please', 'Drink pineapple juice', 'Drink cranberry juice', 'Drink root beer'].map(text => [text, 'en-US']));
});

test('one message-bar tap reads the entire draft during tile speech and Stop remains immediate', async t => {
  const { page } = await newDevice(t, { hasTouch: true, viewport: phone });
  await page.evaluate(() => { window.speechMode = 'hold'; });
  const tile = page.locator('#symbol-grid .symbol-card:not(:has(.symbol-card-nav-indicator))');
  await tile.nth(0).tap();
  await tile.nth(1).tap();
  const bar = page.locator('#speech-output');
  const draft = (await bar.getAttribute('aria-label')).replace(/^Message: /, '');
  assert.equal(await bar.locator('.speech-token').count(), 2);
  const stop = page.getByRole('button', { name: 'Stop speaking' });
  await stop.waitFor();
  const before = (await spoken(page)).length;
  await bar.tap();
  assert.equal((await spoken(page)).length, before + 1);
  assert.equal((await spoken(page)).at(-1)[0], draft);
  assert.equal(await bar.getAttribute('role'), 'button');
  assert.equal(await bar.evaluate(el => el.tabIndex), 0);
  await bar.press('Enter');
  await bar.press('Space');
  assert.deepEqual((await spoken(page)).slice(-2).map(([text]) => text), [draft, draft]);
  await stop.tap();
  await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
  assert.equal((await spoken(page)).length, before + 3);
  assert.equal(await bar.getAttribute('aria-label'), 'Message: ' + draft);
});

test('every new PIN session clears partial digits and errors, including unlock then Reset Everything', async t => {
  const { page } = await newDevice(t, { viewport: phone });
  const clean = async () => {
    await page.locator('.pin-modal').waitFor();
    assert.equal(await page.locator('.pin-dot.filled').count(), 0);
    assert.equal(await page.locator('.pin-error').count(), 0);
  };
  await page.locator('#btn-settings').click();
  const toggle = page.locator('.settings-row').filter({hasText:'Require PIN'}).getByRole('button');
  await toggle.click();
  await clean();
  await enterPin(page, '12');
  await page.keyboard.press('Escape');
  await toggle.click();
  await clean();
  await enterPin(page, '1538');
  await enterPin(page, '1538');
  await page.locator('.pin-modal').waitFor({state:'hidden'});
  await page.locator('.settings-back-btn').click();
  await page.locator('#btn-settings').click();
  await clean();
  await enterPin(page, '1111');
  await page.locator('.pin-error').waitFor();
  await page.keyboard.press('Escape');
  const reopen = page.getByRole('button', { name: 'Enter PIN', exact: true });
  await reopen.waitFor();
  assert.equal(await page.locator('.settings-scroll').count(), 0);
  await reopen.press('Enter');
  await clean();
  await enterPin(page, '1538');
  for (const name of ['Reset Everything', 'Change PIN', 'Remove PIN', 'Reset Everything']) {
    await page.getByRole('button', { name: new RegExp(name) }).click();
    await clean();
    await enterPin(page, '29');
    await page.locator('.pin-cancel').click();
  }
});

test('only the verified final step announces replacement of a Settings PIN in either language', async t => {
  for (const es of [false, true]) {
    const { page } = await newDevice(t, { viewport: phone });
    await openProtectedSettings(page);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export JSON' }).click();
    const file = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    if (es) {
      await page.evaluate(() => localStorage.setItem('fv_language', 'es'));
      await page.reload();
      await page.locator('#btn-settings').click();
      await page.locator('.pin-cancel').click();
      await page.getByRole('button', { name: 'Ingresar PIN', exact: true }).click();
      await enterPin(page, '1538');
    }
    const label = es ? 'Reemplazar todo' : 'Replace all';
    const panel = page.locator('.safety-copy');
    const warning = panel.locator('#replace-pin-warning');
    await page.setViewportSize({ width: 422, height: 195 });
    for (const remove of [false, true]) {
      if (remove) file.profile.settings = file.profile.settings.filter(s => !s.key.startsWith('parentPin'));
      else file.profile.settings.find(s => s.key === 'parentPin').value = 'different';
      await chooseJson(page, label, { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      const safety = page.waitForEvent('download');
      await panel.getByRole('button', { name: es ? 'Descargar copia de seguridad' : 'Download safety copy' }).click();
      const copy = await (await safety).path();
      assert.equal(await warning.count(), 0);
      await chooseJson(page, es ? 'Verificar copia' : 'Verify safety copy', copy);
      assert.equal(await warning.innerText(), remove
        ? (es ? 'Esta copia de seguridad eliminará tu PIN de Ajustes.' : 'This backup will remove your Settings PIN.')
        : (es ? 'Se usará el PIN guardado en la copia de seguridad.' : 'This backup will use the PIN saved in the backup.'));
      assert.ok(await warning.evaluate(el => {
        const box = el.getBoundingClientRect();
        const panel = el.closest('.safety-copy').getBoundingClientRect();
        return box.top >= panel.top && box.bottom <= panel.bottom;
      }));
      assert.match(await panel.getByRole('button', { name: label }).getAttribute('aria-describedby'), /replace-pin-warning/);
      await page.keyboard.press('Escape');
    }
  }
});

test('Spanish device settings explain temporary fallback, preview the replacement and keep Spanish speech', async t => {
  const { page } = await newDevice(t, { hasTouch: true, viewport: phone });
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('freevoice-tts'));
    stored.state.webSpeechVoiceURI = 'test:lost';
    localStorage.setItem('freevoice-tts', JSON.stringify(stored));
    localStorage.setItem('fv_language', 'es');
  });
  await page.reload();
  await page.evaluate(() => {
    speechSynthesis.getVoices = () => [
      { voiceURI: 'test:es', lang: 'es-ES', name: 'Spanish', default: true },
      { voiceURI: 'test:mx', lang: 'es-MX', name: 'Spanish Mexico' },
      { voiceURI: 'test:en', lang: 'en-US', name: 'English' },
    ];
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  });
  await page.locator('#btn-settings').tap();
  const notice = page.locator('.missing-voice');
  assert.match(await notice.innerText(), /FreeVoice usará una voz del dispositivo/);
  await notice.getByRole('button', { name: 'Elegir otra voz del dispositivo' }).tap();
  assert.deepEqual(await notice.locator('option').evaluateAll(list => list.map(el => el.value)), ['', 'test:es', 'test:mx']);
  await page.evaluate(() => {
    window.savedList = speechSynthesis.getVoices;
    speechSynthesis.getVoices = () => window.savedList().filter(v => v.lang === 'en-US');
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  });
  await notice.locator('option').filter({ hasText: 'No hay voces en español disponibles' }).waitFor({ state: 'attached' });
  await page.evaluate(() => {
    speechSynthesis.getVoices = window.savedList;
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  });
  await notice.locator('select').selectOption('test:mx');
  await notice.getByRole('button', { name: 'Cancelar' }).tap();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI), 'test:lost');
  await notice.getByRole('button', { name: 'Elegir otra voz del dispositivo' }).tap();
  await notice.locator('select').selectOption('test:mx');
  await notice.getByRole('button', { name: 'Usar esta voz' }).tap();
  await notice.waitFor({ state: 'hidden' });
  assert.deepEqual(await spoken(page), [['Quiero ir al parque, por favor.', 'es-MX']]);
  await page.locator('.settings-back-btn').click();
  await page.locator('.quickfire-btn').first().tap();
  assert.deepEqual(await page.evaluate(() => window.utterances.map(u => u.voice.voiceURI)), ['test:mx', 'test:mx']);
  assert.deepEqual((await spoken(page)).at(-1), ['Necesito ayuda', 'es-MX']);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /English/ }).click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await page.evaluate(() => window.utterances.at(-1).voice.voiceURI), 'test:en');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI), 'test:mx');
});

for (const [language, deviceTag, otherTag, phrase] of [
  ['en', 'en_US', 'es_ES', 'I need help'],
  ['es', 'es_ES', 'en_US', 'Necesito ayuda'],
]) {
  test('Android ' + deviceTag + ' voices support saved speech, fallback, return and replacement', async t => {
    const { page } = await newDevice(t, { hasTouch: true, viewport: phone });
    await page.evaluate(language => {
      const prefs = JSON.parse(localStorage.getItem('freevoice-tts'));
      prefs.state.webSpeechVoiceURI = 'test:saved';
      localStorage.setItem('freevoice-tts', JSON.stringify(prefs));
      localStorage.setItem('fv_language', language);
    }, language);
    await page.reload();

    const refresh = saved => page.evaluate(({ saved, deviceTag, otherTag }) => {
      const voices = [
        { name: 'Other language', voiceURI: 'test:other', lang: otherTag, default: true },
        { name: 'Fallback', voiceURI: 'test:default', lang: deviceTag, default: true },
        { name: 'Replacement', voiceURI: 'test:new', lang: deviceTag },
      ];
      if (saved) voices.push({ name: 'Saved', voiceURI: 'test:saved', lang: deviceTag });
      speechSynthesis.getVoices = () => voices;
      speechSynthesis.dispatchEvent(new Event('voiceschanged'));
    }, { saved, deviceTag, otherTag });
    const selected = () => page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI);
    const help = page.locator('.quickfire-btn').first();
    const lastVoice = () => page.evaluate(() => window.utterances.at(-1).voice?.voiceURI);
    for (const saved of [true, false, true, false]) {
      await refresh(saved);
      await help.tap();
      assert.equal(await lastVoice(), saved ? 'test:saved' : 'test:default');
      assert.equal(await selected(), 'test:saved');
    }
    assert.deepEqual(await spoken(page), Array(4).fill([phrase, deviceTag.replace('_', '-')]));

    await page.locator('#btn-settings').tap();
    const picker = page.locator('.missing-voice');
    await picker.getByRole('button').tap();
    assert.deepEqual(await picker.locator('option').evaluateAll(list => list.map(el => el.value)),
      ['', 'test:default', 'test:new']);
    await picker.locator('select').selectOption('test:new');
    await picker.getByRole('button', { name: language === 'es' ? 'Usar esta voz' : 'Use this voice' }).tap();
    await picker.waitFor({ state: 'hidden' });
    assert.equal(await selected(), 'test:new');
    assert.equal(await lastVoice(), 'test:new');
    await page.locator('.settings-back-btn').tap();
    await help.tap();
    assert.equal(await lastVoice(), 'test:new');
    assert.equal((await spoken(page)).length, 6);
  });
}

async function setAppearanceFixture(page, choice) {
  // Model a pre-upgrade profile with and without an explicit appearance.
  await page.evaluate(async theme => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('FreeVoiceDB');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('settings', 'readwrite');
    const settings = tx.objectStore('settings');
    settings.put({ key: 'onboardingDone', value: 'true' });
    if (theme) settings.put({ key: 'boardTheme', value: theme });
    else settings.delete('boardTheme');
    settings.delete('oceanNoticeDismissed');
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); });
    db.close();
  }, choice);
}

test('Ocean is the first appearance on a fresh install and saved themes paint correctly online and offline', async t => {
  const context = await browser.newContext({ locale: 'en-US', viewport: phone, hasTouch: true });
  t.after(() => context.close());
  await context.addInitScript(() => {
    // Watch from document creation, including the loading screen. A late
    // correction after any frame is a failure even if the final board matches.
    window.themeFrames = [];
    const sample = () => {
      const root = document.querySelector('#root');
      if (root?.childElementCount && !root.querySelector('.settings-loading')) {
        const theme = root.hasAttribute('data-ocean') ? 'ocean' : 'classic';
        if (window.themeFrames.at(-1) !== theme) window.themeFrames.push(theme);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  const visit = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(origin + '/app/');
    return page;
  };
  const check = async (page, theme) => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    assert.deepEqual(await page.evaluate(() => window.themeFrames), [theme]);
    assert.equal(await page.locator('#root[data-ocean]').count(), theme === 'ocean' ? 1 : 0);
  };
  let page = await visit();
  await page.locator('.welcome-start').waitFor();
  await check(page, 'ocean');
  await page.locator('.welcome-start').tap();
  await page.locator('#symbol-grid .symbol-card').first().waitFor();
  await check(page, 'ocean');
  assert.equal(await page.locator('.ocean-notice').count(), 0);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  for (const choice of [null, 'classic', 'ocean']) {
    await setAppearanceFixture(page, choice);
    for (const offline of [false, true]) {
      await page.close();
      await context.setOffline(offline);
      page = await visit();
      await page.locator('#symbol-grid .symbol-card').first().waitFor();
      await check(page, choice ?? 'ocean');
      assert.equal(await page.locator('.ocean-notice').count(), choice ? 0 : 1);
      assert.equal(await page.locator('.fixed-words, #symbol-grid [data-picture]').count(), 0);
      await page.locator('#btn-settings').tap();
      await page.locator('#theme-' + (choice ?? 'ocean') + '[aria-pressed=true]').waitFor();
      for (const key of ['picture-pack', 'healthPictures', 'fixedWords']) {
        assert.equal(await page.locator('#' + key).getAttribute('aria-checked'), 'false', key);
      }
    }
  }
});

test('Ocean change notice keeps the board usable, stays dismissed offline and explains device voices in both languages', async t => {
  for (const es of [false, true]) {
    const { context, page } = await newDevice(t, { viewport: phone, hasTouch: true });
    const ready = page.locator('#symbol-grid .symbol-card').first();
    const notice = page.locator('.ocean-notice');
    await ready.waitFor();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.reload();
    await ready.waitFor();
    assert.equal(await notice.count(), 0, 'no migration banner after fresh onboarding');
    if (es) await page.evaluate(() => localStorage.setItem('fv_language', 'es'));
    await setAppearanceFixture(page, null);
    await page.reload();
    await ready.waitFor();
    await notice.waitFor();
    assert.equal(await notice.getByRole('status').textContent(), es
      ? 'Tu tablero ahora usa Océano. Para volver al aspecto anterior, ve a Ajustes → Pantalla → Clásico.'
      : 'Your board now uses Ocean. To switch back, go to Settings → Display → Classic.');
    assert.equal(await notice.locator(':focus').count(), 0);
    await page.locator('#symbol-grid .symbol-card:not(:has(.symbol-card-nav-indicator))').first().tap();
    const tokens = page.locator('#speech-output .speech-token');
    const selected = await tokens.first().innerText();
    await page.locator('#btn-keyboard').tap();
    const input = page.locator('.speech-keyboard-input');
    await input.fill('ABC');
    const before = await spoken(page);
    const dismiss = notice.getByRole('button', { name: es ? 'Entendido' : 'Got it', exact: true });
    if (es) await dismiss.press('Enter');
    else await dismiss.tap();
    await notice.waitFor({ state: 'detached' });
    assert.equal(await tokens.first().innerText(), selected);
    assert.equal(await input.inputValue(), 'ABC');
    assert.deepEqual(await spoken(page), before);
    await page.locator('#btn-settings').tap();
    await page.getByText(es
      ? 'Las voces de IA están disponibles en inglés. FreeVoice usa una voz del dispositivo para este idioma.'
      : 'Choose from 27 English voices and 6 child presets. Voices run on this device.', { exact: true }).waitFor();
    await context.setOffline(true);
    await page.reload();
    await ready.waitFor();
    assert.equal(await notice.count(), 0);
    assert.equal(await page.locator('#root[data-ocean]').count(), 1);
  }
});

test('closing immediately after dismissing Ocean offline does not bring the notice back', async t => {
  const { context, page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await setAppearanceFixture(page, null);
  await context.setOffline(true);
  await page.reload();
  await page.locator('.ocean-notice button').tap();
  await page.locator('.ocean-notice').waitFor({ state: 'detached' });
  await page.close();
  const next = await context.newPage();
  await next.goto(origin + '/app/');
  await next.locator('#symbol-grid .symbol-card').first().waitFor();
  assert.equal(await next.locator('.ocean-notice').count(), 0);
});

test('a failed setup write leaves speech available without a rejected promise', async t => {
  const context = await browser.newContext({ hasTouch: true, viewport: phone, locale: 'en-US' });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (row, ...args) {
      if (this.name === 'settings' && row?.key === 'onboardingDone') {
        window.setupRejected = true;
        throw new DOMException('Setup quota test', 'QuotaExceededError');
      }
      return put.call(this, row, ...args);
    };
    window.spoken = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(new EventTarget(), {
      getVoices: () => [], cancel() {}, resume() {},
      speak(u) { if (u.text) window.spoken.push(u.text); queueMicrotask(() => u.onend?.()); },
    }) });
  });
  await page.goto(origin + '/app/');
  await page.locator('.welcome-start').tap();
  await page.waitForFunction(() => window.setupRejected);
  await page.locator('.quickfire-btn').first().tap();
  await page.waitForFunction(() => window.spoken.length > 0);
  assert.deepEqual(await page.evaluate(() => window.spoken), ['I need help']);
  assert.deepEqual(errors, []);
});

test('slow settings show neutral status before the first saved Classic frame', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await setAppearanceFixture(page, 'classic');
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    const pending = [];
    IDBFactory.prototype.open = function (...args) {
      const request = open.apply(this, args);
      if (args[0] === 'FreeVoiceDB') {
        const intercept = event => {
          event.stopImmediatePropagation();
          pending.push(() => request.dispatchEvent(new Event('success')));
        };
        request.addEventListener('success', intercept, { once: true });
      }
      return request;
    };
    window.finishSettings = () => pending.forEach(resume => resume());
  });
  await page.reload();
  const status = page.locator('.settings-loading[role=status]');
  await status.waitFor();
  assert.ok((await status.textContent()).length > 0);
  assert.equal(await status.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(246, 248, 250)');
  assert.equal(await page.locator('#root[data-ocean], .board-loading, #speech-bar').count(), 0);
  await page.evaluate(() => window.finishSettings());
  await page.locator('#speech-bar').waitFor();
  assert.equal(await status.count(), 0);
  assert.equal(await page.locator('#root[data-ocean]').count(), 0);
});

async function publishDeviceVoices(page, voices) {
  await page.evaluate(list => {
    speechSynthesis.getVoices = () => list;
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  }, voices);
}

for (const language of ['en', 'es']) {
  test('device voice list in ' + language + ' handles late discovery, samples and deliberate selection', async t => {
    const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
    const es = language === 'es';
    await page.evaluate(language => localStorage.setItem('fv_language', language), language);
    await page.reload();
    await page.locator('#btn-settings').waitFor();
    await publishDeviceVoices(page, []);
    await page.locator('#btn-settings').tap();
    const panel = page.locator('.device-voices');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI);
    const last = () => page.evaluate(() => window.utterances.at(-1)?.voice?.voiceURI);
    const auto = panel.locator('.device-default');
    await panel.getByText(es ? 'Aún no se muestran voces' : 'No voices listed yet', { exact: true }).waitFor();
    assert.equal(await auto.getAttribute('aria-pressed'), 'true');
    const other = { name: 'Not a match', lang: es ? 'en-US' : 'es-MX', voiceURI: 'out' };
    await publishDeviceVoices(page, [other]);
    await panel.getByText(es ? 'No se muestran voces para este idioma' : 'No voices listed for this language').waitFor();
    assert.equal(await panel.locator('.device-row').count(), 0);
    const a = { name: 'Local A', lang: es ? 'es_ES' : 'en_US', voiceURI: 'device:a', default: true, localService: true };
    const b = { name: 'Remote B', lang: es ? 'es-MX' : 'en-GB', voiceURI: 'device:b', localService: false };
    await publishDeviceVoices(page, [a, other, a]);
    await panel.getByText('Local A').waitFor();
    assert.equal(await panel.locator('.device-row').count(), 1);
    assert.ok((await panel.innerText()).includes(a.lang));
    await publishDeviceVoices(page, [other, a, b]);
    const row = panel.locator('.device-row').filter({ hasText: 'Remote B' });
    const preview = row.getByRole('button', { name: /^(Preview|Escuchar).*Remote B/ });
    await preview.waitFor();
    assert.ok((await row.innerText()).includes(es ? 'Puede necesitar internet' : 'May need internet'));
    await preview.press('Enter');
    assert.equal(await last(), b.voiceURI);
    assert.equal(await saved(), null);
    assert.equal((await spoken(page)).at(-1)[1], b.lang);
    await page.evaluate(() => { window.speechMode = 'pending'; });
    await preview.tap();
    await row.locator('.device-preview').filter({ hasText: es ? /para/i : /stop/i }).tap();
    assert.equal(await saved(), null);
    await page.evaluate(() => { window.speechMode = 'complete'; });
    await row.locator('.device-choice').tap();
    assert.equal(await saved(), b.voiceURI);
    assert.equal(await last(), b.voiceURI);
    assert.equal(await row.locator('.device-choice').getAttribute('aria-pressed'), 'true');
    assert.equal(await row.getAttribute('data-current'), 'true');
    await publishDeviceVoices(page, [a]);
    await page.locator('.missing-voice').waitFor();
    assert.equal(await saved(), b.voiceURI);
    await publishDeviceVoices(page, [a, b]);
    await page.locator('.missing-voice').waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('#btn-settings').waitFor();
    await publishDeviceVoices(page, [a, b]);
    await page.locator('.quickfire-btn').first().tap();
    assert.equal(await last(), b.voiceURI);
    await page.locator('#btn-settings').tap();
    await auto.tap();
    assert.equal(await saved(), null);
    assert.equal(await last(), a.voiceURI);
    await page.reload();
    await page.locator('#btn-settings').tap();
    assert.equal(await auto.getAttribute('aria-pressed'), 'true');
    assert.equal(await saved(), null);
  });
}

test('forty device voices stay reachable by keyboard and touch in both themes and high contrast', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  const voices = Array.from({ length: 40 }, (_, i) => ({
    name: 'Voice ' + (i + 1) + (i === 39 ? ' LongName'.repeat(7) : ''),
    lang: i % 2 ? 'en_US' : 'en-GB', voiceURI: 'choice:' + i, localService: i % 2 === 0,
  }));
  await publishDeviceVoices(page, voices);
  await page.locator('#btn-settings').tap();
  const list = page.locator('.device-voices');
  const more = list.locator('.device-more');
  await more.waitFor();
  assert.equal(await list.locator('.device-row').count(), 3);
  await more.press('Enter');
  await page.keyboard.press('Tab');
  assert.ok(await list.locator('.device-choice').first().evaluate(node => document.activeElement === node));
  assert.equal(await list.locator('.device-row').count(), 40);
  await page.evaluate(() => { window.speechMode = 'fail'; });
  const last = list.locator('.device-row').last();
  await last.locator('.device-preview').tap();
  const retry = last.getByRole('button', { name: 'Retry', exact: true });
  await retry.waitFor();
  await page.waitForFunction(() => {
    const node = document.querySelector('.device-error button');
    const rect = node?.getBoundingClientRect();
    return rect && rect.bottom <= innerHeight && rect.top >= 0 &&
      node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  });
  await page.evaluate(() => { window.speechMode = 'complete'; });
  await retry.press('Enter');
  await retry.waitFor({ state: 'hidden' });
  assert.ok(await last.locator('.device-preview').evaluate(node => node === document.activeElement));
  assert.equal(await page.evaluate(() => window.utterances.at(-1).voice.voiceURI), 'choice:39');
  await last.locator('.device-choice').tap();
  await more.press('Enter');
  await list.getByText(/^Voice 40 /).waitFor();
  assert.equal(await list.locator('.device-choice[aria-pressed=true]').count(), 1);
  for (const theme of ['classic', 'ocean']) {
    await page.locator('#theme-' + theme).click();
    await page.locator('#theme-' + theme + '[aria-pressed=true]').waitFor();
    for (const style of ['High Contrast', 'Colors']) {
      await page.getByRole('button', { name: style, exact: true }).click();
      for (const [width, height] of [[390, 844], [768, 1024], [844, 390], [1366, 768], [422, 195]]) {
        await page.setViewportSize({ width, height });
        assert.ok(await list.evaluate(root => root.scrollWidth <= root.clientWidth &&
          [...root.querySelectorAll('button')].every(b => b.clientWidth >= 44 && b.clientHeight >= 44 &&
            b.scrollWidth <= b.clientWidth + 1)), theme + ' ' + style + ' ' + width);
      }
    }
  }
});

test('automatic speech keeps its initial recommendation and an offline preview failure never changes it', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  const start = { name: 'Test', voiceURI: 'test:en', lang: 'en-US', localService: true };
  const other = { name: 'Other', voiceURI: 'other', lang: 'en-AU', localService: false, default: true };
  await publishDeviceVoices(page, [other, start]);
  const help = page.locator('.quickfire-btn').first();
  const last = () => page.evaluate(() => window.utterances.at(-1).voice.voiceURI);
  await help.tap();
  assert.equal(await last(), start.voiceURI);
  await page.locator('#btn-settings').tap();
  await page.evaluate(() => { window.speechMode = 'fail'; });
  await page.locator('.device-preview').first().tap();
  assert.equal(await last(), other.voiceURI);
  await page.locator('.voice-actions[role=alert]').waitFor();
  await publishDeviceVoices(page, [start]);
  await page.evaluate(() => { window.speechMode = 'complete'; });
  await page.locator('.voice-actions[role=alert] button').tap();
  assert.equal((await spoken(page)).length, 2, 'a vanished sample must not play a different voice');
  await page.locator('.settings-back-btn').tap();
  await help.tap();
  assert.equal(await last(), start.voiceURI);
});

test('Automatic reflects a different language without clearing the saved voice', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  const voices = [
    { name: 'English', lang: 'en-US', voiceURI: 'test:en', default: true },
    { name: 'Spanish', lang: 'es_MX', voiceURI: 'test:es' },
  ];
  await publishDeviceVoices(page, voices);
  await page.locator('#btn-settings').tap();
  await page.locator('.device-choice').tap();
  await page.evaluate(() => localStorage.setItem('fv_language', 'es'));
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, voices);
  await page.locator('#btn-settings').tap();
  const auto = page.locator('.device-default');
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.device-choice').getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.device-row').getAttribute('data-current'), 'true');
  await auto.tap();
  assert.equal(await page.evaluate(() => window.utterances.at(-1).voice.voiceURI), 'test:es');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.webSpeechVoiceURI), 'test:en');
});

const bilingualVoices = [
  { name: 'English default', lang: 'en-US', voiceURI: 'test:en', default: true },
  { name: 'English choice', lang: 'EN_gb', voiceURI: 'chosen:en' },
  { name: 'Spanish default', lang: 'es-ES', voiceURI: 'test:es', default: true },
  { name: 'Spanish choice', lang: 'es_MX', voiceURI: 'chosen:es' },
];
async function switchLanguage(page, lang) {
  await page.getByRole('button', { name: lang === 'en' ? /English/ : /Español/ }).tap();
  await page.locator('.device-default').filter({ hasText: lang === 'en' ? 'Automatic' : 'Automática' }).waitFor();
}
const selectedRow = page => page.locator('.device-choice[aria-pressed=true] bdi').first().innerText();
const chooseVoice = (page, name) => page.locator('.device-choice').filter({ hasText: name }).tap();
const latestURI = page => page.evaluate(() => window.utterances.at(-1).voice?.voiceURI);
async function chooseBoth(page) {
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  await chooseVoice(page, 'English choice');
  await switchLanguage(page, 'es');
  await chooseVoice(page, 'Spanish choice');
  assert.equal(await latestURI(page), 'chosen:es');
  await switchLanguage(page, 'en');
  assert.equal(await selectedRow(page), 'English choice');
}

test('language choices survive offline, empty lists and a missing voice before clearing only Spanish', async t => {
  const { context, page } = await newDevice(t, { hasTouch: true, viewport: phone });
  await chooseBoth(page);
  await page.locator('.settings-back-btn').tap();
  const help = page.locator('.quickfire-btn').first();
  await help.tap();
  assert.equal(await latestURI(page), 'chosen:en');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, []);
  await help.tap();
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  assert.equal(await latestURI(page), undefined);
  await publishDeviceVoices(page, bilingualVoices.filter(v => v.voiceURI !== 'chosen:en'));
  await help.tap();
  assert.equal(await latestURI(page), 'test:en');
  await page.locator('#btn-settings').tap();
  await page.locator('.missing-voice').waitFor();
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  assert.equal(await page.locator('.missing-voice').count(), 0);
  await page.locator('.device-preview').first().press('Enter');
  assert.equal(await latestURI(page), 'test:es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  await page.locator('.settings-back-btn').tap();
  await help.tap();
  assert.equal(await latestURI(page), 'chosen:es');
  await page.locator('#btn-settings').tap();
  await page.locator('.device-default').tap();
  assert.equal(await latestURI(page), 'test:es');
  await switchLanguage(page, 'en');
  await publishDeviceVoices(page, bilingualVoices);
  assert.equal(await selectedRow(page), 'English choice');
  assert.equal(await page.locator('.missing-voice').count(), 0);
  assert.equal(await page.locator('.device-voices').count(), 1);
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, bilingualVoices);
  await help.tap();
  assert.equal(await latestURI(page), 'chosen:en');
  await page.locator('#btn-settings').tap();
  await switchLanguage(page, 'es');
  assert.equal(await page.locator('.device-default').getAttribute('aria-pressed'), 'true');
});

test('language choices merge edits from two open tabs without undoing a different language', async t => {
  const { context, page } = await newDevice(t, { hasTouch: true, viewport: phone });
  await chooseBoth(page);
  const other = await context.newPage();
  await other.goto(origin + '/app/');
  await other.locator('#btn-settings').waitFor();
  await publishDeviceVoices(other, bilingualVoices);
  await other.locator('#btn-settings').tap();
  await switchLanguage(other, 'es');
  // Force the first tab to handle the map event before the second tab
  // has written its compatibility URI, as can happen in separate processes.
  await other.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key !== 'freevoice-tts') return save.call(this, key, value);
      window.flushVoice = () => save.call(this, key, value);
    };
  });
  await other.locator('.device-choice').filter({ hasText: 'Spanish default' }).press('Enter');
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish default');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-device-voices-v1')).unresolved), null);
  await other.evaluate(() => window.flushVoice());
  await other.close();
  await page.locator('.settings-back-btn').tap();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'test:es');
  await page.locator('#btn-settings').tap();
  await switchLanguage(page, 'en');
  await page.locator('.device-default').tap();
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  assert.equal(await page.locator('.device-default').getAttribute('aria-pressed'), 'true');
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish default');
  await page.locator('.settings-back-btn').tap();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'test:es');
});

test('language choices identify a missing legacy voice only after it returns in the other language', async t => {
  const { page } = await newDevice(t, { hasTouch: true });
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('freevoice-tts'));
    saved.state.webSpeechVoiceURI = 'chosen:es';
    localStorage.setItem('freevoice-tts', JSON.stringify(saved));
  });
  await page.reload();
  await page.locator('#btn-settings').tap();
  await page.locator('.missing-voice').waitFor();
  await publishDeviceVoices(page, bilingualVoices.slice(0, 2));
  await chooseVoice(page, 'English choice');
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  assert.equal(await selectedRow(page), 'English choice');
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  await page.locator('.settings-back-btn').tap();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'chosen:es');
});

test('language choices survive verified full backup replacement on a new device', async t => {
  const source = await newDevice(t, { hasTouch: true });
  await chooseBoth(source.page);
  const download = source.page.waitForEvent('download');
  await source.page.getByRole('button', { name: 'Export JSON' }).click();
  const file = await (await download).path();
  const data = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(data.version, '3.0');
  assert.deepEqual(data.profile.preferences.voice.deviceChoices, {
    byLanguage: { en: 'chosen:en', es: 'chosen:es' }, unresolved: null,
  });
  const { page } = await newDevice(t, { hasTouch: true });
  await page.locator('#btn-settings').tap();
  await chooseJson(page, 'Replace all', file);
  const safety = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety copy' }).click();
  await chooseJson(page, 'Verify safety copy', await (await safety).path());
  await page.getByRole('dialog').getByRole('button', { name: 'Replace all' }).click();
  await page.locator('#btn-settings').waitFor();
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'chosen:en');
  await page.locator('#btn-settings').tap();
  await switchLanguage(page, 'es');
  await page.locator('.settings-back-btn').tap();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'chosen:es');
});

test('language choices survive rollback to the prior release and a second update', async t => {
  const { page } = await newDevice(t, { hasTouch: true });
  t.after(() => servePreviousBuild(false));
  await chooseBoth(page);
  await page.locator('.settings-back-btn').tap();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const entry = () => page.locator('script[type=module]').first().getAttribute('src');
  const candidate = await entry();
  await applyBuildUpdate(page, true);
  if (process.env.AAC_PREVIOUS_DIST) assert.notEqual(await entry(), candidate);
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  await page.locator('.settings-back-btn').tap();
  await page.locator('.quickfire-btn').first().tap();
  assert.equal(await latestURI(page), 'chosen:es');
  await switchToEnglish();
  await applyBuildUpdate(page, false);
  assert.equal(await entry(), candidate);
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  assert.equal(await selectedRow(page), 'English choice');
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  async function switchToEnglish() {
    await page.locator('#btn-settings').tap();
    await switchLanguage(page, 'en');
    await page.locator('.settings-back-btn').tap();
  }
});

test('language choices preserve English after clearing Spanish during rollback and switching back', async t => {
  const { page } = await newDevice(t, { hasTouch: true });
  t.after(() => servePreviousBuild(false));
  await chooseBoth(page);
  await page.locator('.settings-back-btn').tap();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await applyBuildUpdate(page, true);
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  await switchLanguage(page, 'es');
  assert.equal(await selectedRow(page), 'Spanish choice');
  await page.locator('.device-default').tap();
  await switchLanguage(page, 'en');
  await page.locator('.settings-back-btn').tap();
  await applyBuildUpdate(page, false);
  await publishDeviceVoices(page, bilingualVoices);
  await page.locator('#btn-settings').tap();
  assert.equal(await selectedRow(page), 'English choice');
  await switchLanguage(page, 'es');
  assert.equal(await page.locator('.device-default').getAttribute('aria-pressed'), 'true');
});

async function androidModel(t, viewport = phone, isolated = true) {
  const { page, context } = await newDevice(t, { viewport, hasTouch: true });
  await page.evaluate(state => localStorage.setItem('freevoice-tts', JSON.stringify({ version: 0, state })), savedAI);
  await page.addInitScript(available => {
    Object.defineProperty(window, 'crossOriginIsolated', { value: available });
    window.Capacitor = { getPlatform: () => 'android' };
    window.commands = [];
    window.Worker = class {
      constructor() { window.model = this; }
      postMessage(message) {
        if (message.type === 'RECACHE') return;
        window.commands.push(message.type);
        if (message.type === 'SPEAK') this.id = message.id;
      }
      emit(type) {
        this.onmessage({ data: {
          type, id: this.id, device: 'wasm', error: 'offline', sampleRate: 24000,
          pcm: new Float32Array([0.2, 0.4]).buffer,
        } });
      }
      terminate() {}
    };
  }, isolated);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#btn-settings').waitFor();
  return page;
}

test('Android lets the speaker choose once during offline loading and keeps Stop in place', async t => {
  const page = await androidModel(t);
  const stop = page.locator('#btn-speak');
  const help = page.locator('.quickfire-btn').first();
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await help.tap();
  const before = await stop.boundingBox();
  const offer = page.getByRole('button', { name: 'Use device voice now' });
  await offer.waitFor();
  assert.deepEqual(await stop.boundingBox(), before);
  assert.deepEqual(await spoken(page), []);
  assert.ok(await offer.evaluate(el => el.offsetHeight >= 44 && el.offsetWidth >= 44));
  await offer.tap();
  await page.locator('.speech-device-status:visible').waitFor();
  assert.deepEqual(await stop.boundingBox(), before);
  assert.equal(await stop.getAttribute('aria-label'), 'Stop speaking');
  assert.equal(await page.locator('.speech-device-status').innerText(), 'Using a device voice.');
  await page.evaluate(() => window.model.emit('LOAD_COMPLETE'));
  assert.deepEqual(await page.evaluate(() => window.commands), ['LOAD']);
  await stop.tap();
  assert.equal(await page.locator('.speech-device-status').isVisible(), false);
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  await page.locator('#btn-settings').tap();
  await page.getByText(/After 1.5 seconds, you can keep waiting/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Select Heart voice' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: /Español/ }).tap();
  await page.getByText(/Las voces de IA están disponibles en inglés/).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.activeTier), 'kokoro');
});

test('Android load failure and device failure keep the draft, retry only device and let Settings recover silently', async t => {
  const page = await androidModel(t, { width: 768, height: 1024 });
  await page.locator('#btn-keyboard').tap();
  const draft = page.locator('.speech-keyboard-input');
  await draft.fill('Wait for me');
  await page.evaluate(() => { window.speechMode = 'fail'; });
  await page.locator('#btn-speak').tap();
  await page.evaluate(() => window.model.emit('LOAD_ERROR'));
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.waitFor();
  assert.equal(await draft.inputValue(), 'Wait for me');
  assert.equal(await page.locator('.speech-device-status').isVisible(), false);
  await page.getByRole('button', { name: 'Show message', exact: true }).last().tap();
  await page.getByRole('dialog').getByText('Wait for me', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.speechMode = 'hold'; });
  await retry.press('Enter');
  await page.locator('.speech-device-status:visible').waitFor();
  assert.equal(await page.locator('.speech-failure').count(), 0);
  await page.evaluate(() => window.utterances.at(-1).onend());
  await page.getByRole('button', { name: 'Speak sentence' }).waitFor();
  assert.deepEqual(await spoken(page), Array(2).fill(['Wait for me', 'en-US']));
  assert.deepEqual(await page.evaluate(() => window.commands), ['LOAD']);
  await page.locator('#btn-settings').tap();
  await page.getByText(/Your AI voice couldn’t start/).waitFor();
  await page.getByRole('button', { name: /Español/ }).tap();
  await page.getByText(/Tu voz de IA no pudo iniciarse/).waitFor();
  await page.getByRole('button', { name: 'Reintentar', exact: true }).tap();
  await page.evaluate(() => window.model.emit('LOAD_COMPLETE'));
  await page.getByText(/Tu voz de IA no pudo iniciarse/).waitFor({ state: 'hidden' });
  assert.deepEqual(await page.evaluate(() => window.commands), ['LOAD', 'LOAD']);
  assert.equal((await spoken(page)).length, 2);
});

test('Android without model isolation preserves the installed choice and speaks once on the first tap', async t => {
  const page = await androidModel(t, phone, false);
  await page.locator('.quickfire-btn').first().tap();
  await page.locator('.speech-voice-name').filter({ hasText: 'Device voice' }).waitFor();
  assert.deepEqual(await spoken(page), [['I need help', 'en-US']]);
  assert.deepEqual(await page.evaluate(() => window.commands), []);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('freevoice-tts')).state.activeTier), 'kokoro');
});

test('device guide offers vendor links and a keyboard-accessible unclipped new-iPad FAQ', async t => {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
  t.after(() => context.close());
  const page = await context.newPage();
  await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  await page.goto(origin + '/guide.html');
  assert.deepEqual(await page.locator('.device-guide a').evaluateAll(links => links.map(a => a.hostname)),
    ['support.apple.com', 'support.apple.com', 'support.apple.com', 'support.google.com', 'www.samsung.com']);
  assert.match(await page.locator('#voices').textContent(), /Download Free Voices/);
  assert.match(await page.locator('#voices').textContent(), /1.5 seconds/);
  assert.match(await page.locator('#voices').textContent(), /Use device voice now/);
  assert.doesNotMatch(await page.locator('body').textContent(), /aren’t available on the website/);
  assert.match(await page.locator('#backup').textContent(), /Export JSON/);
  assert.match(await page.locator('#backup').textContent(), /Replace all/);
  for (const id of ['#download-voice', '#transfer-voice']) {
    const trigger = page.locator(id + ' summary');
    await trigger.press('Enter');
    const help = page.locator(id + ' .faq-a');
    await help.waitFor();
    assert.ok(await help.evaluate(el => el.clientHeight >= el.scrollHeight));
    await trigger.press('Space');
    await help.waitFor({ state: 'hidden' });
  }
  await page.locator('#new-ipad summary').press('Enter');
  const answer = page.locator('#new-ipad .faq-a');
  await answer.waitFor();
  assert.match(await answer.innerText(), /verify the safety copy/);
  assert.ok(await answer.evaluate(e => e.clientHeight >= e.scrollHeight));
  assert.equal(await page.locator('.device-guide').count(), 2);
  assert.ok(await page.locator('.device-guide').evaluateAll(rows => rows.every(e => e.scrollWidth <= e.clientWidth)));
});

test('Android zoomed landscape keeps Stop and the offer reachable without stealing focus', async t => {
  const page = await androidModel(t, { width: 422, height: 195 });
  await page.evaluate(() => { window.speechMode = 'hold'; });
  const help = page.locator('.quickfire-btn').first();
  await help.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await help.press('Enter');
  const stop = page.locator('#btn-speak');
  await page.getByRole('button', { name: 'Stop speaking' }).waitFor();
  const before = await stop.boundingBox();
  const offer = page.getByRole('button', { name: 'Use device voice now' });
  await offer.waitFor();
  assert.deepEqual(await stop.boundingBox(), before);
  assert.deepEqual(await spoken(page), []);
  assert.ok(await offer.evaluate(el => el.offsetHeight >= 44 && el.offsetWidth >= 44));
  assert.ok(await help.evaluate(el => el === document.activeElement));
  assert.ok(await offer.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= document.querySelector('#tab-bar').getBoundingClientRect().top &&
      el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }));
  await offer.tap();
  await page.locator('.speech-device-status:visible').waitFor();
  assert.deepEqual(await stop.boundingBox(), before);
  const bottom = (await page.locator('#tab-bar').boundingBox()).y;
  for (const control of [stop, page.locator('.speech-device-status')]) {
    const box = await control.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= bottom, JSON.stringify(box));
  }
  assert.ok(await stop.evaluate(el => el === document.activeElement));
  await stop.tap();
  assert.equal(await page.locator('.speech-device-status').isVisible(), false);
});

test('Stop dismisses a slow voice offer and prevents late speech or a device request', async t => {
  const page = await androidModel(t);
  const offer = page.getByRole('button', { name: 'Use device voice now' });
  await page.locator('.quickfire-btn').first().tap();
  await offer.waitFor();
  await page.locator('#btn-speak').tap();
  await offer.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.model.emit('LOAD_COMPLETE'));
  assert.deepEqual(await page.evaluate(() => window.commands), ['LOAD']);
  assert.deepEqual(await spoken(page), []);
  assert.equal(await page.locator('.speech-failure').count(), 0);
});

test('Colors & Shapes opens silently from Home and Search with the draft intact offline', async t => {
  const { context, page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  const card = id => page.locator('.symbol-card[data-picture-id="default-' + id + '"]');
  const message = () => page.locator('#speech-output').getAttribute('aria-label');
  await card(14).tap();
  const before = await message();
  const speech = await spoken(page);
  assert.equal(await card(1222).getAttribute('aria-label'), 'Colors & Shapes category');
  await card(1222).tap();
  await card(998).waitFor();
  assert.equal(await page.locator('.symbol-card[data-picture-id]').count(), 18);
  assert.equal(await message(), before);
  assert.deepEqual(await spoken(page), speech);
  await card(1002).tap();
  assert.equal((await spoken(page)).at(-1)[0], 'Blue');
  const withBlue = await message();
  await page.locator('#tab-bar button').first().tap();
  await card(1222).waitFor();
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-input').fill('shapes');
  const result = page.locator('.search-result-item[data-picture-id="default-1222"]');
  await result.press('Enter');
  await card(1011).waitFor();
  assert.equal(await message(), withBlue);
  assert.equal((await spoken(page)).length, speech.length + 1);
  await card(1011).press('Enter');
  assert.equal((await spoken(page)).at(-1)[0], 'Circle');
});

test('Pink, Square and Rectangle keep distinct shapes on the board, in Search and in the message', async t => {
  const { page } = await newDevice(t, { viewport: phone, hasTouch: true });
  await page.locator('.symbol-card[data-picture-id="default-1222"]').tap();
  const tile = n => page.locator('.symbol-card[data-picture-id="default-' + n + '"]');
  await tile(1004).locator('svg.pilot-grid circle').waitFor();
  for (const [id, label] of [[1009, 'Square'], [1012, 'Rectangle']]) {
    const face = tile(id).locator('svg.pilot-grid rect');
    const box = await face.boundingBox();
    assert.ok(box && box.width > 10);
    if (label === 'Square') assert.ok(Math.abs(box.width - box.height) < 1);
    else assert.ok(box.width > 1.5 * box.height);
    await page.locator('.search-trigger-btn').tap();
    await page.locator('.search-input').fill(label);
    const match = page.locator('.search-result-item[data-picture-id="default-' + id + '"]');
    await match.locator('svg.pilot-search rect').waitFor();
    await match.tap();
    await page.keyboard.press('Escape');
    await page.locator('.speech-token[data-picture-id="default-' + id + '"] svg.token-image rect').waitFor();
  }
});

test('soft board colors keep the selected voice and manual fallback readable offline in Classic and Ocean', async t => {
  const page = await androidModel(t);
  const color = selector => page.locator(selector).evaluate(n => getComputedStyle(n).color);
  for (const theme of ['classic', 'ocean']) {
    await page.locator('#btn-settings').tap();
    await page.locator('#theme-' + theme).tap();
    await page.locator('#theme-' + theme + '[aria-pressed=true]').waitFor();
    for (const key of ['sage', 'slate', 'lilac']) {
      await page.locator('[data-sample=' + key + ']').tap();
      await page.locator('#root[data-palette=' + key + ']').waitFor();
      await page.locator('.settings-back-btn').tap();
      assert.equal(await color('.speech-voice-name'), 'rgb(255, 255, 255)');
      assert.equal(await color('.speech-device-now'), 'rgb(23, 38, 50)');
      await page.locator('#btn-settings').tap();
    }
    await page.locator('.settings-back-btn').tap();
  }
});
