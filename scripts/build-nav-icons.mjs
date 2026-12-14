// Rasterizes scripts/nav-icons/*.svg to public/icons/nav/<name>.png (72x72 px, transparent, shown at 24 px
// on the phone bottom bar). Uses the Playwright already installed for the e2e specs: no extra dependency.
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const src = path.resolve(import.meta.dirname, 'nav-icons');
const out = path.resolve(import.meta.dirname, '..', 'public', 'icons', 'nav');
const SIZE = 72;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
for (const file of readdirSync(src).filter((f) => f.endsWith('.svg'))) {
  const svg = readFileSync(path.join(src, file), 'utf8');
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`,
  );
  const target = path.join(out, file.replace(/\.svg$/, '.png'));
  await page.screenshot({
    path: target,
    omitBackground: true,
    clip: { x: 0, y: 0, width: SIZE, height: SIZE },
  });
  console.log(`${path.basename(target)} ${statSync(target).size} B`);
}
await browser.close();
