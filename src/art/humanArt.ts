import type { Graphics } from 'pixi.js';
import { C } from './palette';

export type Limb = [number, number]; // [upper angle, lower angle relative to upper]; 0 = straight down, + = forward
export interface Pose { lean: number; crouch: number; head: number; aL: Limb; aR: Limb; lL: Limb; lR: Limb; hop: number }
export interface Face { eyes: 'open' | 'closed' | 'wide' | 'sad'; mouth: 'line' | 'o' | 'smile' | 'frown' | 'open' }
export interface Look { skin: number; hair: number; shirt: number; pants: number; shoe: number; hairStyle: string; char?: string }
export type Outfit = 'basic' | 'warm' | 'sleepsuit' | 'overalls' | 'shorts' | 'hoodie' | 'cardigan';
export interface Extras { head: number; outfit: Outfit; belly?: number; fever?: number; icicle?: boolean; glasses?: boolean; bucket?: boolean; fluff?: boolean; tape?: boolean; dogcoat?: boolean; blanketCape?: boolean; phone?: boolean }

export const pose = (o: Partial<Pose> = {}): Pose => ({
  lean: 0, crouch: 0, head: 0, aL: [0.12, 0.15], aR: [-0.08, 0.15], lL: [0.03, 0], lR: [-0.03, 0], hop: 0, ...o,
});

export const DEFAULT_LOOK: Look = { skin: C.skin, hair: C.brown, shirt: C.redL, pants: C.blueD, shoe: C.grayD, hairStyle: 'short' };

const OUT = 1.35;
const K = C.ink;
const LEG = 9.5, ARM_U = 7.5, ARM_L = 7;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpLimb = (a: Limb, b: Limb, k: number): Limb => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
export function blend(a: Pose, b: Pose, k: number): Pose {
  return {
    lean: lerp(a.lean, b.lean, k), crouch: lerp(a.crouch, b.crouch, k), head: lerp(a.head, b.head, k), hop: lerp(a.hop, b.hop, k),
    aL: lerpLimb(a.aL, b.aL, k), aR: lerpLimb(a.aR, b.aR, k), lL: lerpLimb(a.lL, b.lL, k), lR: lerpLimb(a.lR, b.lR, k),
  };
}

const mix = (a: number, b: number, k: number) => {
  const ch = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

function limb(g: Graphics, x: number, y: number, l: Limb, len0: number, len1: number, w: number, c0: number, c1: number, foot: number | null, skin: number) {
  const kx = x + Math.sin(l[0]) * len0, ky = y + Math.cos(l[0]) * len0;
  const ex = kx + Math.sin(l[0] + l[1]) * len1, ey = ky + Math.cos(l[0] + l[1]) * len1;
  g.moveTo(x, y).lineTo(kx, ky).lineTo(ex, ey).stroke({ width: w + OUT * 2, color: K, cap: 'round', join: 'round' });
  if (foot !== null) g.moveTo(ex - 0.8, ey - 0.3).lineTo(ex + 3.6, ey - 0.3).stroke({ width: 4 + OUT * 2, color: K, cap: 'round' });
  g.moveTo(x, y).lineTo(kx, ky).stroke({ width: w, color: c0, cap: 'round' });
  g.moveTo(kx, ky).lineTo(ex, ey).stroke({ width: w, color: c1, cap: 'round' });
  if (foot !== null) { g.moveTo(ex - 0.8, ey - 0.3).lineTo(ex + 3.6, ey - 0.3).stroke({ width: 4, color: foot, cap: 'round' }); g.moveTo(ex + 0.2, ey - 1.2).lineTo(ex + 2.6, ey - 1.2).stroke({ width: 0.9, color: 0xffffff, alpha: 0.35, cap: 'round' }); }
  else g.circle(ex, ey, 2.2).fill(skin).stroke({ width: OUT, color: K });
  return { ex, ey };
}

function hair(g: Graphics, hx: number, hy: number, R: number, tilt: number, look: Look, back: boolean) {
  const st = look.hairStyle;
  const ln = { width: OUT, color: K, join: 'round' as const };
  if (back) {
    // long hair falls behind the head to the shoulders, with a soft wavy end
    if (st === 'long') {
      g.moveTo(hx - R * 0.2, hy - R * 0.9)
        .quadraticCurveTo(hx - R * 1.35, hy - R * 0.4, hx - R * 1.2, hy + R * 1.6)
        .quadraticCurveTo(hx - R * 0.9, hy + R * 2.0, hx - R * 0.6, hy + R * 1.7)
        .quadraticCurveTo(hx - R * 0.3, hy + R * 2.05, hx, hy + R * 1.5)
        .lineTo(hx + R * 0.1, hy)
        .closePath().fill(look.hair).stroke(ln);
    }
    if (st === 'bun') g.circle(hx - R * 0.75, hy - R * 0.85, R * 0.48).fill(look.hair).stroke(ln);
    return;
  }
  if (st === 'bald') {
    g.moveTo(hx - R * 0.95, hy - 0.5).quadraticCurveTo(hx - R * 0.6, hy - R * 0.6, hx - R * 0.2, hy - R * 0.2).fill(look.hair);
    return;
  }
  if (st === 'tuft') {
    g.moveTo(hx, hy - R).quadraticCurveTo(hx + 2.5, hy - R - 3.5, hx + 1, hy - R - 1).stroke({ width: 1.4, color: look.hair, cap: 'round' });
    return;
  }
  const t = tilt * 0.3;
  const a0 = Math.PI * 0.86 + t, a1 = Math.PI * 1.86 + t;
  const rr = R + 0.4;
  const P = (a: number, r = rr) => [hx + Math.cos(a) * r, hy + Math.sin(a) * r] as const;
  const [sx, sy] = P(a0);
  g.moveTo(sx, sy);
  if (st === 'spiky') {
    for (let i = 0; i <= 6; i++) { const a = a0 + ((a1 - a0) * i) / 6; const [x, y] = P(a, i % 2 ? rr + 2.6 : rr); g.lineTo(x, y); }
  } else g.arc(hx, hy, rr, a0, a1);
  // a fringe with a few tips, stopping above the eyes, then back over the ear
  const fy = hy - R * 0.32 + tilt;
  g.lineTo(hx + R * 0.66, fy).lineTo(hx + R * 0.52, hy - R * 0.5 + tilt).lineTo(hx + R * 0.36, fy + 0.4).lineTo(hx + R * 0.18, hy - R * 0.48 + tilt)
    .quadraticCurveTo(hx - R * 0.25, hy - R * 0.2 + tilt, hx - R * 0.42, hy + R * 0.12)
    .quadraticCurveTo(hx - R * 0.7, hy + R * 0.35, sx, sy)
    .closePath().fill(look.hair).stroke(ln);
  if (st === 'long') g.moveTo(hx - R * 0.42, hy + R * 0.1).quadraticCurveTo(hx - R * 0.5, hy + R * 0.7, hx - R * 0.25, hy + R * 1.15).stroke({ width: 2.4 + OUT * 2, color: K, cap: 'round' }).moveTo(hx - R * 0.42, hy + R * 0.1).quadraticCurveTo(hx - R * 0.5, hy + R * 0.7, hx - R * 0.25, hy + R * 1.15).stroke({ width: 2.4, color: look.hair, cap: 'round' });
  if (st === 'curly') for (let i = 0; i < 6; i++) {
    const [x, y] = P(a0 + ((a1 - a0) * (i + 0.5)) / 6);
    g.circle(x, y, 2).fill(look.hair).stroke(ln);
  }
}

/** Draws a human with feet at (0,0), facing +x. Tall figure, dot eyes, tiny mouth: the body does the acting. */
export function drawHuman(g: Graphics, p: Pose, f: Face, look: Look, x: Extras = { head: 1, outfit: 'basic' }) {
  g.clear();
  const skin = x.fever ? mix(look.skin, C.redL, Math.min(1, x.fever) * 0.75) : look.skin;
  const o = x.outfit;
  const shirt = o === 'warm' ? C.mustard : o === 'sleepsuit' ? look.shirt : o === 'hoodie' ? look.shirt : look.shirt;
  const pantsUpper = o === 'sleepsuit' ? look.shirt : look.pants;
  const pantsLower = o === 'sleepsuit' ? look.shirt : o === 'shorts' ? skin : look.pants;
  const shoe = o === 'sleepsuit' ? look.shirt : look.shoe;
  const sleeveLower = o === 'warm' || o === 'hoodie' || o === 'sleepsuit' || o === 'cardigan' ? shirt : skin;
  const torsoW = o === 'warm' ? 12.5 : 11;

  const hipY = -18 + p.crouch + p.hop;
  const sx = Math.sin(p.lean) * 15, sy = hipY - Math.cos(p.lean) * 15;
  const shY = sy + 1.8;
  const R = 7.3 * x.head;
  const hx = sx + Math.sin(p.lean * 1.2) * (7.5 + (R - 6.8) * 0.8), hy = sy - Math.cos(p.lean) * (7.5 + (R - 6.8) * 0.8);

  if (x.blanketCape) g.moveTo(sx - 4, sy).quadraticCurveTo(-12, hipY, -7, 0).lineTo(4, 0).quadraticCurveTo(6, hipY, sx + 4, sy).fill(C.purple).stroke({ width: OUT, color: K, join: 'round' });
  hair(g, hx, hy, R, p.head, look, true);
  if (o === 'hoodie') g.circle(hx - R * 0.55, hy + R * 0.45, R * 0.75).fill(shirt).stroke({ width: OUT, color: K });

  const dk = (c: number) => mix(c, 0x000000, 0.2);
  limb(g, sx - 0.6, shY, p.aL, ARM_U, ARM_L, 4, dk(shirt), dk(sleeveLower), null, dk(skin));
  limb(g, -0.6, hipY, p.lL, LEG, LEG, 5, dk(pantsUpper), dk(pantsLower), dk(shoe), skin);

  // torso: a narrower waist and a wider chest
  const mx0 = Math.sin(p.lean) * 7, my0 = hipY - Math.cos(p.lean) * 7;
  g.moveTo(0, hipY).lineTo(mx0, my0).stroke({ width: torsoW + OUT * 2, color: K, cap: 'round' });
  g.moveTo(mx0, my0).lineTo(sx, sy).stroke({ width: torsoW + 2.4 + OUT * 2, color: K, cap: 'round' });
  g.moveTo(0, hipY).lineTo(mx0, my0).stroke({ width: torsoW, color: shirt, cap: 'round' });
  g.moveTo(mx0, my0).lineTo(sx, sy).stroke({ width: torsoW + 2.4, color: shirt, cap: 'round' });
  g.moveTo(mx0 - 4.5, my0 + 1).lineTo(sx - 5, sy + 1).stroke({ width: 2.4, color: dk(shirt), alpha: 0.5, cap: 'round' });
  g.moveTo(sx + 1.2, sy - 2.2).quadraticCurveTo(sx + 3.6, sy - 0.2, sx + 5.4, sy - 1.4).stroke({ width: 0.9, color: K, alpha: 0.7 });
  if (o === 'warm') for (const k of [0.35, 0.6]) g.moveTo(Math.sin(p.lean) * 15 * k - 5, hipY - Math.cos(p.lean) * 15 * k).lineTo(Math.sin(p.lean) * 15 * k + 5, hipY - Math.cos(p.lean) * 15 * k).stroke({ width: 1, color: C.orange });
  if (o === 'cardigan') g.moveTo(sx + 2, sy + 1).lineTo(2, hipY).stroke({ width: 1, color: K });
  if (o === 'overalls') {
    g.moveTo(0, hipY + 0.6).lineTo(Math.sin(p.lean) * 8, hipY - Math.cos(p.lean) * 8).stroke({ width: torsoW - 0.6, color: look.pants, cap: 'round' });
    g.moveTo(Math.sin(p.lean) * 8 + 2, hipY - Math.cos(p.lean) * 8).lineTo(sx + 2, sy + 1).stroke({ width: 1.3, color: look.pants });
  } else g.moveTo(0, hipY + 0.6).lineTo(Math.sin(p.lean) * 2.5, hipY - 2.2).stroke({ width: torsoW - 0.6, color: pantsUpper, cap: 'round' });
  if (x.belly) g.circle(Math.sin(p.lean) * 7 + 3.5 * x.belly, hipY - Math.cos(p.lean) * 7, 3 + 3.2 * x.belly).fill(shirt).stroke({ width: OUT, color: K });
  if (x.dogcoat) {
    g.moveTo(-5, hipY - 1).lineTo(sx - 5, sy + 2).lineTo(sx + 5, sy + 2).lineTo(5, hipY - 1).closePath().fill(C.greenL).stroke({ width: OUT, color: K, join: 'round' });
    g.moveTo(-5, hipY + 1).quadraticCurveTo(-11, hipY - 2, -9, hipY - 7).stroke({ width: 2.2, color: K, cap: 'round' });
    g.moveTo(-5, hipY + 1).quadraticCurveTo(-11, hipY - 2, -9, hipY - 7).stroke({ width: 1, color: C.greenL, cap: 'round' });
  }
  if (x.tape) for (let k = 0; k < 4; k++) g.moveTo(-6, hipY - 2 - k * 3.6).lineTo(6, hipY - 4 - k * 3.6).stroke({ width: 2.2, color: C.grayL });

  limb(g, 0.6, hipY, p.lR, LEG, LEG, 5, pantsUpper, pantsLower, shoe, skin);
  const hand = limb(g, sx + 0.6, shY, p.aR, ARM_U, ARM_L, 4, shirt, sleeveLower, null, skin);
  if (x.phone) g.roundRect(hand.ex - 1, hand.ey - 4.5, 3, 5, 0.8).fill(C.grayD).stroke({ width: 0.8, color: K });

  g.circle(hx, hy, R).fill(skin).stroke({ width: OUT, color: K });
  g.circle(hx + 4.6 * x.head, hy + 1.6 * x.head, 1.3 * x.head).fill({ color: 0xff7a7a, alpha: 0.35 });
  hair(g, hx, hy, R, p.head, look, false);
  if (look.hairStyle !== 'bald' && look.hairStyle !== 'tuft') g.moveTo(hx + Math.cos(Math.PI * 1.28 + p.head * 0.3) * (R - 1.6), hy + Math.sin(Math.PI * 1.28 + p.head * 0.3) * (R - 1.6)).arc(hx, hy, R - 1.6, Math.PI * 1.28 + p.head * 0.3, Math.PI * 1.52 + p.head * 0.3).stroke({ width: 1.1, color: 0xffffff, alpha: 0.35, cap: 'round' });
  if (x.fluff) for (let k = 0; k < 7; k++) g.circle(hx + Math.cos(k) * R * 1.1, hy + Math.sin(k * 1.7) * R, 2.2).fill(C.white).stroke({ width: 0.7, color: K });

  const hs = x.head;
  const ey = hy - 0.6 * hs + p.head * 1.6;
  for (const ex of [hx + 1.6 * hs, hx + 4.3 * hs]) {
    if (f.eyes === 'closed') g.moveTo(ex - 0.8, ey).lineTo(ex + 0.8, ey).stroke({ width: 0.8, color: K, cap: 'round' });
    else if (f.eyes === 'sad') { g.circle(ex, ey + 0.2, 0.9).fill(K); g.moveTo(ex - 1, ey - 1.6).lineTo(ex + 0.9, ey - 2.1).stroke({ width: 0.6, color: K }); }
    else g.circle(ex, ey, f.eyes === 'wide' ? 1.3 : 0.95).fill(K);
  }
  const mx = hx + 3.4 * hs, my = hy + 3 * hs + p.head * 0.8;
  if (f.mouth === 'o') g.circle(mx, my, 0.95).fill(K);
  else if (f.mouth === 'open') g.ellipse(mx, my + 0.3, 1.3, 1.7).fill(K);
  else if (f.mouth === 'smile') g.moveTo(mx + Math.cos(0.2 * Math.PI) * 1.3, my - 0.7 + Math.sin(0.2 * Math.PI) * 1.3).arc(mx, my - 0.7, 1.3, 0.2 * Math.PI, 0.8 * Math.PI).stroke({ width: 0.8, color: K, cap: 'round' });
  else if (f.mouth === 'frown') g.moveTo(mx + Math.cos(1.2 * Math.PI) * 1.3, my + 1.1 + Math.sin(1.2 * Math.PI) * 1.3).arc(mx, my + 1.1, 1.3, 1.2 * Math.PI, 1.8 * Math.PI).stroke({ width: 0.8, color: K, cap: 'round' });
  else g.moveTo(mx - 0.8, my).lineTo(mx + 0.8, my).stroke({ width: 0.8, color: K, cap: 'round' });

  if (x.glasses) { g.roundRect(hx + 0.2 * hs, ey - 1.3, 2.8, 2.4, 0.8).fill(K); g.roundRect(hx + 3.2 * hs, ey - 1.3, 2.8, 2.4, 0.8).fill(K); }
  if (x.icicle) g.poly([hx + R - 0.4, hy + 0.6, hx + R + 2.4, hy + 0.9, hx + R + 0.6, hy + 6]).fill(C.blueL).stroke({ width: 0.8, color: K, join: 'round' });
  if (x.bucket) g.poly([hx - R - 1.5, hy - R - 5, hx + R + 1.5, hy - R - 5, hx + R + 3, hy + 2, hx - R - 3, hy + 2]).fill(C.gray).stroke({ width: OUT, color: K, join: 'round' });
}
