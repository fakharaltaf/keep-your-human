import { DAY, DRAIN, HEALTH, STORY_NEED_FLOOR } from '../data/config';
import { TRAITS } from '../data/endless';
import type { Human } from './human';
import type { Need } from './state';
import type { Tank } from './tank';

export interface NeedCtx { introduced: Need[]; night: boolean; story: boolean }

/** Symptom shown when a need is low and nothing in the house fixes it. */
export const NEED_SYMPTOM: Record<Need, string> = {
  food: 'hungry', sleep: 'sluggish', warmth: 'shiver', hygiene: 'sluggish', fitness: 'couchScreen',
  privacy: 'hideFace', company: 'boredSigh', health: 'overheated', safety: 'babyCry',
};

const lowFor: Record<string, number> = {};

export function warmthTarget(h: Human, t: Tank, night: boolean) {
  const sun = t.find('sun'), fan = t.find('fan');
  let target = 50 + (night ? -14 : 0) + (sun ? sun.on * 11 : 0) - (fan ? fan.on * 10 : 0);
  for (const tr of h.s.traits) target += TRAITS[tr]?.warmth ?? 0;
  const dressed = h.s.outfit === 'warm' || h.stage.id !== 'adult';
  if (dressed) target = 50 + (target - 50) * 0.35;
  if (h.actName === 'sleep' && t.find('blanket')) target = 50 + (target - 50) * 0.2;
  return target;
}

/** Hazards a baby or toddler can reach: small things on the floor, stairs without both gates. */
export function safetyOf(h: Human, t: Tank) {
  if (h.s.stage !== 'baby' && h.s.stage !== 'toddler') return 100;
  const small = t.items.filter((i) => i.def.small && i.floor === h.floor && i.grounded && !i.temp).length;
  const stairs = t.upstairs && !(t.s.gates.top && t.s.gates.bottom) && h.s.stage === 'toddler' ? 1 : 0;
  return Math.max(0, 100 - small * 15 - stairs * 35);
}

export function tickNeeds(h: Human, t: Tank, dt: number, c: NeedCtx) {
  const n = h.s.needs;
  const perSec = dt / DAY.length;
  const stage = h.stage;
  const traitMul = (k: Need) => h.s.traits.reduce((m, tr) => m * (TRAITS[tr]?.drain?.[k] ?? 1), 1);
  for (const k of Object.keys(DRAIN) as (keyof typeof DRAIN)[]) {
    if (!c.introduced.includes(k)) continue;
    if (k === 'sleep' && h.actName === 'sleep') { n.sleep = Math.min(100, n.sleep + 100 * perSec * 3); continue; }
    if (k === 'company' && t.humans.length > 1 && h.actName === 'mirrorTalk') continue;
    n[k] -= DRAIN[k] * perSec * (stage.drain[k] ?? 1) * traitMul(k);
  }
  if (c.introduced.includes('warmth')) n.warmth += (warmthTarget(h, t, c.night) - n.warmth) * Math.min(1, perSec * 6);
  n.privacy = Math.min(100, n.privacy + 15 * perSec);
  n.safety = safetyOf(h, t);
  // health only falls when something else stays low for a whole day
  const low = (Object.keys(n) as Need[]).some((k) => k !== 'health' && k !== 'warmth' && c.introduced.includes(k) && n[k] < HEALTH.lowLine);
  lowFor[h.s.id] = low ? (lowFor[h.s.id] ?? 0) + perSec : 0;
  if ((lowFor[h.s.id] ?? 0) >= 1) n.health -= HEALTH.dropPerDay * perSec;
  else n.health = Math.min(100, n.health + HEALTH.recoverPerDay * perSec);
  for (const k of Object.keys(n) as Need[]) {
    const floor = c.story && k !== 'warmth' ? STORY_NEED_FLOOR : 0;
    n[k] = Math.max(floor, Math.min(100, n[k]));
  }
}

/** The strongest unmet need, if any is in the "strong symptom" band. */
export function worstNeed(h: Human, introduced: Need[]): Need | null {
  const n = h.s.needs;
  let worst: Need | null = null;
  for (const k of introduced) {
    const v = k === 'warmth' ? 100 - Math.abs(n.warmth - 50) * 2 : n[k];
    if (v < 40 && (!worst || v < n[worst])) worst = k;
  }
  return worst;
}

export const isHappy = (h: Human, introduced: Need[]) => introduced.every((k) => (k === 'warmth' ? Math.abs(h.s.needs.warmth - 50) < 15 : h.s.needs[k] >= 70));
