import { Graphics } from 'pixi.js';
import { SLOT_X, STAIRS, TANK, UPPER, WALK } from '../../data/config';
import { ITEMS, type ItemDef } from '../../data/items';
import type { ChapterDef } from '../../data/chapters';
import { C } from '../../art/palette';
import { EMPTY_NEEDS, newTank } from '../state';
import { randomLook } from '../../data/looks';
import { askName, dialog } from '../../ui/dialog';
import { el } from '../../ui/dom';
import { crack } from '../../ui/overlays';
import { openPopover } from '../../ui/popover';
import { sfx } from '../audio';
import { music } from '../music';
import { clamp, tween, wait } from '../util';
import type { Tank } from '../tank';
import type { Item } from '../types';
import { playGag } from '../gags';
import type { Script, Story } from './runner';
import { ensure, furnish, placeOnBed } from './scripts1';
import { bottleGame, coinGame, dogWalkGame, tubeGame } from '../minigames/baby';
import { carGame } from '../minigames/car';
import { drawingView } from '../../art/drawing';
import { partSummary } from '../../ui/summary';

const svgBaby = `<svg viewBox="0 0 200 140" width="100%" role="img" aria-label="Scanner image: a tiny human, waving"><rect width="200" height="140" rx="12" fill="#0b2a2a"/><g stroke="#163f3f" stroke-width="1">${Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${i * 16}" x2="200" y2="${i * 16}"/>`).join('')}</g><ellipse cx="100" cy="70" rx="72" ry="54" fill="#0f3a38" stroke="#5cf2c8" stroke-width="2" stroke-dasharray="5 4"/><g fill="#5cf2c8" fill-opacity=".18" stroke="#5cf2c8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="84" cy="58" r="20"/><path d="M96 74 q18 2 22 18 q2 16 -16 18 q-20 2 -26 -10 q-4 -12 6 -22"/><path d="M110 82 q14 -10 18 -26"/><path d="M80 104 q-4 8 6 10"/></g><g fill="#5cf2c8"><circle cx="78" cy="55" r="2.2"/><circle cx="88" cy="55" r="2.2"/></g><path d="M79 64 q5 4 10 0" stroke="#5cf2c8" stroke-width="2" fill="none" stroke-linecap="round"/><g stroke="#f1b31c" stroke-width="2" stroke-linecap="round"><path d="M134 46 l6 -4"/><path d="M136 56 l8 0"/><path d="M128 40 l2 -7"/></g><text x="100" y="132" font-family="Fredoka" font-size="11" fill="#5cf2c8" text-anchor="middle">TINY HUMAN · WAVING</text></svg>`;
const svgTeeth = `<svg viewBox="0 0 200 120" width="100%" role="img" aria-label="Scanner image: baby teeth with adult teeth waiting underneath"><rect width="200" height="120" rx="12" fill="#0b2a2a"/><g fill="#e9f6f2" stroke="#5cf2c8" stroke-width="1.5">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${42 + i * 20}" y="30" width="14" height="18" rx="4"/>`).join('')}</g><g fill="none" stroke="#f1b31c" stroke-width="1.5" stroke-dasharray="3 2">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${40 + i * 20}" y="58" width="18" height="24" rx="5"/>`).join('')}</g><text x="100" y="106" font-family="Fredoka" font-size="11" fill="#5cf2c8" text-anchor="middle">SECOND SET · WAITING</text></svg>`;

const softIds = ['pillow', 'teddy', 'blanket'];
function cribRange(t: Tank) { const c = t.find('crib'); return c ? { c, x0: c.x - t.halfW(c), x1: c.x + t.halfW(c) } : null; }
function softInCrib(t: Tank) { const r = cribRange(t); if (!r) return []; return t.items.filter((i) => softIds.includes(i.def.id) && !i.temp && i.floor === r.c.floor && i.x > r.x0 && i.x < r.x1); }

function putInCrib(t: Tank, it: Item, k: number) {
  const r = cribRange(t);
  if (!r) return;
  it.x = r.c.x - 12 + k * 12; it.floor = r.c.floor; it.y = t.floorY(r.c.floor) - r.c.def.h * 0.42; it.grounded = true;
}

async function busRide(st: Story, h: { view: { visible: boolean } }, t: Tank, quiet: number) {
  const g = st.g;
  const bus = t.addItem(ITEMS.bus, WALK.x0 - 30, 0, { temp: true });
  bus.grounded = true;
  sfx.horn();
  await tween(1, (k) => { bus.x = WALK.x0 - 60 + k * 90; });
  h.view.visible = false;
  sfx.pop();
  await tween(1.4, (k) => { bus.x = WALK.x0 + 30 + k * 600; });
  t.removeItem(bus, false);
  g.tray.set('hidden');
  await wait(quiet);
  const back = t.addItem(ITEMS.bus, WALK.x1 + 60, 0, { temp: true });
  back.grounded = true;
  sfx.horn();
  await tween(1.2, (k) => { back.x = WALK.x1 + 60 - k * 120; });
  h.view.visible = true;
  await tween(1, (k) => { back.x = WALK.x1 - 60 + k * 160; });
  t.removeItem(back, false);
}

export const SCRIPTS2: Record<number, Script> = {
  15: {
    setup: async (st) => {
      const g = st.g;
      music.setMode('normal');
      const f = st.friend;
      if (f && f.tank !== st.home) {
        g.moveHuman(f, st.home, 30, 0);
        st.home.fx.poof(30, TANK.floorY - 20);
        st.home.setLabel(`${st.main.name} & ${f.name}`);
      }
      if (f) { f.extras.belly = 1; f.place(30, 0); }
      st.main.place(-10, 0);
      for (const h of g.humans) if (h.s.role === 'main' || h.s.role === 'friend') h.s.stage = 'adult';
    },
    opts: (st) => ({
      placeRight: async () => {
        st.g.state.scanner = true;
        if (!st.auto) await dialog({ title: 'Scanner', body: [Object.assign(el('div'), { innerHTML: svgBaby })], buttons: [{ label: 'Oh!', value: true, primary: true }] });
      },
    }),
    solved: async (st) => {
      const g = st.g, f = st.friend ?? st.main;
      delete f.extras.belly;
      sfx.pop();
      const { name, pronoun } = st.auto ? { name: 'Pip', pronoun: 'he' as const } : await askName('Name the new human', 'e.g. Pip', 'Pip');
      const look = randomLook();
      look.hairStyle = 'tuft';
      look.shirt = C.blueL;
      const baby = g.spawnHuman({ id: 'c1', name, look, stage: 'baby', age: 0, needs: EMPTY_NEEDS(), tank: 0, x: f.x + 14, floor: 0, traits: [], role: 'child', outfit: 'basic', gen: 2, pronoun });
      st.home.fx.burst('heart', baby.x, baby.y - 20, 6, 8, 30);
      if (!st.s.ages.includes(0)) st.s.ages.push(0);
      st.introduce('safety');
      music.setMode('baby');
      g.focusHuman(baby, 2.2);
      await wait(1.5);
    },
  },
  16: {
    setup: (st) => {
      const g = st.g, t = st.home;
      music.setMode('baby');
      if (!t.find('powerbox')) { const pb = t.addItem(ITEMS.powerbox, ITEMS.powerbox.spot!.x, 0); pb.labelled = true; }
      if (!t.find('treadmill')) { const tr = t.addItem(ITEMS.treadmill, ITEMS.treadmill.spot!.x, 0); tr.labelled = true; }
      if (!g.tank(-1)) { const gt = g.addTank(newTank(-1, 'garden')); gt.build('garden'); for (const [x, id] of [[-110, 'tree'], [100, 'tree'], [40, 'tulip'], [-50, 'flower']] as const) { const it = gt.addItem(ITEMS[id] ?? ITEMS.tulip, x, 0); it.labelled = true; } }
      st.child?.place(-30, 0);
      g.setHour(14);
    },
    opts: (st) => ({
      placeRight: async (def, x, y) => {
        await st.placeRight(st.home, st.child!, def, x, y);
        await bottleGame(st.g, 0, st.auto);
        st.g.setHour(2);
        music.setMode('quiet');
        await st.say('Three hours later. Night. He is awake. So are you.');
        await bottleGame(st.g, 1, st.auto);
        st.g.setHour(5);
        await st.say('And again.');
        await bottleGame(st.g, 2, st.auto);
        st.g.setHour(8);
        music.setMode('baby');
        const m = st.home.find('milk'); if (m) st.home.removeItem(m, false);
      },
    }),
    solved: async (st) => { await st.child?.perform('sleepy'); },
  },
  17: {
    setup: async (st) => {
      const t = st.home;
      if (!t.has('nursery')) await st.buildRooms(t, ['nursery']);
      const crib = ensure(st, t, 'crib', ITEMS.crib.spot!.x, 1);
      void crib;
      if (st.s.phase === 'puzzle' && softInCrib(t).length === 0 && !st.s.manual.facts.includes('f17')) softIds.forEach((id, k) => { const it = t.addItem(ITEMS[id], 0, 1); it.labelled = true; putInCrib(t, it, k); });
      const baby = st.child!;
      baby.place(t.find('crib')!.x, 1);
      st.g.setHour(20);
    },
    play: async (st, ch) => {
      const g = st.g, t = st.home, baby = st.child!;
      const crib = () => t.find('crib');
      baby.setSymptom('babyFuss', crib);
      g.focusHuman(baby, 1.6);
      g.tray.set('puzzle', ch.tray, 'Try');
      let busy = false, clue = 0, ticks = 0, wrongs = 0;
      await new Promise<void>((resolve) => {
        const check = setInterval(() => {
          ticks++;
          if (ticks === 80 || (wrongs === 2 && ticks > 0)) { wrongs = 99; void st.say(`Hint: ${ch.hint}`); }
          if (!busy && softInCrib(t).length === 0) { clearInterval(check); resolve(); }
        }, 300);
        g.hooks.tapHuman = (h) => { if (h !== baby) return false; void st.think(ch.clues[clue++] ?? 'You have watched enough. Try something.'); g.focusHuman(baby, 2.2); return true; };
        g.hooks.dragOut = (it) => { if (softIds.includes(it.def.id)) { sfx.pop(); t.fx.label(baby.x, baby.y - 30, 'out', C.greenL); } };
        g.hooks.drop = async (tk, def) => {
          if (busy) return true;
          if (def.id === 'emptycrib') {
            busy = true;
            for (const it of softInCrib(t)) { it.grounded = false; it.vx = (Math.random() - 0.5) * 300; it.vy = -260; it.x = clamp(it.x, WALK.x0, WALK.x1); }
            sfx.whoosh();
            await wait(1.2);
            for (const it of t.items.filter((i) => softIds.includes(i.def.id) && !i.temp)) t.removeItem(it);
            busy = false;
            return true;
          }
          const w = ch.wrong[def.id];
          if (w) {
            busy = true;
            const it = t.addItem(def, baby.x - 8, 1, { temp: true }); putInCrib(t, it, 1);
            t.fx.cross(baby.x, baby.y - 30); sfx.buzzer();
            void st.say(w.line);
            await playGag({ g, tank: t, subject: baby, others: t.humans.filter((h) => h !== baby), item: it, def }, w.gag);
            g.trust(-4); g.addMistake(`17:${def.id}`); if (wrongs < 99) wrongs++;
            busy = false;
            return true;
          }
          return true;
        };
        if (st.auto) { for (const it of softInCrib(t)) t.removeItem(it, false); }
      });
      g.hooks = {};
      baby.setSymptom(null);
      g.trust(10);
    },
    solved: async (st) => {
      const baby = st.child!, t = st.home;
      const c = t.find('crib');
      if (c) { baby.setSymptom('awakeInBed', () => c); await wait(0.2); baby.setSymptom(null); }
      t.fx.burst('zzz', baby.x, baby.y - 20, 4, 8, 15);
    },
  },
  18: {
    setup: (st) => {
      const t = st.home;
      st.child!.place(-60, 0);
      const ids = ['coin', 'key', 'die', 'battery', 'marble', 'button', 'crayon', 'ball', 'bluebook', 'duck'];
      if (!t.find('coin')) ids.forEach((id, i) => { const it = t.addItem(ITEMS[id], -130 + i * 26, 0); it.labelled = true; });
    },
    opts: (st) => ({
      placeRight: async () => {
        await tubeGame(st.g, st.auto);
        const t = st.home;
        const g2 = new Graphics();
        for (const it of t.items.filter((i) => i.def.small && !i.temp)) {
          const x0 = it.x, y0 = it.y;
          void tween(0.8, (k) => { it.x = x0 + (-100 - x0) * k; it.y = y0 + (-10 - y0) * k; it.grounded = true; }).then(() => t.removeItem(it, false));
        }
        sfx.whoosh();
        await wait(1);
        g2.destroy();
        const shelf = t.addItem({ ...ITEMS.highshelf, mount: 'wall', wallY: 86, action: false, id: 'highshelfItem', sprite: 'shelf', label: 'high shelf' }, -100, 0);
        shelf.labelled = true;
        t.fx.label(-100, 10, 'high shelf', C.orangeL);
      },
    }),
  },
  19: {
    setup: (st) => {
      const t = st.home, kid = st.child!;
      if (!t.upstairs) t.build('upstairs');
      kid.place(60, 0);
      t.s.gates = { top: false, bottom: false };
      t.rebuildNav();
      const go = async () => { while (kid.hasSymptom) { kid.scripted++; try { await kid.walkTo(STAIRS.x0 + 2, 0); } finally { kid.scripted--; } await wait(2.5); } };
      setTimeout(() => void go(), 1500);
    },
    opts: (st) => ({
      placeRight: async (def) => {
        const t = st.home, kid = st.child!;
        const bottom = !t.s.gates.bottom;
        const x = bottom ? STAIRS.x0 - 10 : STAIRS.x1 + 8;
        const it = st.g.placeAt(t, def, x, bottom ? 0 : 1);
        it.labelled = true;
        if (bottom) t.s.gates.bottom = true; else t.s.gates.top = true;
        t.rebuildNav();
        if (!(t.s.gates.top && t.s.gates.bottom)) {
          await st.say('He found the other end.');
          kid.place(80, 1);
          t.fx.poof(kid.x, kid.y - 10);
          void kid.walkTo(STAIRS.x1 + 2, 1);
        }
      },
    }),
    solved: async (st) => { st.child!.place(60, 0); await st.child!.perform('clap'); },
  },
  20: {
    play: async (st, ch) => {
      const g = st.g, t = st.home, kid = st.child!;
      kid.place(-20, 0);
      kid.setSymptom('sayNo');
      g.focusHuman(kid, 1.5);
      g.tray.set('puzzle', ch.tray, 'Offer');
      let busy = false, clue = 0;
      let first: { def: ItemDef; it: Item; timer: ReturnType<typeof setTimeout> } | null = null;
      let rejected = 0;
      await new Promise<void>((resolve) => {
        g.hooks.tapHuman = (h) => { if (h !== kid) return false; void st.think(ch.clues[clue++] ?? 'You have watched enough. Try something.'); return true; };
        const reject = async (def: ItemDef, it: Item) => {
          busy = true;
          const w = ch.wrong[def.id];
          t.fx.cross(it.x, it.y - 14); sfx.buzzer();
          void st.say(w.line);
          await playGag({ g, tank: t, subject: kid, others: [], item: it, def }, w.gag);
          g.trust(-4); g.addMistake(`20:${def.id}`);
          busy = false;
          if (++rejected === 2) void st.say(`Hint: ${ch.hint}`);
        };
        g.hooks.drop = async (_tk, def) => {
          if (busy || !ch.tray.includes(def.id)) return true;
          const it = t.addItem(def, clamp(kid.x + (first ? -24 : 24), WALK.x0, WALK.x1), 0, { temp: true });
          it.grounded = true;
          sfx.pop();
          if (first && first.def.id !== def.id) {
            clearTimeout(first.timer);
            const a = first.it, b = it;
            first = null;
            busy = true;
            kid.setSymptom(null);
            await kid.perform('lookUp');
            kid.dir = -1; await wait(0.5); kid.dir = 1; await wait(0.5);
            const pickB = Math.random() < 0.5;
            const chosen = pickB ? b : a, other = pickB ? a : b;
            kid.dir = Math.sign(chosen.x - kid.x) || 1;
            await kid.perform('pointAt');
            kid.say('THAT one!');
            t.removeItem(other, false);
            await kid.perform('proud');
            t.removeItem(chosen, false);
            busy = false;
            resolve();
            return true;
          }
          if (first) { clearTimeout(first.timer); t.removeItem(first.it, false); }
          const f = { def, it, timer: setTimeout(() => { if (first === f) { first = null; void reject(def, it); } }, 2600 / (st.auto ? 4 : 1)) };
          first = f;
          return true;
        };
        if (st.auto) { void g.hooks.drop(t, ITEMS.banana, 0, 0, null); setTimeout(() => void g.hooks.drop?.(t, ITEMS.apple, 0, 0, null), 200); }
      });
      g.hooks = {};
      st.s.independence = clamp(st.s.independence + 12, 0, 100);
      g.trust(10);
    },
  },
  21: {
    setup: (st) => {
      const kid = st.child!;
      kid.place(-110, 0);
      kid.dir = -1;
    },
    opts: (st) => ({
      placeRight: async (def) => {
        const t = st.home, kid = st.child!;
        const it = st.g.placeAt(t, def, clamp(kid.x + 26, WALK.x0, WALK.x1), kid.floor);
        await wait(0.8);
        kid.setSymptom(null);
        await kid.goUse(it);
        const given = Object.entries(st.s.given).filter(([id]) => ITEMS[id] && !ITEMS[id].action).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'pizza';
        const d = { gift: ITEMS[given]?.sprite ?? given, trust: st.s.trust, seed: (Math.random() * 1e6) | 0 };
        kid.s.drawing = d;
        t.s.drawing = d;
        t.clearScribbles();
        t.showDrawing();
        st.g.cam.focus(t.x + 112, t.upstairs ? -95 : 30, 3.2);
        await wait(1.2);
        if (!st.auto) {
          const pic = drawingView(d, 80, 60);
          const cv = st.g.snapshot(pic);
          pic.destroy({ children: true });
          cv.style.cssText = 'width:100%;max-width:300px;display:block;margin:6px auto;transform:rotate(-2deg)';
          await dialog({ title: `${kid.name} drew you`, body: [cv, 'A big green hand. The thing you gave most. Hearts for every bit of trust.'], buttons: [{ label: 'It stays on the wall', value: true, primary: true }] });
        }
        st.g.focusTank(t);
        t.fx.label(112, -110, 'on the wall forever', C.orangeL);
      },
    }),
  },
  22: {
    setup: (st) => { st.child!.place(0, 0); music.setMode('normal'); },
    opts: (st) => ({
      placeRight: async () => {
        await busRide(st, st.child!, st.home, st.auto ? 0.5 : 10);
        st.child!.emote('heart');
      },
    }),
  },
  23: {
    setup: (st) => { st.child!.place(0, 0); },
    opts: (st) => ({
      placeRight: async () => {
        const kid = st.child!;
        st.home.fx.label(kid.x, kid.y - 40, 'do nothing', C.greenL);
        if (!st.auto) await dialog({ title: 'Scanner', body: [Object.assign(el('div'), { innerHTML: svgTeeth })], buttons: [{ label: 'Phew', value: true, primary: true }] });
        st.g.setHour(23);
        const t = st.home;
        const bed = t.items.find((i) => i.def.id === 'bed' && i.floor === 1) ?? t.find('bed');
        if (bed) { kid.place(bed.x, bed.floor); kid.setSymptom('awakeInBed', () => bed); await wait(0.2); kid.setSymptom(null); }
        await coinGame(st.g, st.auto);
        st.g.setHour(8);
        if (bed) { const coin = t.addItem(ITEMS.coin, bed.x - 16, bed.floor, { temp: true }); coin.y = t.floorY(bed.floor) - bed.def.h * 0.6; coin.grounded = true; setTimeout(() => t.removeItem(coin, false), 6000); }
      },
    }),
  },
  24: {
    setup: (st) => { st.child!.place(-30, 0); },
    opts: (st) => ({
      placeRight: async (def, x, y) => { await st.placeRight(st.home, st.child!, def, x, y); st.child!.emote('heart'); },
    }),
    solved: async (st) => {
      const g = st.g;
      const gt = g.tank(-1);
      if (gt) g.focusTank(gt);
      await st.say(['He promised to walk the dog every day.', 'He is busy.']);
      await dogWalkGame(g, st.auto);
      g.focusTank(st.home);
    },
  },
  25: {
    setup: (st) => {
      const t = st.home, kid = st.child!;
      music.setMode('teen');
      let bed = t.items.find((i) => i.def.id === 'bed' && i.floor === 1);
      if (!bed && t.upstairs) { const crib = t.find('crib'); if (crib) t.removeItem(crib, false); bed = t.addItem(ITEMS.bed, 108, 1); bed.labelled = true; }
      const sun = ensure(st, t, 'sun', 0); if (!sun.on) sun.on = 1;
      t.s.sunStart = 7;
      st.g.setHour(7);
      if (bed) kid.place(bed.x, bed.floor);
    },
    opts: (st) => {
      const t = st.home;
      const bed = () => t.items.find((i) => i.def.id === 'bed' && i.floor === 1) ?? t.find('bed');
      return {
        near: bed,
        placeRight: async () => {
          const sun = t.find('sun');
          if (sun && !st.auto) {
            const s = st.g.cam;
            const sx = s.sw / 2 + (t.x + sun.x - s.x) * s.zoom, sy = s.sh / 2 + (sun.y - s.y) * s.zoom;
            st.g.openControl(sun, t, sx, sy);
          }
        },
        check: () => t.s.sunStart >= 9,
        hint: () => (t.s.sunStart < 9 ? 'Tap the sun. Make it come on later. Nine sounds civilised.' : null),
      };
    },
    solved: async (st) => { st.g.setHour(9); await st.child!.perform('stretch'); },
  },
  26: {
    setup: (st) => {
      const t = st.home, kid = st.child!;
      if (!t.has('nursery')) t.build('nursery');
      kid.place(110, 1);
      t.lockDoor('nursery', true);
    },
    opts: (st) => {
      const t = st.home, g = st.g;
      let knocked = false, away = 0, last = performance.now();
      return {
        placeRight: async (def) => {
          if (def.id === 'knock') { knocked = true; sfx.knock(); g.cam.shake(1.5); t.fx.label(50, UPPER.walk - 50, 'knock', C.orangeL); await wait(0.6); return; }
          const it = g.placeAt(t, def, 30, 1);
          it.labelled = true;
        },
        check: () => {
          const now = performance.now();
          const dt = (now - last) / 1000; last = now;
          const looking = Math.abs(g.cam.x - t.x) < 260 && g.cam.zoom > g.cam.base * 0.55;
          if (knocked && t.find('foodplate') && !looking) away += dt; else if (looking) away = Math.max(0, away - dt * 0.5);
          return away > (st.auto ? 0 : 6) || (st.auto && knocked);
        },
        hint: () => (knocked && t.find('foodplate') ? 'Now look away. Pan to another tank, or zoom right out. Wait.' : null),
      };
    },
    solved: async (st) => {
      const t = st.home, kid = st.child!, g = st.g;
      t.lockDoor('nursery', false);
      t.doors.nursery.open = 0.6;
      g.focusTank(t);
      await wait(0.8);
      await kid.walkTo(40, 1);
      const plate = t.find('foodplate');
      if (plate) { await kid.perform('eat'); t.removeItem(plate, false); }
      kid.say('Thanks for the food.');
      await wait(1.5);
    },
  },
  27: {
    play: async (st) => {
      const g = st.g;
      let road = g.tank(-2);
      if (!road) { road = g.addTank(newTank(-2, 'road')); road.build('road'); for (const x of [-60, 20, 90]) { const c = road.addItem(ITEMS.cone, x, 0); c.labelled = true; } }
      g.focusTank(road);
      await wait(1);
      await carGame(g, st.auto);
      crack(true);
      st.home.s.crack = true;
      g.focusTank(st.home);
    },
  },
  28: {
    setup: (st) => {
      crack(false);
      st.home.s.crack = false;
      const t = st.home;
      st.child!.place(0, 0); st.main.place(-40, 0); st.friend?.place(40, 0);
      for (const h of t.humans) if (h !== st.child) h.setSymptom('armsCrossed');
    },
    opts: (st) => ({
      others: st.home.humans.filter((h) => h !== st.child),
      placeRight: async (def) => {
        const g = st.g;
        if (def.id === 'emptytank') {
          const old = g.tank(1);
          if (old && !old.humans.length) g.removeTank(old);
          const slot = g.tank(1) ? g.freeSlot() : 1;
          const nt = g.addTank(newTank(slot, st.child!.name));
          nt.s.theme = 1;
          g.focusTank(nt, 0.8);
          g.cam.tx = (st.home.x + nt.x) / 2;
          g.cam.tz = Math.min(g.cam.tz, g.cam.base * 0.5);
          sfx.thud(1); g.cam.shake(4);
          await wait(1.4);
          g.focusTank(st.home);
          return;
        }
        const nt = g.tanks.find((tk) => tk.s.label === st.child!.name && tk.s.slot !== 0);
        if (nt) { const b = nt.addItem(ITEMS.box, 40, 0); b.labelled = true; nt.fx.label(40, 60, 'box', C.orangeL); }
      },
    }),
    solved: async (st) => leaveHome(st),
  },
};

/** Chapter 28: carry him to his own tank, by hand, one last time. Then the first scene of Part 1, again. */
async function leaveHome(st: Story) {
  const g = st.g, kid = st.child!, home = st.home;
  for (const h of home.humans) h.setSymptom(null);
  const nt = g.tanks.find((tk) => tk.s.label === kid.name && tk.s.slot !== 0) ?? g.addTank(newTank(g.freeSlot(), kid.name));
  g.cam.focus((home.x + nt.x) / 2, 40, Math.max(0.3, Math.min(0.9, (g.cam.sw / g.cam.base) / (Math.abs(nt.x - home.x) + 420))));
  g.storyPhase = 'puzzle';
  const arrived = new Promise<void>((resolve) => {
    g.hooks.pickHuman = (h) => h === kid;
    g.hooks.dropHuman = (h, tk) => { if (h === kid && tk === nt) resolve(); };
    if (st.auto) { g.moveHuman(kid, nt, 0, 0); resolve(); }
  });
  void st.say(['Now carry him there. By hand. One last time.', 'The view follows your hand to the edge.']);
  await arrived;
  g.hooks = {};
  g.storyPhase = 'cinema';
  await wait(1.2);
  g.focusTank(nt, 1.2);
  music.setMode('final');
  kid.scripted++;
  await kid.walkTo(-62, 0);
  kid.dir = 1;
  // the hand puts down a bowl of kibble and a bowl of water
  for (const [id, x] of [['kibble', -20], ['water', 6]] as const) {
    const s = g.cam;
    g.hand.want = true; g.hand.holding = true;
    await tween(0.8, (k) => { g.hand.x = s.sw / 2 + (nt.x + x - s.x) * s.zoom; g.hand.y = s.sh * 0.1 + k * (s.sh / 2 + (TANK.floorY - 20 - s.y) * s.zoom - s.sh * 0.1); });
    const it = nt.addItem(ITEMS[id], x, 0);
    it.labelled = true; it.squashV = -2; sfx.thud(0.4);
    g.hand.holding = false;
    await tween(0.5, (k) => { g.hand.y -= 12 * k; });
  }
  g.hand.want = false;
  await wait(0.8);
  kid.dir = 1;
  await kid.perform('lookUp');
  kid.scripted--;
  kid.setSymptom('refuseKibble', () => nt.find('kibble'));
  await wait(2.5);
  // cut to the title
  const title = document.getElementById('title')!;
  title.replaceChildren(el('h1', {}, 'Keep Your Human', el('small', { text: `Generation ${st.s.generation + 1}` })));
  title.className = 'show';
  g.hud.hidden(true);
  await wait(st.auto ? 0.5 : 3.5);
  title.className = '';
  g.hud.hidden(false);
  kid.setSymptom(null);
  // the parents become grandparents
  for (const h of home.humans) { h.s.stage = 'elder'; h.s.age = 62; }
  if (!home.find('rockingchair')) { const rc = home.addItem(ITEMS.rockingchair, -90, 0); rc.labelled = true; }
  st.s.family.push({ name: st.main.name, gen: 1, look: st.main.s.look });
  if (st.friend) st.s.family.push({ name: st.friend.name, gen: 1, look: st.friend.s.look });
  kid.s.role = 'gen'; kid.s.gen = 2; kid.s.stage = 'adult'; kid.s.age = 18;
  st.s.family.push({ name: kid.name, gen: 2, drawing: kid.s.drawing, look: kid.s.look });
  st.s.part2Done = true;
  if (!st.auto) await partSummary(st.s, 'Part 2 complete', `${kid.name} has a tank of his own now. You know what happens next. A new generation starts, with new problems mixed in.`);
  st.s.generation = 2;
  st.s.genQueue = [];
  g.save();
}

export { SLOT_X };
