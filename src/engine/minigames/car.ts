import type { Sprite } from 'pixi.js';
import { Graphics } from 'pixi.js';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import { runMinigame } from './common';

/** Chapter 27: he drives. You may only move cones and signs. He always ends by tapping the glass. */
export function carGame(g: Game, auto = false) {
  return runMinigame(g, 'Practice road', (m, done) => {
    const road = new Graphics();
    m.root.addChild(road);
    const top = m.cy - 70, lane = 56;
    const x0 = m.cx - m.w / 2 + 20, x1 = m.cx + m.w / 2 - 20;
    road.rect(x0, top, x1 - x0, lane * 2).fill(0x5a5a5a).stroke({ width: 3, color: C.ink });
    for (let x = x0 + 10; x < x1; x += 34) road.rect(x, top + lane - 2, 18, 4).fill(C.white);
    road.rect(x1 - 6, top - 30, 10, lane * 2 + 60).fill({ color: 0xbfe6f5, alpha: 0.8 }).stroke({ width: 2, color: C.ink });
    const car = m.sprite('car', 40);
    car.position.set(x0 + 30, top + lane / 2);
    const items: { s: Sprite; kind: 'cone' | 'stop' }[] = [];
    const place = (id: string, kind: 'cone' | 'stop', fx: number, ln: number) => { const s = m.sprite(id, kind === 'cone' ? 30 : 36); s.position.set(x0 + fx * (x1 - x0), top + lane / 2 + ln * lane); items.push({ s, kind }); };
    place('cone', 'cone', 0.3, 0); place('cone', 'cone', 0.3, 1); place('cone', 'cone', 0.62, 0); place('stopsign', 'stop', 0.8, 1);
    const tip = m.text('Drag cones and signs out of his way. Do not touch the car.', 14, 0x5a4a20);
    tip.position.set(m.cx, m.cy + m.h / 2 - 40);
    let drag: (typeof items)[number] | null = null, laneY = 0, speed = 36, wait = 0, ended = false;
    const blocked = (ln: number) => items.some((it) => Math.abs(it.s.y - (top + lane / 2 + ln * lane)) < lane / 2 && it.s.x > car.x + 10 && it.s.x - car.x < 70);
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => { drag = items.find((it) => Math.hypot(it.s.x - x, it.s.y - y) < 30) ?? null; if (drag) g.hand.holding = true; },
      move: (x, y) => { if (drag) drag.s.position.set(x, y + 12); },
      up: () => { drag = null; g.hand.holding = false; },
      update: (dt) => {
        if (ended) return;
        if (wait > 0) { wait -= dt; return; }
        const ln = laneY;
        if (blocked(ln)) {
          const other = 1 - ln;
          if (!blocked(other)) laneY = other;
          else { wait = 0.6; sfx.horn(); tip.text = 'Beep beep. Clear a lane!'; return; }
        }
        const stop = items.find((it) => it.kind === 'stop' && Math.abs(it.s.x - car.x) < 6 && it.s.alpha === 1);
        if (stop) { stop.s.alpha = 0.6; wait = 1; tip.text = 'He stopped at the sign. Very proper.'; }
        car.y += (top + lane / 2 + laneY * lane - car.y) * Math.min(1, dt * 6);
        car.x += speed * dt;
        speed = Math.min(70, speed + dt * 4);
        if (car.x > x1 - 30) {
          ended = true;
          sfx.bonk(); g.cam.shake(6);
          tip.text = 'Bonk. Gently. He is fine.';
          setTimeout(done, 1200);
        }
      },
    };
  }, { auto, bg: 'road' });
}
