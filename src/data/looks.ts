import { C } from '../art/palette';
import type { LookSave } from '../engine/state';

export const SKINS = [0xfadcbc, 0xdebb90, 0xc19a65, 0xa57939, 0x6a462f];
export const HAIRS = [C.brown, C.ink, C.mustard, C.orange, C.grayL, C.redL];
export const SHIRTS = [C.redL, C.blue, C.green, C.yellow, C.purple, C.orangeL, C.white];
export const PANTS = [C.blueD, C.grayD, C.brown, C.green, C.purpleD];
export const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'spiky', 'bald'];

/** The four humans for sale on the pet store shelf. */
export const STORE: LookSave[] = [
  { skin: SKINS[1], hair: C.brown, shirt: C.redL, pants: C.blueD, shoe: C.grayD, hairStyle: 'short', char: 'maleAdventurer' },
  { skin: SKINS[3], hair: C.ink, shirt: C.yellow, pants: C.grayD, shoe: C.brown, hairStyle: 'curly', char: 'malePerson' },
  { skin: SKINS[0], hair: C.orange, shirt: C.green, pants: C.brown, shoe: C.grayD, hairStyle: 'long', char: 'femaleAdventurer' },
  { skin: SKINS[4], hair: C.ink, shirt: C.blue, pants: C.purpleD, shoe: C.grayD, hairStyle: 'bun', char: 'femalePerson' },
];

export const randomLook = (rnd = Math.random): LookSave => ({
  skin: SKINS[(rnd() * SKINS.length) | 0], hair: HAIRS[(rnd() * HAIRS.length) | 0], shirt: SHIRTS[(rnd() * SHIRTS.length) | 0],
  pants: PANTS[(rnd() * PANTS.length) | 0], shoe: C.grayD, hairStyle: HAIR_STYLES[(rnd() * HAIR_STYLES.length) | 0],
  char: ['femalePerson', 'malePerson', 'femaleAdventurer', 'maleAdventurer'][(rnd() * 4) | 0],
});

export const OUTFITS = [
  { id: 'basic', label: 'Everyday', warm: false },
  { id: 'warm', label: 'Thick jumper', warm: true },
];
