import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { preview } from 'vite';

let browser;
let server;
let origin;

before(async () => {
  server = await preview({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    build: { outDir: 'dist' },
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    await server?.close();
  }
});

async function launch(t, viewport = { width: 650, height: 700 }, locale = 'en-US') {
  const context = await browser.newContext({
    hasTouch: true,
    viewport, locale,
    serviceWorkers: 'block',
  });
  t.after(() => context.close());
  // Input tests run without the network, OS voices or a neural model.
  await context.route(/^https?:\/\//, (route) => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await context.addInitScript(() => {
    window.spoken = [];
    window.languages = [];
    const voice = { name: 'Test voice', voiceURI: 'test:en', lang: 'en-US', localService: true, default: true };
    Object.defineProperty(window, 'speechSynthesis', { value: Object.assign(new EventTarget(), {
      getVoices: () => [voice],
      cancel() {},
      resume() {},
      speak(utterance) {
        if (utterance.volume !== 0) {
          window.spoken.push(utterance.text);
          window.languages.push(utterance.lang);
        }
        queueMicrotask(() => utterance.onend?.());
      },
    }) });
    window.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; }
    };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(origin + '/app/');
  return page;
}

test('Conversation keeps two drafts separate and speaks typed lines, work and everyday phrases', async t => {
  const page = await launch(t, { width: 1366, height: 768 });
  const tap = selector => page.locator(selector).tap();
  await tap('.welcome-start');
  await tap('#btn-keyboard');
  await page.locator('.speech-keyboard-input').fill('My board text');
  await tap('.open-conversation');
  const input = page.locator('#talk-message');
  await input.fill('A different');
  await input.press('End');
  await input.press('Enter');
  await input.pressSequentially('message');
  await input.press('Control+Enter');
  const draft = 'A different\nmessage';
  await tap('[data-phrase="everyday0"]');
  await tap('[data-phrase="everyday1"]');
  await tap('[data-topic="work"]');
  await page.locator('[data-phrase="work0"]').press('Space');
  assert.deepEqual(await page.evaluate(() => window.spoken),
    [draft, 'How was your day?', 'Would you like a glass of water?', 'I have something to add.']);
  await tap('.show-message-button');
  assert.equal(await page.locator('#partner-message-text').textContent(), draft);
  await page.keyboard.press('Escape');
  await tap('#clear-talk');
  assert.equal(await input.inputValue(), '');
  await tap('#clear-talk');
  assert.equal(await input.inputValue(), draft);
  await tap('#picture-board');
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'My board text');
  await tap('.open-conversation');
  assert.equal(await input.inputValue(), draft);
});

test('Conversation remembers opt-in startup and explicitly saved phrases only, with cancel and removal', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).tap();
  await tap('.welcome-conversation');
  const input = page.locator('#talk-message');
  await input.fill('I would like to reschedule.');
  await tap('#save-phrase');
  await page.keyboard.press('Escape');
  await tap('[data-topic=saved]');
  assert.equal(await page.locator('.personal-phrase').count(), 0);
  for (let i = 0; i < 2; i++) {
    await tap('#save-phrase');
    await tap('#confirm-phrase');
    await page.locator('.personal-phrase').waitFor();
  }
  assert.equal(await page.locator('.personal-phrase').count(), 1);
  await input.fill('Only in memory');
  await tap('#talk-settings');
  await tap('#start-conversation');
  await page.locator('#start-conversation[aria-pressed=true]').waitFor();
  await tap('.settings-back-btn');
  assert.equal(await input.inputValue(), 'Only in memory');
  await page.reload();
  assert.equal(await input.inputValue(), '');
  await tap('[data-topic=saved]');
  await tap('.personal-phrase .say-phrase');
  assert.deepEqual(await page.evaluate(() => window.spoken), ['I would like to reschedule.']);
  await tap('.personal-phrase button:last-child');
  await tap('#confirm-phrase');
  await page.locator('.personal-phrase').waitFor({ state: 'hidden' });
  await page.reload();
  await tap('[data-topic=saved]');
  assert.equal(await page.locator('.personal-phrase').count(), 0);
});

test('Phone calls warns before scripts and supports explicit copy or manual selection without speech', async t => {
  const page = await launch(t, { width: 320, height: 640 });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: {
    async writeText(value) { if (window.copied) throw Error('denied'); window.copied = value; },
  } }));
  await page.locator('.welcome-conversation').tap();
  await page.locator('#talk-message').fill('I need to change my booking.');
  await page.locator('#call-tools').press('Enter');
  const modal = page.locator('.talk-dialog');
  assert.match(await modal.locator('.call-warning').innerText(), /can’t send speech.*emergency calls/);
  assert.equal(await modal.locator('a[href^="https:"]').count(), 3);
  // Keyboard traversal must keep the focused item visible below Close.
  await page.setViewportSize({ width: 422, height: 195 });
  for (let i = 0; i < 9; i++) {
    await page.keyboard.press('Shift+Tab');
    await page.waitForFunction(() => {
      const el = document.activeElement;
      const r = el.getBoundingClientRect();
      return el.closest('.talk-dialog') && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await modal.getByRole('button', { name: 'Copy my message' }).tap();
  assert.equal(await page.evaluate(() => window.copied), 'I need to change my booking.');
  await modal.locator('.talk-script button').first().tap();
  const selected = await modal.locator('textarea').evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd));
  assert.equal(selected, await modal.locator('.talk-script span[lang]').first().innerText());
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'call-tools');
  assert.deepEqual(await page.evaluate(() => window.spoken), []);
});

test('Conversation respects silent phrases, Spanish auditory confirmation and the separate typed draft', async t => {
  const page = await launch(t, { width: 320, height: 640 }, 'es-MX');
  const tap = selector => page.locator(selector).tap();
  await tap('.welcome-conversation');
  await page.locator('#talk-message').fill('Un momento');
  await tap('#talk-settings');
  await tap('#control-autoSpeak');
  await tap('.settings-back-btn');
  await tap('[data-phrase="everyday1"]');
  assert.equal(await page.locator('#partner-message-text').textContent(), '¿Quieres un vaso de agua?');
  const bounds = await page.locator('.partner-message-close').boundingBox();
  assert.ok(bounds.height >= 44 && bounds.height < 90);
  const shown = await page.locator('#partner-message-text').boundingBox();
  assert.ok(shown.y >= bounds.y + bounds.height && shown.y < 320);
  assert.deepEqual(await page.evaluate(() => window.spoken), []);
  await tap('.partner-message-close');
  await tap('#talk-settings');
  await tap('#control-auditoryTouch');
  await tap('#control-autoSpeak');
  await tap('.settings-back-btn');
  await tap('[data-phrase="everyday0"]');
  await page.locator('.say-phrase.symbol-previewed').waitFor();
  await tap('[data-phrase="everyday0"]');
  assert.deepEqual(await page.evaluate(() => window.spoken), ['¿Cómo te fue hoy?', '¿Cómo te fue hoy?']);
  assert.deepEqual(await page.evaluate(() => window.languages), ['es-ES', 'es-ES']);
  assert.equal(await page.locator('#talk-message').inputValue(), 'Un momento');
  await page.locator('#talk-message').fill('Una frase muy larga. '.repeat(50));
  await tap('.show-message-button');
  const visible = await page.locator('#partner-message-text').boundingBox();
  assert.ok(visible.height > 440);
  await page.keyboard.press('Escape');
});

test('Reactions play real local clips on request only and never take over speech or the draft', async t => {
  const page = await launch(t, { width: 768, height: 1024 });
  await page.evaluate(() => {
    const original = Audio.prototype.play;
    window.plays = [];
    Audio.prototype.play = function () {
      window.plays.push(this);
      this.muted = true;
      return original.call(this);
    };
    window.speechSynthesis.speak = u => { if (u.volume !== 0) window.spoken.push(u.text); };
  });
  await page.locator('.welcome-conversation').tap();
  await page.locator('#talk-message').fill('A work message');
  assert.equal(await page.evaluate(() => window.plays.length), 0);
  await page.locator('#talk-speak').tap();
  assert.equal(await page.locator('#reaction-coin').isDisabled(), true);
  await page.locator('#talk-speak').tap();
  for (const id of ['applause','chime','wah','coin']) {
    const sound = page.locator('#reaction-' + id);
    await sound.tap();
    await page.waitForFunction(() => window.plays.at(-1)?.currentTime > 0);
    if (id === 'applause') await page.locator('#talk-speak').tap();
    await page.locator('#reaction-' + id + '[aria-disabled=false]').waitFor();
    assert.equal(await page.locator('.talk-reactions [role=alert]').count(), 0);
  }
  assert.equal(await page.evaluate(() => window.plays.length), 4);
  const wah = page.locator('#reaction-wah');
  await wah.press('Enter');
  await page.keyboard.press('Enter');
  await page.locator('#reaction-wah[aria-disabled=false]').waitFor();
  assert.equal(await page.evaluate(() => window.plays.length), 5);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'reaction-wah');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.plays.length === 6);
  await page.locator('#reaction-coin').focus();
  await page.locator('#reaction-wah[aria-disabled=false]').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'reaction-coin');
  assert.deepEqual(await page.evaluate(() => window.spoken), ['A work message']);
  assert.equal(await page.locator('#talk-message').inputValue(), 'A work message');
});

async function openFeelingsBoard(t, configureSettings) {
  const page = await launch(t);
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).click();
  const next = page.getByRole('button', { name: 'Next', exact: true });
  await next.click();
  await next.click();
  await page.getByRole('button', { name: 'Start FreeVoice' }).click();
  if (configureSettings) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await configureSettings(page);
    await page.getByRole('button', { name: /back/i }).first().click();
    await page.getByRole('button', { name: 'Feelings category', exact: true }).waitFor();
  }
  await page.getByRole('tab', { name: /feelings/i }).press('Enter');
  const happy = page.getByRole('button', { name: 'Speak I am happy', exact: true });
  await happy.waitFor();
  const sad = page.getByRole('button', { name: 'Speak I am sad', exact: true });
  return { page, happy, sad };
}

async function expectOutput(page, words, speech) {
  assert.equal(await page.locator('#speech-output .speech-token').count(), words.length);
  if (words.length) {
    assert.equal(await page.locator('#speech-output').getAttribute('aria-label'), 'Message: ' + words.join(' '));
  }
  assert.deepEqual(await page.evaluate(() => window.spoken), speech);
}

async function center(tile) {
  await tile.scrollIntoViewIfNeeded();
  const rect = await tile.boundingBox();
  assert.ok(rect);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

test('Auditory Touch previews the label and confirms the same word on the next tap', async (t) => {
  const { page, happy, sad } = await openFeelingsBoard(t, async (settings) => {
    const auditoryRow = settings.locator('.settings-row').filter({ hasText: 'Auditory Touch' });
    await auditoryRow.getByRole('button').click();
  });
  await happy.tap();
  await expectOutput(page, [], ['Happy']);
  await sad.tap();
  await expectOutput(page, [], ['Happy', 'Sad']);
  await happy.tap();
  await expectOutput(page, [], ['Happy', 'Sad', 'Happy']);
  await happy.tap();
  await expectOutput(page, ['Happy'], ['Happy', 'Sad', 'Happy', 'I am happy']);
  // A keyboard/switch activation remains deliberate even while previews are on.
  await sad.press('Space');
  await expectOutput(page, ['Happy', 'Sad'], ['Happy', 'Sad', 'Happy', 'I am happy', 'I am sad']);
});

test('dragging off a symbol cancels it; an ordinary release selects it once', async (t) => {
  const { page, happy } = await openFeelingsBoard(t);
  const { x, y } = await center(happy);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expectOutput(page, [], []);
  await page.mouse.move(1, 1, { steps: 5 });
  await page.mouse.up();
  await expectOutput(page, [], []);
  await happy.click();
  await expectOutput(page, ['Happy'], ['I am happy']);
});

test('a canceled finger contact and a native scrolling swipe leave the message empty', async (t) => {
  const { page, happy } = await openFeelingsBoard(t);
  const touch = await page.context().newCDPSession(page);
  const { x, y } = await center(happy);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await expectOutput(page, [], []);

  const grid = page.locator('#grid-area');
  const previousScroll = await grid.evaluate((node) => node.scrollTop);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (const dy of [10, 30, 60, 90]) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - dy }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForFunction((initial) => document.querySelector('#grid-area').scrollTop > initial, previousScroll);
  await expectOutput(page, [], []);
});

test('Enter, Space and an assistive-technology click each activate exactly once', async (t) => {
  const { page, happy, sad } = await openFeelingsBoard(t);
  await happy.press('Enter');
  await sad.press('Space');
  await happy.evaluate((button) => button.click());
  await expectOutput(page, ['Happy', 'Sad', 'Happy'], ['I am happy', 'I am sad', 'I am happy']);
});

test('returning from Settings preserves the selected board and its words', async (t) => {
  const { page, happy } = await openFeelingsBoard(t);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: /back/i }).first().click();
  const feelings = page.getByRole('tab', { name: /feelings/i });
  assert.equal(await feelings.getAttribute('aria-selected'), 'true');
  await happy.tap();
  await expectOutput(page, ['Happy'], ['I am happy']);
  assert.equal(await page.getByRole('button', { name: 'Feelings category', exact: true }).count(), 0);
});

test('a long press or right-click opens the editor without selecting or speaking', async (t) => {
  const { page, happy } = await openFeelingsBoard(t);
  const editor = page.getByRole('heading', { name: /Edit Built-in Button/ });
  const { x, y } = await center(happy);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await editor.waitFor();
  await page.mouse.up();
  await expectOutput(page, [], []);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await happy.click({ button: 'right' });
  await editor.waitFor();
  await expectOutput(page, [], []);
});

test('touch delay cancels a short tap and commits only once after a sustained press', async (t) => {
  const { page, happy } = await openFeelingsBoard(t, async (settings) => {
    const delay = settings.getByRole('slider', { name: 'Touch delay duration' });
    await delay.press('ArrowRight');
    assert.equal(await delay.inputValue(), '250');
  });
  await happy.tap();
  await expectOutput(page, [], []);
  const touch = await page.context().newCDPSession(page);
  const { x, y } = await center(happy);
  await page.clock.install();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await page.waitForFunction(() => window.spoken.includes('I am happy'));
  // Keep holding past the editing shortcut. One press must have one meaning.
  await page.clock.fastForward(3000);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expectOutput(page, ['Happy'], ['I am happy']);
  assert.equal(await page.getByRole('heading', { name: /Edit Built-in Button/ }).count(), 0);

  const help = page.getByRole('toolbar', { name: 'Fast phrases' })
    .getByRole('button', { name: 'Speak I need help', exact: true });
  await help.tap();
  await expectOutput(page, ['Happy'], ['I am happy']);
  await help.press('Enter');
  await expectOutput(page, ['Happy'], ['I am happy', 'I need help']);
});

async function fullyReachable(locator) {
  await locator.waitFor();
  const visible = await locator.evaluate(el => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    // Include occlusion by floating elements and scroll containers.
    return [[left + 8, top + 8], [right - 8, bottom - 8], [(left + right) / 2, (top + bottom) / 2]]
      .every(([x, y]) => el.contains(document.elementFromPoint(x, y)));
  });
  assert.ok(visible, `Clipped or covered: ${locator}`);
}

test('fresh landscape launch reaches Help, a full tile, correction and Speak without setup', async t => {
  const page = await launch(t, { width: 844, height: 390 });
  assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'), /user-scalable=no|maximum-scale/);
  const start = page.getByRole('button', { name: 'Start talking' });
  await fullyReachable(start);
  assert.equal(await page.getByRole('textbox').count(), 0);
  await start.tap();
  const help = page.locator('.quickfire-btn').first();
  await fullyReachable(help);
  for (let i = 0; i < 5; i++) await fullyReachable(page.locator('#symbol-grid .symbol-card').nth(i));
  await help.tap();
  await expectOutput(page, [], ['I need help']);
  const home = page.getByRole('tab', { name: 'HOME', exact: true });
  await home.press('ArrowRight');
  await page.keyboard.press('Enter');
  const happy = page.getByRole('button', { name: 'Speak I am happy', exact: true });
  await fullyReachable(happy);
  await happy.tap();
  await expectOutput(page, ['Happy'], ['I need help', 'I am happy']);
  await happy.tap();
  await fullyReachable(page.locator('#btn-delete'));
  await page.locator('#btn-delete').tap();
  await fullyReachable(page.locator('#btn-speak'));
  await page.locator('#btn-speak').tap();
  await expectOutput(page, ['Happy'], ['I need help', 'I am happy', 'I am happy', 'Happy']);
  await page.reload();
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).click();
  await start.waitFor();
});

test('200% zoom allows panning and a half-size layout keeps correction and speech reachable', async t => {
  const page = await launch(t, { width: 844, height: 390 });
  await page.getByRole('button', { name: 'Start talking' }).click();
  await page.locator('.symbol-card').first().waitFor();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
  assert.equal(await page.evaluate(() => window.visualViewport.scale), 2);
  await page.locator('.quickfire-btn').first().tap();
  await expectOutput(page, [], ['I need help']);
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
  // Desktop zoom also reduces the layout viewport. Exercise that separately.
  await page.setViewportSize({ width: 422, height: 195 });
  const no = page.locator('#symbol-grid').getByRole('button', { name: 'Speak No', exact: true });
  await no.scrollIntoViewIfNeeded();
  await fullyReachable(no);
  await no.tap();
  await no.tap();
  await page.locator('#btn-delete').click();
  await page.locator('#btn-speak').click();
  await expectOutput(page, ['No'], ['I need help', 'No', 'No', 'No']);
});

test('fixed core slots survive predictions, deletion, preference changes and restart', async t => {
  const page = await launch(t);
  await page.locator('.welcome-start').click();
  assert.equal(await page.locator('.fixed-words').count(), 0);
  await page.locator('#btn-settings').click();
  await page.getByRole('switch', { name: 'Fixed core words' }).click();
  await page.locator('.settings-back-btn').click();
  const fixed = page.locator('.fixed-words button');
  const slots = () => fixed.evaluateAll(buttons => buttons.map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return [button.getAttribute('aria-label'), x, y, width, height];
  }));
  await fixed.first().waitFor();
  const initial = await slots();
  assert.equal(initial.length, 12);
  await fixed.first().click();
  await page.locator('.predictions').getByText('want', { exact: true }).waitFor();
  assert.deepEqual(await slots(), initial);
  await page.locator('#btn-delete').click();
  assert.deepEqual(await slots(), initial);
  await page.locator('#btn-settings').click();
  await page.getByRole('switch', { name: 'Word suggestions' }).click();
  await page.locator('.settings-back-btn').click();
  await fixed.first().waitFor();
  await page.reload();
  await fixed.first().waitFor();
  assert.deepEqual(await slots(), initial);
  assert.equal(await page.locator('.predictions').count(), 0);
  await fixed.nth(1).press('Enter');
  await expectOutput(page, ['Want'], ['Want']);
});

test('Spanish labels, search, composed speech and English fallback use the intended language', async t => {
  const page = await launch(t, { width: 844, height: 390 }, 'es-MX');
  await page.getByRole('button', { name: 'Empezar a hablar' }).tap();
  const help = page.locator('.quickfire-btn').first();
  await help.waitFor();
  assert.equal((await help.innerText()).includes('Necesito ayuda'), true);
  const position = await help.boundingBox();
  await page.getByRole('button', { name: 'Buscar símbolos' }).tap();
  await page.getByRole('searchbox', { name: 'Buscar símbolos' }).fill('ayuda');
  await page.getByRole('dialog').getByRole('button', { name: 'Decir Necesito ayuda' }).first().tap();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.speech-token').last().getAttribute('lang'), 'es');
  assert.ok((await page.locator('.speech-token').innerText()).includes('Ayuda'));
  await page.getByRole('button', { name: 'Borrar todo el mensaje' }).click();
  const suggestions = page.locator('.predictions');
  await suggestions.getByRole('button', { name: 'Añadir Necesito' }).click();
  await suggestions.getByRole('button', { name: 'Añadir ayuda' }).click();
  await page.getByRole('button', { name: 'Decir la frase' }).click();
  assert.deepEqual(await page.evaluate(() => window.spoken), ['Necesito ayuda', 'Necesito', 'ayuda', 'Necesito ayuda']);
  assert.deepEqual(await page.evaluate(() => window.languages), Array(4).fill('es-ES'));
  // Existing English-only words outside the pilot retain their English voice.
  await page.getByRole('button', { name: 'Buscar símbolos' }).click();
  await page.getByRole('searchbox', { name: 'Buscar símbolos' }).fill('orange juice');
  await page.getByRole('dialog').getByRole('button', { name: 'Decir Drink orange juice please' }).first().click();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => window.languages.at(-1)), 'en-US');
  await page.locator('#btn-delete').click();
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /English/ }).click();
  await page.locator('.settings-back-btn').click();
  await help.waitFor();
  assert.equal(await help.getAttribute('aria-label'), 'Speak I need help');
  const after = await help.boundingBox();
  assert.equal(after.x, position.x);
  assert.equal(after.y, position.y);
  await page.locator('#btn-speak').click();
  assert.equal(await page.evaluate(() => window.languages.at(-1)), 'es-ES');
});

test('alternate medical pictures are opt-in, decode at tile size and revert', async t => {
  const page = await launch(t, { width: 844, height: 390 });
  await page.locator('.welcome-start').click();
  await page.getByRole('tab', { name: 'BODY', exact: true }).click();
  await page.getByRole('button', { name: 'Medical category' }).click();
  const fever = page.getByRole('button', { name: 'Speak I have a fever' });
  await fever.waitFor();
  const before = await fever.boundingBox();
  assert.equal(await page.locator('.health-picture').count(), 0);
  const changePictures = async () => {
    await page.locator('#btn-settings').click();
    await page.getByRole('switch', { name: 'Alternate health pictures' }).click();
    await page.locator('.settings-back-btn').click();
    await fever.waitFor();
  };
  await changePictures();
  await page.reload();
  await page.getByRole('tab', { name: 'BODY', exact: true }).click();
  await page.getByRole('button', { name: 'Medical category' }).click();
  await fever.waitFor();
  assert.deepEqual(await fever.boundingBox(), before);
  const pictures = page.locator('.health-picture');
  assert.equal(await pictures.count(), 7);
  await pictures.evaluateAll(images => Promise.all(images.map(img => img.decode())));
  const imageOf = phrase => page.getByRole('button', { name: 'Speak ' + phrase }).locator('img').getAttribute('src');
  assert.notEqual(await imageOf('I have a fever'), await imageOf('I have a cold'));
  assert.notEqual(await imageOf('I need my inhaler'), await imageOf('I need oxygen'));
  await fever.tap();
  await expectOutput(page, ['Fever'], ['I have a fever']);
  await changePictures();
  assert.equal(await pictures.count(), 0);
});

test('holding Enter selects only once on the grid, shortcuts and Search', async t => {
  const { page, happy } = await openFeelingsBoard(t);
  async function repeat(button) {
    await button.focus();
    for (let i = 0; i < 3; i++) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
  }
  await repeat(happy);
  await expectOutput(page, ['Happy'], ['I am happy']);
  await happy.press('Enter');
  await repeat(page.locator('.quickfire-btn').first());
  await page.locator('.search-trigger-btn').press('Enter');
  await page.locator('.search-input').fill('happy');
  await repeat(page.locator('.search-result-item').first());
  assert.equal(await page.locator('.speech-token').count(), 3);
  assert.equal(await page.evaluate(() => window.spoken.length), 4);
});

test('Auditory Touch shares one preview across the grid, shortcuts and Search', async t => {
  const { page, happy } = await openFeelingsBoard(t, async p => {
    await p.locator('.settings-row').filter({ hasText: 'Auditory Touch' }).getByRole('button').click();
    await p.locator('#fixedWords').click();
  });
  const fast = page.locator('.quickfire-btn').first();
  const fixed = page.locator('.fixed-words button').first();
  const suggested = page.locator('.predictions button').first();
  await happy.tap();
  await fast.tap();
  await fixed.tap();
  await suggested.tap();
  await happy.tap();
  assert.equal(await page.locator('.speech-token').count(), 0);
  assert.equal(await page.evaluate(() => window.spoken.length), 5);
  let tokens = 0;
  for (const control of [fast, fixed, suggested]) {
    await control.tap();
    assert.equal(await page.locator('.speech-token').count(), tokens);
    await control.tap();
    if (control !== fast) tokens++;
    assert.equal(await page.locator('.speech-token').count(), tokens);
  }
  assert.equal(await page.evaluate(() => window.spoken.length), 11);
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-input').fill('happy');
  const result = page.locator('.search-result-item').first();
  await result.tap();
  assert.equal(await page.locator('.speech-token').count(), 2);
  await result.tap();
  assert.equal(await page.locator('.speech-token').count(), 3);
  await page.keyboard.press('Escape');
  await fast.press('Space');
  assert.equal(await page.locator('.speech-token').count(), 3);
  assert.equal(await page.evaluate(() => window.spoken.at(-1)), 'I need help');
  await happy.tap();
  await page.locator('#btn-clear').tap();
  await happy.tap();
  assert.equal(await page.locator('.speech-token').count(), 0);
});

test('Search respects a canceled hold, confirmation and the preview timeout', async t => {
  const { page } = await openFeelingsBoard(t, async p => {
    await p.locator('.settings-row').filter({ hasText: 'Auditory Touch' }).getByRole('button').click();
    await p.getByRole('slider', { name: 'Touch delay duration' }).press('ArrowRight');
  });
  await page.locator('.search-trigger-btn').press('Enter');
  await page.locator('.search-input').fill('happy');
  const result = page.locator('.search-result-item').first();
  await result.tap();
  await expectOutput(page, [], []);
  const {x, y} = await center(result);
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y);
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expectOutput(page, [], []);
  await result.click({ delay: 350 });
  assert.equal(await page.locator('.speech-token').count(), 0);
  await page.waitForTimeout(3050);
  await result.click({ delay: 350 });
  assert.equal(await page.locator('.speech-token').count(), 0);
  await result.click({ delay: 350 });
  assert.equal(await page.locator('.speech-token').count(), 1);
  assert.equal(await page.evaluate(() => window.spoken.length), 3);
});

test('editing a word by touch, keyboard, right-click or long press keeps one silent editor and restores focus', async t => {
  const { page, happy } = await openFeelingsBoard(t, async settings => {
    await settings.locator('.settings-row').filter({ hasText: 'Edit Mode' }).getByRole('button').click();
  });
  const dialog = page.getByRole('dialog');
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    for (const input of ['tap', 'keyboard', 'context', 'hold']) {
      if (input === 'tap') await happy.locator('.symbol-emoji, img').first().tap();
      if (input === 'keyboard') await happy.press('Enter');
      if (input === 'context') await happy.click({ button: 'right' });
      if (input === 'hold') {
        const { x, y } = await center(happy);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await dialog.waitFor();
        await page.mouse.up();
      }
      await dialog.waitFor();
      await page.waitForFunction(() => document.querySelector('#cbm-name')?.value === 'Happy');
      assert.equal(await page.locator('.edit-mode-banner').isVisible(), false);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'cbm-name',
        input + ' ' + await page.evaluate(() => document.activeElement.outerHTML.slice(0, 140)));
      await dialog.locator('#cbm-name').fill('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
      assert.ok(await dialog.locator('.cbm-preview-label').evaluate(n => n.scrollWidth <= n.clientWidth
        && n.scrollHeight <= n.clientHeight && n.getBoundingClientRect().bottom <= n.parentNode.getBoundingClientRect().bottom));
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await happy.evaluate(b => document.activeElement === b));
      assert.ok(await page.locator('.edit-mode-banner').isVisible());
      await expectOutput(page, [], []);
    }
  }
});

test('two Ayuda results have readable board names, no early empty notice and live nested breadcrumbs', async t => {
  const page = await launch(t, { width: 390, height: 844 }, 'es-MX');
  await page.getByRole('button', { name: 'Empezar a hablar' }).click();
  await page.locator('.search-trigger-btn').click();
  const input = page.locator('.search-input');
  await input.fill('ayuda');
  assert.equal(await page.locator('.search-empty').count(), 0);
  const results = page.locator('.search-result-item').filter({ has: page.getByText(/^(Ayuda|Necesito ayuda)$/) });
  await results.nth(1).waitFor();
  const labels = await results.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
  assert.ok(labels.some(label => label.endsWith('· Inicio')));
  assert.ok(labels.some(label => label.endsWith('· Frases rápidas')));
  await results.first().click();
  await input.fill('thisisnotaword');
  await page.locator('.search-empty').waitFor();
  await input.fill('ayuda');
  assert.equal(await page.locator('.search-empty').count(), 0);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: /cuerpo/i }).click();
  await page.locator('#symbol-grid .symbol-label').filter({ hasText: /^Salud$/ }).click();
  await page.locator('#breadcrumb .active').filter({ hasText: 'Salud' }).waitFor();
  await page.locator('#btn-settings').click();
  await page.getByRole('switch', { name: 'Dibujos de salud alternativos' }).click();
  await page.locator('.settings-btn-option').filter({ hasText: /^8$/ }).click();
  await page.getByRole('button', { name: 'Grande', exact: true }).click();
  await page.getByRole('button', { name: /Alto contraste/i }).click();
  await page.locator('.settings-back-btn').click();
  const gridPositions = async () => {
    await page.locator('#symbol-grid.cols-8 .health-picture').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page.locator('#symbol-grid .grid-cell').evaluateAll(cells => cells.map(c => [c.offsetLeft, c.offsetTop]));
  };
  const positions = await gridPositions();
  assert.equal(positions.length, 33);
  await page.locator('#btn-settings').click();
  await page.getByRole('button', { name: /English/ }).click();
  await page.locator('.settings-back-btn').click();
  await page.locator('#breadcrumb .active').filter({ hasText: 'Health' }).waitFor();
  assert.deepEqual(await page.locator('#breadcrumb .crumb').allTextContents(), ['Body', 'Health']);
  assert.deepEqual(await gridPositions(), positions);
  assert.ok((await page.locator('.speech-token').innerText()).includes('Ayuda'));
});

test('dense Large and High Contrast tiles keep every label and picture separate at three through eight columns', async t => {
  for (const language of ['en-US', 'es-MX']) {
    const page = await launch(t, { width: 390, height: 844 }, language);
    await page.getByRole('button', { name: /Start talking|Empezar a hablar/i }).click();
    await page.locator('#symbol-grid .symbol-label').first().waitFor();
    for (let cols = 3; cols <= 8; cols++) {
      await page.locator('#btn-settings').click();
      await page.locator('.settings-btn-option').filter({ hasText: new RegExp('^' + cols + '$') }).click();
      await page.getByRole('button', { name: /^(Large|Grande)$/i }).click();
      await page.getByRole('button', { name: /High Contrast|Alto contraste/i }).click();
      await page.locator('.settings-back-btn').click();
      const grid = page.locator('#symbol-grid.cols-' + cols);
      await grid.waitFor();
      const clipped = await grid.locator('.symbol-card').evaluateAll(cards => cards.flatMap(card => {
        const text = card.querySelector('.symbol-label');
        const image = card.querySelector('.symbol-emoji, .symbol-image-container, .symbol-character-img, .health-picture, .add-button-card-plus');
        const label = text.getBoundingClientRect();
        const bounds = card.getBoundingClientRect();
        const art = image.getBoundingClientRect();
        return (label.top < art.bottom - 0.5 || label.bottom > bounds.bottom || label.left < bounds.left ||
          label.right > bounds.right || text.scrollWidth > text.clientWidth + 1 || art.top < bounds.top ||
          art.left < bounds.left - 1 || art.right > bounds.right + 1 || bounds.right > innerWidth) ? [text.innerText] : [];
      }));
      assert.deepEqual(clipped, [], language + ' ' + cols + ' columns');
    }
  }
});

test('sprint four keeps all fixed and fast slots steady through language, corrections and relaunch', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  await page.locator('#btn-settings').tap();
  await page.locator('#fixedWords').click();
  await page.locator('.settings-back-btn').click();
  const fixed = page.locator('.fixed-words button');
  const fast = page.locator('.quickfires-strip button');
  const boxes = async () => {
    await fixed.last().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page.locator('.fixed-words button, .quickfires-strip button').evaluateAll(buttons =>
      buttons.map(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return [x, y, width, height];
      }));
  };
  const start = await boxes();
  assert.equal(start.length, 24);
  await fast.first().tap();
  assert.deepEqual(await boxes(), start);
  await fixed.first().tap();
  await fixed.nth(1).tap();
  await page.locator('#btn-delete').tap();
  assert.deepEqual(await boxes(), start);
  await page.locator('#btn-settings').tap();
  await page.locator('#predictions').click();
  await page.getByRole('button', { name: /Español/ }).click();
  await page.locator('.settings-back-btn').click();
  assert.deepEqual(await boxes(), start);
  await page.reload();
  assert.deepEqual(await boxes(), start);
  for (const track of ['.fixed-words', '.quickfires-strip']) {
    const row = page.locator(track);
    const frame = row.locator('..');
    await frame.locator('.shortcut-edge.right').waitFor();
    const buttons = row.locator('button');
    await buttons.first().focus();
    for (let i = 1; i < 12; i++) await page.keyboard.press('Tab');
    await page.waitForFunction(selector => {
      const row = document.querySelector(selector);
      return row.querySelector('button:last-child') === document.activeElement &&
        row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
    }, track);
    await frame.locator('.shortcut-edge.left').waitFor();
    await buttons.last().press('Enter');
    await buttons.last().tap();
  }
});

test('sprint four matches Inhaler and Oxygen pictures in grid, search and corrected message', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').click();
  await page.locator('#btn-settings').click();
  await page.locator('#healthPictures').click();
  await page.locator('.settings-back-btn').click();
  await page.getByRole('tab', { name: 'BODY', exact: true }).click();
  await page.getByRole('button', { name: 'Medical category' }).click();
  const inhaler = page.getByRole('button', { name: 'Speak I need my inhaler', exact: true });
  const src = await inhaler.locator('img').getAttribute('src');
  assert.match(src, /inhaler\.svg$/);
  await inhaler.tap();
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-modal input').fill('oxygen');
  const oxygen = page.locator('.search-result-item').first();
  const second = await oxygen.locator('img').getAttribute('src');
  assert.match(second, /oxygen\.svg$/);
  await oxygen.tap();
  await page.keyboard.press('Escape');
  const tokens = page.locator('#speech-output .token-image');
  assert.deepEqual(await tokens.evaluateAll(images => images.map(img => img.getAttribute('src'))), [src, second]);
  await tokens.evaluateAll(images => Promise.all(images.map(img => img.decode())));
  assert.deepEqual(await page.evaluate(() => window.spoken), ['I need my inhaler', 'I need oxygen']);
  await page.locator('#btn-delete').tap();
  assert.equal(await tokens.getAttribute('src'), src);
  await page.locator('#btn-settings').tap();
  await page.locator('#healthPictures').click();
  await page.locator('.settings-back-btn').click();
  await page.locator('.speech-token').waitFor();
  assert.equal(await tokens.count(), 0);
});

test('sprint five keeps the avatar grid as the only scroll area and navigation in reach', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).click();
  await page.locator('.onboarding-next').tap();
  for (const [width, height] of [[390, 844], [844, 390], [768, 1024], [1366, 768]]) {
    await page.setViewportSize({ width, height });
    const picker = page.locator('.choose-character');
    assert.ok(await picker.evaluate(el => el.scrollHeight === el.clientHeight));
    await picker.getByRole('button', { name: /Boy$/ }).tap();
    await picker.getByRole('button', { name: 'Dark', exact: true }).press('Enter');
    const jamal = picker.locator('.character-grid button').filter({ hasText: 'Jamal' });
    await jamal.tap();
    await fullyReachable(jamal);
    assert.ok((await jamal.boundingBox()).height >= 120);
    await fullyReachable(picker.locator('.character-skip'));
    await picker.locator('.character-skip').tap();
    assert.equal(await jamal.getAttribute('aria-pressed'), 'false');
    for (const button of await picker.getByRole('button', { name: /All/ }).all()) await button.click();
    await picker.locator('.character-grid button').last().focus();
    await page.keyboard.press('Tab');
    await fullyReachable(picker.locator('.character-skip'));
    await fullyReachable(picker.locator('.onboarding-next'));
  }
  await page.setViewportSize({ width: 422, height: 195 });
  await page.locator('.character-grid button').last().focus();
  for (const selector of ['.character-skip', '.onboarding-back', '.onboarding-next']) {
    await page.keyboard.press('Tab');
    const focused = page.locator(selector + ':focus');
    await fullyReachable(focused);
  }
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Start FreeVoice' }).waitFor();
});

test('sprint five keeps the Home and Feelings scroll positions independent', async t => {
  for (const [width, height] of [[390, 844], [844, 390], [422, 195]]) {
    const page = await launch(t, { width, height });
    await page.locator('.welcome-start').tap();
    await page.locator('#btn-settings').click();
    await page.locator('#fixedWords').click();
    await page.locator('.settings-back-btn').click();
    const feelings = page.getByRole('tab', { name: 'FEELINGS', exact: true });
    const home = page.getByRole('tab', { name: 'HOME', exact: true });
    const grid = page.locator(height < 300 ? '#root' : '#grid-area');
    const happy = page.getByRole('button', { name: 'Speak I am happy', exact: true });
    const food = page.getByRole('button', { name: 'Food category', exact: true });
    await food.waitFor();
    await feelings.tap();
    await happy.waitFor();
    const bottom = await grid.evaluate(el => { el.scrollTop = el.scrollHeight; return el.scrollTop; });
    assert.ok(bottom > 10);
    await home.tap();
    await food.waitFor();
    assert.equal(await grid.evaluate(el => el.scrollTop), 0);
    if (height > 300) await fullyReachable(food);
    await feelings.press('Enter');
    await happy.waitFor();
    assert.equal(await grid.evaluate(el => el.scrollTop), bottom);
    await page.reload();
    await food.waitFor();
    assert.equal(await grid.evaluate(el => el.scrollTop), 0);
  }
});

test('sprint five balances short English and Spanish captions in the densest grids', async t => {
  for (const locale of ['en-US', 'es-MX']) {
    const page = await launch(t, { width: 390, height: 844 }, locale);
    await page.locator('.welcome-start').click();
    for (const cols of [7, 8]) {
      await page.locator('#btn-settings').click();
      await page.getByRole('button', { name: String(cols), exact: true }).click();
      await page.getByRole('button', { name: /^(Large|Grande)$/i }).click();
      await page.getByRole('button', { name: /High Contrast|Alto contraste/i }).click();
      await page.locator('.settings-back-btn').click();
      await page.locator('#tab-bar button').nth(1).click();
      for (const caption of locale === 'en-US' ? ['Happy'] : ['Malestar', 'Fiebre']) {
        if (caption === 'Fiebre') {
          await page.getByRole('tab', { name: /cuerpo/i }).click();
          await page.locator('#symbol-grid .symbol-label').filter({ hasText: /^Salud$/ }).click();
        }
        const label = page.locator('#symbol-grid .symbol-label span').filter({ hasText: new RegExp('^'+caption+'$', 'i') }).first();
        await label.waitFor();
        const lines = await label.evaluate(async el => {
          await document.fonts.ready;
          const rows = {};
          const range = document.createRange();
          for (let i = 0; i < el.textContent.length; i++) {
            range.setStart(el.firstChild, i);
            range.setEnd(el.firstChild, i + 1);
            const y = range.getBoundingClientRect().top;
            rows[y] = (rows[y] ?? '') + el.textContent[i];
          }
          return Object.values(rows);
        });
        assert.ok(lines.at(-1).length > 1, JSON.stringify({ cols, caption, lines }));
      }
    }
  }
});

test('picture trial keeps familiar targets and carries meaning through search, the editor and both drafts', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).tap();
  const shapes = () => page.locator('.grid-cell,.quickfire-btn,.coreword-btn,.search-result-item')
    .evaluateAll(nodes => nodes.map(n => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]));
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#fixedWords');
  await tap('.settings-back-btn');
  await page.locator('.fixed-words .coreword-btn').first().waitFor();
  const original = await shapes();
  const searchForCold = async () => {
    await tap('.search-trigger-btn');
    await page.locator('.search-input').fill('cold');
    await page.locator('.search-result-item').first().waitFor();
    return shapes();
  };
  const results = await searchForCold();
  assert.equal(await page.locator('.pilot-image').count(), 0);
  await page.keyboard.press('Escape');
  await tap('#btn-settings');
  await tap('#picture-pack');
  await page.locator('#picture-pack[aria-checked=true][aria-disabled=false]').waitFor();
  await tap('.settings-back-btn');
  const help = page.locator('#symbol-grid [data-picture=help]');
  await help.waitFor();
  assert.deepEqual(await shapes(), original);
  for (const [selector, count] of [['#symbol-grid', 7], ['.quickfires-strip', 4], ['.fixed-words', 6]]) {
    assert.equal(await page.locator(selector + ' .pilot-image').count(), count, selector);
  }
  assert.deepEqual(await searchForCold(), results);
  await page.locator('[data-picture=having-a-cold]').waitFor();
  await page.locator('[data-picture=feeling-cold]').waitFor();
  await page.keyboard.press('Escape');
  await tap('.search-trigger-btn');
  await page.locator('.search-input').fill('Inhaler');
  await tap('.search-result-item [data-picture=inhaler]');
  await page.keyboard.press('Escape');
  await page.locator('.speech-token [data-picture=inhaler]').waitFor();
  await help.tap();
  await page.locator('.speech-token [data-picture=help]').waitFor();
  await help.click({ button: 'right' });
  await page.locator('.cbm-preview-img[data-picture=help]').waitFor();
  await page.locator('#cbm-name').fill('My word');
  await page.locator('.cbm-preview-card').getByText('My word', { exact: true }).waitFor();
  await page.locator('.cbm-preview-art .cbm-preview-emoji').waitFor();
  assert.equal(await page.locator('.cbm-preview-img[data-picture=help]').count(), 0);
  await page.keyboard.press('Escape');
  await tap('#btn-settings');
  await tap('#control-firstThenMode');
  await tap('.settings-back-btn');
  await page.getByRole('tab', { name: 'BODY', exact: true }).tap();
  await page.getByRole('button', { name: 'Medical category' }).tap();
  for (const key of ['inhaler', 'oxygen']) {
    await tap('#symbol-grid [data-picture=' + key + ']');
    await page.locator('.ft-slot-filled [data-picture=' + key + ']').waitFor();
  }
  await tap('#btn-settings');
  await tap('#healthPictures');
  await tap('#picture-pack');
  await page.locator('#picture-pack[aria-checked=false][aria-disabled=false]').waitFor();
  await tap('.settings-back-btn');
  assert.equal(await page.locator('.pilot-image').count(), 0);
  assert.equal(await page.locator('.ft-slot-filled').count(), 2);
  for (const key of ['inhaler', 'oxygen']) {
    await page.locator('.ft-slot-filled img[src$="/health/' + key + '.svg"]').waitFor();
  }
  await tap('#btn-settings');
  await tap('#control-firstThenMode');
  await tap('.settings-back-btn');
  await page.locator('.speech-token img[src$="/health/inhaler.svg"]').waitFor();
});

test('picture trial checks the whole pack before enabling and can retry a broken download', async t => {
  const page = await launch(t);
  const file = '**/symbols/pilot-v1/oxygen.webp';
  await page.route(file, route => route.abort());
  await page.locator('.welcome-start').tap();
  await page.locator('#btn-settings').tap();
  const setting = page.locator('#picture-pack');
  await setting.tap();
  await page.locator('.picture-trial [role=alert]').waitFor();
  assert.equal(await setting.getAttribute('aria-checked'), 'false');
  await page.unroute(file);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await page.locator('#picture-pack[aria-checked=true]').waitFor();
  await page.locator('.picture-examples img[src$="/oxygen.webp"]').waitFor();
  assert.equal(await page.locator('.picture-trial [role=alert]').count(), 0);
  await page.locator('.settings-back-btn').tap();
  await page.locator('#symbol-grid [data-picture=yes]').waitFor();
});

test('Ocean keeps the familiar board, speech actions and shortcuts in place and restores Classic', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  const change = async name => {
    await tap('#btn-settings');
    await page.locator('#theme-' + name).press('Enter');
    await page.locator('#theme-' + name + '[aria-pressed=true]').waitFor();
    await tap('.settings-back-btn');
  };
  const targets = '.bar-btn, .grid-cell .symbol-card, .tab-btn, .quickfire-btn, .coreword-btn, .show-message-button, .search-trigger-btn';
  const measure = async sizes => {
    const result = [];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      // Compare resting geometry. During the tap pulse only the tapped tile scales.
      await page.waitForFunction(selector => !document.querySelector('.symbol-card.speaking') &&
        [...document.querySelectorAll(selector)].every(node => !node.matches(':active') &&
          !node.getAnimations().some(a => a.playState === 'running' && a.transitionProperty === 'transform')), targets);
      result.push(await page.locator(targets).evaluateAll(nodes => nodes.map(node => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [node.getAttribute('aria-label') ?? node.textContent, x, y, width, height];
      })));
    }
    return result;
  };
  const compare = async sizes => {
    const before = await measure(sizes);
    assert.ok(before.every(rows => rows.length > 25));
    await change('ocean');
    await page.locator('[data-ocean] #btn-speak .board-icon').waitFor();
    assert.deepEqual(await measure(sizes), before);
    await change('classic');
    await page.locator('#btn-speak .btn-icon').waitFor();
    assert.deepEqual(await measure(sizes), before);
  };
  await tap('.welcome-start');
  await tap('#btn-settings');
  assert.equal(await page.locator('#theme-ocean').getAttribute('aria-pressed'), 'true');
  await tap('#theme-classic');
  await page.locator('#theme-classic[aria-pressed=true]').waitFor();
  await tap('#picture-pack');
  await page.locator('#picture-pack[aria-checked=true]').waitFor();
  await tap('.settings-back-btn');
  await tap('.quickfires-strip [data-picture=help]');
  assert.equal(await page.locator('.speech-token').count(), 0);
  await tap('#symbol-grid [data-picture=help]');
  await page.locator('.speech-token [data-picture=help]').waitFor();
  await compare([[390, 844], [844, 390], [422, 195], [1024, 768], [1366, 768]]);
  await expectOutput(page, ['Help'], ['I need help', 'I need help']);
  await tap('#btn-clear');
  await page.getByRole('tab', { name: 'BODY', exact: true }).tap();
  await page.getByRole('button', { name: 'Medical category' }).tap();
  await tap('#symbol-grid [data-picture=inhaler]');
  await page.locator('.speech-token [data-picture=inhaler]').waitFor();
  await compare([[390, 844]]);
  await tap('#btn-clear');
  await page.getByRole('tab', { name: 'HOME', exact: true }).tap();
  await tap('#btn-settings');
  await page.getByRole('button', { name: /Español/ }).click();
  await page.getByRole('button', { name: 'Océano', exact: true }).waitFor();
  await tap('.settings-back-btn');
  await tap('.quickfires-strip [data-picture=help]');
  assert.equal(await page.locator('.speech-token').count(), 0);
  await tap('#symbol-grid [data-picture=help]');
  await page.locator('.speech-token [data-picture=help]').waitFor();
  await compare([[768, 1024]]);
});

test('Ocean survives restart and respects high contrast, large labels, highlights and a typed draft', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-keyboard');
  await page.locator('.speech-keyboard-input').fill('Blue kite');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await page.getByRole('button', { name: '8', exact: true }).tap();
  await page.getByRole('button', { name: 'Large', exact: true }).tap();
  await page.getByRole('button', { name: 'High Contrast', exact: true }).tap();
  await page.getByRole('button', { name: 'Above', exact: true }).tap();
  await tap('.settings-back-btn');
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'Blue kite');
  await tap('#btn-speak');
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.deepEqual(await page.evaluate(() => window.spoken), ['Blue kite']);
  await page.reload();
  const grid = '[data-ocean].card-style-high-contrast .symbol-size-large #symbol-grid.cols-8';
  await page.locator(grid + ' .grid-cell .symbol-label + .symbol-emoji').first().waitFor();
  const label = page.locator('.grid-cell .symbol-label > span').first();
  assert.equal(await label.evaluate(node => getComputedStyle(node).color), 'rgb(255, 227, 102)');
  await tap('#btn-highlight');
  await tap('.grid-cell .symbol-card');
  await tap('#btn-highlight');
  const highlighted = page.locator('.symbol-highlighted').first();
  await highlighted.waitFor();
  assert.notEqual(await highlighted.evaluate(node => getComputedStyle(node).boxShadow), 'none');
  await page.getByRole('tab', { name: 'BODY', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Medical category' }).press('Enter');
  await page.locator('.crumb:not(.active)').waitFor();
  for (const selector of ['.crumb:not(.active)', '.tab-btn:not(.active)', '.crumb.active', '.tab-btn.active']) {
    const control = page.locator(selector).first();
    await control.focus();
    const focus = await control.evaluate(node => [node.matches(':focus-visible'), getComputedStyle(node).outlineColor]);
    assert.deepEqual(focus, [true, selector.includes(':not') ? 'rgb(255, 255, 255)' : 'rgb(23, 71, 130)']);
  }
  await page.getByRole('tab', { name: 'HOME', exact: true }).press('Enter');
  await highlighted.waitFor();
  await tap('#btn-settings');
  await tap('#theme-classic');
  await page.locator('#theme-classic[aria-pressed=true]').waitFor();
  await tap('.settings-back-btn');
  await page.locator('.card-style-high-contrast .cols-8 .symbol-highlighted').first().waitFor();
  await page.reload();
  await page.locator('#btn-speak .btn-icon').waitFor();
  assert.equal(await page.locator('[data-ocean]').count(), 0);
});

test('a failed board appearance save preserves the previous selection and allows retry', async t => {
  const page = await launch(t, { width: 422, height: 195 });
  await page.locator('.welcome-start').tap();
  await page.locator('#btn-settings').tap();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (row, ...args) {
      if (row?.key === 'boardTheme') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Synthetic full disk', 'QuotaExceededError');
      }
      return put.call(this, row, ...args);
    };
  });
  await page.locator('#theme-classic').tap();
  const error = page.locator('.theme-setting [role=alert]');
  await error.waitFor();
  const message = await error.boundingBox();
  const choice = await page.locator('#theme-classic').boundingBox();
  const header = await page.locator('.settings-header').boundingBox();
  assert.ok(choice.y >= header.y + header.height);
  assert.ok(message.y >= choice.y + choice.height && message.y + message.height <= page.viewportSize().height);
  assert.equal(await page.locator('#theme-ocean').getAttribute('aria-pressed'), 'true');
  await page.locator('#theme-classic').tap();
  await page.locator('#theme-classic[aria-pressed=true]').waitFor();
  assert.equal(await page.locator('.theme-setting [role=alert]').count(), 0);
});

test('Ocean Settings shortcuts focus the right section and cancelled resets and board shares keep a typed message', async t => {
  const page = await launch(t, { width: 1366, height: 768 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-keyboard');
  await page.locator('.speech-keyboard-input').fill('My message');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  for (const name of ['PIN Lock', 'About', 'PIN Lock']) {
    const link = page.locator('.settings-rail').getByText(name, { exact: true });
    await link.press('Enter');
    await page.waitForFunction(text => document.querySelector('.settings-rail [aria-current]')?.textContent === text, name);
  }
  await page.locator('.settings-rail').getByText('Backup & Restore').press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'section-backup');
  const alert = page.waitForEvent('dialog');
  const reset = page.locator('.reset-images').click();
  const dialog = await alert;
  assert.match(dialog.message(), /current message/);
  await dialog.dismiss();
  await reset;
  await page.setViewportSize({ width: 422, height: 195 });
  const jump = page.locator('.settings-jump');
  for (const value of await jump.locator('option:enabled').evaluateAll(opts => opts.map(o => o.value))) {
    await jump.selectOption(value);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'section-' + value);
    const heading = await page.locator('#section-' + value).boundingBox();
    assert.ok(heading.y >= 0 && heading.y + heading.height <= 195, value);
  }
  await jump.selectOption('backup');
  await page.getByRole('button', { name: 'Share Link' }).tap();
  await page.locator('#board-link-title').waitFor();
  await tap('.board-link-dialog .cancel');
  await tap('.settings-back-btn');
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'My message');
  await tap('.show-message-button');
  await page.locator('.partner-message[open]').waitFor();
  assert.equal(await page.locator('#partner-message-text').innerText(), 'My message');
  await tap('.partner-message-close');
  assert.equal(await page.locator('.speech-keyboard-input').inputValue(), 'My message');
});

test('Ocean personalization stays optional and Spanish profile fields keep their saved values', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await page.locator('.settings-jump').selectOption('yourCharacter');
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).tap();
  await tap('[data-ocean] .welcome-setup');
  await tap('.onboarding-next');
  await page.locator('.character-choice').first().waitFor();
  await tap('.character-skip');
  await tap('.onboarding-next');
  await tap('.onboarding-next.done');
  await tap('#btn-settings');
  await page.getByRole('button', { name: /Español/ }).tap();
  await page.getByRole('button', { name: 'Mi perfil', exact: true }).tap();
  await page.getByLabel('País').selectOption('Canada');
  await page.getByLabel('Correo de la persona de apoyo').fill('wrong@');
  await tap('.profile-back-btn');
  await page.locator('.profile-error').waitFor();
  await page.getByLabel('Correo de la persona de apoyo').fill('');
  await tap('.profile-back-btn');
  await tap('#btn-settings');
  await tap('.profile-entry');
  assert.equal(await page.getByLabel('País').inputValue(), 'Canada');
  assert.equal(await page.locator('.profile-avatar-empty').count(), 1);
});

test('Ocean separates the button label, spoken phrase and recording and supports finding a First/Then word', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await tap('.settings-back-btn');
  await page.locator('#symbol-grid button:not([aria-label*=category])').first().click({ button: 'right' });
  await page.locator('#cbm-name').fill('My turn');
  await page.locator('#cbm-phrase').fill('It is my turn');
  assert.equal(await page.locator('.cbm-preview-label').innerText(), 'My turn');
  assert.equal(await page.locator('.cbm-preview-speech').innerText(), 'It is my turn');
  await tap('.cbm-voice-option:nth-child(2)');
  assert.equal(await page.locator('.cbm-preview-speech').innerText(), 'Custom recording');
  assert.ok(await page.locator('.editor-footer .primary').isDisabled());
  assert.match(await page.locator('.editor-footer [role=status]').innerText(), /playable/);
  await tap('.editor-footer .cancel');
  await tap('#btn-settings');
  await tap('#control-firstThenMode');
  await tap('.settings-back-btn');
  await tap('.search-trigger-btn');
  await page.locator('.search-input').fill('cold');
  await page.locator('.search-result-item').filter({ hasText: 'I have a cold' }).first().tap();
  await page.locator('.ft-slot-filled').waitFor();
  assert.equal(await page.locator('.ft-slot-active .ft-slot-caption').textContent().then(v => v.toLowerCase()), 'then');
  assert.equal(await page.locator('.search-modal').count(), 0);
});

test('Ocean keeps an optional name available to retry a failed save and exposes the Spanish unsaved exit at zoom', async t => {
  const page = await launch(t, { width: 422, height: 195 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await page.getByRole('button', { name: 'Personalize FreeVoice' }).tap();
  await tap('.welcome-setup');
  await page.locator('#onboarding-name').fill('Kite');
  await tap('.onboarding-next');
  await tap('.onboarding-next');
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, ...rest) {
      if (record.key === 'userProfile') {
        IDBObjectStore.prototype.put = put;
        throw new DOMException('Unavailable', 'QuotaExceededError');
      }
      return put.call(this, record, ...rest);
    };
  });
  await tap('.onboarding-next.done');
  await page.locator('.onboarding-save-error [role=alert]').waitFor();
  await page.getByRole('button', { name: 'Save Changes' }).tap();
  await tap('#btn-settings');
  await page.reload();
  await tap('#btn-settings');
  await page.getByRole('button', { name: /Español/ }).tap();
  await tap('.profile-entry');
  assert.equal(await page.locator('[autocomplete=nickname]').inputValue(), 'Kite');
  await page.locator('input[type=email]').fill('wrong@');
  await tap('.profile-back-btn');
  const alert = await page.locator('.profile-error').boundingBox();
  const exit = await page.locator('.profile-error button').boundingBox();
  assert.ok(exit.y >= alert.y && exit.y + exit.height <= alert.y + alert.height);
  await tap('.profile-error button');
  await page.locator('#btn-settings').waitFor();
});

test('Ocean changes the avatar only when the selected portrait can be saved', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await tap('.settings-avatar-change-btn');
  await tap('.character-choice');
  await tap('.settings-avatar-change-btn');
  const selected = page.locator('.character-choice[aria-pressed=true]');
  const before = await selected.innerText();
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'freevoice-character') {
        Storage.prototype.setItem = setItem;
        throw new DOMException('Unavailable', 'QuotaExceededError');
      }
      return setItem.call(this, key, value);
    };
  });
  await tap('.character-choice[aria-pressed=false]');
  await page.locator('.character-save-error').waitFor();
  assert.equal(await selected.innerText(), before);
  await tap('.character-choice[aria-pressed=false]');
  await page.locator('.character-picker').waitFor({ state: 'hidden' });
  await page.reload();
  await tap('#btn-settings');
  await tap('.settings-avatar-change-btn');
  assert.notEqual(await selected.innerText(), before);
});

test('adult portraits are optional in both languages, with independent filters and visible navigation', async t => {
  for (const lang of ['en-US', 'es-ES']) {
    const page = await launch(t, { width: 390, height: 844 }, lang);
    const es = lang.startsWith('es');
    await page.locator('.welcome-setup').tap();
    await page.locator('.onboarding-next').tap();
    const button = name => page.getByRole('button', { name, exact: true });
    const choices = page.locator('.character-choice');
    const ren = page.locator('[data-character=char_028]');
    await ren.waitFor({ state: 'attached' });
    assert.equal(await choices.count(), 30);
    assert.equal(await page.getByRole('button', { name: /^Marcus · / }).count(), 2);
    await button(es ? 'Adultos' : 'Adults').press('Enter');
    assert.deepEqual(await choices.locator('span').allInnerTexts(), ['Ren', 'Marcus', 'Elena']);
    assert.match(await ren.getAttribute('aria-label'), es ? /adulta joven/ : /Young adult/);
    for (const [width,height] of [[390,844],[844,390],[768,1024],[1366,768],[422,195],[320,640]]) {
      await page.setViewportSize({ width, height });
      const picker = page.locator('.choose-character');
      assert.ok(await picker.evaluate(el => el.clientWidth === el.scrollWidth));
      if (width >= 390 && height >= 390) {
        await fullyReachable(page.locator('.onboarding-next'));
        await fullyReachable(page.locator('.character-skip'));
        for (const choice of await choices.all()) await fullyReachable(choice);
      }
      assert.ok(await picker.evaluate(el => ![el, ...el.querySelectorAll('*')].filter(node =>
        /scroll|auto/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight).slice(1).length));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await button(es ? 'Oscuro' : 'Dark').tap();
    assert.deepEqual(await choices.locator('span').allInnerTexts(), ['Marcus']);
    await button(es ? 'Claro' : 'Light').tap();
    await button(es ? 'Quitar filtros' : 'Clear filters').press('Enter');
    assert.equal(await choices.count(), 30);
    await button(es ? 'Neutro' : 'Neutral').tap();
    await ren.tap();
    assert.equal(await ren.getAttribute('aria-pressed'), 'true');
    await page.locator('.onboarding-next').tap();
    await page.locator('.onboarding-next').tap();
    await page.locator('.speech-bar-avatar img[src$="char_028.webp"]').waitFor();
    await page.locator('.speech-bar-identity').tap();
    await page.locator('.profile-avatar-change-btn').tap();
    assert.equal(await button(es ? 'Adultos' : 'Adults').getAttribute('aria-pressed'), 'true');
    await button(es ? 'Sin avatar' : 'No avatar').press('Enter');
    await page.locator('.profile-avatar-empty').waitFor();
    assert.ok(await page.locator('.profile-avatar-change-btn:focus').count());
    await page.locator('.profile-back-btn').tap();
    await page.locator('#btn-settings').waitFor();
    assert.equal(await page.locator('.speech-bar-avatar').count(), 0);
  }
});

test('adult fallback is identity specific and changing it preserves the draft and Feelings tiles', async t => {
  const page = await launch(t);
  // Fail the first request, before a setup picker can warm the image cache.
  await page.route('**/characters/preview/char_029.webp', r => r.abort());
  await page.locator('.welcome-start').tap();
  await page.getByRole('tab', { name: /feelings/i }).press('Enter');
  const happy = page.getByRole('button', { name: 'Speak I am happy', exact: true });
  const photo = () => happy.evaluate(el => Array.from(el.querySelectorAll('img, .symbol-emoji'), i => i.src || i.textContent));
  const before = await photo();
  await happy.tap();
  await page.locator('#btn-keyboard').tap();
  const draft = page.locator('.speech-keyboard-input');
  await draft.fill('my turn');
  await page.locator('#btn-settings').tap();
  await page.locator('#theme-ocean').tap();
  await page.locator('.settings-avatar-change-btn').tap();
  await page.getByRole('button', { name: 'Adults' }).tap();
  const marcus = page.locator('[data-character=char_029]');
  await marcus.locator('svg image').waitFor();
  await marcus.tap();
  await page.locator('.settings-avatar-frame svg image').waitFor();
  await page.locator('.settings-back-btn').tap();
  await page.locator('.speech-bar-avatar svg image').waitFor();
  await page.locator('.speech-bar-identity').tap();
  await page.locator('.profile-avatar-frame svg image').waitFor();
  await page.locator('.profile-avatar-change-btn').tap();
  await page.locator('[data-character=char_030]').tap();
  await page.locator('.profile-avatar-frame img[src$="char_030.webp"]').evaluate(img => img.decode());
  await page.locator('.profile-back-btn').tap();
  await page.locator('.speech-bar-avatar img[src$="char_030.webp"]').waitFor();
  assert.equal(await draft.inputValue(), 'my turn');
  assert.deepEqual(await photo(), before);
  assert.deepEqual(await page.evaluate(() => window.spoken), ['I am happy']);
  await page.locator('#btn-settings').tap();
  await page.locator('#control-firstThenMode').tap();
  await page.locator('.settings-back-btn').tap();
  await page.locator('.ft-connector-avatar img[src$="char_030.webp"]').waitFor();
});

test('Ocean high contrast keeps portrait names, filters and the selected check legible', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  await page.locator('#btn-settings').tap();
  await page.locator('#theme-ocean').tap();
  await page.locator('[aria-labelledby=label-cardStyle] button').last().tap();
  await page.locator('.settings-avatar-change-btn').tap();
  await page.getByRole('button', { name: 'Adults' }).tap();
  await page.locator('[data-character=char_028]').tap();
  await page.locator('.settings-avatar-change-btn').tap();
  await page.locator('.character-choice b').waitFor();
  const contrasts = await page.locator('.character-choice, .character-choice b, .character-filter').evaluateAll(nodes => {
    const luminance = color => {
      const [r, g, b] = color.match(/\d+/g).map(n => Number(n) / 255)
        .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return nodes.map(node => {
      const { color, backgroundColor } = getComputedStyle(node);
      const a = luminance(color), b = luminance(backgroundColor);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  });
  assert.equal(contrasts.length, 9);
  assert.ok(contrasts.every(ratio => ratio >= 4.5), contrasts.join(', '));
});

test('Spanish picture IDs survive search, speech, First/Then and changes to an editor preview', async t => {
  const page = await launch(t, { width: 768, height: 1024 }, 'es-MX');
  const pick = id => '[data-picture-id="default-' + id + '"]';
  const tap = sel => page.locator(sel).tap();
  await tap('.welcome-start');
  await tap('#btn-settings');
  await tap('#picture-pack');
  await page.locator('#picture-pack[aria-checked=true][aria-disabled=false]').waitFor();
  await tap('.settings-back-btn');
  const home = page.locator('.symbol-card' + pick(19));
  await home.locator('[data-picture=help]').waitFor();
  await page.locator('.quickfire-btn' + pick(24) + ' [data-picture=help]').waitFor();
  await home.tap();
  const help = page.locator('.speech-token' + pick(19));
  assert.ok((await help.innerText()).includes('Ayuda'));
  assert.equal(await page.evaluate(() => window.spoken.at(-1)), 'Necesito ayuda');
  await help.locator('[data-picture=help]').waitFor();
  const searchWater = async () => {
    await tap('.search-trigger-btn');
    await page.locator('.search-input').fill('agua');
    await tap('.search-result-item' + pick(137));
  };
  await searchWater();
  await page.keyboard.press('Escape');
  const water = page.locator('.speech-token' + pick(137));
  assert.ok((await water.innerText()).includes('Agua'));
  assert.equal(await water.locator('.pilot-image').count(), 0);
  await home.click({ button: 'right' });
  await page.locator('.cbm-preview-art' + pick(19)).waitFor();
  await page.locator('#cbm-name').fill('My own signal');
  await page.locator('.cbm-preview-card').getByText('My own signal', { exact: true }).waitFor();
  await page.locator('.cbm-preview-art .cbm-preview-emoji').waitFor();
  assert.equal(await page.locator('.cbm-preview-art[data-picture-id]').count(), 0);
  await page.keyboard.press('Escape');
  await tap('#btn-settings');
  await tap('#control-firstThenMode');
  await tap('.settings-back-btn');
  await searchWater();
  await page.locator('.ft-slot-body' + pick(137)).waitFor();
  await home.tap();
  await page.locator('.ft-slot-body' + pick(19) + ' [data-picture=help]').waitFor();
  assert.equal(await page.locator('.ft-slot-filled').count(), 2);
});

test('education vocabulary keeps a request, refusal, question and repair distinct on touch and keyboard', async t => {
  const page = await launch(t, { width: 768, height: 1024 });
  const slot = id => '[data-picture-id="default-' + id + '"]';
  const tap = id => page.locator('.symbol-card' + slot(id)).tap();
  const tab = name => page.getByRole('tab', { name: new RegExp(name, 'i') }).press('Enter');
  await page.locator('.welcome-start').tap();
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-input').fill('dance');
  await page.locator('.search-result-item' + slot(1058)).press('Enter');
  await page.keyboard.press('Escape');
  await expectOutput(page, ['Dance'], ['Dance']);
  await tab('social');
  await tap(534);
  await tap(639);
  await tab('social');
  await tap(532);
  await page.locator('.symbol-card' + slot(614)).press('Space');
  await tab('school');
  await tap(788);
  await tap(783);
  await tap(819);
  await expectOutput(page, ['Dance', 'No Thank You', 'Where Is It', 'Do Not Understand', 'Pencil'],
    ['Dance', 'No thank you', 'Where is it', 'I do not understand', 'I need a pencil']);
  const tokens = page.locator('.speech-token');
  assert.deepEqual(await tokens.evaluateAll(items => items.map(item => item.dataset.pictureId)),
    [1058, 639, 614, 788, 819].map(id => 'default-' + id));
  await page.locator('#btn-delete').tap();
  await page.locator('#btn-delete').tap();
  assert.equal(await tokens.count(), 3);
  assert.equal(await tokens.last().getAttribute('data-picture-id'), 'default-614');
});

test('bedtime uses the same local water picture and emoji in the board, message, search, editor and First/Then', async t => {
  const page = await launch(t, { width: 768, height: 1024 });
  const remote = [];
  page.on('request', request => { if (request.url().includes('arasaac.org')) remote.push(request.url()); });
  const slot = id => '[data-picture-id="default-' + id + '"]';
  const water = async surface => {
    const image = page.locator(surface + slot(842) + ' img');
    await image.evaluate(img => img.decode());
    assert.equal(await image.getAttribute('src'), '/app/symbols/drinks/water.webp');
  };
  const card = id => page.locator('.symbol-card' + slot(id));
  await page.locator('.welcome-start').tap();
  await card(6).tap();
  await water('.symbol-card');
  await card(842).tap();
  await water('.speech-token');
  await expectOutput(page, ['Water'], ['I want water']);
  await card(842).click({ button: 'right' });
  await water('.cbm-preview-art');
  await page.locator('#cbm-name').fill('My drink');
  await page.locator('.cbm-preview-card').getByText('My drink', { exact: true }).waitFor();
  await page.locator('.cbm-preview-art .cbm-preview-emoji').waitFor();
  assert.equal(await page.locator('.cbm-preview-art img').count(), 0);
  await page.keyboard.press('Escape');
  await page.locator('#btn-settings').tap();
  await page.locator('#control-firstThenMode').tap();
  await page.locator('.settings-back-btn').tap();
  await card(834).tap();
  await page.locator('.ft-slot-body' + slot(834) + ' .ft-slot-emoji').waitFor();
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-input').fill('water');
  await water('.search-result-item');
  await page.locator('.search-result-item' + slot(842)).tap();
  await water('.ft-slot-body');
  assert.deepEqual(remote, []);
  // With a failed download, keep the original, readable emoji.
  await page.route('**/symbols/drinks/water.webp', route => route.abort());
  await page.reload();
  await page.locator('.symbol-card' + slot(6) + ', .symbol-card' + slot(842)).first().waitFor();
  if (await card(6).count()) await card(6).tap();
  await card(842).locator('.symbol-emoji:not(img)').waitFor();
  assert.equal(await card(842).locator('.symbol-label').textContent(), 'Water');
  assert.equal(await card(842).getAttribute('aria-label'), 'Speak I want water');
});

test('an edited Water button preserves a chosen emoji or None even after restart', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  const water = page.getByRole('button', { name: 'Speak I want water', exact: true });
  const openBedtime = async () => {
    const bedtime = page.locator('.symbol-card[data-picture-id="default-6"]');
    await bedtime.or(water).first().waitFor();
    if (await bedtime.count()) await bedtime.tap();
    await water.waitFor();
  };
  await openBedtime();
  await water.locator('img').evaluate(img => img.decode());
  for (const choice of ['😀', '']) {
    await water.click({ button: 'right' });
    if (choice) await page.locator('.cbm-emoji-cell').filter({ hasText: choice }).first().tap();
    else await page.locator('.cbm-mode-tab[title="None"]').tap();
    const fetched = [];
    const capture = r => { if (r.url().endsWith('/drinks/water.webp')) fetched.push(r.url()); };
    page.on('request', capture);
    await page.getByRole('button', { name: 'Update Button' }).tap();
    await page.locator('#cbm-name').waitFor({ state: 'hidden' });
    for (const reload of [false, true]) {
      if (reload) {
        await page.reload();
        await openBedtime();
      }
      await water.locator('.symbol-card-edit-badge').waitFor();
      assert.equal(await water.getAttribute('data-picture-id'), null);
      assert.equal(await water.locator('img').count(), 0);
      assert.equal(await water.locator('.symbol-emoji').textContent(), choice);
      await water.tap();
      assert.equal(await page.locator('.speech-token').last().locator('.token-emoji').textContent(), choice);
      assert.deepEqual(fetched, []);
    }
    page.off('request', capture);
  }
});

test('meal paths are silent and the eight corrected choices speak once while adding just the item', async t => {
  const page = await launch(t, { width: 768, height: 1024 });
  const item = n => page.locator('.symbol-card[data-picture-id="default-' + n + '"]');
  const contents = [], speech = [];
  await page.locator('.welcome-start').tap();
  for (const [board, choices] of [
    [124, [[209, 'Horchata', 'Drink horchata'], [210, 'Agua Fresca', 'Drink agua fresca']]],
    [126, [[248, 'Chopsticks', 'Chopsticks, please'], [263, 'Green Tea', 'Drink green tea'], [264, 'Bubble Tea', 'Drink bubble tea']]],
    [127, [[289, 'Chai Tea', 'Drink chai tea'], [290, 'Lassi', 'Drink lassi']]],
    [128, [[310, 'Mint Tea', 'Drink mint tea']]],
  ]) {
    await page.getByRole('tab', { name: /food/i }).press('Enter');
    await item(board).tap();
    for (const [id, word, phrase] of choices) {
      const button = item(id);
      await button.waitFor();
      assert.equal(await button.getAttribute('aria-label'), 'Speak ' + phrase);
      if (id === 248) {
        await button.click({ button: 'right' });
        // The editor mounts with empty fields and fills them in an effect. Wait for the value.
        await page.waitForFunction(expected => document.querySelector('#cbm-phrase')?.value === expected, phrase);
        await page.keyboard.press('Escape');
      }
      if (id % 2) await button.press('Space');
      else await button.tap();
      contents.push(word);
      speech.push(phrase);
      await expectOutput(page, contents, speech);
    }
  }
  await page.locator('.search-trigger-btn').tap();
  const search = page.locator('.search-input');
  await search.fill('phở');
  await page.locator('.search-result-item[data-picture-id="default-256"]').tap();
  await search.fill('mac & cheese');
  for (const id of [179, 222]) {
    await page.locator('.search-result-item[data-picture-id="default-' + id + '"]').press('Enter');
  }
  await page.keyboard.press('Escape');
  assert.deepEqual(await page.locator('.speech-token').evaluateAll(nodes =>
    nodes.slice(-3).map(el => el.dataset.pictureId)), ['default-256', 'default-179', 'default-222']);
  assert.deepEqual(await page.evaluate(() => window.spoken.slice(-3)), ['Eat pho', 'Eat mac and cheese', 'Eat mac and cheese']);
});

test('a missing juice image restores the original fruit on each surface without losing speech', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.route('**/symbols/drinks/apple_juice.webp', r => r.abort());
  const item = n => page.locator('.symbol-card[data-picture-id="default-' + n + '"]');
  await page.locator('.welcome-start').tap();
  for (const id of [0, 132, 139]) await item(id).tap();
  await item(149).scrollIntoViewIfNeeded();
  await item(149).locator('span.symbol-emoji').waitFor();
  assert.equal(await item(149).locator('span.symbol-emoji').textContent(), '🍎');
  await item(149).tap();
  await page.locator('.speech-token .token-emoji').waitFor();
  await expectOutput(page, ['Apple Juice'], ['Drink apple juice please']);
  await item(149).click({ button: 'right' });
  // The editor mounts with a placeholder picture and fills it in an effect. Wait for the value.
  await page.locator('.cbm-preview-emoji:text-is("🍎")').waitFor();
  assert.equal(await page.locator('.cbm-preview-emoji').textContent(), '🍎');
  await page.keyboard.press('Escape');
  await page.locator('#btn-settings').tap();
  await page.locator('#control-firstThenMode').tap();
  await page.locator('.settings-back-btn').tap();
  await page.locator('.search-trigger-btn').tap();
  await page.locator('.search-input').fill('apple juice');
  const result = page.locator('.search-result-item[data-picture-id="default-149"]');
  await result.locator('.search-result-emoji:text-is("🍎")').waitFor();
  await result.tap();
  await page.locator('.ft-slot-body[data-picture-id="default-149"] .ft-slot-emoji').waitFor();
  assert.equal(await page.locator('.ft-slot-emoji').first().textContent(), '🍎');
});

test('compact meal labels wrap between whole words when each word fits', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  await page.getByRole('tab', { name: /food/i }).tap();
  await page.locator('.symbol-card[data-picture-id="default-123"]').tap();
  const label = page.locator('.symbol-card[data-picture-id="default-179"] .symbol-label > span');
  for (const viewport of [{ width: 390, height: 844 }, { width: 422, height: 195 }]) {
    await page.setViewportSize(viewport);
    assert.ok(await label.evaluate(el => {
      const text = el.firstChild;
      return [...text.textContent.matchAll(/\S+/g)].every(match => {
        const range = document.createRange();
        range.setStart(text, match.index);
        range.setEnd(text, match.index + match[0].length);
        return range.getClientRects().length === 1;
      });
    }));
  }
});

test('the first editor frame already contains the name, phrase and picture of the chosen tile', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  const help = page.locator('.symbol-card[data-picture-id="default-19"]');
  await help.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const snapshot = () => ({
      name: document.querySelector('#cbm-name')?.value,
      phrase: document.querySelector('#cbm-phrase')?.value,
      picture: document.querySelector('.cbm-preview-emoji')?.textContent,
    });
    const observer = new MutationObserver(() => {
      if (!document.querySelector('#cbm-name')) return;
      observer.disconnect();
      window.editorMounted = snapshot();
      requestAnimationFrame(() => { window.editorFrame = snapshot(); });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await help.click({ button: 'right' });
  await page.waitForFunction(() => !!window.editorFrame);
  const expected = { name: 'Help', phrase: 'I need help', picture: '🆘' };
  assert.deepEqual(await page.evaluate(() => window.editorMounted), expected);
  assert.deepEqual(await page.evaluate(() => window.editorFrame), expected);
  await page.locator('#cbm-name').fill('Call home');
  await page.keyboard.press('Escape');
  await help.click({ button: 'right' });
  assert.equal(await page.locator('#cbm-name').inputValue(), 'Help');
});

// Board speech and softer colors from the December AAC user feedback.
async function chooseSpeech(page, mode, board = '') {
  await page.locator('#speech-board').selectOption(board);
  const button = page.locator(mode ? '[data-mode=' + mode + ']' : '.mode-inherit');
  await button.click();
  await page.locator('.speech-mode-options[aria-busy=false]').waitFor();
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
}

test('board speech matches Wash Hands, Sleepy and Headache across tiles, replay, Delete and Search', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  await page.locator('.welcome-start').tap();
  const card = id => page.locator('.symbol-card[data-picture-id="default-' + id + '"]');
  const settings = page.locator('#btn-settings');
  const back = page.locator('.settings-back-btn');
  await settings.tap();
  await chooseSpeech(page, 'words');
  await back.tap();
  await card(4).tap();
  assert.equal(await card(681).getAttribute('aria-label'), 'Speak Wash Hands');
  await card(681).tap();
  await expectOutput(page, ['Wash Hands'], ['Wash Hands']);
  await page.locator('#btn-clear').tap();
  await settings.tap();
  await chooseSpeech(page, 'phrases', 'body');
  await chooseSpeech(page, 'phrases', 'body_health');
  await back.tap();
  assert.equal(await card(678).locator('.symbol-label').textContent(), 'I am sleepy');
  await card(678).tap();
  await card(674).tap();
  await card(752).press('Enter');
  await page.locator('#speech-output').tap();
  const sentence = ['I am sleepy', 'I have a headache'];
  const spoken = ['Wash Hands', ...sentence, sentence.join(' ')];
  await expectOutput(page, sentence, spoken);
  await page.locator('#btn-delete').tap();
  await expectOutput(page, [sentence[0]], spoken);
  await page.locator('.quickfire-btn').first().tap();
  await expectOutput(page, [sentence[0]], [...spoken, 'I need help']);
  await page.locator('#btn-clear').tap();
  await page.reload();
  await page.locator('.search-trigger-btn').tap();
  for (const [query, id] of [['sleepy', 678], ['headache', 752]]) {
    await page.locator('.search-input').fill(query);
    await page.locator('.search-result-item[data-picture-id="default-' + id + '"]').tap();
  }
  await page.locator('.search-close').click();
  await page.locator('#btn-speak').press('Enter');
  await expectOutput(page, sentence, [...sentence, sentence.join(' ')]);
  await settings.tap();
  await chooseSpeech(page, null, 'body');
  await back.tap();
  await card(4).tap();
  assert.equal(await card(678).getAttribute('aria-label'), 'Speak Sleepy');
  await expectOutput(page, sentence, [...sentence, sentence.join(' ')]);
});

test('standalone boards preserve typed and tiled drafts, silent Search and First/Then slots', async t => {
  const page = await launch(t, { width: 768, height: 1024 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('.symbol-card[data-picture-id="default-14"]');
  await tap('#btn-keyboard');
  await page.locator('.speech-keyboard-input').fill('please');
  await tap('#btn-settings');
  await chooseSpeech(page, 'standalone', 'body');
  await tap('.settings-back-btn');
  await tap('.symbol-card[data-picture-id="default-4"]');
  await tap('.symbol-card[data-picture-id="default-678"]');
  await tap('.quickfire-btn');
  await tap('#speech-output .speech-token');
  assert.equal(await page.locator('#speech-output').getAttribute('aria-label'), 'Message: Yes please');
  assert.deepEqual(await page.evaluate(() => window.spoken), ['Yes', 'I am sleepy', 'I need help', 'Yes please']);
  await tap('#btn-settings');
  await tap('#control-autoSpeak');
  await tap('.settings-back-btn');
  await tap('.search-trigger-btn');
  await page.locator('.search-input').fill('sleepy');
  await tap('.search-result-item[data-picture-id="default-678"]');
  assert.equal(await page.locator('.search-modal').count(), 0);
  assert.equal(await page.locator('#partner-message-text').innerText(), 'I am sleepy');
  await tap('.partner-message-close');
  await tap('#btn-settings');
  await page.locator('.settings-row').filter({ hasText: 'First, Then Mode' }).getByRole('button').click();
  await tap('.settings-back-btn');
  await tap('.predictions button');
  const slots = page.locator('.ft-slot-label');
  const before = await slots.allTextContents();
  assert.equal(before.length, 1);
  await tap('.symbol-card[data-picture-id="default-678"]');
  await tap('.partner-message-close');
  assert.deepEqual(await slots.allTextContents(), before);
  await tap('#btn-keyboard');
  assert.equal(await page.locator('#speech-output').getAttribute('aria-label'), 'Message: Yes please');
  assert.equal(await page.evaluate(() => window.spoken.length), 4);
});

test('Spanish full phrases preview once before activation and keep their language on replay', async t => {
  const page = await launch(t, { width: 320, height: 640 }, 'es-MX');
  await page.locator('.welcome-start').tap();
  await page.locator('#btn-settings').tap();
  await chooseSpeech(page, 'phrases');
  await page.locator('#control-auditoryTouch').click();
  await page.locator('.settings-back-btn').tap();
  await page.locator('.symbol-card[data-picture-id="default-4"]').tap();
  const tile = page.locator('.symbol-card[data-picture-id="default-678"]');
  assert.equal(await tile.getAttribute('aria-label'), 'Decir Tengo sueño');
  await tile.tap();
  assert.equal(await page.locator('.speech-token').count(), 0);
  await tile.tap();
  await page.locator('#btn-speak').tap();
  assert.equal(await page.locator('.speech-token').count(), 1);
  assert.deepEqual(await page.evaluate(() => window.spoken), Array(3).fill('Tengo sueño'));
  assert.deepEqual(await page.evaluate(() => window.languages), Array(3).fill('es-ES'));
});

test('soft board colors reach both themes and reset without filtering pictures or overriding High Contrast', async t => {
  const page = await launch(t, { width: 390, height: 844 });
  const tap = selector => page.locator(selector).first().tap();
  await tap('.welcome-start');
  await tap('.symbol-card[data-picture-id="default-1222"]');
  const surfaces = () => page.evaluate(() =>
    ['#speech-bar', '#btn-speak', '.quickfire-btn', '#breadcrumb', '.tab-btn.active', '#symbol-grid']
      .map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor));
  const red = page.locator('.symbol-card[data-picture-id="default-998"]');
  const art = await red.locator('.symbol-emoji').textContent();
  assert.equal(art, '🔴');
  const base = await surfaces();
  const previous = new Set();
  for (const palette of ['sage', 'slate', 'lilac']) {
    await tap('#btn-settings');
    await tap('[data-sample=' + palette + ']');
    await page.locator('#root[data-palette=' + palette + ']').waitFor();
    await tap('.settings-back-btn');
    await red.waitFor();
    assert.equal(await red.evaluate(el => getComputedStyle(el).filter), 'none');
    assert.equal(await red.locator('.symbol-emoji').textContent(), art);
    const current = await surfaces();
    assert.ok(current.every((value, i) => value !== base[i]));
    previous.add(current[0]);
  }
  assert.equal(previous.size, 3);
  await page.reload();
  await page.locator('#root[data-palette=lilac]').waitFor();
  await tap('#btn-settings');
  await tap('#theme-classic');
  await page.locator('#theme-classic[aria-pressed=true]').waitFor();
  await page.getByRole('button', { name: 'High Contrast', exact: true }).tap();
  assert.equal(await page.locator('#root').getAttribute('data-palette'), null);
  await page.getByRole('button', { name: 'Colors', exact: true }).tap();
  await tap('.settings-back-btn');
  assert.equal((await surfaces())[0], [...previous][2]);
  await tap('#btn-settings');
  await tap('#theme-ocean');
  await tap('[data-sample=standard]');
  await page.locator('[data-sample=standard][aria-pressed=true]').waitFor();
  await tap('.settings-back-btn');
  assert.deepEqual(await surfaces(), base);
});

test('Spanish Body keeps tile geometry across speech modes and the editor previews each selection', async t => {
  const page = await launch(t, { width: 320, height: 640 }, 'es-MX');
  await page.locator('.welcome-start').tap();
  await page.locator('.symbol-card[data-picture-id="default-4"]').tap();
  const sleepy = page.locator('.symbol-card[data-picture-id="default-678"]');
  const measure = async () => {
    await sleepy.waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page.locator('.grid-cell,.quickfire-btn').evaluateAll(nodes =>
      nodes.map(n => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight]));
  };
  const settings = page.locator('#btn-settings');
  const back = page.locator('.settings-back-btn');
  for (const dense of [false, true]) {
    if (dense) {
      await settings.tap();
      await page.locator('.settings-btn-option').filter({ hasText: /^8$/ }).click();
      await page.getByRole('button', { name: 'Grande', exact: true }).click();
      await back.tap();
    }
    const before = await measure();
    for (const mode of ['phrases', 'standalone', 'words', 'original']) {
      await settings.tap();
      await chooseSpeech(page, mode, 'body');
      await back.tap();
      assert.deepEqual(await measure(), before, mode);
      if (!dense) {
        const expectedLabel = await sleepy.locator('.symbol-label').textContent();
        await sleepy.click({ button: 'right' });
        assert.equal(await page.locator('.cbm-preview-label').textContent(), expectedLabel);
        assert.equal(await page.locator('.cbm-preview-speech').textContent(), mode === 'words' ? 'Sueño' : 'Tengo sueño');
        await page.locator('#cbm-name').fill('Nap');
        await page.locator('#cbm-phrase').fill('Time to sleep');
        assert.equal(await page.locator('.cbm-preview-speech').textContent(), mode === 'words' ? 'Nap' : 'Time to sleep');
        await page.keyboard.press('Escape');
      }
    }
  }
  assert.deepEqual(await page.evaluate(() => window.spoken), []);
});
