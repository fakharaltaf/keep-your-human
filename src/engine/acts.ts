import { pose, type Extras, type Face, type Pose } from '../art/humanArt';
import type { Emote } from '../data/items';
import type { Human } from './human';
import type { Item } from './types';
import { sfx } from './audio';

export interface ActFrame { p: Pose; f?: Partial<Face>; x?: Partial<Extras> }
export interface Act {
  name: string;
  dur: number; // Infinity loops until replaced (symptoms)
  run: (t: number) => ActFrame;
  start?: () => void;
  tick?: (t: number, dt: number) => void;
  end?: () => void;
  emote?: Emote;
}

const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI;
const A = (name: string, dur: number, run: Act['run'], o: Partial<Act> = {}): Act => ({ name, dur, run, ...o });
export const SIT_FLOOR = (t = 0) => pose({ crouch: 15, lL: [1.55, -0.05], lR: [1.45, 0], aL: [-0.7, 0.1], aR: [-0.55, 0.1], lean: -0.12 + 0.02 * sin(t * 2) });
export const LIE = pose({ aL: [0.15, 0], aR: [0.1, 0], lL: [0, 0], lR: [0.05, 0] });
export const CRAWL = (t: number, speed = 1) => {
  const s = sin(t * 7 * speed);
  return pose({ lean: 1.25, crouch: 11, aL: [-1.15 + 0.35 * s, 0.1], aR: [-1.15 - 0.35 * s, 0.1], lL: [1.55 - 0.25 * s, -1.6], lR: [1.55 + 0.25 * s, -1.6], head: -0.6 });
};
export const BABY_SIT = (t: number) => pose({ crouch: 15, lL: [1.5, 0], lR: [1.4, 0], aL: [0.6 + 0.2 * sin(t * 3), 0.6], aR: [0.5, 0.7], lean: 0.05 });
export const WALK = (ph: number, o: { waddle?: boolean; slouch?: boolean; speed?: number } = {}) => {
  const s = sin(ph);
  return pose({
    lean: o.slouch ? 0.16 : o.waddle ? 0.12 * s : 0.06, hop: -abs(cos(ph)) * (o.waddle ? 0.6 : 1.2), head: o.slouch ? 0.25 : 0,
    lL: [(o.waddle ? 0.25 : 0.42) * s, -0.6 * Math.max(0, cos(ph))], lR: [-(o.waddle ? 0.25 : 0.42) * s, -0.6 * Math.max(0, -cos(ph))],
    aL: o.waddle ? [0.6, 0.4] : [-0.35 * s + 0.1, 0.25], aR: o.waddle ? [0.6, 0.4] : [0.35 * s, 0.25],
  });
};
export const RUN = (ph: number) => {
  const s = sin(ph);
  return pose({ lean: 0.22, hop: -abs(cos(ph)) * 2.4, lL: [0.8 * s, -1.0 * Math.max(0, cos(ph)) - 0.2], lR: [-0.8 * s, -1.0 * Math.max(0, -cos(ph)) - 0.2], aL: [-0.7 * s, 1.4], aR: [0.7 * s, 1.4] });
};

/** Things a human does when nothing needs doing. Keys are referenced by stages.ts. */
export function idleAct(h: Human, name: string): Act | null {
  switch (name) {
    case 'stretch': return A('stretch', 2.2, () => ({ p: pose({ aL: [2.95, 0.1], aR: [3.05, 0.1], lean: -0.15, hop: -1 }), f: { eyes: 'closed', mouth: 'o' } }));
    case 'dance': return A('dance', 4, (t) => { const s = sin(t * 9); h.dir = sin(t * 3) > 0 ? 1 : -1; return { p: pose({ crouch: 2 + 2 * abs(s), lean: 0.12 * s, aL: [s > 0 ? 2.6 : 0.6, 0.8], aR: [s > 0 ? 0.6 : 2.6, 0.8], lL: [0.3 * s, -0.2], lR: [-0.3 * s, -0.2] }), f: { mouth: 'smile' } }; }, { emote: 'note' });
    case 'scratch': return A('scratch', 1.8, (t) => ({ p: pose({ aR: [2.6, 2.1 + 0.25 * sin(t * 20)], head: 0.1 }) }), { emote: 'question' });
    case 'jacks': return A('jacks', 3, (t) => { const k = (sin(t * 8) + 1) / 2; return { p: pose({ hop: -k * 4, aL: [0.3 + 2.6 * k, 0], aR: [0.3 + 2.6 * k, 0], lL: [0.35 * k, 0], lR: [-0.35 * k, 0] }), f: { mouth: 'o' } }; });
    case 'lookAround': return A('look', 3, (t) => { h.dir = t < 1 ? 1 : t < 2 ? -1 : 1; return { p: pose({ head: -0.3 + 0.2 * sin(t * 2) }) }; });
    case 'sitFloor': return A('sitFloor', 5, (t) => ({ p: SIT_FLOOR(t), f: { mouth: 'smile' } }));
    case 'shrug': return A('shrug', 1.3, () => ({ p: pose({ aL: [0.5, 1.7], aR: [0.4, 1.8], hop: -1 }), f: { mouth: 'frown' } }), { emote: 'question' });
    case 'tiptoe': return A('tiptoe', 2.5, (t) => ({ p: pose({ hop: -2.5 - sin(t * 4), head: -0.7, aL: [0.3, 0], aR: [0.2, 0] }), f: { eyes: 'wide' } }));
    case 'yawn': return A('yawn', 2, () => ({ p: pose({ aR: [2.3, 2.4], lean: -0.08 }), f: { eyes: 'closed', mouth: 'open' } }));
    case 'whistle': return A('whistle', 3.5, (t) => ({ p: pose({ aL: [-0.5, -0.7], aR: [-0.5, -0.7], hop: -abs(sin(t * 4)) * 1.5 }), f: { mouth: 'o' } }), { emote: 'note' });
    case 'pace': return A('pace', 3, (t) => { h.dir = sin(t * 2.2) > 0 ? 1 : -1; return { p: pose({ aL: [-0.5, -0.7], aR: [-0.5, -0.7], lean: 0.1, lL: [0.3 * sin(t * 11), -0.3], lR: [-0.3 * sin(t * 11), -0.3] }) }; });
    case 'straighten': return A('straighten', 2.4, (t) => ({ p: pose({ aR: [2.1, 0.4 + 0.15 * sin(t * 6)], aL: [1.9, 0.5], head: -0.4, lean: 0.05 }), f: { mouth: 'line' } }));
    case 'tapGlass': {
      let next = 0;
      return A('tapGlass', 2, (t) => ({ p: pose({ aR: [1.55, -0.2 + 0.35 * sin(t * 18)], lean: 0.1, head: -0.1 }), f: { eyes: 'wide' } }), { emote: 'question', tick: (t) => { if (t > next) { next = t + 0.3; sfx.tap(); } } });
    }
    // baby
    case 'babble': return A('babble', 2.5, (t) => ({ p: BABY_SIT(t), f: { mouth: sin(t * 9) > 0 ? 'o' : 'smile' } }), { start: () => h.mumble(3) });
    case 'wiggle': return A('wiggle', 2.5, (t) => ({ p: { ...BABY_SIT(t), aL: [2.4 + 0.4 * sin(t * 12), 0.4], aR: [2.4 - 0.4 * sin(t * 12), 0.4] }, f: { mouth: 'smile' } }));
    case 'grab': return A('grab', 2, (t) => ({ p: { ...BABY_SIT(t), aR: [1.6 + 0.3 * sin(t * 5), 0.2] }, f: { eyes: 'wide' } }));
    case 'roll': return A('roll', 2.4, (t) => ({ p: { ...BABY_SIT(t), lean: 0.6 * sin(t * 3) }, f: { mouth: 'smile' } }));
    // toddler
    case 'clap': return A('clap', 2, (t) => ({ p: pose({ aL: [1.4, 0.6 + 0.4 * sin(t * 14)], aR: [1.4, 0.6 + 0.4 * sin(t * 14)], hop: -abs(sin(t * 7)) }), f: { mouth: 'smile' } }), { start: () => h.mumble(2) });
    case 'spin': return A('spin', 2, (t) => { h.dir = sin(t * 12) > 0 ? 1 : -1; return { p: pose({ aL: [1.6, 0], aR: [1.6, 0] }), f: { mouth: 'open' } }; });
    case 'plop': return A('plop', 2.2, (t) => ({ p: t < 0.3 ? pose({ crouch: 8 }) : SIT_FLOOR(t), f: { mouth: 'o' } }));
    case 'point': return A('point', 2, () => ({ p: pose({ aR: [2.2, 0], head: -0.6 }), f: { eyes: 'wide', mouth: 'o' } }), { start: () => h.mumble(2) });
    // kid
    case 'skip': return A('skip', 2.4, (t) => { const s = sin(t * 10); return { p: pose({ hop: -abs(s) * 5, lL: [0.6 * s, -0.8], lR: [-0.3 * s, -0.3], aL: [1.2 * s, 0.4], aR: [-1.2 * s, 0.4] }), f: { mouth: 'smile' } }; });
    case 'cartwheel': return A('cartwheel', 1.6, (t) => ({ p: pose({ aL: [2.9, 0], aR: [2.9, 0], lL: [0.5, 0], lR: [-0.5, 0], hop: -6 * sin(PI * t / 1.6) }), f: { mouth: 'open' } }), { start: () => { h.spin = 1.6; } });
    // teen
    case 'phone': return A('phone', 4, (t) => ({ p: pose({ aR: [1.2, 1.7], aL: [0.9, 1.4], head: 0.45, lean: 0.1 }), f: { mouth: 'line' }, x: { phone: true } }));
    case 'sigh': return A('sigh', 2, (t) => ({ p: pose({ lean: 0.2 - 0.1 * sin(t * 2), aL: [0.05, 0], aR: [0.05, 0], head: 0.35 }), f: { eyes: 'sad' } }), { start: () => h.mumble(1, 0.8) });
    case 'slouchLean': return A('slouch', 3, () => ({ p: pose({ lean: -0.2, aL: [-0.4, 0.3], aR: [-0.4, 0.3], lR: [0.4, -0.2] }), f: { mouth: 'line', eyes: 'sad' } }));
    case 'headphones': return A('headphones', 3.5, (t) => ({ p: pose({ head: 0.2 * sin(t * 6), crouch: abs(sin(t * 6)), aR: [2.4, 2.2] }), f: { eyes: 'closed' } }), { emote: 'note' });
    // elder
    case 'rock': return A('rock', 4, (t) => ({ p: { ...SIT_FLOOR(t), lean: -0.1 + 0.1 * sin(t * 2) }, f: { eyes: 'closed', mouth: 'smile' } }));
    case 'wave': return A('wave', 1.8, (t) => ({ p: pose({ aR: [2.7, 0.5 + 0.55 * sin(t * 13)], head: -0.55 }), f: { mouth: 'smile' } }), { emote: 'sparkle', start: () => { h.faceHand(); h.mumble(2, 1.3); } });
    default: return null;
  }
}

export const ADULT_IDLES = ['stretch', 'dance', 'scratch', 'jacks', 'lookAround', 'sitFloor', 'shrug', 'tiptoe', 'yawn', 'whistle', 'pace', 'straighten', 'tapGlass'];

/** Reactions used by gags and by the story. All finite. */
export function reaction(h: Human, name: string): Act {
  switch (name) {
    case 'refuse': return A(name, 2.4, (t) => ({ p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], lean: -0.06, head: 0.15, lR: [0.15 * Math.max(0, sin(t * 10)), 0] }), f: { mouth: 'frown' } }));
    case 'no': return A(name, 1.6, (t) => ({ p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], head: 0.15 * sin(t * 16) }), f: { mouth: 'open' } }), { start: () => h.say('NO!') });
    case 'pushAway': return A(name, 1.2, (t) => ({ p: pose({ aL: [1.5, 0], aR: [1.55, 0], lean: t < 0.5 ? 0.2 : -0.05 }), f: { mouth: 'frown' } }));
    case 'kickAway': return A(name, 1, (t) => ({ p: pose({ lR: t < 0.3 ? [-0.6, -0.6] : t < 0.55 ? [1.3, 0] : [0, 0], aL: [0.6, 0.2], aR: [-0.5, 0.2] }), f: { mouth: 'frown' } }), { start: () => sfx.kick() });
    case 'coverEars': return A(name, 2.2, (t) => ({ p: pose({ aL: [2.5, 2.1], aR: [2.5, 2.1], crouch: 2 + abs(sin(t * 8)), head: 0.2 }), f: { eyes: 'closed', mouth: 'frown' } }));
    case 'squint': return A(name, 2, (t) => ({ p: pose({ aR: [2.3, 2.2], lean: -0.15 - 0.05 * sin(t * 6), head: 0.1 }), f: { eyes: 'closed', mouth: 'frown' } }));
    case 'dizzy': return A(name, 1.8, (t) => ({ p: pose({ lean: 0.25 * sin(t * 6), head: 0.15, aL: [0.6, 0.4], aR: [-0.5, 0.4], crouch: 1 }), f: { eyes: 'wide', mouth: 'o' } }), { emote: 'dizzy' });
    case 'shiver': return A(name, 2.4, (t) => ({ p: pose({ aL: [1.2, 1.9], aR: [1.1, 2.0], lean: 0.08 * sin(t * 50), crouch: 2 }), f: { mouth: 'line' } }));
    case 'sneeze': return A(name, 1.6, (t) => t < 0.9 ? { p: pose({ lean: -0.25, head: -0.5, aR: [1.8, 1.8] }), f: { eyes: 'closed', mouth: 'o' } } : { p: pose({ lean: 0.45, hop: t < 1.1 ? -3 : 0 }), f: { eyes: 'wide', mouth: 'o' } }, { tick: (t) => { if (t > 0.9 && t < 0.95) sfx.sneeze(); } });
    case 'cry': return A(name, 2.6, (t) => ({ p: pose({ aL: [2.2, 2.3], aR: [2.2, 2.3], head: 0.3, lean: 0.1, crouch: abs(sin(t * 12)) }), f: { eyes: 'closed', mouth: 'open' } }), { emote: 'sweat', start: () => h.mumble(4, 1.5) });
    case 'scream': return A(name, 1.4, (t) => ({ p: pose({ aL: [2.9, 0.3], aR: [2.8, 0.3], hop: -6 * sin(PI * Math.min(1, t / 0.5)), lL: [0.4, -0.5] }), f: { eyes: 'wide', mouth: 'open' } }), { emote: 'exclaim', start: () => h.mumble(3, 1.9) });
    case 'hide': return A(name, 2.6, (t) => ({ p: pose({ crouch: 12, aL: [2.5, 2.3], aR: [2.5, 2.3], lean: 0.4, lL: [1.2, -2.2], lR: [1.1, -2.1], head: 0.3 + 0.05 * sin(t * 20) }), f: { eyes: 'closed', mouth: 'frown' } }));
    case 'read': return A(name, 3, () => ({ p: { ...SIT_FLOOR(), aL: [1.2, 1.2], aR: [1.1, 1.3], head: 0.4 }, f: { mouth: 'line' } }));
    case 'sad': return A(name, 2.4, () => ({ p: pose({ lean: 0.25, head: 0.4, aL: [0.05, 0], aR: [0.05, 0] }), f: { eyes: 'sad', mouth: 'frown' } }), { start: () => h.mumble(2, 0.7) });
    case 'angry': return A(name, 2, (t) => ({ p: pose({ aL: [0.8, 1.6 + 0.3 * sin(t * 18)], aR: [0.8, 1.6 - 0.3 * sin(t * 18)], hop: -abs(sin(t * 10)) * 2 }), f: { mouth: 'frown' } }), { emote: 'anger', start: () => h.mumble(4, 0.7) });
    case 'confused': return A(name, 1.8, (t) => ({ p: pose({ aR: [2.6, 2.1 + 0.25 * sin(t * 20)], head: 0.15 * sin(t * 3) }), f: { mouth: 'line' } }), { emote: 'question' });
    case 'eatSpit': return A(name, 2.2, (t) => t < 1.2 ? { p: pose({ aR: [2.0 + 0.3 * sin(t * 10), 2.3] }), f: { mouth: sin(t * 10) > 0 ? 'o' : 'line' } } : { p: pose({ lean: 0.35, head: 0.2 }), f: { eyes: 'closed', mouth: 'open' } }, { tick: (t) => { if (t > 1.2 && t < 1.25) sfx.poof(); } });
    case 'sniffRecoil': return A(name, 1.8, (t) => t < 0.8 ? { p: pose({ lean: 0.4, head: 0.2 }), f: { eyes: 'closed' } } : { p: pose({ lean: -0.3, aL: [1.3, 0], aR: [1.3, 0], hop: -2 }), f: { eyes: 'wide', mouth: 'frown' } });
    case 'blindWalk': return A(name, 2.6, (t) => { const ph = t * 9; h.x += h.dir * 16 * (1 / 60); return { p: { ...WALK(ph), aL: [1.6, 0], aR: [1.5, 0], lean: 0.1 * sin(t * 3) } }; });
    case 'wriggle': return A(name, 2.2, (t) => ({ p: pose({ lean: 0.2 * sin(t * 14), aL: [0.1, 0], aR: [0.1, 0], hop: -abs(sin(t * 7)) * 2 }), f: { eyes: 'wide', mouth: 'o' } }));
    case 'jumpScared': return A(name, 1.2, (t) => ({ p: pose({ hop: -9 * sin(PI * Math.min(1, t / 0.6)), aL: [2.9, 0.3], aR: [2.8, 0.3], lL: [0.5, -0.8], lR: [-0.3, -0.6] }), f: { eyes: 'wide', mouth: 'open' } }), { emote: 'exclaim' });
    case 'proud': return A(name, 1.8, () => ({ p: pose({ aL: [0.5, -1.9], aR: [0.5, -1.9], lean: -0.1, head: -0.15 }), f: { mouth: 'smile' } }), { emote: 'sparkle' });
    case 'facepalm': return A(name, 1.8, () => ({ p: pose({ aR: [2.2, 2.4], head: 0.4, lean: 0.1 }), f: { eyes: 'closed', mouth: 'line' } }));
    case 'tantrum': return A(name, 2.6, (t) => ({ p: { ...LIE, aL: [2.2 + 0.6 * sin(t * 16), 0.3], aR: [2.2 - 0.6 * sin(t * 16), 0.3], lL: [0.5 * sin(t * 14), 0], lR: [-0.5 * sin(t * 14), 0] }, f: { eyes: 'closed', mouth: 'open' } }), { start: () => { h.rot = -PI / 2; h.mumble(5, 1.6); }, end: () => { h.rot = 0; } });
    case 'laugh': return A(name, 1.8, (t) => ({ p: pose({ aL: [0.6, 1.8], aR: [0.6, 1.8], lean: -0.15, hop: -abs(sin(t * 14)) * 1.5 }), f: { eyes: 'closed', mouth: 'open' } }), { start: () => h.mumble(5, 1.3) });
    case 'faint': return A(name, 2.4, (t) => ({ p: t < 0.4 ? pose({ lean: -0.3 * (t / 0.4) }) : LIE, f: { eyes: 'closed', mouth: 'o' } }), { tick: (t) => { if (t > 0.4) h.rot = -PI / 2; }, end: () => { h.rot = 0; } });
    case 'highFive': return A(name, 1, (t) => ({ p: pose({ aR: [3.0, 0.1], hop: -4 * sin(PI * Math.min(1, t / 0.5)), head: -0.6 }), f: { mouth: 'smile' } }), { emote: 'sparkle' });
    case 'nod': return A(name, 1.2, (t) => ({ p: pose({ head: 0.3 * abs(sin(t * 8)) }), f: { mouth: 'smile' } }));
    case 'beg': return A(name, 3, (t) => ({ p: pose({ aL: [1.8, 1.6], aR: [1.8, 1.6], crouch: 3 + 1.5 * sin(t * 6), head: -0.5 }), f: { eyes: 'wide', mouth: 'o' } }));
    case 'flail': return A(name, 1.6, (t) => ({ p: pose({ aL: [2 + sin(t * 20), 0.4], aR: [2 - sin(t * 20), 0.4], lL: [0.4 * sin(t * 18), -0.4], lR: [-0.4 * sin(t * 18), -0.4] }), f: { eyes: 'wide', mouth: 'open' } }));
    case 'happy': return A(name, 1.8, (t) => ({ p: pose({ hop: -abs(sin(t * 8)) * 4, aL: [2.6, 0.3], aR: [2.6, 0.3] }), f: { mouth: 'smile' } }), { emote: 'heart', start: () => h.mumble(3, 1.2) });
    case 'eat': return A(name, 2.4, (t) => ({ p: pose({ aR: [2.0 + 0.35 * sin(t * 8), 2.3], lean: 0.05 }), f: { mouth: sin(t * 8) > 0 ? 'o' : 'line' } }), { tick: (t) => { if ((t * 10 | 0) % 6 === 0) sfx.nom(); } });
    case 'sleepy': return A(name, 2.4, (t) => ({ p: pose({ lean: 0.15, head: 0.3 + 0.1 * sin(t * 2), aL: [0.05, 0], aR: [0.05, 0] }), f: { eyes: 'closed', mouth: 'o' } }), { emote: 'zzz' });
    case 'lookUp': return A(name, 1.6, () => ({ p: pose({ head: -0.75 }), f: { eyes: 'wide' } }), { start: () => h.faceHand() });
    case 'tug': return A(name, 2.6, (t) => ({ p: pose({ lean: -0.35 + 0.1 * sin(t * 9), aL: [1.5, 0], aR: [1.45, 0], lL: [0.4, 0], lR: [-0.3, 0], crouch: 3 }), f: { mouth: 'frown' } }));
    case 'blow': return A(name, 1.6, (t) => ({ p: pose({ aR: [2.0, 2.4], lean: -0.1, hop: -abs(sin(t * 10)) }), f: { mouth: 'o', eyes: 'wide' } }));
    case 'mirrorTalk': return A(name, 2.6, (t) => ({ p: pose({ aR: [1.0 + 0.4 * sin(t * 6), 0.6] }), f: { mouth: sin(t * 9) > 0 ? 'o' : 'smile' } }), { start: () => h.mumble(4) });
    case 'climbOut': return A(name, 1.4, (t) => ({ p: pose({ lL: [1.5 * sin(t * 8), -1.2], lR: [-1.0, -0.6], aL: [2.4, 0.4], aR: [1.8, 0.6], hop: -4 * sin(PI * t / 1.4) }), f: { mouth: 'frown' } }));
    case 'sit': return A(name, 2.4, (t) => ({ p: SIT_FLOOR(t), f: { mouth: 'line' } }));
    case 'pointAt': return A(name, 1.6, () => ({ p: pose({ aR: [2.0, 0], head: -0.3 }), f: { eyes: 'wide', mouth: 'o' } }), { start: () => h.mumble(2) });
    case 'armsCrossed': return A(name, 3, () => ({ p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], lean: -0.05 }), f: { mouth: 'frown' } }));
    case 'binoculars': return A(name, 6, () => ({ p: pose({ aL: [2.1, 2.5], aR: [2.15, 2.45], head: -0.1 }), f: { eyes: 'closed', mouth: 'line' } }));
    default: return idleAct(h, name) ?? A('shrug', 1.3, () => ({ p: pose({ aL: [0.5, 1.7], aR: [0.4, 1.8], hop: -1 }), f: { mouth: 'frown' } }), { emote: 'question' });
  }
}

/** Long-running symptom loops. No text names the problem: the body says it. */
export function symptomAct(h: Human, name: string, near?: () => Item | undefined): Act {
  const L = Infinity;
  switch (name) {
    case 'refuseKibble': return A(name, L, (t) => {
      const k = near?.(); if (k) h.dir = Math.sign(h.x - k.x) || 1; // turned away from the food
      return { p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], lean: -0.06, head: 0.15 + 0.1 * sin(t * 0.7), lR: [0.12 * Math.max(0, sin(t * 7)), 0] }), f: { mouth: 'frown' } };
    });
    case 'sluggish': return A(name, L, (t) => ({ p: pose({ lean: 0.28, head: 0.45, crouch: 2, aL: [0.02, 0], aR: [0.02, 0], lL: [0.1 * sin(t * 1.5), 0], lR: [-0.1 * sin(t * 1.5), 0] }), f: { eyes: 'sad', mouth: 'frown' } }));
    case 'hideFace': return A(name, L, (t) => ({ p: pose({ crouch: 12, aL: [2.5, 2.3], aR: [2.5, 2.3], lean: 0.4, lL: [1.2, -2.2], lR: [1.1, -2.1], head: 0.3 + 0.04 * sin(t * 25) }), f: { eyes: 'closed', mouth: 'frown' } }));
    case 'awakeInBed': return A(name, L, (t) => ({ p: LIE, f: { eyes: sin(t * 0.8) > 0.97 ? 'closed' : 'wide', mouth: 'line' } }), lieOn(h, near));
    case 'wakeConfused': return A(name, L, (t) => ({ p: LIE, f: { eyes: (t % 4) < 1 ? 'wide' : 'closed', mouth: 'o' } }), { ...lieOn(h, near), tick: (t) => { if (((t * 60) | 0) % 240 === 0) h.emote('zzz', 1.6); } });
    case 'leaking': return A(name, L, (t) => ({ p: pose({ aR: [2.3, 2.2], aL: [1.2 + 0.4 * sin(t * 12), 1.6], lean: -0.12, head: -0.1 }), f: { eyes: 'closed', mouth: 'open' } }), { tick: (t) => h.drip(t) });
    case 'shiver': return A(name, L, (t) => ({ p: pose({ aL: [1.2, 1.9], aR: [1.1, 2.0], lean: 0.07 * sin(t * 50), crouch: 2 }), f: { mouth: 'line', eyes: 'sad' } }));
    case 'cornerSearch': return A(name, L, (t) => {
      const side = Math.floor(t / 2.2) % 2 ? 1 : -1;
      const target = side * 120;
      const d = target - h.x; h.dir = Math.sign(d) || h.dir; h.x += Math.sign(d) * Math.min(Math.abs(d), 70 / 60);
      const ph = t * 16;
      return { p: { ...WALK(ph), lL: [0.18 * sin(ph), -0.3], lR: [-0.18 * sin(ph), -0.3], aL: [0.3, 0.6], aR: [0.25, 0.6], lean: 0.12, head: 0.1 * sin(t * 6) }, f: { eyes: 'wide', mouth: 'line' } };
    });
    case 'couchScreen': return A(name, L, (t) => ({ p: { ...SIT_FLOOR(t), lean: -0.3, head: 0.2, aL: [-0.3, 0], aR: [0.8, 1.3] }, f: { eyes: 'sad', mouth: 'o' } }));
    case 'ballTalk': return A(name, L, (t) => ({ p: { ...SIT_FLOOR(t), aR: [1.1 + 0.4 * sin(t * 5), 0.8], head: 0.05 * sin(t * 3) }, f: { mouth: sin(t * 8) > 0 ? 'o' : 'smile' } }), { tick: (t) => { if (((t * 60) | 0) % 150 === 0) h.mumble(3); } });
    case 'overheated': return A(name, L, (t) => ({ p: { ...LIE, aL: [1.5 + 0.1 * sin(t * 3), 0.3] }, f: { eyes: 'closed', mouth: 'open' }, x: { fever: 1 } }), { start: () => { h.rot = -PI / 2; }, end: () => { h.rot = 0; } });
    case 'tug': return A(name, L, (t) => ({ p: pose({ lean: -0.35 + 0.12 * sin(t * 9), aL: [1.5, 0], aR: [1.45, 0], lL: [0.4, 0], lR: [-0.3, 0], crouch: 3 }), f: { mouth: 'frown' } }));
    case 'cold': return symptomAct(h, 'shiver');
    case 'hungry': return A(name, L, (t) => ({ p: pose({ aL: [0.9, 1.6], aR: [0.8, 1.7], lean: 0.2, head: 0.3 + 0.05 * sin(t * 2) }), f: { eyes: 'sad', mouth: 'o' } }), { tick: (t) => { if (((t * 60) | 0) % 200 === 0) sfx.mumble(1, 0.5); } });
    case 'bellyRub': return A(name, L, (t) => ({ p: pose({ aL: [0.9, 1.6 + 0.2 * sin(t * 3)], aR: [0.8, 1.7], lean: -0.15 }), f: { mouth: 'smile' }, x: { belly: 1 } }));
    case 'babyCry': return A(name, L, (t) => ({ p: { ...pose({ crouch: 14 }), aL: [2.6 + 0.4 * sin(t * 16), 0.3], aR: [2.6 - 0.4 * sin(t * 16), 0.3], lL: [1.5 + 0.3 * sin(t * 14), 0], lR: [1.4 - 0.3 * sin(t * 14), 0] }, f: { eyes: 'closed', mouth: 'open' } }), { tick: (t) => { if (((t * 60) | 0) % 50 === 0) h.mumble(2, 1.2); } });
    case 'babyFuss': return A(name, L, (t) => ({ p: { ...LIE, aL: [2.4 + 0.5 * sin(t * 9), 0.3], aR: [2.4 - 0.5 * sin(t * 9), 0.3], lL: [0.3 * sin(t * 8), 0], lR: [-0.3 * sin(t * 8), 0] }, f: { eyes: 'wide', mouth: 'open' } }), { ...lieOn(h, near), tick: (t) => { if (((t * 60) | 0) % 90 === 0) h.mumble(2, 1.1); } });
    case 'babyMouth': return A(name, L, (t) => ({ p: { ...BABY_SIT(t), aR: [2.4, 2.4], head: 0.1 }, f: { mouth: sin(t * 10) > 0 ? 'o' : 'line' } }));
    case 'toddlerStairs': return A(name, L, (t) => ({ p: CRAWL(t), f: { eyes: 'wide', mouth: 'smile' } }));
    case 'sayNo': return A(name, L, (t) => ({ p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], head: 0.12 * sin(t * 2) }), f: { mouth: 'frown' } }), { tick: (t) => { if (((t * 60) | 0) % 240 === 30) h.say('NO!'); } });
    case 'drawGlass': return A(name, L, (t) => ({ p: pose({ aR: [1.6 + 0.35 * sin(t * 7), 0.2 + 0.3 * cos(t * 9)], lean: 0.08, head: -0.1 }), f: { mouth: 'smile' } }), { tick: (t) => h.scribble(t) });
    case 'boredSigh': return A(name, L, (t) => ({ p: pose({ lean: 0.2 - 0.08 * sin(t * 1.2), head: (t % 6) < 2 ? -0.6 : 0.35, aL: [0.05, 0], aR: [0.05, 0] }), f: { eyes: 'sad', mouth: 'line' } }), { tick: (t) => { if (((t * 60) | 0) % 300 === 10) h.mumble(1, 0.8); } });
    case 'toothOut': return A(name, L, (t) => ({ p: pose({ aR: [2.1, 2.3], aL: [1.3, 1.0 + 0.2 * sin(t * 8)], head: 0.1 }), f: { eyes: 'wide', mouth: 'open' } }), { emote: 'exclaim' });
    case 'begDog': return A(name, L, (t) => ({ p: pose({ aL: [1.8, 1.6], aR: [1.8, 1.6], crouch: 3 + 1.5 * sin(t * 6), head: -0.5 }), f: { eyes: 'wide', mouth: 'o' } }), { tick: (t) => { if (((t * 60) | 0) % 200 === 0) h.thought('dog'); } });
    case 'blanketHead': return A(name, L, (t) => ({ p: { ...LIE, aL: [2.9, 0.2], aR: [2.9, 0.2], lL: [0.1 * sin(t * 2), 0] }, f: { eyes: 'closed', mouth: 'frown' } }), lieOn(h, near));
    case 'lockedPhone': return A(name, L, (t) => ({ p: { ...SIT_FLOOR(t), aR: [1.2, 1.7], aL: [0.9, 1.4], head: 0.4 }, f: { mouth: 'line' }, x: { phone: true } }));
    case 'armsCrossed': return A(name, L, () => ({ p: pose({ aL: [1.25, 1.9], aR: [1.1, 2.05], lean: -0.05 }), f: { mouth: 'frown' } }));
    default: return A(name, L, () => ({ p: pose(), f: { mouth: 'frown' } }));
  }
}

/** Lie on a bed or crib (near()), or on the floor if there is none. */
function lieOn(h: Human, near?: () => Item | undefined): Partial<Act> {
  return {
    start: () => {
      const b = near?.();
      h.dir = 1; h.rot = -PI / 2;
      if (b) { h.x = b.x + b.sprite.width / 2 - 5 * (b.def.id === 'crib' ? 0.3 : 1); h.yOff = -(b.def.h * (b.def.id === 'crib' ? 0.45 : 0.62)) - 3 * h.scale; }
    },
    end: () => { h.rot = 0; h.yOff = 0; },
  };
}

/** Using an item that satisfies a need. */
export function useAct(h: Human, item: Item, done: () => void): Act {
  const free = () => { item.inUse = false; done(); };
  const claim = () => { item.inUse = true; };
  const d = item.def;
  switch (d.use) {
    case 'sit': case 'rock':
      return A('sit', 6, (t) => ({ p: pose({ crouch: 8.5, lL: [1.5, -1.5 + 0.2 * Math.max(0, sin(t * 3))], lR: [1.4, -1.42], aL: [0.5, 0.7], aR: [0.35, 0.7], lean: d.use === 'rock' ? -0.1 + 0.12 * sin(t * 2) : -0.05 }), f: { mouth: 'smile', eyes: d.use === 'rock' ? 'closed' : 'open' } }), {
        start: () => { claim(); h.x = item.x; h.yOff = -(d.h * (d.seat ?? 0.4) - 9.5) * 1; h.dir = Math.random() < 0.5 ? 1 : -1; },
        end: () => { h.yOff = 0; free(); },
      });
    case 'lie': {
      let z = 0;
      return A('sleep', 9, () => ({ p: LIE, f: { eyes: 'closed', mouth: 'o' }, x: { blanketCape: false } }), {
        start: () => { claim(); h.dir = 1; h.rot = -PI / 2; h.x = item.x + item.sprite.width / 2 - 6; h.yOff = -(d.h * (d.seat ?? 0.6)) - 3; },
        tick: (t) => { if (t > z) { z = t + 2.4; h.emote('zzz', 1.8); } },
        end: () => { h.rot = 0; h.yOff = 0; free(); },
      });
    }
    case 'dine': {
      // sit on the chair beside the table (or stand at its edge), reach for the plate, eat
      const t = h.tank;
      const chair = t?.items.find((i) => i.def.id === 'chair' && !i.inUse && i.floor === item.floor && Math.abs(i.x - item.x) < 60);
      let bite = 0;
      return A('dine', 6, (k) => {
        const c = k % 1.3;
        const reach = c < 0.45, toMouth = c >= 0.45 && c < 0.75;
        const arm: [number, number] = reach ? [1.45, 0.25] : toMouth ? [2.15, 2.45] : [1.0, 1.6];
        const base = chair ? pose({ crouch: 8.5, lL: [1.5, -1.5], lR: [1.4, -1.42], aL: [0.9, 1.2] }) : pose({ aL: [0.5, 0.6] });
        return { p: { ...base, aR: arm, lean: reach ? 0.18 : 0.02, head: reach ? 0.25 : 0 }, f: { mouth: c >= 0.75 ? (Math.sin(k * 18) > 0 ? 'o' : 'line') : 'line', eyes: 'open' } };
      }, {
        start: () => {
          claim();
          if (chair) { chair.inUse = true; h.x = chair.x; h.yOff = -(chair.def.h * (chair.def.seat ?? 0.4) - 9.5); }
          else if (t) h.x = item.x - t.halfW(item) - 5;
          h.dir = Math.sign(item.x - h.x) || 1;
        },
        tick: (k) => { if (k > bite && k % 1.3 > 0.75) { bite = k + 1.2; sfx.nom(); t?.fx.crumbs(h.x + h.dir * 6, h.y + h.yOff - 36, 0xf4aa41); } },
        end: () => { if (chair) chair.inUse = false; h.yOff = 0; free(); },
      });
    }
    case 'eat': {
      let bite = 0;
      return A('eat', 3.6, (t) => ({ p: pose({ aR: [2.0 + 0.35 * sin(t * 8), 2.3], lean: 0.05 }), f: { mouth: sin(t * 8) > 0 ? 'o' : 'line' } }), {
        start: claim,
        tick: (t) => {
          // the food is in his hand, near his mouth, and gets smaller with each bite
          const p = h.handPos();
          item.x = p.x + h.dir * 2; item.y = p.y + item.def.h * 0.5; item.grounded = true;
          item.eaten = Math.min(1, t / 3.6);
          if (t > bite) { bite = t + 0.6; sfx.nom(); h.tank?.fx.crumbs(h.x + h.dir * 5, h.y - 38 * h.scale, 0xf4aa41); }
        },
        end: () => { free(); if (item.eaten >= 1) { h.tank?.removeItem(item, false); h.emote('heart'); } },
      });
    }
    case 'cook': return A('cook', 2.5, (t) => ({ p: pose({ aR: [1.5, 0.6 + 0.4 * sin(t * 10)], aL: [1.3, 0.8], lean: 0.08 }), f: { mouth: 'smile' } }), { start: claim, end: free, emote: 'sparkle' });
    case 'wash': return A('wash', 4, (t) => ({ p: pose({ aL: [2.8, 1.2 + 0.4 * sin(t * 9)], aR: [2.7, 1.2 - 0.4 * sin(t * 9)], head: -0.3 }), f: { eyes: 'closed', mouth: 'smile' } }), { start: () => { claim(); h.x = item.x; }, tick: (t) => h.showerDrops(t, item), end: free, emote: 'note' });
    case 'toilet': return A('toilet', 3.5, () => ({ p: pose({ crouch: 8.5, lL: [1.5, -1.5], lR: [1.4, -1.42], aL: [0.6, 1.2], aR: [0.5, 1.3], lean: 0.1 }), f: { mouth: 'line' } }), {
      start: () => { claim(); h.x = item.x; h.yOff = -(item.def.h * 0.45 - 9.5); h.tank?.lockDoor('bathroom', true); },
      end: () => { h.yOff = 0; h.tank?.lockDoor('bathroom', false); free(); sfx.whoosh(); },
    });
    case 'run': {
      let ph = 0;
      return A('run', 5, () => ({ p: RUN(ph), f: { mouth: 'o' } }), { start: () => { claim(); h.x = item.x - 4; h.yOff = -6; }, tick: (_t, dt) => { ph += dt * 14; }, end: () => { h.yOff = 0; free(); }, emote: 'sweat' });
    }
    case 'watch': return A('watch', 6, (t) => ({ p: { ...SIT_FLOOR(t), head: -0.1 }, f: { eyes: 'wide' } }), { start: claim, end: free });
    case 'hug': return A('hug', 3, (t) => ({ p: pose({ aL: [1.45, 0.9], aR: [1.3, 0.9], lean: 0.18 + 0.04 * sin(t * 4) }), f: { eyes: 'closed', mouth: 'smile' } }), { start: claim, end: free, emote: 'heart' });
    case 'sniff': return A('sniff', 2.2, () => ({ p: pose({ lean: 0.35, head: 0.2 }), f: { eyes: 'closed', mouth: 'smile' } }), { start: claim, end: free, emote: 'sparkle' });
    case 'kick': {
      let kicked = false;
      return A('kick', 0.9, (t) => ({ p: pose({ lR: t < 0.25 ? [-0.6, -0.6] : t < 0.5 ? [1.3, 0] : [0, 0], aL: [0.6, 0.2], aR: [-0.5, 0.2] }), f: { mouth: 'smile' } }), {
        start: claim, end: free,
        tick: (t) => { if (t > 0.3 && !kicked) { kicked = true; item.vx = h.dir * 240; item.vy = -170; item.grounded = false; sfx.kick(); } },
      });
    }
    case 'play': return A('play', 4, (t) => ({ p: { ...SIT_FLOOR(t), aR: [1.2, 0.8 + 0.3 * sin(t * 14)], aL: [1.5, 0.5] }, f: { mouth: 'smile' } }), { start: claim, end: free, emote: 'note' });
    case 'read': return A('read', 4, () => ({ p: { ...SIT_FLOOR(), aL: [1.2, 1.2], aR: [1.1, 1.3], head: 0.4 }, f: { mouth: 'line' } }), { start: claim, end: free });
    case 'draw': return A('draw', 4, (t) => ({ p: pose({ aR: [1.5 + 0.2 * sin(t * 9), 0.6 + 0.2 * cos(t * 11)], lean: 0.1, head: 0.2 }), f: { mouth: 'smile' } }), { start: claim, end: free, emote: 'sparkle' });
    default: return A('look', 1.5, () => ({ p: pose({ lean: 0.1, head: 0.2 }) }), { start: claim, end: free });
  }
}
