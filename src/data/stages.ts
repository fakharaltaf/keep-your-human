import type { Need, StageId } from '../engine/state';
import type { Outfit } from '../art/humanArt';

/** Life stages: body, movement, voice and needs. Age moves on when a chapter is solved, not in real time. */
export interface Stage {
  id: StageId; label: string; minAge: number;
  scale: number; head: number; walk: number; pitch: number;
  crawl?: boolean; waddle?: boolean; slouch?: boolean;
  outfit: Outfit;
  idles: string[];
  drain: Partial<Record<Need, number>>; // multipliers on the adult drain
}

export const STAGES: Stage[] = [
  { id: 'baby', label: 'Baby', minAge: 0, scale: 0.5, head: 1.6, walk: 10, pitch: 2.2, crawl: true, outfit: 'sleepsuit', idles: ['babble', 'wiggle', 'grab', 'roll'], drain: { food: 3, sleep: 1.5, company: 1.5 } },
  { id: 'toddler', label: 'Toddler', minAge: 1, scale: 0.55, head: 1.38, walk: 24, pitch: 1.85, waddle: true, outfit: 'overalls', idles: ['clap', 'spin', 'plop', 'point', 'babble'], drain: { company: 1.6, fitness: 0.5 } },
  { id: 'kid', label: 'Kid', minAge: 5, scale: 0.72, head: 1.16, walk: 48, pitch: 1.45, outfit: 'shorts', idles: ['jacks', 'dance', 'skip', 'cartwheel', 'lookAround'], drain: { company: 1.4, fitness: 1.5 } },
  { id: 'teen', label: 'Teen', minAge: 13, scale: 0.94, head: 1.02, walk: 40, pitch: 0.95, slouch: true, outfit: 'hoodie', idles: ['phone', 'sigh', 'slouchLean', 'headphones', 'shrug'], drain: { sleep: 1.3, privacy: 1.5 } },
  { id: 'adult', label: 'Adult', minAge: 18, scale: 1, head: 1, walk: 46, pitch: 1, outfit: 'basic', idles: [], drain: {} },
  { id: 'elder', label: 'Grandparent', minAge: 60, scale: 0.96, head: 1, walk: 20, pitch: 0.8, outfit: 'cardigan', idles: ['rock', 'stretch', 'wave'], drain: { fitness: 0.5 } },
];

export const stageFor = (age: number, elder = false): Stage => (elder ? STAGES[5] : [...STAGES].slice(0, 5).reverse().find((s) => age >= s.minAge) ?? STAGES[0]);
export const stageById = (id: StageId) => STAGES.find((s) => s.id === id) ?? STAGES[4];
