import { TANK, WALK } from '../../data/config';
import { ITEMS } from '../../data/items';
import { CHAPTERS, type ChapterDef } from '../../data/chapters';
import { GEN_KINDS, NEW_ORDER, NEW_PROBLEMS } from '../../data/generations';
import { TRAIT_IDS } from '../../data/endless';
import { randomLook } from '../../data/looks';
import { C } from '../../art/palette';
import { EMPTY_NEEDS, newTank } from '../state';
import { factCard } from '../../ui/dialog';
import { sfx } from '../audio';
import { music } from '../music';
import { pick, wait } from '../util';
import type { Human } from '../human';
import type { Tank } from '../tank';
import type { PuzzleOpts, Story } from './runner';
import { ensure, furnish, placeOnBed } from './scripts1';
import { drawFamilyTree } from '../endless';
import { narrateAbout } from '../pronouns';

/** The current generation's human and tank. */
function current(st: Story): { h: Human; t: Tank } | null {
  const h = st.g.humans.find((x) => x.s.role === 'gen' && x.s.gen === st.s.generation);
  return h && h.tank ? { h, t: h.tank } : null;
}

/** One step of the endless generations: set up a run, play its next problem, or move to the next generation. */
export async function generationStep(st: Story) {
  const g = st.g, s = st.s;
  let cur = current(st);
  if (!cur) { await newGeneration(st); cur = current(st)!; }
  const { h, t } = cur;
  if (!s.genQueue.length && !(t.s as { started?: boolean }).started) {
    (t.s as { started?: boolean }).started = true;
    const gi = s.generation - 2;
    const fresh = [NEW_ORDER[(gi * 2) % 6], NEW_ORDER[(gi * 2 + 1) % 6]].map(String);
    const q = [...GEN_KINDS];
    q.splice(3, 0, fresh[0]);
    q.splice(7, 0, fresh[1]);
    s.genQueue = q;
    applyHabits(st, h, t);
    g.save();
  }
  if (!s.genQueue.length) { await nextGeneration(st, h, t); return; }
  const kind = s.genQueue[0];
  const ch = /^\d+$/.test(kind) ? NEW_PROBLEMS.find((p) => p.id === Number(kind)) : CHAPTERS.find((c) => c.kind === kind && c.part === 1);
  if (!ch) { s.genQueue.shift(); return; }
  const known = s.solvedKinds.includes(ch.kind);
  narrateAbout(h.s.pronoun, h.name);
  g.storyPhase = 'cinema';
  g.tray.set('hidden');
  g.focusTank(t);
  music.setLayers(Math.min(6, 1 + t.s.rooms.length));
  await setupKind(st, ch, h, t);
  if (known) await st.say(`${h.name}: ${ch.title}. You have seen this before.`);
  else await st.say(ch.intro);
  g.storyPhase = 'puzzle';
  await st.puzzle(ch, optsFor(st, ch, h, t, known));
  g.storyPhase = 'cinema';
  if (!known) { g.addFact(`g${ch.id}`); if (!st.auto) await factCard(ch.fact, ch.icon); s.solvedKinds.push(ch.kind); }
  else { await h.perform('nod'); t.fx.label(h.x, h.y - 60, 'nod', C.greenL); }
  await afterKind(st, ch, h, t);
  s.genQueue.shift();
  g.unlock(...ch.need.filter((n) => ITEMS[n] && !ITEMS[n].action));
  g.save();
  if (ch.next === 'week' && !known) await st.freeTime({});
  else await wait(0.8);
}

/** Each generation keeps one family trait and one habit from how you raised them. */
function applyHabits(st: Story, h: Human, t: Tank) {
  const s = st.s;
  const parentTraits = st.g.humans.filter((x) => x.s.gen === h.s.gen - 1).flatMap((x) => x.s.traits);
  const family = parentTraits.length ? pick(parentTraits) : pick(TRAIT_IDS);
  let habit = 'lovesCompany';
  if ((s.given.pizza ?? 0) >= 3) habit = 'bigEater';
  if (s.stares > 3 || s.trust < 45) { t.s.curtains = true; t.redraw(); habit = 'hatesNoise'; }
  else if (s.trust > 80) habit = 'lovesCompany';
  h.s.traits = [...new Set([family, habit])];
  t.fx.label(0, -80, h.s.traits.join(' · '), C.orangeL);
}

async function setupKind(st: Story, ch: ChapterDef, h: Human, t: Tank) {
  const g = st.g;
  h.place(-40, 0);
  switch (ch.kind) {
    case 'feed': ensure(st, t, 'kibble', -20); ensure(st, t, 'water', 6); h.place(-62, 0); break;
    case 'privacy': g.showFace(t, 0, h); g.stareEnabled = false; break;
    case 'sleep': g.setHour(22.5); t.s.lights = true; ensure(st, t, 'bed', 112); h.place(100, 0); break;
    case 'sun': g.setHour(12); t.s.lights = false; ensure(st, t, 'bed', 112); break;
    case 'leak': { const s = ensure(st, t, 'sun', 0); s.on = 3; break; }
    case 'cold': { const f = ensure(st, t, 'fan', 70); f.on = 3; break; }
    case 'fitness': ensure(st, t, 'tv', -18); break;
    case 'musician': { const gt = ensure(st, t, 'guitar', -40); void gt; break; }
    case 'tidy': for (let i = 0; i < 3; i++) { const b = t.addItem(ITEMS.pizzabox, -100 + i * 60, 0, { temp: true }); b.grounded = true; } break;
    case 'nightshift': { const s = ensure(st, t, 'sun', 0); s.on = 1; t.s.sunStart = 7; ensure(st, t, 'bed', 112); g.setHour(8); break; }
    case 'twins': {
      if (!t.humans.some((x) => x.s.role === 'twin')) {
        const tw = g.spawnHuman({ ...h.s, id: `twin${st.s.generation}`, role: 'twin', x: 20, needs: EMPTY_NEEDS(), look: { ...h.s.look }, drawing: undefined });
        tw.place(20, 0);
      }
      break;
    }
    default:
  }
}

function optsFor(st: Story, ch: ChapterDef, h: Human, t: Tank, known: boolean): PuzzleOpts {
  const g = st.g;
  const o: PuzzleOpts = {
    tank: t, subject: h, nod: known,
    near: () => t.find('kibble') ?? t.find('bed'),
    placeRight: async (def, x, y) => {
      if (def.id === 'walls') { t.build('bedroom'); await st.buildRooms(t, ['bedroom']); return; }
      if (def.id === 'door') return;
      if (def.id === 'lock') { t.build('bathroom'); return; }
      if (def.id === 'blanket') { const it = g.placeAt(t, def, 112, 0); placeOnBed(t, it); return; }
      if (def.id === 'tshirt') { const tw = t.humans.find((x) => x.s.role === 'twin'); if (tw) { tw.s.look = { ...tw.s.look, shirt: C.blue }; tw.spin = 1; sfx.squish(); } return; }
      if (def.id === 'suntimer') { t.s.sunStart = ch.kind === 'nightshift' ? 11 : 9; return; }
      if (def.id === 'headphones' || def.id === 'telescope') { await st.placeRight(t, h, def, x, y); return; }
      await st.placeRight(t, h, def, x, y);
      if (def.id === 'sun') { const s = t.find('sun'); if (s) s.on = 3; t.s.lights = true; }
      if (def.id === 'fan') { const f = t.find('fan'); if (f) f.on = 1; }
    },
  };
  if (ch.kind === 'sleep') { o.check = () => !t.s.lights && !!t.find('moon'); o.hint = () => (t.find('switch') && t.s.lights ? 'Tap the switch to turn the lights off.' : null); }
  if (ch.kind === 'leak') { o.check = () => !!t.find('fan') && (t.find('sun')?.on ?? 0) <= 1; o.hint = () => (t.find('fan') ? 'Turn the sun down. Tap it.' : null); }
  if (ch.kind === 'privacy') o.check = () => t.has('bedroom') && !!t.find('bed');
  if (ch.kind === 'twins') o.others = t.humans.filter((x) => x.s.role === 'twin');
  if (known) o.check = undefined;
  return o;
}

async function afterKind(st: Story, ch: ChapterDef, h: Human, t: Tank) {
  const g = st.g;
  if (ch.kind === 'privacy') { g.hideFace(); g.stareEnabled = true; t.build('bedroom'); }
  if (ch.kind === 'feed') { const k = t.find('kibble'); if (k) t.removeItem(k); }
  if (ch.kind === 'leak') { const f = t.find('fan'); if (f) f.on = 1; }
  if (ch.kind === 'cold') { const f = t.find('fan'); if (f) f.on = 1; h.s.outfit = 'warm'; }
  if (ch.kind === 'sleep' || ch.kind === 'sun') { t.s.lights = true; g.setHour(10); }
  if (ch.kind === 'tidy') for (const b of t.items.filter((i) => i.def.id === 'pizzabox')) t.removeItem(b);
  if (ch.kind === 'sleep' && !t.find('moon')) { const m = t.addItem(ITEMS.moon, 128, 0); m.labelled = true; }
}

/** Years pass: a partner, a baby, birthdays, and a new tank with a bowl of kibble. */
async function nextGeneration(st: Story, h: Human, t: Tank) {
  const g = st.g, s = st.s;
  g.storyPhase = 'cinema';
  g.tray.set('hidden');
  g.focusTank(t);
  await st.say(['Years pass.', `${h.name} has company now.`]);
  const partner = g.spawnHuman({ id: `p${s.generation}`, name: pick(['Remy', 'Suki', 'Ivo', 'Tova', 'Lu', 'Wren']), look: randomLook(), stage: 'adult', age: h.s.age, needs: EMPTY_NEEDS(), tank: t.s.slot, x: 30, floor: 0, traits: [pick(TRAIT_IDS)], role: 'genPartner', outfit: 'basic', gen: s.generation, pronoun: pick(['he', 'she', 'they'] as const) });
  partner.state = 'held'; partner.y = TANK.innerTop; partner.drop(0, 0);
  await wait(1.2);
  const look = randomLook();
  const baby = g.spawnHuman({ id: `c${s.generation + 1}`, name: pick(['Pim', 'Dot', 'Rolo', 'Fen', 'Juno', 'Bix', 'Ola', 'Tam', 'Kit', 'Nim', 'Sol']), look: { ...look, hairStyle: 'tuft' }, stage: 'baby', age: 0, needs: EMPTY_NEEDS(), tank: t.s.slot, x: 0, floor: 0, traits: [], role: 'child', outfit: 'basic', gen: s.generation + 1, pronoun: pick(['he', 'she'] as const) });
  t.fx.burst('heart', baby.x, baby.y - 20, 6, 8, 30);
  music.setMode('baby');
  await st.say('A baby.');
  for (const age of [1, 5, 13, 18]) {
    await wait(0.4);
    baby.s.age = age;
    baby.s.stage = age >= 18 ? 'adult' : age >= 13 ? 'teen' : age >= 5 ? 'kid' : 'toddler';
    if (age === 18) baby.s.look = { ...look };
    sfx.pop();
    t.fx.label(baby.x, baby.y - 50, String(age), C.yellow);
    t.fx.burst('sparkle', baby.x, baby.y - 30, 6, 7, 30);
    if (age === 3 || age === 5) baby.s.drawing = { gift: 'pizza', trust: s.trust, seed: s.generation * 77 };
  }
  baby.s.drawing = baby.s.drawing ?? { gift: Object.keys(s.given)[0] ?? 'pizza', trust: s.trust, seed: s.generation * 77 };
  music.setMode('final');
  await st.say(`${baby.name} is eighteen. ${baby.name} wants a tank.`);
  // grandparents
  for (const x of t.humans.filter((y) => y !== baby)) { x.s.stage = 'elder'; x.s.age += 40; }
  if (!t.find('rockingchair')) { const rc = t.addItem(ITEMS.rockingchair, -90, 0); rc.labelled = true; }
  const slot = g.freeSlot();
  const nt = g.addTank(newTank(slot, baby.name));
  nt.s.theme = (s.generation + 1) % 3;
  g.moveHuman(baby, nt, -62, 0);
  baby.s.role = 'gen';
  s.family.push({ name: baby.name, gen: s.generation + 1, drawing: baby.s.drawing, look: baby.s.look });
  drawFamilyTree(st.g);
  ensure(st, nt, 'kibble', -20);
  ensure(st, nt, 'water', 6);
  g.focusTank(nt, 1.2);
  s.generation++;
  s.genQueue = [];
  g.save();
  await wait(1.2);
  music.setMode('normal');
}

/** First generation run after Part 2: the child's own tank already exists. */
async function newGeneration(st: Story) {
  const g = st.g, s = st.s;
  const kid = g.humans.find((x) => x.s.role === 'child' || x.s.role === 'gen');
  if (kid) { kid.s.role = 'gen'; kid.s.gen = s.generation; kid.s.stage = 'adult'; return; }
  const slot = g.freeSlot();
  const nt = g.addTank(newTank(slot, 'New'));
  furnish(st, nt, [], ['kibble', 'water']);
  g.spawnHuman({ id: `g${s.generation}`, name: pick(['Pim', 'Dot', 'Rolo']), look: randomLook(), stage: 'adult', age: 18, needs: EMPTY_NEEDS(), tank: slot, x: -60, floor: 0, traits: [], role: 'gen', outfit: 'basic', gen: s.generation });
  void WALK;
}
