// Save schema and migrations. Pure data, no DOM, so it can be tested in node.
// v1: phase-1 toy (items + human x). v2: Part 1 story. v3: adds Part 2 (growing up) and generations.

export type Need = 'food' | 'sleep' | 'warmth' | 'hygiene' | 'fitness' | 'privacy' | 'company' | 'health' | 'safety';
export const NEEDS: Need[] = ['food', 'sleep', 'warmth', 'hygiene', 'fitness', 'privacy', 'company', 'health', 'safety'];
export type RoomId = 'kitchen' | 'bedroom' | 'upstairs' | 'closet' | 'bathroom' | 'living' | 'nursery' | 'garden' | 'road';
export type StageId = 'baby' | 'toddler' | 'kid' | 'teen' | 'adult' | 'elder';
export type Phase = 'intro' | 'puzzle' | 'free';

export interface LookSave { skin: number; hair: number; shirt: number; pants: number; shoe: number; hairStyle: string; char?: string }
export interface DrawingSave { gift: string; trust: number; seed: number }
export interface HumanSave {
  id: string; name: string; look: LookSave; stage: StageId; age: number;
  needs: Record<Need, number>; tank: number; x: number; floor: number;
  traits: string[]; role: string; outfit: string; gen: number; drawing?: DrawingSave;
  pronoun?: 'he' | 'she' | 'they';
}
export interface ItemSave { id: string; x: number; floor: number; on?: number | boolean; onTop?: boolean }
export interface TankSave {
  slot: number; rooms: RoomId[]; items: ItemSave[]; theme: number;
  lights: boolean; sun: number; sunStart: number; fan: number; moon: boolean;
  gates: { top: boolean; bottom: boolean }; glassArt: number; crack: boolean; curtains: boolean; label: string;
  partial?: string[]; drawing?: DrawingSave;
}
export interface Settings { music: number; sound: number; textSize: number; reducedMotion: boolean; narration: number }

export interface SaveV2 {
  v: 2;
  started: boolean; chapter: number; phase: Phase;
  trust: number; stars: number; day: number; time: number;
  introduced: Need[];
  humans: HumanSave[]; tanks: TankSave[];
  manual: { facts: string[]; mistakes: string[] };
  scanner: boolean; part1Done: boolean; endless: boolean;
  unlocked: string[]; collectibles: string[]; owned: string[]; given: Record<string, number>;
}

export interface SaveV3 extends Omit<SaveV2, 'v'> {
  v: 3;
  independence: number;
  part2Unlocked: boolean; part2Done: boolean;
  ages: number[]; // ages the player has reached (Growing Up pages)
  power: { shift: number; on: boolean; offFound: boolean };
  generation: number; family: { name: string; gen: number; drawing?: DrawingSave; look: LookSave }[];
  solvedKinds: string[]; // problem kinds already solved (generations go faster)
  genQueue: string[]; // remaining problems in the current generation run
  stares: number; // times the alien face appeared (shapes the next generation's habits)
}
export type Save = SaveV3;

export const EMPTY_NEEDS = (): Record<Need, number> => ({ food: 80, sleep: 80, warmth: 50, hygiene: 80, fitness: 80, privacy: 80, company: 80, health: 100, safety: 100 });

export function newTank(slot: number, label = ''): TankSave {
  return { slot, rooms: [], items: [], theme: 0, lights: true, sun: 0, sunStart: 7, fan: 0, moon: false, gates: { top: false, bottom: false }, glassArt: 0, crack: false, curtains: false, label };
}

export function newSave(): Save {
  return {
    v: 3, started: false, chapter: 1, phase: 'intro', trust: 50, stars: 0, day: 1, time: 5,
    introduced: ['food'], humans: [], tanks: [newTank(0)],
    manual: { facts: [], mistakes: [] }, scanner: false, part1Done: false, endless: false,
    unlocked: [], collectibles: [], owned: [], given: {},
    independence: 0, part2Unlocked: false, part2Done: false, ages: [],
    power: { shift: 4, on: true, offFound: false }, generation: 1, family: [], solvedKinds: [], genQueue: [], stares: 0,
  };
}

const isObj = (o: unknown): o is Record<string, unknown> => typeof o === 'object' && o !== null && !Array.isArray(o);

/** Upgrade any older save to the current version. Returns null if the data is unusable. */
export function migrate(raw: unknown): Save | null {
  if (!isObj(raw) || typeof raw.v !== 'number') return null;
  let d: Record<string, unknown> = raw;
  if (d.v === 1) d = v1to2(d);
  if (d.v === 2) d = v2to3(d as unknown as SaveV2);
  if (d.v !== 3) return null;
  return sanitize(d as unknown as Save);
}

/** The phase-1 toy kept loose items in the tank. Keep them as toys; the story has not started. */
function v1to2(d: Record<string, unknown>): Record<string, unknown> {
  const s = newSave() as unknown as SaveV2 & Record<string, unknown>;
  const items = Array.isArray(d.items) ? d.items : [];
  s.tanks[0].items = items
    .filter((i): i is { id: string; x: number } => isObj(i) && typeof i.id === 'string' && typeof i.x === 'number' && Number.isFinite(i.x))
    .map((i) => ({ id: i.id, x: i.x, floor: 0 }));
  const out = { ...s, v: 2 } as Record<string, unknown>;
  for (const k of ['independence', 'part2Unlocked', 'part2Done', 'ages', 'power', 'generation', 'family', 'solvedKinds', 'genQueue']) delete out[k];
  return out;
}

/** Part 2 fields. A finished Part 1 save goes straight to chapter 15. */
function v2to3(d: SaveV2): Record<string, unknown> {
  const base = newSave();
  const s: Save = { ...base, ...d, v: 3 };
  if (d.part1Done) {
    s.part2Unlocked = true;
    if (s.chapter <= 14) { s.chapter = 15; s.phase = 'intro'; }
  }
  return s as unknown as Record<string, unknown>;
}

/** Fill gaps and clamp numbers so a hand-edited or half-written save cannot crash the game. */
function sanitize(s: Save): Save {
  const base = newSave();
  const out: Save = { ...base, ...s };
  const num = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt);
  out.trust = num(out.trust, 0, 100, 50);
  out.independence = num(out.independence, 0, 100, 0);
  out.chapter = Math.round(num(out.chapter, 1, 999, 1));
  out.day = Math.round(num(out.day, 1, 1e6, 1));
  out.time = num(out.time, 0, 90, 5);
  out.stars = Math.round(num(out.stars, 0, 1e7, 0));
  if (!['intro', 'puzzle', 'free'].includes(out.phase)) out.phase = 'intro';
  for (const k of ['introduced', 'humans', 'tanks', 'unlocked', 'collectibles', 'owned', 'ages', 'family', 'solvedKinds', 'genQueue'] as const) {
    if (!Array.isArray(out[k])) (out as unknown as Record<string, unknown>)[k] = (base as unknown as Record<string, unknown>)[k];
  }
  if (!isObj(out.manual) || !Array.isArray(out.manual.facts) || !Array.isArray(out.manual.mistakes)) out.manual = { facts: [], mistakes: [] };
  if (!isObj(out.power)) out.power = base.power;
  if (!isObj(out.given)) out.given = {};
  out.tanks = out.tanks.filter(isObj).map((t) => ({ ...newTank(num(t.slot, -20, 20, 0)), ...t, items: Array.isArray(t.items) ? t.items.filter((i) => isObj(i) && typeof i.id === 'string' && Number.isFinite(i.x)) : [] }));
  if (!out.tanks.some((t) => t.slot === 0)) out.tanks.unshift(newTank(0));
  out.humans = out.humans.filter((h) => isObj(h) && typeof h.id === 'string' && isObj(h.look)).map((h) => ({ ...h, needs: { ...EMPTY_NEEDS(), ...(isObj(h.needs) ? h.needs : {}) }, x: num(h.x, -150, 150, 0), floor: h.floor === 1 ? 1 : 0, traits: Array.isArray(h.traits) ? h.traits : [] }));
  return out;
}
