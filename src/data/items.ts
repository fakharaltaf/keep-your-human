import type { Need, RoomId } from '../engine/state';

export type Use = 'dine' | 'sit' | 'lie' | 'eat' | 'kick' | 'watch' | 'hug' | 'sniff' | 'cook' | 'wash' | 'toilet' | 'run' | 'dress' | 'play' | 'read' | 'draw' | 'rock';
export type Mount = 'floor' | 'ceiling' | 'wall';
export type Control = 'sun' | 'fan' | 'lights' | 'power' | 'closet' | 'door';

export interface ItemDef {
  id: string;
  label: string; // word that pops up when it lands
  sprite?: string; // defaults to id; file = public/sprites/<sprite>.svg
  h: number; // height in world units (an adult human is 47)
  mount?: Mount;
  wallY?: number; // height above the floor for wall items
  use?: Use;
  seat?: number;
  roll?: boolean;
  satisfies?: Partial<Record<Need, number>>; // how much one use restores
  control?: Control;
  spot?: { floor: number; x: number }; // where it goes when it becomes part of the house
  builds?: RoomId[]; // placing it builds these rooms
  action?: boolean; // a tray card that does something instead of placing an item
  small?: boolean; // fits through a toilet-roll tube: a choking risk for babies
  tint?: number;
  top?: number; // small things can rest on it, this fraction of h above its base
}

const I = (d: ItemDef) => d;
export const ITEMS: Record<string, ItemDef> = Object.fromEntries([
  // ---- phase 1 toys ----
  I({ id: 'chair', label: 'chair', h: 34, use: 'sit', seat: 0.42 }),
  I({ id: 'bed', label: 'bed', h: 26, use: 'lie', seat: 0.62, satisfies: { sleep: 100 }, spot: { floor: 0, x: 112 } }),
  I({ id: 'pizza', label: 'pizza', h: 16, use: 'eat', satisfies: { food: 60 } }),
  I({ id: 'ball', label: 'ball', h: 13, use: 'kick', roll: true, satisfies: { fitness: 10 } }),
  I({ id: 'couch', label: 'couch', h: 32, use: 'sit', seat: 0.4 }),
  I({ id: 'tv', label: 'screen', h: 26, use: 'watch' }),
  I({ id: 'teddy', label: 'teddy', h: 20, use: 'hug' }),
  I({ id: 'plant', label: 'plant', h: 30, use: 'sniff' }),
  // ---- chapter 1 ----
  I({ id: 'kibble', label: 'kibble', h: 12 }),
  I({ id: 'water', label: 'water', h: 10 }),
  I({ id: 'morekibble', label: 'more kibble', sprite: 'kibble', h: 12 }),
  I({ id: 'hay', label: 'hay', h: 22 }),
  I({ id: 'fishflakes', label: 'fish flakes', h: 14 }),
  I({ id: 'pizzabox', label: 'pizza box', h: 6 }),
  // ---- chapter 2 ----
  I({ id: 'stove', label: 'stove', h: 38, top: 0.97, use: 'cook', builds: ['kitchen'], spot: { floor: 0, x: -128 } }),
  I({ id: 'table', label: 'table', h: 22, top: 0.9, use: 'dine', spot: { floor: 0, x: -70 }, satisfies: { food: 70 } }),
  I({ id: 'plate', label: 'balanced plate', h: 8, spot: { floor: 0, x: -70 } }),
  I({ id: 'cookie', label: 'cookie', h: 10 }),
  // ---- chapter 3 ----
  I({ id: 'walls', label: 'walls', sprite: 'brick', h: 16, builds: ['bedroom'] }),
  I({ id: 'door', label: 'door', h: 30 }),
  I({ id: 'sunglasses', label: 'sunglasses', h: 7 }),
  I({ id: 'window', label: 'bigger window', h: 30 }),
  I({ id: 'sign', label: 'DO NOT LOOK sign', sprite: 'placard', h: 28 }),
  // ---- chapter 4 ----
  I({ id: 'clock', label: 'louder clock', h: 14 }),
  I({ id: 'floorlamp', label: 'second lamp', h: 40 }),
  I({ id: 'shake', label: 'shake to restart', sprite: 'dizzy', h: 14, action: true }),
  I({ id: 'switch', label: 'light switch', h: 14, mount: 'wall', wallY: 34, control: 'lights', spot: { floor: 0, x: 62 } }),
  I({ id: 'moon', label: 'small moon', h: 14, mount: 'ceiling', spot: { floor: 0, x: 128 } }),
  // ---- chapter 5-6 ----
  I({ id: 'sun', label: 'artificial sun', h: 20, mount: 'ceiling', control: 'sun', spot: { floor: 0, x: 0 } }),
  I({ id: 'towel', label: 'towel', h: 28 }),
  I({ id: 'tape', label: 'tape', h: 12 }),
  I({ id: 'bucket', label: 'bucket', h: 14 }),
  I({ id: 'fan', label: 'fan', h: 28, control: 'fan', spot: { floor: 0, x: 70 } }),
  // ---- chapter 7 ----
  I({ id: 'dogcoat', label: 'dog coat', h: 14 }),
  I({ id: 'glue', label: 'glue and fluff', h: 14 }),
  I({ id: 'sunlap', label: 'sun on lap', sprite: 'sun', h: 16, action: true }),
  I({ id: 'closet', label: 'closet of clothes', h: 46, control: 'closet', builds: ['upstairs', 'closet'], spot: { floor: 1, x: 0 } }),
  I({ id: 'blanket', label: 'thick blanket', h: 12, spot: { floor: 0, x: 112 } }),
  // ---- chapter 8 ----
  I({ id: 'litterbox', label: 'litter box', h: 12 }),
  I({ id: 'newspaper', label: 'newspaper', h: 12 }),
  I({ id: 'tree', label: 'potted tree', h: 40 }),
  I({ id: 'toilet', label: 'toilet', h: 26, use: 'toilet', builds: ['bathroom'], spot: { floor: 1, x: -128 }, satisfies: { hygiene: 30 } }),
  I({ id: 'shower', label: 'shower', h: 16, mount: 'wall', wallY: 48, use: 'wash', spot: { floor: 1, x: -88 }, satisfies: { hygiene: 80 } }),
  I({ id: 'lock', label: 'door that locks', h: 14 }),
  // ---- chapter 9 ----
  I({ id: 'wheel', label: 'hamster wheel', h: 40 }),
  I({ id: 'treadmill', label: 'treadmill', h: 30, use: 'run', builds: ['living'], spot: { floor: 0, x: 22 }, satisfies: { fitness: 60 } }),
  // ---- chapter 10 ----
  I({ id: 'ballface', label: 'ball with a face', h: 13 }),
  I({ id: 'mirror', label: 'mirror', h: 30 }),
  I({ id: 'ball2', label: 'second ball', sprite: 'ballface', h: 13 }),
  I({ id: 'cutout', label: 'alien cutout', h: 46 }),
  I({ id: 'friend', label: 'friend', sprite: 'person', h: 30 }),
  // ---- chapter 11 ----
  I({ id: 'freezer', label: 'freezer', h: 28 }),
  I({ id: 'pill', label: 'medicine', h: 9 }),
  I({ id: 'soup', label: 'soup', h: 12 }),
  I({ id: 'rest', label: 'bed rest', sprite: 'zzz', h: 14, action: true }),
  // ---- chapter 12 ----
  I({ id: 'remote', label: 'remote', h: 12 }),
  I({ id: 'remote2', label: 'second remote', sprite: 'remote', h: 12 }),
  I({ id: 'whistle', label: 'referee whistle', h: 10 }),
  I({ id: 'scissors', label: 'cut it in half', h: 14, action: true }),
  I({ id: 'tank', label: 'second tank', h: 26, action: true }),
  // ---- part 2 ----
  I({ id: 'scan', label: 'scanner', sprite: 'magnifier', h: 14, action: true }),
  I({ id: 'nopizza', label: 'remove all pizza', sprite: 'nosign', h: 14, action: true }),
  I({ id: 'bigshirt', label: 'bigger shirt', sprite: 'tshirt', h: 14 }),
  I({ id: 'milk', label: 'bottle of milk', h: 12 }),
  I({ id: 'knob', label: 'volume knob', h: 14 }),
  I({ id: 'earplugs', label: 'ear plugs (alien size)', h: 14 }),
  I({ id: 'crib', label: 'crib', h: 30, builds: ['nursery'], spot: { floor: 1, x: 108 } }),
  I({ id: 'pillow', label: 'pillow', h: 9 }),
  I({ id: 'front', label: 'lay on front', sprite: 'question', h: 14, action: true }),
  I({ id: 'emptycrib', label: 'take everything out', sprite: 'sparkle', h: 14, action: true }),
  I({ id: 'highshelf', label: 'high shelf', sprite: 'shelf', h: 10, action: true }),
  I({ id: 'gate', label: 'gate', h: 22 }),
  I({ id: 'nosign', label: 'NO STAIRS sign', h: 18 }),
  I({ id: 'slide', label: 'slide', h: 28 }),
  I({ id: 'carry', label: 'move him back', sprite: 'exclaim', h: 14, action: true }),
  I({ id: 'duck', label: 'rubber duck', h: 14 }),
  I({ id: 'bluebook', label: 'picture book', h: 12 }),
  I({ id: 'block', label: 'toy block', h: 12 }),
  I({ id: 'banana', label: 'banana', h: 12 }),
  I({ id: 'apple', label: 'apple', h: 10 }),
  I({ id: 'wipe', label: 'wipe the glass', sprite: 'sponge', h: 14, action: true }),
  I({ id: 'nocrayons', label: 'take the crayons', sprite: 'crayon', h: 14, action: true }),
  I({ id: 'easel', label: 'small table and paper', h: 30, use: 'draw' }),
  I({ id: 'socks', label: 'finger puppet', h: 14 }),
  I({ id: 'drum', label: 'louder toy', h: 14 }),
  I({ id: 'dance', label: 'alien dance', sprite: 'note', h: 14, action: true }),
  I({ id: 'bus', label: 'little yellow bus', h: 22 }),
  I({ id: 'helmet', label: 'tiny helmet', h: 10 }),
  I({ id: 'shopbag', label: 'return to the pet store', h: 14, action: true }),
  I({ id: 'nothing', label: 'do nothing to the teeth', sprite: 'toothreal', h: 14, action: true }),
  I({ id: 'rock', label: 'rock', h: 10 }),
  I({ id: 'hologram', label: 'hologram dog', sprite: 'dog', h: 20, tint: 0x92d3f5 }),
  I({ id: 'wheel2', label: 'second hamster wheel', sprite: 'wheel', h: 40 }),
  I({ id: 'dog', label: 'dog', h: 20 }),
  I({ id: 'strongsun', label: 'stronger sun', sprite: 'sun', h: 16, action: true }),
  I({ id: 'loudclock', label: 'louder clock', sprite: 'clock', h: 14 }),
  I({ id: 'liftblanket', label: 'lift the blanket', sprite: 'blanket', h: 12, action: true }),
  I({ id: 'suntimer', label: 'sun timer', sprite: 'clock', h: 14, action: true }),
  I({ id: 'removedoor', label: 'remove the door', sprite: 'door', h: 20, action: true }),
  I({ id: 'stare', label: 'zoom in and stare', sprite: 'magnifier', h: 14, action: true }),
  I({ id: 'pizza5', label: 'pizza through the wall', sprite: 'pizza', h: 14 }),
  I({ id: 'knock', label: 'knock once', sprite: 'door', h: 20, action: true }),
  I({ id: 'foodplate', label: 'plate of food', sprite: 'plate', h: 8 }),
  I({ id: 'cone', label: 'cone', h: 16 }),
  I({ id: 'bigroom', label: 'bigger bedroom', sprite: 'house', h: 20, action: true }),
  I({ id: 'photo', label: 'family photo', h: 14 }),
  I({ id: 'longbus', label: 'longer bus ride', sprite: 'bus', h: 20, action: true }),
  I({ id: 'emptytank', label: 'empty tank', sprite: 'tank', h: 26, action: true }),
  I({ id: 'box', label: 'cardboard box', h: 16 }),
  I({ id: 'powerbox', label: 'power box', h: 24, control: 'power', spot: { floor: 0, x: -60 } }),
  I({ id: 'rockingchair', label: 'rocking chair', h: 34, use: 'rock', seat: 0.4 }),
  I({ id: 'nOla', label: 'Ola', sprite: 'person', h: 30, action: true }),
  I({ id: 'nBix', label: 'Bix', sprite: 'person', h: 30, action: true }),
  I({ id: 'nJuno', label: 'Juno', sprite: 'person', h: 30, action: true }),
  I({ id: 'suitcase', label: 'suitcase', h: 12 }),
  I({ id: 'tshirt', label: 'different shirt', h: 12 }),
  I({ id: 'telescope2', label: 'telescope', sprite: 'telescope', h: 24 }),
  // small things for the toilet-roll test (chapter 18)
  I({ id: 'coin', label: 'coin', h: 7, small: true }),
  I({ id: 'key', label: 'key', h: 9, small: true }),
  I({ id: 'die', label: 'die', h: 7, small: true }),
  I({ id: 'battery', label: 'battery', h: 9, small: true }),
  I({ id: 'marble', label: 'marble', h: 6, small: true }),
  I({ id: 'button', label: 'button', h: 6, small: true }),
  I({ id: 'crayon', label: 'crayon', h: 10, small: true }),
  // endless shop furniture
  I({ id: 'guitar', label: 'guitar', h: 26, use: 'play' }),
  I({ id: 'book', label: 'book', h: 10, use: 'read' }),
  I({ id: 'telescope', label: 'telescope', h: 24, use: 'watch' }),
  I({ id: 'speaker', label: 'speaker', h: 20 }),
  I({ id: 'tulip', label: 'tulip', h: 16, use: 'sniff' }),
  I({ id: 'headphones', label: 'headphones', h: 10 }),
].map((d) => [d.id, d]));

// The phase-1 toy box, still available whenever no problem is active.
export const TOYBOX = ['chair', 'ball', 'couch', 'tv', 'teddy', 'plant'];

export const EMOTES = ['heart', 'anger', 'zzz', 'dizzy', 'sweat', 'note', 'question', 'exclaim', 'sparkle', 'thought'] as const;
export type Emote = (typeof EMOTES)[number];

export const spriteOf = (d: ItemDef) => d.sprite ?? d.id;
