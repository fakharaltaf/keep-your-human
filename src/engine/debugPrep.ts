import { ITEMS } from '../data/items';
import { chapter } from '../data/chapters';
import { STORE, randomLook } from '../data/looks';
import { stageFor } from '../data/stages';
import { EMPTY_NEEDS, newTank, type HumanSave, type ItemSave, type RoomId, type Save } from './state';

/** Build a believable save for the start of chapter n (debug menu and tests). Pure data. */
export function prepareState(s: Save, n: number): Save {
  s.started = true;
  s.chapter = n;
  s.phase = 'intro';
  const home = s.tanks.find((t) => t.slot === 0) ?? (s.tanks[0] = newTank(0));
  const human = (id: string, role: string, extra: Partial<HumanSave> = {}): HumanSave => {
    let h = s.humans.find((x) => x.id === id);
    if (!h) { h = { id, name: role === 'main' ? 'Bob' : role === 'friend' ? 'Dot' : 'Pip', look: role === 'main' ? { ...STORE[0] } : randomLook(), stage: 'adult', age: 25, needs: EMPTY_NEEDS(), tank: 0, x: -40, floor: 0, traits: [], role, outfit: 'basic', gen: 1, pronoun: role === 'friend' ? 'they' : 'he' }; s.humans.push(h); }
    h.pronoun ??= role === 'friend' ? 'they' : 'he';
    Object.assign(h, extra);
    return h;
  };
  human('h1', 'main');
  const rooms: RoomId[] = [];
  if (n > 2) rooms.push('kitchen');
  if (n > 3) rooms.push('bedroom');
  if (n > 7) rooms.push('upstairs', 'closet');
  if (n > 8) rooms.push('bathroom');
  if (n > 9) rooms.push('living');
  if (n > 17) rooms.push('nursery');
  home.rooms = rooms;
  const items: ItemSave[] = [];
  const add = (id: string, on?: number) => { const d = ITEMS[id]; items.push({ id, x: d.spot?.x ?? 0, floor: d.spot?.floor ?? 0, on }); };
  if (n > 2) { add('stove'); add('table'); items.push({ id: 'chair', x: -104, floor: 0 }); }
  if (n > 3) add('bed');
  if (n > 4) { add('switch', 1); add('moon'); }
  if (n > 5) add('sun', 1);
  if (n > 6) add('fan', 1);
  if (n > 7) { add('closet'); items.push({ id: 'blanket', x: 112, floor: 0 }); }
  if (n > 8) { add('toilet'); add('shower'); }
  if (n > 9) { add('treadmill'); items.push({ id: 'tv', x: -18, floor: 0 }); }
  if (n > 16) add('powerbox');
  if (n > 17 && n < 25) add('crib');
  if (n >= 25) items.push({ id: 'bed', x: 108, floor: 1 });
  if (n > 19) home.gates = { top: true, bottom: true };
  home.items = items;
  const intro = ['food', ...(n > 3 ? ['privacy'] : []), ...(n > 4 ? ['sleep'] : []), ...(n > 5 ? ['warmth'] : []), ...(n > 8 ? ['hygiene'] : []), ...(n > 9 ? ['fitness'] : []), ...(n > 10 ? ['company'] : []), ...(n > 11 ? ['health'] : []), ...(n > 15 ? ['safety'] : [])];
  s.introduced = intro as Save['introduced'];
  s.scanner = n > 6;
  if (n > 10) human('h2', 'friend', { tank: n >= 13 && n < 15 ? 1 : 0, x: 30 });
  if (n >= 13 && !s.tanks.some((t) => t.slot === 1)) {
    const t1 = newTank(1, 'Dot');
    t1.rooms = ['kitchen', 'bedroom', 'living', 'upstairs', 'closet', 'bathroom'];
    t1.items = ['stove', 'table', 'bed', 'treadmill', 'toilet', 'shower', 'closet'].map((id) => ({ id, x: ITEMS[id].spot?.x ?? 0, floor: ITEMS[id].spot?.floor ?? 0 }));
    s.tanks.push(t1);
  }
  if (n >= 15) { s.part1Done = true; s.endless = true; s.part2Unlocked = true; s.phase = n === 15 ? 'puzzle' : 'intro'; }
  if (n >= 16) {
    const age = chapter(Math.min(n, 28))?.age ?? 0;
    human('c1', 'child', { stage: stageFor(age).id, age, gen: 2, x: 0, look: { ...randomLook(), hairStyle: age < 1 ? 'tuft' : 'short' } });
    s.ages = [0, 1, 2, 3, 5, 6, 10, 13, 16, 17, 18].filter((a) => a <= age);
    if (!s.tanks.some((t) => t.slot === -1)) { const gt = newTank(-1, 'garden'); gt.rooms = ['garden']; s.tanks.push(gt); }
  }
  if (n >= 29) {
    const kid = s.humans.find((h) => h.id === 'c1')!;
    const t = newTank(5, kid.name);
    t.items = [{ id: 'kibble', x: -20, floor: 0 }, { id: 'water', x: 6, floor: 0 }];
    s.tanks.push(t);
    Object.assign(kid, { role: 'gen', tank: 5, stage: 'adult', age: 18, x: -60 });
    for (const h of s.humans) if (h.role === 'main' || h.role === 'friend') { h.stage = 'elder'; h.age = 62; }
    s.part2Done = true; s.generation = 2; s.genQueue = [];
    s.family = s.humans.filter((h) => ['main', 'friend', 'gen'].includes(h.role)).map((h) => ({ name: h.name, gen: h.gen, look: h.look, drawing: h.drawing }));
  }
  return s;
}
