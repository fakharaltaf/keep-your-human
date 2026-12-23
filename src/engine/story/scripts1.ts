import { Container, Graphics, Text } from 'pixi.js';
import { STAIRS, TANK, UPPER, WALK } from '../../data/config';
import { ITEMS } from '../../data/items';
import { NEIGHBOURS } from '../../data/chapters1';
import type { ChapterDef, GagStep } from '../../data/chapters';
import { C } from '../../art/palette';
import { drawHuman, pose, type Look } from '../../art/humanArt';
import { AlienFace } from '../../art/face';
import { Hand } from '../hand';
import { drawRoom } from '../../art/room';
import { EMPTY_NEEDS, newTank, type RoomId } from '../state';
import { randomLook } from '../../data/looks';
import { createHuman } from '../../ui/creator';
import { fade } from '../../ui/overlays';
import { partSummary } from '../../ui/summary';
import { sfx } from '../audio';
import { music } from '../music';
import { clamp, tween, wait } from '../util';
import type { Tank } from '../tank';
import type { Item } from '../types';
import type { Script, Story } from './runner';
import { plateGame } from '../minigames/plate';
import { treadmillGame } from '../minigames/rhythm';
import { germGame } from '../minigames/germs';
import { reaction } from '../acts';

export function ensure(st: Story, t: Tank, id: string, x: number, floor = 0): Item {
  return t.find(id) ?? (() => { const it = t.addItem(ITEMS[id], x, floor); it.labelled = true; return it; })();
}

/** A furnished house, for the friend's tank and neighbours. */
export function furnish(st: Story, t: Tank, rooms: RoomId[], items: string[]) {
  t.build(...rooms);
  for (const id of items) {
    const d = ITEMS[id];
    if (!d) continue;
    const it = t.addItem(d, id === 'chair' ? -104 : d.spot?.x ?? 0, t.upstairs ? d.spot?.floor ?? 0 : 0);
    it.labelled = true;
    if (d.control === 'sun' || d.control === 'fan') it.on = 1;
    if (id === 'blanket') placeOnBed(t, it);
  }
}

export function placeOnBed(t: Tank, it: Item) {
  const bed = t.find('bed');
  if (!bed) return;
  it.x = bed.x; it.y = t.floorY(bed.floor) - bed.def.h * 0.55; it.grounded = true; it.floor = bed.floor;
}

/** Chapter 3: drag down inside the tank to draw where the wall goes. It snaps into place. */
function drawWall(st: Story, t: Tank): Promise<void> {
  const g = st.g;
  g.focusTank(t);
  return new Promise((resolve) => {
    const ghost = new Graphics();
    t.root.addChild(ghost);
    let drawing = false, y0 = 0, x = 50;
    const finish = () => { g.modal = null; ghost.destroy(); t.s.partial = [...(t.s.partial ?? []), 'bedroomWall']; t.redraw(); sfx.thud(1); g.cam.shake(5); t.fx.dust(50, TANK.floorY, 1.4); t.fx.label(50, -40, 'wall', C.orangeL); resolve(); };
    const show = (wx: number, wy0: number, wy1: number) => {
      ghost.clear();
      const snap = Math.abs(wx - 50) < 45;
      x = snap ? 50 : wx;
      ghost.rect(x - 4, Math.min(wy0, wy1), 8, Math.abs(wy1 - wy0)).fill({ color: snap ? C.green : C.grayL, alpha: 0.7 }).stroke({ width: 1.5, color: C.ink });
    };
    void st.say('Drag down inside the tank where the wall should go.');
    g.modal = {
      view: ghost, handIn: true,
      down: (sx, sy) => { const w = g.cam.toWorld(sx, sy); drawing = true; y0 = w.y; g.hand.holding = true; show(w.x - t.x, y0, y0 + 1); },
      move: (sx, sy) => { if (!drawing) return; const w = g.cam.toWorld(sx, sy); show(w.x - t.x, y0, w.y); },
      up: (sx, sy) => {
        if (!drawing) return;
        drawing = false; g.hand.holding = false;
        const w = g.cam.toWorld(sx, sy);
        if (Math.abs(w.y - y0) < 40) { ghost.clear(); void st.say('Longer. Floor to ceiling.'); return; }
        if (Math.abs(w.x - t.x - 50) > 45) { void st.say('There is better. Right of the middle, where the bed will go.'); }
        finish();
      },
      update: () => {},
    };
    if (st.auto) finish();
  });
}

const feverLabel = () => {
  const t = new Text({ text: '40°C / 104°F', style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 11, fill: C.red, stroke: { color: C.white, width: 3 } }, resolution: 4 });
  t.anchor.set(0.5);
  return t;
};

export const SCRIPTS1: Record<number, Script> = {
  1: {
    setup: (st) => {
      const t = st.home;
      ensure(st, t, 'kibble', -20);
      ensure(st, t, 'water', 6);
      st.main.place(-62, 0);
    },
    opts: (st) => ({ near: () => st.home.find('kibble') }),
    solved: async (st) => {
      const t = st.home, m = st.main;
      const pz = t.items.find((i) => i.def.id === 'pizza');
      if (pz) { await m.walkTo(clamp(pz.x - 12, WALK.x0, WALK.x1)); m.dir = 1; await m.perform('eat'); t.removeItem(pz, false); m.emote('heart'); }
      for (const id of ['kibble']) { const k = t.find(id); if (k) t.removeItem(k); }
    },
    week: (st, k) => {
      const t = st.home;
      const n = t.count('pizzabox');
      if (n < Math.floor(k * 6)) { const b = t.addItem(ITEMS.pizzabox, WALK.x0 + 20 + Math.random() * 200, 0); b.labelled = true; }
      if (k > 0.98) st.main.s.outfit = 'basic';
    },
  },
  2: {
    setup: (st) => {
      const t = st.home;
      while (t.count('pizzabox') < 4) { const b = t.addItem(ITEMS.pizzabox, -110 + t.count('pizzabox') * 30, 0); b.labelled = true; }
      st.main.place(20, 0);
    },
    opts: (st) => ({
      placeRight: async (def, x, y) => {
        await st.placeRight(st.home, st.main, def, x, y);
        if (def.id === 'plate') {
          const plate = st.home.find('plate'), table = st.home.find('table');
          if (plate && table) { plate.x = table.x; plate.y = table.y - table.def.h * 0.92; plate.grounded = true; }
          await plateGame(st.g, st.auto);
        }
      },
    }),
    solved: async (st) => {
      const t = st.home, m = st.main;
      for (const b of t.items.filter((i) => i.def.id === 'pizzabox')) { t.removeItem(b); await wait(0.12); }
      const table = t.find('table');
      if (table) await m.goUse(table);
      st.g.showFace(t, 1.2, m);
      await m.perform('lookUp');
      await m.perform('lookUp');
    },
  },
  3: {
    setup: (st) => {
      const t = st.home;
      ensure(st, t, 'chair', -30);
      st.main.place(-44, 0);
      st.g.showFace(t, 0, st.main);
      st.g.stareEnabled = false;
    },
    opts: (st) => {
      const t = st.home;
      let walls = false, door = false;
      const doorAfterWalls = () => { if (walls && door) { t.s.partial = (t.s.partial ?? []).filter((p) => p !== 'bedroomWall'); t.build('bedroom'); } };
      return {
        placeRight: async (def, x, y) => {
          if (def.id === 'walls') { await drawWall(st, t); walls = true; doorAfterWalls(); return; }
          if (def.id === 'door') { door = true; if (!walls) void st.say('A door with no wall. Hold on to it. Add walls next.'); doorAfterWalls(); if (walls) { sfx.thud(0.8); t.fx.label(50, 40, 'door', C.orangeL); } return; }
          await st.placeRight(t, st.main, def, x, y);
        },
        check: () => t.has('bedroom') && !!t.find('bed'),
      };
    },
    solved: async (st) => {
      const t = st.home, m = st.main;
      st.g.hideFace();
      st.g.stareEnabled = true;
      t.build('bedroom');
      await st.buildRooms(t, ['bedroom']);
      await m.walkTo(100);
      m.dir = -1;
      await m.perform('happy');
      st.g.unlock('bed');
    },
  },
  4: {
    setup: (st) => {
      const t = st.home, g = st.g;
      g.setHour(22.5);
      t.s.lights = true;
      ensure(st, t, 'bed', 112);
      st.main.place(100, 0);
    },
    opts: (st) => ({
      near: () => st.home.find('bed'),
      check: () => !st.home.s.lights && !!st.home.find('moon'),
      hint: () => (st.home.find('switch') && st.home.s.lights ? 'Tap the switch to turn the lights off.' : null),
    }),
    solved: async (st) => {
      const m = st.main, t = st.home;
      const bed = t.find('bed');
      if (bed) { m.setSymptom('awakeInBed', () => bed); await wait(0.1); m.setSymptom(null); }
      t.fx.burst('zzz', m.x - 20, m.y - 30, 4, 9, 20);
      await wait(1.2);
      st.g.setHour(12);
    },
  },
  5: {
    setup: (st) => {
      st.g.setHour(12);
      st.home.s.lights = false;
      ensure(st, st.home, 'bed', 112);
    },
    opts: (st) => ({
      near: () => st.home.find('bed'),
      placeRight: async (def, x, y) => { await st.placeRight(st.home, st.main, def, x, y); const s = st.home.find('sun'); if (s) s.on = 3; st.home.s.lights = true; },
    }),
    solved: async (st) => {
      const m = st.main;
      m.place(90, 0);
      await m.perform('stretch');
      await m.perform('squint');
    },
  },
  6: {
    setup: (st) => { const s = ensure(st, st.home, 'sun', 0); s.on = 3; st.main.place(-60, 0); },
    opts: (st) => ({
      check: () => { const s = st.home.find('sun'), f = st.home.find('fan'); return !!f && (s?.on ?? 0) <= 1; },
      hint: () => (st.home.find('fan') && (st.home.find('sun')?.on ?? 0) > 1 ? 'The fan helps. The sun is still scorching. Tap the sun.' : null),
      placeRight: async (def, x, y) => { await st.placeRight(st.home, st.main, def, x, y); const f = st.home.find('fan'); if (f) f.on = 1; },
    }),
    solved: async (st) => {
      st.s.scanner = true;
      void st.say('New: the Scanner. It shows what your human needs, in bars.');
      const f = st.home.find('fan');
      if (f) { f.on = 3; sfx.whoosh(); }
      await st.main.perform('shiver');
    },
  },
  7: {
    setup: (st) => { const f = ensure(st, st.home, 'fan', 70); f.on = 3; st.main.place(30, 0); },
    opts: (st) => ({
      placeRight: async (def, x, y) => {
        if (def.id === 'blanket') { const it = st.g.placeAt(st.home, def, 112, 0); placeOnBed(st.home, it); await wait(0.4); return; }
        await st.placeRight(st.home, st.main, def, x, y);
      },
    }),
    solved: async (st) => {
      const f = st.home.find('fan');
      if (f) f.on = 1;
      st.main.s.outfit = 'warm';
      st.main.spin = 1.2;
      sfx.squish();
      await wait(0.6);
      await st.main.perform('happy');
    },
  },
  8: {
    setup: (st) => { st.g.setHour(8); st.main.place(-100, 0); },
    opts: (st) => ({
      placeRight: async (def, x, y) => {
        if (def.id === 'lock') { st.home.build('bathroom'); st.home.lockDoor('bathroom', true); sfx.tick(); st.home.fx.label(-50, -60, 'lock', C.orangeL); await wait(0.6); st.home.lockDoor('bathroom', false); return; }
        await st.placeRight(st.home, st.main, def, x, y);
      },
    }),
    solved: async (st) => {
      const t = st.home, m = st.main, g = st.g;
      const toilet = t.find('toilet');
      if (!toilet) return;
      m.scripted++;
      try {
        await m.walkTo(toilet.x + 10, 1);
        let told = 0;
        while (t.cameraInRoom?.('bathroom') && !st.auto) { if (told++ % 16 === 0) void st.say('He is waiting for you to look away.'); m.dir = -1; await wait(0.25); }
        await m.perform((await import('../acts')).useAct(m, toilet, () => {}));
        m.emote('sparkle');
      } finally { m.scripted--; }
      g.focusTank(t);
    },
  },
  9: {
    setup: (st) => { ensure(st, st.home, 'tv', -18); st.main.place(-50, 0); st.main.dir = 1; },
    opts: (st) => ({
      placeRight: async (def, x, y) => { await st.placeRight(st.home, st.main, def, x, y); if (def.id === 'treadmill') await treadmillGame(st.g, st.main, st.auto); },
    }),
    solved: async (st) => {
      const tr = st.home.find('treadmill');
      if (tr) await st.main.goUse(tr);
    },
  },
  10: {
    setup: (st) => { ensure(st, st.home, 'ballface', -10); st.main.place(-36, 0); st.main.dir = 1; },
    opts: (st) => ({
      placeRight: async () => {
        const { look, name, pronoun } = st.auto ? { look: randomLook(), name: 'Dot', pronoun: 'they' as const } : await createHuman('Your human\'s new friend', 'Dot');
        const f = st.g.spawnHuman({ id: 'h2', name, look, stage: 'adult', age: 24, needs: EMPTY_NEEDS(), tank: 0, x: 20, floor: 0, traits: [], role: 'friend', outfit: 'basic', gen: 1, pronoun });
        f.state = 'held'; f.y = TANK.innerTop; f.drop(0, 0);
        st.home.fx.label(20, -60, name, C.orangeL);
        await wait(1);
        st.home.setLabel(`${st.main.name} & ${name}`);
      },
    }),
    solved: async (st) => {
      const m = st.main, f = st.friend;
      const ball = st.home.find('ballface');
      if (!f) { if (ball) st.home.removeItem(ball, false); return; }
      await Promise.all([m.walkTo(-20), f.walkTo(0)]);
      m.dir = 1; f.dir = -1;
      await Promise.all([m.perform('mirrorTalk'), f.perform('laugh')]);
      await f.perform('sneeze');
      st.home.fx.burst('microbe', m.x, m.y - 40, 6, 6, 30);
      await m.perform('facepalm');
      if (ball) st.home.removeItem(ball, false);
    },
  },
  11: {
    setup: (st) => {
      const m = st.main;
      m.place(-30, 0);
      const lab = feverLabel();
      lab.label = 'fever';
      st.home.overlay.addChild(lab);
      const follow = () => { if (lab.destroyed) return; lab.position.set(m.x - 22, m.y - 22); requestAnimationFrame(follow); };
      follow();
    },
    opts: (st) => ({
      placeRight: async (def, x, y) => { await st.placeRight(st.home, st.main, def, x, y); if (def.id === 'rest') await germGame(st.g, st.main, st.auto); },
    }),
    solved: async (st) => {
      for (const c of [...st.home.overlay.children]) if (c.label === 'fever') c.destroy();
      for (const id of ['pill', 'soup']) { const it = st.home.find(id); if (it) st.home.removeItem(it, false); }
      await st.main.perform('stretch');
      await st.main.perform('happy');
    },
  },
  12: {
    setup: (st) => {
      const t = st.home;
      ensure(st, t, 'remote', 0);
      st.main.place(-12, 0); st.main.dir = 1;
      st.friend?.place(12, 0); if (st.friend) st.friend.dir = -1;
    },
    opts: (st) => ({ others: st.friend ? [st.friend] : [] }),
    solved: async (st) => {
      const g = st.g;
      let t1 = g.tank(1);
      if (!t1) {
        t1 = g.addTank(newTank(1));
        furnish(st, t1, ['kitchen', 'bedroom', 'living', 'upstairs', 'closet', 'bathroom'], ['stove', 'table', 'chair', 'bed', 'treadmill', 'toilet', 'shower', 'closet', 'tv', 'switch', 'sun', 'blanket', 'moon']);
      }
      g.focusTank(t1, 0.55);
      g.cam.tx = (st.home.x + t1.x) / 2;
      sfx.thud(1); g.cam.shake(5);
      await wait(1.2);
      const f = st.friend;
      if (f) {
        await f.walkTo(WALK.x1, 0);
        st.home.fx.poof(f.x, f.y - 20);
        g.moveHuman(f, t1, WALK.x0, 0);
        t1.fx.poof(f.x, f.y - 20);
        t1.setLabel(f.name);
        st.home.setLabel(st.main.name);
        const r2 = t1.addItem(ITEMS.remote, 0, 0); r2.labelled = true;
        await f.walkTo(-20);
        await f.perform('happy');
      }
      g.focusTank(st.home);
    },
  },
  13: { play: (st) => neighbourhood(st) },
  14: { play: (st) => ending(st) },
};

const NGAGS: Record<string, GagStep[]> = {
  pizza: [{ m: 'chew' }, { act: 'shiver' }], dogcoat: [{ m: 'stay' }, { extra: 'dogcoat', secs: 2.5 }, { act: 'sad' }], fan: [{ m: 'shake' }, { act: 'shiver' }],
  hay: [{ m: 'onHead' }, { act: 'confused' }], fishflakes: [{ m: 'snow' }, { act: 'shrug' }], morekibble: [{ special: 'tower' }, { act: 'facepalm' }],
  sign: [{ special: 'stareSign' }, { act: 'hide' }], sunglasses: [{ m: 'stay' }, { extra: 'glasses', secs: 2.5 }, { act: 'hide' }], window: [{ special: 'biggerWindow' }, { act: 'hide' }],
};

async function neighbourhood(st: Story) {
  const g = st.g;
  const slots = [2, 3, 4];
  const tanks = slots.map((s, i) => g.tank(s) ?? (() => {
    const t = g.addTank(newTank(s));
    const prob = NEIGHBOURS[i].need;
    const rooms: RoomId[] = prob === 'walls' ? ['kitchen'] : prob === 'stove' ? ['bedroom'] : ['kitchen', 'bedroom'];
    furnish(st, t, rooms, ['bed', 'kibble', 'water', 'sun', ...(prob === 'stove' ? [] : ['stove', 'table'])]);
    return t;
  })());
  g.focusTank(st.home, 0.42);
  sfx.thud(1); g.cam.shake(4);
  await wait(1);
  const cards = ['nOla', 'nBix', 'nJuno'];
  const placed: string[] = st.g.humans.filter((h) => h.s.role === 'neighbour').map((h) => h.s.id);
  if (placed.length < 3) {
    g.tray.set('puzzle', cards.filter((c) => !placed.includes(c)), 'New humans');
    // frame the next empty tank so the player always sees where a new human goes
    const showNext = () => { const next = tanks.find((tk) => !tk.humans.length); if (next) { g.focusTank(next, 0.9); next.fx.label(0, -40, 'empty tank', C.yellow); void st.say('Drag a new human into this empty tank.'); } };
    showNext();
    await new Promise<void>((resolve) => {
      const put = (id: string, target: Tank | null) => {
        const i = cards.indexOf(id);
        const t = target && tanks.includes(target) && !target.humans.length ? target : tanks.find((tk) => !tk.humans.length)!;
        const n = NEIGHBOURS[i];
        const h = g.spawnHuman({ id, name: n.name, look: randomLook(), stage: 'adult', age: 22 + i * 4, needs: EMPTY_NEEDS(), tank: t.s.slot, x: 0, floor: 0, traits: [], role: 'neighbour', outfit: 'basic', gen: 1, pronoun: (['she', 'he', 'she'] as const)[i] });
        h.state = 'held'; h.y = TANK.innerTop; h.drop(0, 0);
        t.setLabel(n.name);
        t.fx.label(0, -60, n.name, C.orangeL);
        placed.push(id);
        g.tray.set('puzzle', cards.filter((c) => !placed.includes(c)), 'New humans');
        g.save();
        if (placed.length >= 3) resolve();
        else setTimeout(showNext, 1200);
      };
      g.hooks.drop = (t, def) => { if (cards.includes(def.id) && !placed.includes(def.id)) put(def.id, t); return true; };
      if (st.auto) for (const c of cards) if (!placed.includes(c)) put(c, null);
    });
    g.hooks = {};
    await wait(1.5);
  }
  for (const [i, n] of NEIGHBOURS.entries()) {
    const h = g.byId(cards[i]);
    if (!h || !h.tank) continue;
    const t = h.tank;
    if ((n.need === 'walls' && t.has('bedroom')) || (n.need === 'stove' && t.find('stove')) || (n.need === 'blanket' && t.find('blanket'))) continue;
    g.focusTank(t);
    await wait(0.6);
    const ch: ChapterDef = {
      id: 13, title: n.name, icon: 'person', part: 1, who: 'main', kind: 'neighbour', intro: [], symptom: n.symptom, clues: [n.clue], tray: n.tray,
      wrong: Object.fromEntries(Object.entries(n.wrong).map(([id, line]) => [id, { line, gag: NGAGS[id] ?? [{ m: 'stay' }, { act: 'shrug' }] }])),
      need: [n.need], fact: '', side: [], next: 'now',
    };
    await st.say(`${n.name}. Watch closely.`);
    await st.puzzle(ch, {
      tank: t, subject: h, near: () => t.find('kibble'),
      placeRight: async (def) => {
        if (def.id === 'walls') { t.build('bedroom'); await st.buildRooms(t, ['bedroom']); return; }
        if (def.id === 'blanket') { const it = g.placeAt(t, def, 112, 0); placeOnBed(t, it); return; }
        await st.placeRight(t, h, def, 0, 0);
      },
    });
  }
  g.focusTank(st.home, 0.42);
}

/** Chapter 14: night falls, the humans line up at the glass and look back at you. No words. */
async function ending(st: Story) {
  const g = st.g;
  g.storyPhase = 'cinema';
  g.tray.set('hidden');
  g.hud.hidden(true);
  music.setMode('quiet');
  g.setHour(23);
  g.stareEnabled = false;
  for (const t of g.tanks) t.s.lights = false;
  g.focusTank(st.home, 0.42);
  await wait(2);
  const walks: Promise<unknown>[] = [];
  for (const t of g.tanks) t.humans.forEach((h, i) => { h.scripted++; walks.push(h.walkTo(-40 + i * 30, 0).then(() => { h.dir = 1; })); });
  await Promise.all(walks);
  await wait(0.8);
  const looks = g.humans.map((h) => h.perform({ ...reaction(h, 'binoculars'), dur: 9 }));
  void looks;
  await wait(1.2);
  g.focusTank(st.home, 1.6);
  await wait(2.4);
  // the camera turns around
  await tween(1.2, (k) => { g.world.scale.x = g.cam.zoom * Math.cos(k * Math.PI / 2); });
  const view = insideView(st);
  g.overlay.addChild(view.root);
  await tween(1.2, (k) => { view.root.scale.x = Math.sin(k * Math.PI / 2); view.root.pivot.x = 0; });
  sfx.squish();
  await view.play();
  fade(true, 'Alien Care Manual, page 1.');
  await wait(st.auto ? 1 : 6);
  view.root.destroy({ children: true });
  for (const h of g.humans) { h.scripted = 0; h.place(h.x, 0); }
  for (const t of g.tanks) t.s.lights = true;
  g.stareEnabled = true;
  g.setHour(9);
  st.s.part1Done = true;
  st.s.endless = true;
  st.s.part2Unlocked = true;
  g.hud.hidden(false);
  music.setMode('normal');
  fade(false);
  await wait(1.2);
  if (!st.auto) await partSummary(st.s, 'Part 1 complete', 'Endless care is open: more tanks, Stars to spend, and gifts to find. When you are ready, tap the heart button at the top for Part 2.');
}

/** The view from inside the tank: the alien child, huge, on the other side of the glass. You are on display. */
function insideView(st: Story) {
  const g = st.g;
  const root = new Container();
  const w = g.cam.sw, h = g.cam.sh;
  root.position.set(w / 2, 0);
  const inner = new Container();
  inner.position.set(-w / 2, 0);
  root.addChild(inner);
  // the alien's bedroom behind the alien
  const room = drawRoom();
  const rs = h / 1100;
  room.scale.set(rs);
  room.position.set(w / 2, h * 0.5);
  inner.addChild(room);
  inner.addChild(new Graphics().rect(0, 0, w, h).fill({ color: 0x120a35, alpha: 0.4 }));
  // the alien child: body, face, and two enormous hands on the shelf
  const S = Math.min(w * 1.15, h * 0.75) / 600;
  const body = new Graphics();
  body.roundRect(w / 2 - 260 * S, h * 0.5, 520 * S, h * 0.6, 160 * S).fill(C.greenL).stroke({ width: 5, color: C.ink });
  for (const [x, y, r] of [[-120, 0.62, 26], [90, 0.75, 20], [-40, 0.9, 16]] as const) body.circle(w / 2 + x * S, h * y, r * S).fill(C.green);
  inner.addChild(body);
  const face = new AlienFace();
  face.view.scale.set(S * 0.8);
  face.view.x = w / 2;
  face.baseY = h * 0.42;
  face.travel = h * 0.6;
  face.target = 1;
  inner.addChild(face.view);
  // the alien's own hand, tapping on the glass
  const hand = new Hand();
  hand.want = true; hand.show = 1;
  hand.x = w * 0.7; hand.y = h * 0.55;
  hand.update(1 / 60, w);
  // the glass and the black frame of the tank, from the inside
  const frame = new Graphics();
  frame.rect(0, 0, w, h).fill({ color: 0xbfe6f5, alpha: 0.1 });
  frame.rect(0, 0, 22, h).fill(C.grayD).rect(w - 22, 0, 22, h).fill(C.grayD).rect(0, 0, w, 18).fill(C.grayD);
  frame.moveTo(40, 60).lineTo(70, 20).stroke({ width: 4, color: C.white, alpha: 0.5 });
  frame.rect(0, h - 64, w, 64).fill(C.sand).stroke({ width: 3, color: C.ink });
  inner.addChild(frame);
  inner.addChild(hand.view);
  // the humans in the foreground, hands to their eyes like binoculars
  const humans = g.humans.slice(0, 6);
  humans.forEach((hm, i) => {
    const f = new Graphics();
    drawHuman(f, pose({ aL: [2.1, 2.5], aR: [2.15, 2.45], head: -0.4 }), { eyes: 'closed', mouth: 'line' }, hm.s.look as Look, { head: 1, outfit: (hm.s.outfit as never) || 'basic' });
    const n = Math.max(1, humans.length - 1);
    f.scale.set(i < humans.length / 2 ? 2.4 : -2.4, 2.4);
    f.position.set(w * (humans.length === 1 ? 0.5 : 0.15 + (0.7 * i) / n), h - 34);
    inner.addChild(f);
  });
  return {
    root,
    play: async () => {
      let tapped = 0;
      await tween(st.auto ? 0.5 : 8, (k) => {
        face.update(1 / 60);
        const tap = Math.max(0, Math.sin(k * 40));
        hand.y = h * 0.55 - tap * 14;
        hand.update(1 / 60, w);
        if (tap > 0.98 && k - tapped > 0.05) { tapped = k; sfx.tap(); }
        face.lookX = Math.sin(k * 4) * 0.7;
        const z = 1 + k * 0.18;
        inner.scale.set(z);
        inner.position.set(-w / 2 - (w * (z - 1)) / 2, -(h * (z - 1)) * 0.35);
      });
    },
  };
}

export { STAIRS, UPPER };
