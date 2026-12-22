import type { Need } from '../engine/state';
import { PART1 } from './chapters1';
import { PART2 } from './chapters2';

/** Item motions a gag can use (see engine/gags.ts). */
export type Motion = 'onHead' | 'bounce' | 'spinAway' | 'tower' | 'grow' | 'shrink' | 'shake' | 'float' | 'roll' | 'snow' | 'hold' | 'topple' | 'pile' | 'parentTake' | 'handTake' | 'flash' | 'sitOn' | 'hideBehind' | 'throwOut' | 'chew' | 'stay';
export type GagStep =
  | { m: Motion; n?: number }
  | { act: string; who?: 'subject' | 'other' | 'all' }
  | { extra: 'glasses' | 'bucket' | 'fluff' | 'tape' | 'dogcoat' | 'icicle' | 'phone'; secs?: number }
  | { say: string }
  | { sfx: string }
  | { fx: 'snow' | 'smoke' | 'notes' | 'sparkle' | 'splash' | 'zzz' | 'drips' | 'hearts' | 'anger' }
  | { special: string }
  | { wait: number }
  | { trust: number }
  | { indep: number };

export interface WrongDef { line: string; gag: GagStep[]; label?: string; sprite?: string; help?: boolean }

export interface ChapterDef {
  id: number; title: string; icon: string; part: 1 | 2;
  who: 'main' | 'friend' | 'child' | 'pair' | 'neighbours';
  age?: number;
  intro: string[];
  symptom: string;
  clues: string[];
  tray: string[];
  wrong: Record<string, WrongDef>;
  need: string[];
  right?: Record<string, string>;
  fact: string;
  side: string[];
  next: 'week' | 'now';
  introduce?: Need[];
  unlock?: string[];
  kind: string; // problem kind, used by later generations
  hint?: string; // a plain nudge for stuck players
}

const HINTS: Record<number, string> = {
  1: "Warm, cooked, triangular. The pet store said so.",
  2: "He needs real cooking: something to cook on, something to eat at, and a plate.",
  3: "He wants a room of his own: walls, a door, and a bed inside.",
  4: "Bright ceiling lights all night. Find a way to switch them off, then a little night light.",
  5: "His mornings need a sunrise. Hang something bright.",
  6: "Too much sun. Add a breeze, and tap the sun to turn it down.",
  7: "Clothes and bedding. Somewhere to keep clothes, and something thick for the bed.",
  8: "He needs a proper bathroom, with a door he can lock.",
  9: "He needs exercise he can do indoors. Not the wheel.",
  10: "He needs another human. A real one.",
  11: "Sick humans need medicine, soup and bed rest.",
  12: "They need to live apart. Give one of them a home next door.",
  15: "Look inside, don't guess. The Scanner shows what's in there.",
  16: "Newborns drink milk. Nothing else yet.",
  17: "Sometimes the answer is less, not more. Take things out of the crib.",
  18: "Anything small enough to swallow should go up high.",
  19: "Stairs have two ends. Block both.",
  20: "He wants to choose. Offer two good things at the same time.",
  21: "Give him something that's allowed to be drawn on.",
  22: "He needs children his own age. Send him to them.",
  23: "Teeth falling out is normal. Do nothing, then check with the Scanner.",
  24: "He wants a real pet. A furry one.",
  25: "Don't wake him earlier. Make the sun come on later.",
  26: "Knock, leave food by the door, then look away for a while.",
  28: "He needs his own place, and a box to pack.",
};
export const CHAPTERS: ChapterDef[] = [...PART1, ...PART2].map((c) => ({ ...c, hint: c.hint ?? HINTS[c.id] }));
export const chapter = (id: number) => CHAPTERS.find((c) => c.id === id);
