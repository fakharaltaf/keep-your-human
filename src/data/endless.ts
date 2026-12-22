import type { Need } from '../engine/state';

/** Endless mode: each new human gets two random traits. */
export interface Trait { id: string; label: string; drain?: Partial<Record<Need, number>>; warmth?: number; note: string }
export const TRAITS: Record<string, Trait> = {
  nightOwl: { id: 'nightOwl', label: 'night owl', drain: { sleep: 0.6 }, note: 'Awake when the lights go out. Asleep when you want to play.' },
  alwaysCold: { id: 'alwaysCold', label: 'always cold', warmth: -14, note: 'Needs clothes, a blanket, or a stronger sun.' },
  lovesCompany: { id: 'lovesCompany', label: 'loves company', drain: { company: 1.9 }, note: 'Lonely fast. Put a friend nearby.' },
  hatesNoise: { id: 'hatesNoise', label: 'hates noise', drain: { privacy: 1.6, sleep: 1.2 }, note: 'Wants doors, walls, quiet.' },
  messyCook: { id: 'messyCook', label: 'messy cook', drain: { hygiene: 1.5 }, note: 'Cooks often. Washes rarely.' },
  bigEater: { id: 'bigEater', label: 'big eater', drain: { food: 1.6 }, note: 'Always near the stove.' },
  sporty: { id: 'sporty', label: 'sporty', drain: { fitness: 1.8 }, note: 'Restless without a treadmill.' },
  sleepyhead: { id: 'sleepyhead', label: 'sleepyhead', drain: { sleep: 1.5 }, note: 'Naps between naps.' },
  slow: { id: 'slow', label: 'slow walker', note: 'Takes the scenic route. Every route.' },
  warmBlooded: { id: 'warmBlooded', label: 'runs hot', warmth: 12, note: 'Leaks easily. Keep a fan close.' },
};
export const TRAIT_IDS = Object.keys(TRAITS).filter((t) => t !== 'slow');

/** Random events every 2 to 3 days. */
export interface EventDef { id: string; title: string; line: string; fix?: string; days: number }
export const EVENTS: EventDef[] = [
  { id: 'powerCut', title: 'Power cut', line: 'The lights are out. The humans are bumping into furniture on purpose, probably.', days: 1 },
  { id: 'heatWave', title: 'Heat wave', line: 'Heat wave. Expect leaking. A fan helps. So does a weaker sun.', fix: 'fan', days: 1 },
  { id: 'coldBug', title: 'Cold bug', line: 'One human is making small explosive noises. Medicine and soup are advised.', fix: 'pill', days: 2 },
  { id: 'birthday', title: 'Birthday', line: 'A human is one year older. They want a cake. Nobody knows why fire goes on it.', fix: 'cake', days: 1 },
  { id: 'noisy', title: 'Noisy neighbours', line: 'The tank next door is very loud. Your humans are not sleeping. Doors help.', days: 1 },
  { id: 'snack', title: 'Dropped snack', line: 'You dropped a snack in the tank. It is the size of a car. They are delighted.', days: 1 },
];

/** Things to buy with Stars. */
export interface ShopEntry { id: string; label: string; price: number; kind: 'item' | 'theme' | 'outfit' | 'tank'; sprite: string }
export const SHOP: ShopEntry[] = [
  { id: 'guitar', label: 'Guitar', price: 15, kind: 'item', sprite: 'guitar' },
  { id: 'book', label: 'Book', price: 8, kind: 'item', sprite: 'book' },
  { id: 'telescope', label: 'Telescope', price: 25, kind: 'item', sprite: 'telescope' },
  { id: 'speaker', label: 'Speaker', price: 18, kind: 'item', sprite: 'speaker' },
  { id: 'tulip', label: 'Tulip', price: 5, kind: 'item', sprite: 'tulip' },
  { id: 'rockingchair', label: 'Rocking chair', price: 20, kind: 'item', sprite: 'rockingchair' },
  { id: 'couch', label: 'Couch', price: 12, kind: 'item', sprite: 'couch' },
  { id: 'theme1', label: 'Wallpaper: Lime & Plum', price: 30, kind: 'theme', sprite: 'palette' },
  { id: 'theme2', label: 'Wallpaper: Sky & Sun', price: 30, kind: 'theme', sprite: 'palette' },
  { id: 'warm', label: 'Thick jumper', price: 10, kind: 'outfit', sprite: 'coat' },
  { id: 'newtank', label: 'New tank + human', price: 60, kind: 'tank', sprite: 'tank' },
];

/** Ten small objects the humans leave pointed at you. Collect all for a secret scene. */
export const COLLECTIBLES = [
  { id: 'telescopeemoji', label: 'A tiny telescope, aimed at your eye' },
  { id: 'letter', label: 'A letter: "WE SEE YOU"' },
  { id: 'plane', label: 'A paper plane, thrown at the glass' },
  { id: 'satellite', label: 'A dish, listening to you breathe' },
  { id: 'magnifier', label: 'A magnifying glass, the wrong way round' },
  { id: 'scroll', label: 'A map of your bedroom. Quite accurate.' },
  { id: 'star', label: 'A star chart with your window on it' },
  { id: 'trophy', label: 'A trophy: "BEST GIANT"' },
  { id: 'palette', label: 'A portrait of you. Mostly hand.' },
  { id: 'gift', label: 'A gift. Inside: a smaller gift.' },
];

export const HUMAN_NAMES = ['Pim', 'Dot', 'Rolo', 'Fen', 'Juno', 'Bix', 'Ola', 'Tam', 'Wren', 'Kit', 'Nim', 'Sol', 'Ivo', 'Lu', 'Mags', 'Ozzy', 'Pip', 'Remy', 'Suki', 'Tova'];
