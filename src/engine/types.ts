import type { Sprite } from 'pixi.js';
import type { ItemDef } from '../data/items';

export interface Item {
  uid: number;
  def: ItemDef;
  sprite: Sprite;
  x: number; y: number; floor: number; vx: number; vy: number; // tank-local; y = bottom of the item
  rot: number;
  squash: number; squashV: number;
  grounded: boolean;
  onTop?: boolean; // resting on a table rather than the floor
  carried: boolean;
  inUse: boolean;
  removed: boolean;
  eaten: number; // 0..1, food shrinks as it is eaten
  labelled: boolean;
  on: number; // control value: lights/fan/sun strength etc.
  temp: boolean; // a gag prop: not saved, removed after the gag
  scale: number; // extra scale for gags
}
