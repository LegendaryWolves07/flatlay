// Renders the app icon at every size it is needed. Run: node scripts/icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const svg = readFileSync('public/icons/icon.svg', 'utf8');
const browser = await chromium.launch();
for (const [name, size, scale] of [['apple-touch-icon', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable-512', 512, 0.8]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0;background:#e4e7e6;display:grid;place-items:center;height:100vh}svg{width:${scale * 100}vw}</style>${svg}`);
  await page.screenshot({ path: `public/icons/${name}.png` });
}
await browser.close();
