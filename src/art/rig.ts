import { Assets, Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Extras, Face, Look, Pose } from './humanArt';
import { C } from './palette';

/** Kenney Toon Characters (CC0), mounted on our pose skeleton. Units are the art's HD pixels;
 *  the rig is scaled so a standing adult is HUMAN.height world units tall. */
export const CHARACTERS = ['femalePerson', 'malePerson', 'femaleAdventurer', 'maleAdventurer', 'robot', 'zombie'] as const;
export type CharId = (typeof CHARACTERS)[number];
export const CHAR_LABEL: Record<CharId, string> = { femalePerson: 'Sam', malePerson: 'Bob', femaleAdventurer: 'Robin', maleAdventurer: 'Kai', robot: 'Robo', zombie: 'Zed' };

// layout of the parts, measured against Kenney's own idle pose (feet at 0,0, HD pixels; images carry a 5px outline pad)
const L = { hip: -54, legY: -60, legX: 21, shoulderY: -74, armX: 41, neckY: -86, height: 190, armVec: [20, 50] as const };
export const RIG_SCALE = 47 / L.height;

const tex = (c: CharId, p: string): Texture | null => (Assets.cache.has(`char:${c}:${p}`) ? Assets.get(`char:${c}:${p}`) : null);
export const charAssets = () => CHARACTERS.flatMap((c) => ['arm', 'back', 'body', 'hand', 'head', 'headFocus', 'headShock', 'leg', 'legBend'].filter((p) => !(p === 'back' && c !== 'femalePerson' && c !== 'femaleAdventurer')).map((p) => ({ alias: `char:${c}:${p}`, src: `${import.meta.env.BASE_URL}chars/${c}/${p}.png` })));

export class Rig {
  view = new Container();
  private upper = new Container();
  private legs: [Sprite, Sprite];
  private arms: [Sprite, Sprite];
  private hands: [Sprite, Sprite];
  private body: Sprite;
  private head: Sprite;
  private back: Sprite;
  private overlay = new Graphics(); // closed eyes, fever, props
  private char: CharId;

  constructor(char: CharId) {
    this.char = char;
    const s = (p: string, ax = 0.5, ay = 0.5) => { const sp = new Sprite(tex(char, p) ?? undefined); sp.anchor.set(ax, ay); return sp; };
    // arm/leg/hand art is drawn for the right-hand side; the left side is mirrored
    this.legs = [s('leg', 0.36, 0.12), s('leg', 0.36, 0.12)];
    this.arms = [s('arm', 0.26, 0.14), s('arm', 0.26, 0.14)];
    this.hands = [s('hand', 0.45, 0.3), s('hand', 0.45, 0.3)];
    this.body = s('body', 0.5, 0.93);
    this.head = s('head', 0.5, 0.95);
    this.back = s('back', 0.5, 0.25);
    this.back.visible = !!tex(char, 'back');
    // far arm and leg behind the body, near ones in front
    this.upper.addChild(this.arms[0], this.hands[0], this.back, this.body, this.head, this.arms[1], this.hands[1], this.overlay);
    this.view.addChild(this.legs[0], this.legs[1], this.upper);
    this.legs[0].tint = 0xdddddd; this.arms[0].tint = 0xdddddd; this.hands[0].tint = 0xdddddd;
  }

  setChar(c: CharId) {
    if (c === this.char) return;
    this.char = c;
    const set = (sp: Sprite, p: string) => { const t = tex(c, p); if (t) sp.texture = t; };
    this.legs.forEach((l) => set(l, 'leg')); this.arms.forEach((a) => set(a, 'arm')); this.hands.forEach((h) => set(h, 'hand'));
    set(this.body, 'body'); set(this.head, 'head');
    const b = tex(c, 'back'); this.back.visible = !!b; if (b) this.back.texture = b;
  }

  /** Same inputs as drawHuman: feet at (0,0), facing +x. */
  draw(p: Pose, f: Face, x: Extras) {
    const k = 1 / RIG_SCALE;
    const hipY = L.hip + (p.crouch + p.hop) * k;
    const bent = (l: [number, number]) => Math.abs(l[1]) > 0.45;
    [p.lL, p.lR].forEach((l, i) => {
      const leg = this.legs[i], side = i ? 1 : -1;
      const t = tex(this.char, bent(l) ? 'legBend' : 'leg');
      if (t && leg.texture !== t) leg.texture = t;
      leg.position.set(side * L.legX, L.legY + (p.crouch + p.hop) * k);
      leg.scale.set(side, 1);
      leg.rotation = -l[0] * 0.85;
    });
    const up = this.upper;
    up.pivot.set(0, L.hip);
    up.position.set(0, hipY);
    up.rotation = p.lean * 0.7;
    this.body.position.set(0, L.hip + 34);
    this.body.scale.set(x.belly ? 1 + 0.18 * x.belly : 1, 1);
    const headT = tex(this.char, f.eyes === 'wide' || f.mouth === 'open' || f.mouth === 'o' ? 'headShock' : f.mouth === 'frown' || f.eyes === 'sad' ? 'headFocus' : 'head');
    if (headT && this.head.texture !== headT) this.head.texture = headT;
    const hs = 1 + (x.head - 1) * 0.7;
    this.head.position.set(0, L.neckY);
    this.head.scale.set(hs);
    this.head.rotation = p.head * 0.3;
    this.back.position.set(0, L.neckY - 40 * hs);
    this.back.scale.set(hs);
    [p.aL, p.aR].forEach((a, i) => {
      const arm = this.arms[i], hand = this.hands[i], side = i ? 1 : -1;
      const sx = side * L.armX;
      arm.position.set(sx, L.shoulderY);
      arm.scale.set(side, 1);
      // our angle: 0 = hanging down, + = forward (+x). The art already hangs slightly outward.
      const ang = a[0] + a[1] * 0.45;
      const rot = -ang * side;
      arm.rotation = side * rot;
      const [vx, vy] = L.armVec;
      const c = Math.cos(arm.rotation), sn = Math.sin(arm.rotation);
      hand.position.set(sx + (vx * side) * c - vy * sn, L.shoulderY + (vx * side) * sn + vy * c);
      hand.scale.set(side, 1);
      hand.rotation = arm.rotation;
    });
    // overlays: closed eyes and fever drawn on top of the head
    const o = this.overlay;
    o.clear();
    if (f.eyes === 'closed') {
      const hy = L.neckY - 48 * hs, hx = this.head.x;
      for (const ex of [-18, 18]) {
        o.ellipse(hx + ex * hs, hy, 11 * hs, 10 * hs).fill(this.skin());
        o.moveTo(hx + (ex - 8) * hs, hy).quadraticCurveTo(hx + ex * hs, hy + 6 * hs, hx + (ex + 8) * hs, hy).stroke({ width: 4, color: C.ink, cap: 'round' });
      }
    }
    if (x.fever) o.ellipse(0, L.neckY - 40 * hs, 46 * hs, 30 * hs).fill({ color: C.red, alpha: 0.28 * Math.min(1, x.fever) });
    if (x.icicle) o.poly([30, L.neckY - 38, 44, L.neckY - 36, 34, L.neckY - 8]).fill(C.blueL).stroke({ width: 4, color: C.ink, join: 'round' });
    if (x.glasses) { o.roundRect(-40 * hs, L.neckY - 62 * hs, 34 * hs, 20 * hs, 6).fill(C.ink); o.roundRect(6 * hs, L.neckY - 62 * hs, 34 * hs, 20 * hs, 6).fill(C.ink); }
    if (x.bucket) o.poly([-56, L.neckY - 120, 56, L.neckY - 120, 62, L.neckY - 30, -62, L.neckY - 30]).fill(C.gray).stroke({ width: 5, color: C.ink, join: 'round' });
    if (x.phone) o.roundRect(this.hands[1].x - 6, this.hands[1].y - 22, 14, 22, 3).fill(C.grayD).stroke({ width: 3, color: C.ink });
  }

  private skin() { return ({ femalePerson: 0xb0714f, malePerson: 0xa86b49, femaleAdventurer: 0xf1c6a5, maleAdventurer: 0xf5cba8, robot: 0x5b8fbf, zombie: 0x67c79a } as Record<CharId, number>)[this.char]; }
}

/** Which Kenney character a saved look uses (older saves map by hairstyle). */
export function charFor(look: Partial<Look> & { char?: string }): CharId {
  if (look.char && (CHARACTERS as readonly string[]).includes(look.char)) return look.char as CharId;
  return ({ short: 'maleAdventurer', spiky: 'maleAdventurer', curly: 'malePerson', bald: 'malePerson', long: 'femaleAdventurer', bun: 'femalePerson', tuft: 'femalePerson' } as Record<string, CharId>)[look.hairStyle ?? ''] ?? 'femalePerson';
}

const rigs = new WeakMap<Container, Rig>();
/** Draw a posed character into a container (keeps one rig per container). */
export function drawFigure(target: Container, p: Pose, f: Face, look: Partial<Look> & { char?: string }, x: Extras) {
  const c = charFor(look);
  let r = rigs.get(target);
  if (!r) { r = new Rig(c); r.view.scale.set(RIG_SCALE); target.addChild(r.view); rigs.set(target, r); }
  r.setChar(c);
  r.draw(p, f, x);
}
