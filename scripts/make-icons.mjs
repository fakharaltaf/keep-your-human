// Renders public/icons/icon.svg to the PNG sizes the web app manifest needs.
import { chromium } from 'playwright';
import fs from 'node:fs';
const svg = fs.readFileSync('public/icons/icon.svg', 'utf8');
const b = await chromium.launch();
for (const size of [192, 512, 180]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body>`);
  await p.screenshot({ path: `public/icons/icon-${size}.png`, omitBackground: true });
  await p.close();
}
await b.close();
console.log('icons written');
