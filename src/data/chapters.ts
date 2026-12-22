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
}

export const CHAPTERS: ChapterDef[] = [...PART1, ...PART2];
export const chapter = (id: number) => CHAPTERS.find((c) => c.id === id);
