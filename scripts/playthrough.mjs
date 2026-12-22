// Automated playthrough: plays the whole story at high speed (every wrong item is tried, every
// puzzle solved), screenshots each chapter, and fails on any console error.
// Usage: npm run build && node scripts/playthrough.mjs [outDir] [speed] [stopGeneration]
import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'playthrough-out';
const speed = process.argv[3] ?? '8';
const stopGen = Number(process.argv[4] ?? 3);
fs.mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4182 } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(`${e.message}\n${e.stack}`));
await page.goto('http://localhost:4182/?debug');
await page.evaluate(() => localStorage.clear());
await page.goto(`http://localhost:4182/?debug&auto=${speed}`);
const t0 = Date.now();
let last = '';
while (Date.now() - t0 < 25 * 60 * 1000) {
  await new Promise((r) => setTimeout(r, 1500));
  const st = await page.evaluate(() => { const s = window.game?.state; return s ? { ch: s.chapter, ph: s.phase, gen: s.generation, q: s.genQueue.length, trust: Math.round(s.trust), day: s.day } : null; }).catch(() => null);
  if (!st) continue;
  const key = `${st.ch}:${st.ph}:${st.gen}:${st.q}`;
  if (key !== last) {
    last = key;
    console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s chapter ${st.ch} ${st.ph} gen ${st.gen} queue ${st.q} trust ${st.trust} day ${st.day}`);
    await page.screenshot({ path: `${out}/ch${String(st.ch).padStart(2, '0')}-${st.ph}-g${st.gen}-${st.q}.png`, clip: { x: 0, y: 0, width: 390, height: 844 } });
  }
  if (errors.length > 5) break;
  if (st.gen >= stopGen) break;
}
await browser.close();
server.httpServer.close();
console.log(errors.length ? `ERRORS (${errors.length}):\n${errors.slice(0, 8).join('\n---\n')}` : 'no console errors');
process.exit(errors.length ? 1 : 0);
