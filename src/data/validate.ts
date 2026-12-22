import { ITEMS, spriteOf } from './items';
import { CHAPTERS } from './chapters';
import { NEW_PROBLEMS } from './generations';
import { NEIGHBOURS } from './chapters1';
import sprites from './sprites.json';

/** Checks that every id the data refers to exists. Returns a list of problems (empty = fine). */
export function validateData(knownActs: (name: string) => boolean): string[] {
  const out: string[] = [];
  const sp = sprites as Record<string, string>;
  for (const d of Object.values(ITEMS)) if (!sp[spriteOf(d)]) out.push(`item ${d.id}: sprite ${spriteOf(d)} missing`);
  for (const c of [...CHAPTERS, ...NEW_PROBLEMS]) {
    for (const id of [...c.tray, ...c.need, ...Object.keys(c.wrong)]) if (id !== 'two' && !ITEMS[id]) out.push(`chapter ${c.id}: item ${id} missing`);
    if (!sp[c.icon]) out.push(`chapter ${c.id}: icon ${c.icon} missing`);
    for (const [id, w] of Object.entries(c.wrong)) {
      if (!c.tray.includes(id)) out.push(`chapter ${c.id}: wrong item ${id} not in tray`);
      for (const step of w.gag) if ('act' in step && !knownActs(step.act)) out.push(`chapter ${c.id}: gag act ${step.act} unknown`);
    }
    for (const n of c.need) if (n !== 'two' && !c.tray.includes(n)) out.push(`chapter ${c.id}: solution ${n} not in tray`);
  }
  for (const n of NEIGHBOURS) for (const id of [...n.tray, n.need]) if (!ITEMS[id]) out.push(`neighbour ${n.name}: item ${id} missing`);
  return out;
}
