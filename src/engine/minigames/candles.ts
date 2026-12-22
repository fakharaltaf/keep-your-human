import { Graphics, Text } from 'pixi.js';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import { runMinigame } from './common';

/** Birthday: a pink cake with the new number. Tap the candles to blow them out. */
export function candles(g: Game, age: number, auto = false) {
  return runMinigame(g, `Happy birthday!`, (m, done) => {
    const cake = new Graphics();
    m.root.addChild(cake);
    const w = Math.min(260, m.w - 60), cx = m.cx, base = m.cy + 90;
    cake.roundRect(cx - w / 2, base - 70, w, 70, 14).fill(0xf7a8c4).stroke({ width: 4, color: C.ink });
    cake.roundRect(cx - w / 2 + 20, base - 130, w - 40, 62, 14).fill(0xfbc6d8).stroke({ width: 4, color: C.ink });
    for (let x = cx - w / 2 + 14; x < cx + w / 2 - 10; x += 22) cake.circle(x, base - 70, 8).fill(C.white).stroke({ width: 2, color: C.ink });
    cake.roundRect(cx - w / 2 - 20, base, w + 40, 14, 6).fill(C.white).stroke({ width: 3, color: C.ink });
    const num = new Text({ text: String(age), style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 46, fill: C.yellow, stroke: { color: C.ink, width: 6 } }, resolution: 2 });
    num.anchor.set(0.5); num.position.set(cx, base - 36); m.root.addChild(num);
    const n = Math.max(1, Math.min(10, age));
    const flames: { x: number; y: number; on: boolean }[] = [];
    const flameG = new Graphics();
    m.root.addChild(flameG);
    for (let i = 0; i < n; i++) {
      const x = cx - (w - 60) / 2 + ((w - 60) * (i + 0.5)) / n, y = base - 130;
      cake.rect(x - 3, y - 26, 6, 26).fill(i % 2 ? C.blueL : C.yellow).stroke({ width: 2, color: C.ink });
      flames.push({ x, y: y - 34, on: true });
    }
    const tip = m.text(age > 10 ? `${age} candles would not fit. These ${n} stand in for the rest. Tap them!` : 'Tap each candle to blow it out.', 14, 0x5a4a20);
    tip.position.set(m.cx, m.cy + m.h / 2 - 40);
    let t = 0;
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => {
        for (const f of flames) if (f.on && Math.hypot(f.x - x, f.y - y) < 26) { f.on = false; sfx.blow(); }
        if (flames.every((f) => !f.on)) { sfx.fanfare(); tip.text = 'Hooray!'; setTimeout(done, 900); }
      },
      move: () => {}, up: () => {},
      update: (dt) => {
        t += dt;
        flameG.clear();
        for (const f of flames) if (f.on) flameG.moveTo(f.x, f.y - 10 - Math.sin(t * 12 + f.x) * 2).quadraticCurveTo(f.x + 7, f.y, f.x, f.y + 6).quadraticCurveTo(f.x - 7, f.y, f.x, f.y - 10 - Math.sin(t * 12 + f.x) * 2).fill(C.orangeL).stroke({ width: 2, color: C.ink });
      },
    };
  }, { auto, bg: 'party' });
}
