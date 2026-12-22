import { Assets, Container, Graphics, Sprite } from 'pixi.js';
import type { DrawingSave } from '../engine/state';
import { C, seeded } from './palette';

/** The child's age-3 drawing of you: a big green hand, the thing you gave most, and hearts for Trust. */
export function drawingView(d: DrawingSave, w = 40, h = 30): Container {
  const c = new Container();
  const g = new Graphics();
  const rnd = seeded(d.seed);
  g.rect(-w / 2 - 2.5, -h / 2 - 2.5, w + 5, h + 5).fill(C.brownL).stroke({ width: 1.2, color: C.ink });
  g.rect(-w / 2, -h / 2, w, h).fill(C.white);
  // wobbly crayon hand
  const wob = () => (rnd() - 0.5) * 1.6;
  g.moveTo(-w * 0.35 + wob(), -h / 2 + 2).lineTo(-w * 0.2 + wob(), h * 0.05 + wob()).stroke({ width: 3, color: C.greenL, cap: 'round' });
  g.circle(-w * 0.18, h * 0.12, 5.5).fill({ color: C.greenL, alpha: 0.9 });
  for (const a of [-0.5, 0, 0.5]) g.moveTo(-w * 0.18, h * 0.12).lineTo(-w * 0.18 + Math.sin(a) * 9 + wob(), h * 0.12 + Math.cos(a) * 9 + wob()).stroke({ width: 2.4, color: C.greenL, cap: 'round' });
  // a tiny stick human
  g.circle(w * 0.25, -h * 0.05, 2.4).stroke({ width: 1, color: C.ink });
  g.moveTo(w * 0.25, -h * 0.05 + 2.4).lineTo(w * 0.25, h * 0.25).moveTo(w * 0.2, h * 0.38).lineTo(w * 0.25, h * 0.25).lineTo(w * 0.3, h * 0.38).moveTo(w * 0.18, h * 0.08).lineTo(w * 0.32, h * 0.08).stroke({ width: 1, color: C.ink });
  const hearts = Math.max(0, Math.round(d.trust / 25));
  for (let i = 0; i < hearts; i++) g.star(-w * 0.35 + i * 6, h * 0.36, 5, 2.4, 1.2).fill(C.redL);
  c.addChild(g);
  if (d.gift && Assets.cache.has(d.gift)) {
    const s = new Sprite(Assets.get(d.gift));
    s.anchor.set(0.5);
    s.scale.set((h * 0.35) / s.texture.height);
    s.position.set(w * 0.05, -h * 0.18);
    s.rotation = (rnd() - 0.5) * 0.5;
    c.addChild(s);
  }
  return c;
}
