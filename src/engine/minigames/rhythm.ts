import { drawFigure } from '../../art/rig';
import { Container, Graphics } from 'pixi.js';
import { drawHuman, type Look } from '../../art/humanArt';
import { RUN } from '../acts';
import { C } from '../../art/palette';
import { sfx } from '../audio';
import type { Game } from '../game';
import type { Human } from '../human';
import { runMinigame } from './common';

/** Chapter 9: tap in rhythm. Each good tap is a few more minutes on the treadmill. */
export function treadmillGame(g: Game, h: Human, auto = false) {
  return runMinigame(g, 'Treadmill: tap on the beat', (m, done) => {
    const track = new Graphics(), runner = new Container(), beats = new Graphics();
    m.root.addChild(track, beats, runner);
    const y = m.cy + 70, x0 = m.cx - m.w / 2 + 30, x1 = m.cx + m.w / 2 - 30, hitX = m.cx;
    track.roundRect(x0, y - 22, x1 - x0, 44, 22).fill(0xefe4c4).stroke({ width: 3, color: C.ink });
    track.circle(hitX, y, 24).fill({ color: C.mustard, alpha: 0.6 }).stroke({ width: 3, color: C.ink });
    const label = m.text('0 / 30 minutes', 20); label.position.set(m.cx, y + 60);
    const tip = m.text('Tap anywhere when a dot reaches the yellow ring.', 14, 0x5a4a20); tip.position.set(m.cx, y + 92);
    let t = 0, minutes = 0, ph = 0, speed = 1;
    const period = 0.75;
    let dots: number[] = [];
    let spawned = 0;
    const flash = m.text('', 22, C.green); flash.position.set(m.cx, y - 50);
    if (auto) setTimeout(done, 200);
    return {
      down: () => {
        const travel = (x1 - x0) / 2 / (period * 3);
        const i = dots.findIndex((d) => Math.abs(x0 + (t - d) * travel - hitX) < 26);
        if (i >= 0) { dots.splice(i, 1); minutes = Math.min(30, minutes + 3.75); speed = Math.min(2.4, speed + 0.25); sfx.pop(); flash.text = 'Nice!'; flash.style.fill = C.green; if (minutes >= 30) { sfx.fanfare(); label.text = '30 / 30 minutes!'; setTimeout(done, 900); } }
        else { flash.text = 'Missed'; flash.style.fill = C.red; speed = Math.max(0.8, speed - 0.15); sfx.tick(); }
        label.text = `${Math.round(minutes)} / 30 minutes`;
      },
      move: () => {}, up: () => {},
      update: (dt) => {
        t += dt;
        ph += dt * 10 * speed;
        if (t > spawned * period) { dots.push(t); spawned++; sfx.tick(); }
        const travel = (x1 - x0) / 2 / (period * 3);
        dots = dots.filter((d) => x0 + (t - d) * travel < x1);
        beats.clear();
        for (const d of dots) beats.circle(x0 + (t - d) * travel, y, 12).fill(C.redL).stroke({ width: 3, color: C.ink });
        drawFigure(runner, RUN(ph), { eyes: 'open', mouth: speed > 1.5 ? 'smile' : 'o' }, h.s.look as Look, { head: 1, outfit: (h.s.outfit as never) || 'basic' });
        runner.position.set(m.cx, m.cy - 20);
        runner.scale.set(2.6);
        flash.alpha = Math.max(0, flash.alpha - dt);
        if (flash.text && flash.alpha <= 0) flash.alpha = 1;
      },
    };
  }, { auto, bg: 'gym' });
}
