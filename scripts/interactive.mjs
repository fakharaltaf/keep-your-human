// Plays the chapters with special mechanics using real mouse input (debug jump to each one).
// Usage: npm run build && node scripts/interactive.mjs [outDir] [chapters...]
import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'interactive-out';
const only = process.argv.slice(3).map(Number);
fs.mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4185 } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 430, height: 900 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = {};
const ev = (fn, arg) => page.evaluate(fn, arg);
const toScreen = (t, x, y) => ev(([t, x, y]) => { const g = window.game, c = g.cam, tk = g.tank(t) ?? g.home; return { x: c.sw / 2 + (tk.x + x - c.x) * c.zoom, y: c.sh / 2 + (y - c.y) * c.zoom }; }, [t, x, y]);
async function dragTo(from, to, steps = 14) {
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  for (let k = 1; k <= steps; k++) { await page.mouse.move(from.x + (to.x - from.x) * (k / steps), from.y + (to.y - from.y) * (k / steps)); await wait(16); }
  await page.mouse.up();
}
async function give(id, t = 0, x = 0, y = 20) {
  const el = await page.waitForSelector(`#tray button[data-id="${id}"]`, { timeout: 15000 });
  const b = await el.boundingBox();
  await dragTo({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, await toScreen(t, x, y));
  await wait(600);
}
async function waitFree(ch, secs = 60) {
  for (let i = 0; i < secs; i++) {
    const s = await ev(() => ({ ch: window.game.state.chapter, ph: window.game.state.phase }));
    if (s.ch > ch || (s.ch === ch && s.ph === 'free')) return true;
    if (await page.$('.modal.fact')) await page.click('.modal.fact .primary').catch(() => {});
    if (await page.$('.modal:not(.fact)')) await page.click('.modal .primary').catch(() => {});
    await wait(1000);
  }
  return false;
}
async function jump(n) {
  await page.goto('http://localhost:4185/?debug');
  await page.waitForFunction(() => window.debugJump, null, { timeout: 20000 });
  await ev((n) => window.debugJump(n), n);
  await wait(500);
  await page.waitForFunction(() => window.game, null, { timeout: 20000 });
  await page.waitForLoadState('load');
  await wait(2000);
  await page.click('#title .primary').catch(() => {});
  await page.waitForSelector('#tray.puzzle button', { timeout: 40000 }).catch(() => {});
  await wait(800);
}
const shot = (n) => page.screenshot({ path: `${out}/${n}.png`, clip: { x: 0, y: 0, width: 430, height: 900 } });

const tests = {
  3: async () => {
    await give('walls');
    await wait(1500);
    const a = await toScreen(0, 52, -100), b = await toScreen(0, 52, 90);
    await dragTo(a, b);
    await give('door'); await give('bed', 0, 100);
    return waitFree(3);
  },
  4: async () => {
    await give('switch', 0, 60); await wait(1200);
    const sw = await ev(() => { const g = window.game, it = g.home.find('switch'), c = g.cam; return { x: c.sw / 2 + (it.x - c.x) * c.zoom, y: c.sh / 2 + (it.y - 7 - c.y) * c.zoom }; });
    await page.mouse.click(sw.x, sw.y); await wait(400);
    await page.click('#popover .btn.primary');
    await give('moon', 0, 120, -40);
    return waitFree(4);
  },
  6: async () => {
    await give('fan', 0, -20); await wait(1500);
    const sun = await ev(() => { const g = window.game, it = g.home.find('sun'), c = g.cam; return { x: c.sw / 2 + (it.x - c.x) * c.zoom, y: c.sh / 2 + (it.y - 10 - c.y) * c.zoom }; });
    await page.mouse.click(sun.x, sun.y); await wait(400);
    await page.$eval('#popover input[type=range]', (i) => { i.value = '1'; i.dispatchEvent(new Event('input')); });
    return waitFree(6);
  },
  17: async () => {
    await give('pillow', 0, 100, -40); await wait(6000);
    for (let i = 0; i < 6; i++) {
      const it = await ev(() => { const g = window.game, t = g.home, c = g.cam; const s = t.items.find((x) => ['pillow', 'teddy', 'blanket'].includes(x.def.id) && !x.temp && x.x > 85 && x.x < 135 && x.floor === 1); if (!s) return null; return { x: c.sw / 2 + (s.x - c.x) * c.zoom, y: c.sh / 2 + (s.y - 3 - c.y) * c.zoom }; });
      if (!it) break;
      await dragTo(it, { x: Math.max(10, it.x - 170), y: it.y - 40 });
      await wait(700);
    }
    console.log('  crib items left:', await ev(() => window.game.home.items.filter((x) => ['pillow', 'teddy', 'blanket'].includes(x.def.id)).map((x) => `${x.def.id}@${Math.round(x.x)},f${x.floor},temp=${x.temp}`).join(' ')));
    return waitFree(17);
  },
  19: async () => { await give('gate', 0, -40); await wait(2500); await give('gate', 0, 40, -40); return waitFree(19); },
  20: async () => { await give('banana', 0, 0); await wait(300); await give('apple', 0, 0); return waitFree(20); },
  26: async () => {
    await give('knock', 0, 40, -40); await wait(1000);
    await give('foodplate', 0, 30, -40); await wait(1000);
    await ev(() => { const g = window.game; g.cam.focus(-1200, 40, 0.6); });
    return waitFree(26, 40);
  },
  28: async () => {
    await give('emptytank'); await wait(3500);
    await give('box'); await wait(3000);
    for (let i = 0; i < 20; i++) { if (await page.$('.modal.fact')) { await page.click('.modal.fact .primary'); break; } await wait(500); }
    await wait(5000);
    const kid = await ev(() => { const g = window.game, k = g.byRole('child'), c = g.cam; return { x: c.sw / 2 + (k.tank.x + k.x - c.x) * c.zoom, y: c.sh / 2 + (k.y - 20 * k.scale - c.y) * c.zoom }; });
    const nt = await ev(() => { const g = window.game, c = g.cam, t = g.tanks.find((x) => x.s.label === g.byRole('child').name && x.s.slot !== 0); return { x: c.sw / 2 + (t.x - c.x) * c.zoom, y: c.sh / 2 + (0 - c.y) * c.zoom }; });
    await dragTo(kid, nt, 30);
    for (let i = 0; i < 40; i++) { if ((await ev(() => window.game.state.chapter)) >= 29) return true; if (await page.$('.modal .primary')) await page.click('.modal .primary').catch(() => {}); await wait(1000); }
    return false;
  },
};
for (const [n, fn] of Object.entries(tests)) {
  if (only.length && !only.includes(Number(n))) continue;
  try { await jump(Number(n)); await shot(`ch${n}-a`); results[n] = await fn(); await shot(`ch${n}-b`); }
  catch (e) { results[n] = `error: ${e.message.split('\n')[0]}`; await shot(`ch${n}-err`); }
  console.log(`chapter ${n}:`, results[n]);
}
await browser.close();
server.httpServer.close();
console.log(errors.length ? `ERRORS:\n${errors.slice(0, 10).join('\n')}` : 'no console errors');
