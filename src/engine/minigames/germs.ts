import { drawFigure } from '../../art/rig';
import type { Sprite } from 'pixi.js';
import { Container, Graphics } from 'pixi.js';
import { drawHuman, type Look } from '../../art/humanArt';
import { LIE } from '../acts';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import type { Human } from '../human';
import { runMinigame } from './common';

/** Chapter 11: tap the cartoon germs around the bed before they reach him. */
export function germGame(g: Game, h: Human, auto = false) {
  return runMinigame(g, 'Keep the germs away', (m, done) => {
    const bed = new Graphics(), fig = new Container();
    m.root.addChild(bed, fig);
    bed.roundRect(m.cx - 70, m.cy + 10, 140, 28, 8).fill(C.blueL).stroke({ width: 3, color: C.ink });
    bed.roundRect(m.cx - 76, m.cy + 36, 152, 14, 4).fill(C.brownL).stroke({ width: 3, color: C.ink });
    const score = m.text('0 / 15', 20); score.position.set(m.cx, m.cy + m.h / 2 - 60);
    const tip = m.text('Tap the germs!', 14, 0x5a4a20); tip.position.set(m.cx, m.cy + m.h / 2 - 30);
    const germs: { s: Sprite; vx: number; vy: number }[] = [];
    let n = 0, t = 0, next = 0.3, sneeze = 0;
    if (auto) setTimeout(done, 200);
    return {
      down: (x, y) => {
        const i = germs.findIndex((gm) => Math.hypot(gm.s.x - x, gm.s.y - y) < 30);
        if (i < 0) { sfx.tick(); return; }
        const gm = germs.splice(i, 1)[0];
        gm.s.destroy();
        n++; sfx.pop(); g.hand.squeeze();
        score.text = `${n} / 15`;
        if (n >= 15) { sfx.fanfare(); tip.text = 'All clear. He can rest.'; setTimeout(done, 800); }
      },
      move: () => {}, up: () => {},
      update: (dt) => {
        t += dt;
        next -= dt;
        if (next <= 0 && n < 15) {
          next = Math.max(0.35, 1.1 - t * 0.02);
          const a = Math.random() * Math.PI * 2, r = Math.max(m.w, m.h) * 0.45;
          const s = m.sprite('microbe', 30);
          s.position.set(m.cx + Math.cos(a) * r * 0.9, m.cy + Math.sin(a) * r * 0.7);
          const sp = 40 + t * 1.5;
          germs.push({ s, vx: -Math.cos(a) * sp, vy: -Math.sin(a) * sp * 0.8 });
        }
        for (const gm of [...germs]) {
          gm.s.x += gm.vx * dt; gm.s.y += gm.vy * dt; gm.s.rotation += dt * 2;
          if (Math.hypot(gm.s.x - m.cx, gm.s.y - m.cy) < 30) { germs.splice(germs.indexOf(gm), 1); gm.s.destroy(); sneeze = 0.6; sfx.sneeze(); n = Math.max(0, n - 1); score.text = `${n} / 15`; }
        }
        sneeze = Math.max(0, sneeze - dt);
        drawFigure(fig, LIE, { eyes: sneeze > 0 ? 'wide' : 'closed', mouth: sneeze > 0 ? 'open' : 'o' }, h.s.look as Look, { head: 1, outfit: 'basic', fever: 1 - n / 15 });
        fig.position.set(m.cx + 46, m.cy + 8);
        fig.rotation = -Math.PI / 2;
        fig.scale.set(2);
      },
    };
  }, { auto, bg: 'bedroom' });
}
