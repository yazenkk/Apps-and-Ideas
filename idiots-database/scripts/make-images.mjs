// Draws the link-preview image and the phone home-screen icon into public/.
// Run `npm run images` after changing the name, the headline or the colors.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('..', import.meta.url);
const font = readFileSync(new URL('node_modules/@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2', root)).toString('base64');
const icon = readFileSync(new URL('public/favicon.svg', root), 'utf8');

const og = `<style>
  @font-face { font-family: F; src: url(data:font/woff2;base64,${font}); font-weight: 400 700; }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; background: #d9e2e0; color: #182226; font-family: F; padding: 64px 72px; display: flex; flex-direction: column; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 18px; font-size: 34px; font-weight: 700; }
  .brand svg { width: 56px; height: 56px; }
  h1 { font-size: 112px; line-height: .96; letter-spacing: -.045em; }
  .bars { display: flex; gap: 8px; }
  .bars b { height: 72px; border-radius: 8px; color: #fff; font-size: 30px; display: flex; align-items: center; padding-left: 22px; }
</style>
<div class="brand">${icon}The Idiots Database</div>
<h1>Which kind of idiot<br>is your friend?</h1>
<div class="bars">
  <b style="flex:38;background:#d63a2b">Red</b><b style="flex:27;background:#e0a400;color:#182226">Yellow</b>
  <b style="flex:20;background:#23915a">Green</b><b style="flex:15;background:#2f66c8">Blue</b>
</div>`;

const browser = await chromium.launch();
const draw = async (html, width, height, file) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: new URL(`public/${file}`, root).pathname.replaceAll('%20', ' ') });
  await page.close();
};
await draw(og, 1200, 630, 'og.png');
await draw(`<style>body{margin:0;background:#182226}svg{width:180px;height:180px;display:block}</style>${icon}`, 180, 180, 'apple-touch-icon.png');
await browser.close();
