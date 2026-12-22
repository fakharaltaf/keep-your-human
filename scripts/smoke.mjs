// Plays chapter 1 with real mouse input (no automation hooks): adopt a human, try a wrong item,
// give the right one, read the fact card, then reload and check the save. Fails on console errors.
// Usage: npm run build && npm run smoke [-- outDir]
import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'smoke-out';
fs.mkdirSync(out, { recursive: true });
const server = await preview({ preview: { port: 4179 } });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (m) => { console.log('FAIL:', m); process.exitCode = 1; };

for (const [name, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport: vp });
  page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  const shot = (n) => page.screenshot({ path: `${out}/${name}-${n}.png`, clip: { x: 0, y: 0, ...vp } });
  await page.goto('http://localhost:4179/?debug');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await wait(2500);
  await shot('1-store');
  // tap the first cage, name him
  const cage = await page.evaluate(() => { const s = window.game.cam; return { x: s.sw / 2 - (s.sw > s.sh ? 150 : 80), y: s.sw > s.sh ? s.sh / 2 : s.sh * 0.38 }; });
  await page.mouse.click(cage.x, cage.y);
  await wait(800);
  await page.keyboard.type('Bob');
  await page.keyboard.press('Enter');
  // wait for the puzzle tray
  await page.waitForSelector('#tray.puzzle button', { timeout: 30000 });
  await wait(600);
  await shot('2-ch1');
  const drag = async (id) => {
    const b = await (await page.$(`#tray button[data-id="${id}"]`)).boundingBox();
    const target = await page.evaluate(() => { const g = window.game, h = g.home.humans[0], c = g.cam; return { x: c.sw / 2 + (h.x + 30 - c.x) * c.zoom, y: c.sh / 2 + (h.y - 60 - c.y) * c.zoom }; });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    for (let k = 1; k <= 14; k++) await page.mouse.move(b.x + b.width / 2 + (target.x - b.x - b.width / 2) * (k / 14), b.y + (target.y - b.y) * (k / 14));
    await page.mouse.up();
  };
  // tap him for a clue
  const hp = await page.evaluate(() => { const g = window.game, h = g.home.humans[0], c = g.cam; return { x: c.sw / 2 + (h.x - c.x) * c.zoom, y: c.sh / 2 + (h.y - 25 - c.y) * c.zoom }; });
  await page.mouse.click(hp.x, hp.y);
  await wait(1200);
  await shot('3-clue');
  await drag('hay');
  await wait(900);
  await shot('4-wrong');
  await wait(5000);
  await drag('pizza');
  await page.waitForSelector('.modal.fact', { timeout: 20000 }).catch(() => fail(`${name}: no fact card after pizza`));
  await shot('5-fact');
  await page.click('.modal.fact .primary').catch(() => {});
  for (let i = 0; i < 40 && (await page.evaluate(() => window.game.state.phase)) !== 'free'; i++) await wait(1000);
  const st = await page.evaluate(() => ({ ch: window.game.state.chapter, phase: window.game.state.phase, mistakes: window.game.state.manual.mistakes, trust: window.game.state.trust }));
  console.log(name, 'after chapter 1:', JSON.stringify(st));
  if (st.phase !== 'free' || st.ch !== 1) fail(`${name}: chapter 1 did not finish`);
  if (!st.mistakes.includes('1:hay')) fail(`${name}: mistake not logged`);
  await shot('6-free');
  await page.reload();
  await wait(2500);
  await page.click('#title .primary').catch(() => {});
  await wait(1500);
  const st2 = await page.evaluate(() => ({ ch: window.game.state.chapter, phase: window.game.state.phase, humans: window.game.humans.length }));
  console.log(name, 'after reload:', JSON.stringify(st2));
  if (st2.phase !== 'free' || st2.humans !== 1) fail(`${name}: reload lost state`);
  await shot('7-reloaded');
  await page.close();
}
await browser.close();
server.httpServer.close();
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors');
if (errors.length) process.exitCode = 1;
