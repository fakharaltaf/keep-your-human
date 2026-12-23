// Imports Kenney's Toon Characters (CC0, www.kenney.nl) body parts and adds a black outline so
// they match the OpenMoji item art. Output: public/chars/<character>/<part>.png
import { chromium } from 'playwright';
import fs from 'node:fs';

const SRC = 'https://media.githubusercontent.com/media/paazmaya/juoksevajohtaja.fi/main/game/assets/kenney_tooncharacters1';
const CHARS = { femalePerson: 'Female person', malePerson: 'Male person', femaleAdventurer: 'Female adventurer', maleAdventurer: 'Male adventurer', robot: 'Robot', zombie: 'Zombie' };
const PARTS = ['arm', 'back', 'body', 'hand', 'head', 'headFocus', 'headShock', 'leg', 'legBend'];
const OUTLINE = 5; // px at HD size

const b = await chromium.launch();
const page = await b.newPage();
await page.setContent('<canvas id=c></canvas>');
for (const [id, folder] of Object.entries(CHARS)) {
  fs.mkdirSync(`public/chars/${id}`, { recursive: true });
  for (const part of PARTS) {
    const url = `${SRC}/${encodeURIComponent(folder)}/PNG/Parts%20HD/${part}.png`;
    const res = await fetch(url);
    if (!res.ok) { console.log('missing', id, part); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 4).toString('hex') !== '89504e47') { console.log('not a png', id, part); continue; }
    const out = await page.evaluate(async ([data, r]) => {
      const img = new Image();
      img.src = data;
      await img.decode();
      const c = document.getElementById('c');
      c.width = img.width + r * 2; c.height = img.height + r * 2;
      const x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      // black silhouette stamped around a circle = outline
      const t = document.createElement('canvas'); t.width = img.width; t.height = img.height;
      const tx = t.getContext('2d'); tx.drawImage(img, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = '#000'; tx.fillRect(0, 0, t.width, t.height);
      for (let a = 0; a < 24; a++) x.drawImage(t, r + Math.cos((a / 24) * Math.PI * 2) * r, r + Math.sin((a / 24) * Math.PI * 2) * r);
      x.drawImage(img, r, r);
      return c.toDataURL('image/png');
    }, [`data:image/png;base64,${buf.toString('base64')}`, OUTLINE]);
    fs.writeFileSync(`public/chars/${id}/${part}.png`, Buffer.from(out.split(',')[1], 'base64'));
  }
  console.log('imported', id);
}
fs.writeFileSync('public/chars/LICENSE.txt', 'Toon Characters 1.0 by Kenney (www.kenney.nl)\nLicense: Creative Commons Zero (CC0) http://creativecommons.org/publicdomain/zero/1.0/\nOutlines added for Keep Your Human.\n');
await b.close();
