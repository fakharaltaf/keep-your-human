// Copies the OpenMoji SVGs (and our own art/custom SVGs, marked custom:<name>) listed in src/data/sprites.json into public/sprites,
// cropped to their drawn bounds so every sprite can be anchored at its bottom centre.
import { chromium } from 'playwright';
import fs from 'node:fs';

const list = JSON.parse(fs.readFileSync('src/data/sprites.json', 'utf8'));
const src = 'node_modules/openmoji/color/svg';
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, hex] of Object.entries(list)) {
  const file = hex.startsWith('custom:') ? `art/custom/${hex.slice(7)}.svg` : `${src}/${hex}.svg`;
  const svg = fs.readFileSync(file, 'utf8');
  await page.setContent(svg);
  const b = await page.evaluate(() => {
    const r = document.querySelector('svg').getBBox();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const pad = 1.2; // half the 2px outline plus a hair
  const vb = [b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2].map((n) => +n.toFixed(2));
  const out = svg.replace(/viewBox="[^"]*"/, `viewBox="${vb.join(' ')}" width="${vb[2] * 4}" height="${vb[3] * 4}"`);
  fs.writeFileSync(`public/sprites/${name}.svg`, out);
}
await browser.close();
console.log(Object.keys(list).length, 'sprites written');
