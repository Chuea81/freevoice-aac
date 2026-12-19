// Run after npm run build when the homepage text, brand or board capture changes.
// The social card reuses the release screenshot, including its example message.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';

const server = await preview({
  configFile: false, build: { outDir: 'dist' }, preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error',
});
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port);
  await page.evaluate(async () => {
    const intro = document.querySelector('.hero-copy');
    intro.querySelector('.actions').remove();
    intro.querySelector('.tag').replaceWith(document.querySelector('.brand'));
    const board = document.querySelector('.guide img');
    board.loading = 'eager';
    document.body.replaceChildren(intro, board);
    await board.decode();
  });
  await page.addStyleTag({ content: `
    body { display: grid; grid-template-columns: 1fr 514px; align-items: center;
      padding: 0 55px 0 65px; height: 100vh; background: linear-gradient(103deg, var(--paper) 59%, var(--seafoam) 59%); }
    .brand { margin-bottom: 38px; font-size: 42px; }
    .brand img { width: 62px; }
    h1 { font-size: 89px; }
    .lede { max-width: 490px; font-size: 26px; }
    body > img { border: 10px solid var(--ink); border-radius: 24px; box-shadow: 0 15px #b1decc; }
  ` });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL('../landing/share.png', import.meta.url)) });
} finally {
  await browser?.close();
  await server.close();
}
