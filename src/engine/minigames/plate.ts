import type { Sprite } from 'pixi.js';
import { Graphics } from 'pixi.js';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import { runMinigame } from './common';

/** Chapter 2: drag fruit, vegetables, beans and meat onto the right part of the plate. */
export function plateGame(g: Game, auto = false) {
  return runMinigame(g, 'Make a balanced plate', (m, done) => {
    const groups = [
      { key: 'fruit', label: 'fruit', icon: 'apple', color: 0xffd6cf },
      { key: 'veg', label: 'vegetables', icon: 'broccoli', color: 0xd8efb0 },
      { key: 'beans', label: 'beans', icon: 'beans', color: 0xf3e0b8 },
      { key: 'meat', label: 'meat', icon: 'meat', color: 0xf6c9a8 },
    ];
    const R = Math.min(m.w, m.h) * 0.3;
    const pcx = m.cx, pcy = m.cy - 10;
    const plate = new Graphics();
    plate.circle(pcx, pcy, R + 12).fill(C.white).stroke({ width: 4, color: C.ink });
    groups.forEach((gr, i) => {
      const a0 = -Math.PI / 2 + (i * Math.PI) / 2, a1 = a0 + Math.PI / 2;
      plate.moveTo(pcx, pcy).arc(pcx, pcy, R, a0, a1).closePath().fill(gr.color).stroke({ width: 2.5, color: C.ink });
    });
    m.root.addChild(plate);
    groups.forEach((gr, i) => {
      const a = -Math.PI / 4 + (i * Math.PI) / 2;
      const t = m.text(gr.label, 13, 0x5a4a20); t.position.set(pcx + Math.cos(a) * R * 0.62, pcy + Math.sin(a) * R * 0.62 + 18);
      const s = m.sprite(gr.icon, 22); s.position.set(pcx + Math.cos(a) * R * 0.62, pcy + Math.sin(a) * R * 0.62 - 6); s.alpha = 0.35;
    });
    const foods: { id: string; group: string | null; s: Sprite; home: { x: number; y: number }; placed: boolean }[] = [];
    const list: [string, string | null][] = [['apple', 'fruit'], ['pizza', null], ['broccoli', 'veg'], ['beans', 'beans'], ['cookie', null], ['meat', 'meat'], ['banana', 'fruit'], ['carrot', 'veg']];
    const top = m.cy + m.h / 2 - 70;
    list.forEach(([id, group], i) => {
      const s = m.sprite(id, 34);
      const home = { x: m.cx - m.w / 2 + 34 + (i % 8) * ((m.w - 68) / 7), y: top };
      s.position.set(home.x, home.y);
      foods.push({ id, group, s, home, placed: false });
    });
    const hint = m.text('Drag each food to its part of the plate.', 14, 0x5a4a20);
    hint.position.set(m.cx, top - 40);
    let drag: (typeof foods)[number] | null = null;
    const filled = new Set<string>();
    const sectionAt = (x: number, y: number) => {
      const dx = x - pcx, dy = y - pcy;
      if (dx * dx + dy * dy > (R + 12) ** 2) return null;
      let a = Math.atan2(dy, dx) + Math.PI / 2;
      if (a < 0) a += Math.PI * 2;
      return groups[Math.floor(a / (Math.PI / 2)) % 4].key;
    };
    const tryDone = () => { if (filled.size === 4) { sfx.fanfare(); hint.text = 'Balanced!'; setTimeout(done, 900); } };
    if (auto) { setTimeout(done, 200); }
    return {
      down: (x, y) => { drag = foods.find((f) => !f.placed && Math.hypot(f.s.x - x, f.s.y - y) < 26) ?? null; if (drag) { g.hand.holding = true; sfx.squish(); } },
      move: (x, y) => { if (drag) drag.s.position.set(x, y + 18); },
      up: (x, y) => {
        if (!drag) return;
        g.hand.holding = false;
        const sec = sectionAt(x, y + 18);
        if (sec && sec === drag.group) { drag.placed = true; filled.add(sec); sfx.pop(); drag.s.scale.set(drag.s.scale.x * 0.8); tryDone(); }
        else {
          if (sec) { sfx.buzzer(); hint.text = drag.group ? 'Not that part of the plate.' : `${drag.id === 'pizza' ? 'Pizza' : 'A cookie'} is not part of a balanced plate.`; }
          drag.s.position.set(drag.home.x, drag.home.y);
        }
        drag = null;
      },
      update: () => {},
    };
  }, { auto, bg: 'check' });
}
