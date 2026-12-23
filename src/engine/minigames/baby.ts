import { drawFigure } from '../../art/rig';
import type { Sprite } from 'pixi.js';
import { Container, Graphics } from 'pixi.js';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import { runMinigame } from './common';
import { drawHuman } from '../../art/humanArt';
import { CRAWL } from '../acts';
import { clamp } from '../util';

/** Chapter 16: tilt the bottle and hold the milk flow inside the band. Night feeds are sleepier. */
export function bottleGame(g: Game, night: number, auto = false) {
  return runMinigame(g, night ? `Night feed ${night}` : 'Feed him: small and often', (m, done) => {
    const meter = new Graphics(), dark = new Graphics();
    m.root.addChild(meter);
    const bottle = m.sprite('milk', 120);
    bottle.position.set(m.cx - 40, m.cy - 10);
    const mx = m.cx + m.w / 2 - 70, my0 = m.cy - 120, my1 = m.cy + 120;
    const band = night ? [0.42, 0.62] : [0.38, 0.66];
    let level = 0.2, good = 0, tilt = 0.2, pressed = false, t = 0;
    const tip = m.text('Hold and move up or down to tilt the bottle.\nKeep the flow in the green band.', 14, 0x5a4a20);
    tip.position.set(m.cx, m.cy + m.h / 2 - 50);
    const prog = m.text('', 18); prog.position.set(m.cx, m.cy - m.h / 2 + 80);
    m.root.addChild(dark);
    if (auto) setTimeout(done, 200);
    return {
      down: (_x, y) => { pressed = true; tilt = clamp(1 - (y - my0) / (my1 - my0), 0, 1); },
      move: (_x, y) => { if (pressed) tilt = clamp(1 - (y - my0) / (my1 - my0), 0, 1); },
      up: () => { pressed = false; },
      update: (dt) => {
        t += dt;
        const target = tilt + (night ? Math.sin(t * 1.7) * 0.06 * night : 0);
        level += (target - level) * dt * 2.2;
        const inBand = level > band[0] && level < band[1];
        if (inBand) { good += dt; if (((t * 60) | 0) % 20 === 0) sfx.nom(); }
        prog.text = `${Math.min(100, Math.round((good / 6) * 100))}% fed`;
        bottle.rotation = -0.4 - tilt * 1.6;
        meter.clear();
        meter.roundRect(mx - 16, my0, 32, my1 - my0, 10).fill(C.white).stroke({ width: 3, color: C.ink });
        meter.rect(mx - 14, my1 - band[1] * (my1 - my0), 28, (band[1] - band[0]) * (my1 - my0)).fill({ color: C.greenL, alpha: 0.7 });
        meter.rect(mx - 14, my1 - level * (my1 - my0) - 3, 28, 6).fill(inBand ? C.green : C.red);
        dark.clear();
        if (night) dark.rect(m.cx - g.cam.sw, m.cy - g.cam.sh, g.cam.sw * 2, g.cam.sh * 2).fill({ color: 0x050318, alpha: Math.min(0.55, 0.18 * night + 0.06 * Math.sin(t * 0.8) * night) });
        if (good >= 6) { sfx.fanfare(); done(); }
      },
    };
  }, { auto, dim: night ? 0.75 : 0.55, bg: 'nursery' });
}

/** Chapter 18: hold each object up to a toilet-roll tube. Fits = high shelf. Does not fit = it can stay. */
export function tubeGame(g: Game, auto = false) {
  return runMinigame(g, 'The toilet-roll test', (m, done) => {
    const objs = ['coin', 'teddy', 'key', 'die', 'apple', 'battery', 'bluebook', 'marble', 'button', 'duck', 'crayon', 'ball'];
    const small = new Set(['coin', 'key', 'die', 'battery', 'marble', 'button', 'crayon']);
    const tube = m.sprite('tube', 90);
    tube.position.set(m.cx, m.cy - 30);
    const shelfT = m.text('HIGH SHELF: 0', 16, C.blueD); shelfT.position.set(m.cx - m.w / 4, m.cy - m.h / 2 + 80);
    const floorT = m.text('CAN STAY: 0', 16, C.green); floorT.position.set(m.cx + m.w / 4, m.cy - m.h / 2 + 80);
    const tip = m.text('Drag each thing onto the tube.', 14, 0x5a4a20); tip.position.set(m.cx, m.cy + m.h / 2 - 30);
    const crawl = new Container(); m.root.addChild(crawl);
    let i = 0, cur: Sprite | null = null, dragging = false, nShelf = 0, nFloor = 0, babyX = 0, anim = 0;
    const startX = m.cx, startY = m.cy + m.h / 2 - 90;
    const nextObj = () => {
      if (i >= objs.length) { sfx.fanfare(); tip.text = 'Everything small is up high.'; setTimeout(done, 900); cur = null; return; }
      cur = m.sprite(objs[i], small.has(objs[i]) ? 34 : 58);
      cur.position.set(startX, startY);
    };
    nextObj();
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => { if (cur && Math.hypot(cur.x - x, cur.y - y) < 40) { dragging = true; g.hand.holding = true; sfx.squish(); } },
      move: (x, y) => { if (dragging && cur) cur.position.set(x, y + 16); },
      up: () => {
        if (!dragging || !cur) return;
        dragging = false; g.hand.holding = false;
        if (Math.hypot(cur.x - tube.x, cur.y - tube.y) > 60) { cur.position.set(startX, startY); return; }
        const id = objs[i];
        const s = cur;
        cur = null;
        if (small.has(id)) { nShelf++; shelfT.text = `HIGH SHELF: ${nShelf}`; tip.text = `The ${id} fits through. Up it goes.`; sfx.whoosh(); s.position.set(m.cx - m.w / 4, m.cy - m.h / 2 + 110 + (nShelf % 3) * 4); s.scale.set(s.scale.x * 0.7); }
        else { nFloor++; floorT.text = `CAN STAY: ${nFloor}`; tip.text = `The ${id} does not fit. It can stay.`; sfx.bonk(); s.position.set(m.cx + m.w / 4 + ((nFloor % 3) - 1) * 18, m.cy - m.h / 2 + 120); s.scale.set(s.scale.x * 0.5); }
        i++;
        setTimeout(nextObj, 350);
      },
      update: (dt) => {
        anim += dt;
        babyX = Math.min(1, babyX + dt * 0.03);
        if (babyX >= 1) { babyX = 0.3; tip.text = 'Caught him! Keep going.'; sfx.squish(); }
        const bx = m.cx - m.w / 2 + 40 + babyX * (m.w * 0.36);
        drawFigure(crawl, CRAWL(anim * 1.5), { eyes: 'open', mouth: 'o' }, { skin: C.skin, hair: C.brown, shirt: C.blueL, pants: C.blueL, shoe: C.blueL, hairStyle: 'tuft', char: 'femalePerson' }, { head: 1.6, outfit: 'sleepsuit' });
        crawl.position.set(bx, startY + 22);
        crawl.scale.set(1.5);
      },
    };
  }, { auto, bg: 'playroom' });
}

/** Chapter 23: slide the coin under the pillow without waking him. */
export function coinGame(g: Game, auto = false) {
  return runMinigame(g, 'Coin under the pillow', (m, done) => {
    const path = new Graphics(), dark = new Graphics();
    m.root.addChild(path);
    const pts: [number, number][] = [];
    const x0 = m.cx - m.w / 2 + 40, x1 = m.cx + m.w / 2 - 70;
    for (let k = 0; k <= 20; k++) { const x = x0 + ((x1 - x0) * k) / 20; pts.push([x, m.cy + Math.sin(k * 0.7) * 60]); }
    const width = 34;
    path.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) path.lineTo(x, y);
    path.stroke({ width: width + 6, color: C.ink, cap: 'round', join: 'round' });
    path.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts) path.lineTo(x, y);
    path.stroke({ width, color: 0x3d2466, cap: 'round', join: 'round' });
    const pillow = m.sprite('pillow', 50); pillow.position.set(x1 + 24, pts[20][1]);
    const zz = m.sprite('zzz', 30); zz.position.set(x1 + 30, pts[20][1] - 50);
    const coin = m.sprite('coin', 22); coin.position.set(pts[0][0], pts[0][1]);
    const tip = m.text('Drag the coin along the path. Slowly. Do not touch the edges.', 14, C.white);
    tip.position.set(m.cx, m.cy + m.h / 2 - 40);
    m.root.addChild(dark);
    let drag = false, stir = 0, lx = 0, ly = 0;
    const distToPath = (x: number, y: number) => {
      let best = Infinity;
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        best = Math.min(best, Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))));
      }
      return best;
    };
    const reset = () => { coin.position.set(pts[0][0], pts[0][1]); drag = false; };
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => { if (Math.hypot(coin.x - x, coin.y - y) < 30) { drag = true; lx = x; ly = y; g.hand.holding = true; } },
      move: (x, y) => {
        if (!drag) return;
        const fast = Math.hypot(x - lx, y - ly) > 26;
        lx = x; ly = y;
        coin.position.set(x, y);
        if (distToPath(x, y) > width / 2 || fast) {
          stir++;
          sfx.mumble(1, 1.4);
          zz.alpha = 1 - stir / 3;
          tip.text = stir >= 3 ? 'He almost woke up. Start again, gently.' : 'He stirs…';
          if (stir >= 3) { stir = 0; zz.alpha = 1; }
          reset();
          g.hand.holding = false;
          return;
        }
        if (Math.hypot(x - pillow.x, y - pillow.y) < 30) { drag = false; g.hand.holding = false; sfx.ding(); tip.text = 'Done. He did not wake.'; setTimeout(done, 900); }
      },
      up: () => { drag = false; g.hand.holding = false; },
      update: (dt) => { dark.clear(); dark.rect(0, 0, 1, 1); zz.y += Math.sin(performance.now() / 300) * dt * 6; },
    };
  }, { auto, dim: 0.8, bg: 'night' });
}

/** Chapter 24 side effect: walk the dog, holding the lead between two giant fingers. */
export function dogWalkGame(g: Game, auto = false) {
  return runMinigame(g, 'Walk the dog', (m, done) => {
    const ground = new Graphics(), lead = new Graphics();
    m.root.addChild(ground, lead);
    ground.roundRect(m.cx - m.w / 2 + 20, m.cy - m.h / 2 + 80, m.w - 40, m.h - 150, 16).fill(0x9bd06a).stroke({ width: 3, color: C.ink });
    ground.moveTo(m.cx - m.w / 2 + 40, m.cy + 40).bezierCurveTo(m.cx - 60, m.cy - 120, m.cx + 60, m.cy + 140, m.cx + m.w / 2 - 40, m.cy - 40).stroke({ width: 26, color: 0xe9c98f, cap: 'round' });
    const flags = [[-0.3, 0.15], [0.05, -0.15], [0.32, 0.12]].map(([fx, fy]) => { const s = m.sprite('tulip', 30); s.position.set(m.cx + fx * m.w, m.cy + fy * m.h); return s; });
    const dog = m.sprite('dog', 44); dog.position.set(m.cx - m.w / 2 + 60, m.cy + 40);
    let hx = dog.x + 40, hy = dog.y - 60, got = 0, vx = 0, vy = 0, t = 0;
    const tip = m.text('Hold anywhere and drag. The dog follows the lead. Visit the three flowers.', 14, 0x2f5a12);
    tip.position.set(m.cx, m.cy + m.h / 2 - 40);
    let holding = false;
    g.hand.holding = true;
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => { holding = true; hx = x; hy = y; }, move: (x, y) => { if (holding) { hx = x; hy = y; } }, up: () => { holding = false; },
      update: (dt) => {
        t += dt;
        const dx = hx - dog.x, dy = hy + 40 - dog.y, d = Math.hypot(dx, dy);
        const pull = d > 70 ? (d - 70) * 6 : 0;
        vx += ((dx / (d || 1)) * pull + Math.sin(t * 1.3) * 60) * dt;
        vy += ((dy / (d || 1)) * pull + Math.cos(t * 1.7) * 60) * dt;
        vx *= 0.92; vy *= 0.92;
        dog.x = clamp(dog.x + vx * dt, m.cx - m.w / 2 + 40, m.cx + m.w / 2 - 40);
        dog.y = clamp(dog.y + vy * dt, m.cy - m.h / 2 + 100, m.cy + m.h / 2 - 90);
        dog.scale.x = Math.abs(dog.scale.x) * (vx < 0 ? -1 : 1);
        lead.clear();
        lead.moveTo(dog.x + 6, dog.y - 10).quadraticCurveTo((dog.x + hx) / 2, Math.max(dog.y, hy) + 30, hx, hy).stroke({ width: 3, color: C.red });
        for (const f of flags) if (f.alpha === 1 && Math.hypot(f.x - dog.x, f.y - dog.y) < 36) { f.alpha = 0.4; got++; sfx.bark(); tip.text = `${got} / 3 flowers sniffed.`; if (got >= 3) { sfx.fanfare(); setTimeout(done, 800); } }
      },
    };
  }, { auto, bg: 'garden' });
}
