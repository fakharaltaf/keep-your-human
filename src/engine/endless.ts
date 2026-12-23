import { drawFigure } from '../art/rig';
import { Container, Graphics, Text } from 'pixi.js';
import { DAY, ENDLESS, TANK, WALK } from '../data/config';
import { COLLECTIBLES, EVENTS, HUMAN_NAMES, SHOP, TRAIT_IDS } from '../data/endless';
import { ITEMS, type ItemDef } from '../data/items';
import { drawHuman, pose, type Look } from '../art/humanArt';
import { drawingView } from '../art/drawing';
import { C } from '../art/palette';
import { EMPTY_NEEDS, newTank } from './state';
import { randomLook } from '../data/looks';
import { isHappy, worstNeed, NEED_SYMPTOM } from './needs';
import { symptomAct } from './acts';
import { sfx } from './audio';
import { pick, wait } from './util';
import { button, el, sprite } from '../ui/dom';
import { dialog } from '../ui/dialog';
import type { Game } from './game';
import type { Story } from './story/runner';
import { furnish } from './story/scripts1';

/** Endless care after the Part 1 ending, until the player taps the heart for Part 2. */
export async function endlessUntilPart2(st: Story) {
  const g = st.g;
  g.storyPhase = 'free';
  st.setFreeTray();
  g.weekAllowed = false;
  drawFamilyTree(g);
  if (!st.auto) g.narrator.flash('A heart has appeared at the top. Tap it when you are ready for what comes next.');
  const stop = startEndless(st);
  await new Promise<void>((res) => { g.actions.part2 = () => res(); if (st.auto) res(); });
  stop();
  st.s.phase = 'puzzle';
  g.save();
}

/** Events, Stars, collectibles and the symptoms of unmet needs. Returns a stop function. */
export function startEndless(st: Story): () => void {
  const g = st.g, s = st.s;
  let lastDay = s.day, nextEvent = s.day + 2 + ((Math.random() * 2) | 0), checkT = 0;
  let event: { id: string; until: number } | null = null;
  const iv = setInterval(() => {
    if (g.storyPhase !== 'free') return;
    checkT++;
    if (s.day !== lastDay) {
      lastDay = s.day;
      // every human earns something; well-kept humans earn more, fully happy ones a bonus
      let earned = 0;
      for (const h of g.humans) {
        const ks = s.introduced.filter((k) => k !== 'warmth');
        const avg = ks.reduce((n, k) => n + h.s.needs[k], 0) / Math.max(1, ks.length);
        earned += Math.max(0, Math.min(4, Math.round((avg - 35) / 15))) + (isHappy(h, s.introduced) ? ENDLESS.starsPerHappyDay : 0);
      }
      if (earned) { s.stars += earned; g.hud.toast(`Day ${s.day}: +${earned} Stars from happy humans`, 'star'); sfx.ding(); }
      if (event && s.day >= event.until) endEvent(st, event.id), (event = null);
      if (s.day >= nextEvent) { event = startEvent(st); nextEvent = s.day + ENDLESS.eventEveryDays[0] + ((Math.random() * 2) | 0); }
      if (Math.random() < ENDLESS.collectibleChance && s.collectibles.length < COLLECTIBLES.length) dropCollectible(st);
      g.save();
    }
    if (checkT % 12 === 0) for (const t of g.tanks) for (const h of t.humans) {
      if (h.scripted || h.busy || h.state === 'act') continue;
      const need = worstNeed(h, s.introduced);
      if (need) { void h.perform({ ...symptomAct(h, NEED_SYMPTOM[need]), dur: 3 }); }
    }
  }, 500);
  g.hooks.tapItem = (it, t) => {
    if (!it.def.id.startsWith('col_')) return false;
    const id = it.def.id.slice(4);
    if (!s.collectibles.includes(id)) s.collectibles.push(id);
    t.removeItem(it, false);
    sfx.ding();
    const c = COLLECTIBLES.find((x) => x.id === id);
    g.narrator.flash(`${c?.label ?? 'Something small.'} (${s.collectibles.length}/${COLLECTIBLES.length})`);
    g.save();
    if (s.collectibles.length === COLLECTIBLES.length) void secretScene(st);
    return true;
  };
  g.hooks.drop = (t, def) => {
    if (def.id === 'pill') for (const h of t.humans) if (h.s.needs.health < 70) { h.s.needs.health = 100; h.emote('heart'); }
    if (def.id === 'cake') for (const h of t.humans) void h.perform('dance');
    return false;
  };
  return () => { clearInterval(iv); g.hooks = {}; };
}

function startEvent(st: Story) {
  const g = st.g;
  const e = pick(EVENTS);
  const tanks = g.tanks.filter((t) => t.humans.length);
  const t = pick(tanks.length ? tanks : g.tanks);
  g.narrator.flash(`${e.title}. ${e.line}`);
  switch (e.id) {
    case 'powerCut': for (const tk of g.tanks) tk.s.lights = false; break;
    case 'heatWave': for (const h of g.humans) h.s.needs.warmth = Math.min(100, h.s.needs.warmth + 30); break;
    case 'coldBug': { const h = pick(t.humans); if (h) { h.s.needs.health = 35; void h.perform('sneeze'); } break; }
    case 'birthday': { const it = t.addItem(ITEMS.cake ?? ITEMS.pizza, 0, 0); it.labelled = true; for (const h of t.humans) void h.perform('dance'); st.s.stars += 5; break; }
    case 'noisy': for (const h of g.humans) h.s.needs.sleep = Math.max(0, h.s.needs.sleep - 30); break;
    case 'snack': { const def: ItemDef = { id: 'snack', label: 'alien snack', sprite: 'cookie', h: 40, use: 'eat', satisfies: { food: 80 } }; const it = t.addItem(def, 0, 0, { y: TANK.innerTop }); it.grounded = false; it.vy = 100; break; }
  }
  return { id: e.id, until: st.s.day + e.days };
}

function endEvent(st: Story, id: string) { if (id === 'powerCut') for (const t of st.g.tanks) t.s.lights = true; }

function dropCollectible(st: Story) {
  const g = st.g;
  const left = COLLECTIBLES.filter((c) => !st.s.collectibles.includes(c.id));
  const c = pick(left);
  const tanks = g.tanks.filter((t) => t.humans.length);
  const t = pick(tanks.length ? tanks : g.tanks);
  const def: ItemDef = { id: `col_${c.id}`, label: 'a gift for you', sprite: c.id, h: 12 };
  const it = t.addItem(def, WALK.x1 - 20 - Math.random() * 40, 0, { temp: true });
  it.grounded = true;
  it.sprite.rotation = -0.3;
  t.fx.burst('sparkle', it.x, it.y - 10, 5, 6, 20);
  g.narrator.flash('Your humans left something by the glass. It is pointed at you. Tap it.');
}

async function secretScene(st: Story) {
  const g = st.g;
  g.storyPhase = 'cinema';
  const word = 'THANK YOU GIANT';
  g.focusTank(g.home, 0.5);
  await wait(0.8);
  let i = 0;
  for (const t of g.tanks) for (const h of t.humans) {
    h.scripted++;
    await h.walkTo(-30 + (i % 3) * 30, 0);
    h.dir = 1;
    void h.perform('happy');
    t.fx.label(h.x, h.y - 70, word.split(' ')[i % 3], C.yellow);
    i++;
  }
  sfx.fanfare();
  await wait(4);
  for (const h of g.humans) h.scripted = Math.max(0, h.scripted - 1);
  await dialog({ title: 'All ten found', body: ['The humans put on a show. For you. It was mostly bowing.'], buttons: [{ label: 'Bow back', value: true, primary: true }] });
  g.storyPhase = 'free';
}

/** Star shop: furniture, wallpaper, clothes, new tanks. */
export async function openShop(st: Story) {
  const g = st.g, s = st.s;
  const list = el('div', { class: 'cards' });
  const render = () => {
    list.replaceChildren();
    for (const e of SHOP) {
      const owned = e.kind !== 'tank' && s.owned.includes(e.id);
      const b = button(owned ? 'Owned' : `${e.price} ★`, () => buy(e.id), 'btn');
      if (owned || s.stars < e.price) (b as HTMLButtonElement).disabled = true;
      list.append(el('div', { class: 'card shop' }, sprite(e.sprite), el('div', {}, el('b', { text: e.kind }), el('span', { text: e.label })), b));
    }
  };
  const buy = async (id: string) => {
    const e = SHOP.find((x) => x.id === id)!;
    if (s.stars < e.price) return;
    if (e.kind === 'tank' && g.tanks.filter((t) => t.humans.length && t.s.slot >= -3 && t.s.slot <= 30).length >= ENDLESS.maxTanks + 2) { g.narrator.flash('The shelf is full.'); return; }
    s.stars -= e.price;
    sfx.ding();
    if (e.kind === 'item') s.owned.push(id);
    if (e.kind === 'outfit') { s.owned.push(id); for (const h of g.activeTank.humans) if (h.s.stage === 'adult') h.s.outfit = 'warm'; }
    if (e.kind === 'theme') { s.owned.push(id); const t = g.activeTank; t.s.theme = id === 'theme1' ? 1 : 2; t.redraw(); }
    if (e.kind === 'tank') addEndlessTank(st);
    st.setFreeTray();
    g.save();
    render();
  };
  render();
  await dialog({ title: `Star shop · ${s.stars} ★`, body: [list], buttons: [{ label: 'Close', value: 0 }] });
}

export function addEndlessTank(st: Story) {
  const g = st.g;
  const slot = g.freeSlot();
  const t = g.addTank(newTank(slot));
  furnish(st, t, ['kitchen', 'bedroom'], ['bed', 'stove', 'table', 'sun', 'switch']);
  const traits = [pick(TRAIT_IDS), pick(TRAIT_IDS)].filter((v, i, a) => a.indexOf(v) === i);
  const name = pick(HUMAN_NAMES);
  const h = g.spawnHuman({ id: `e${Date.now()}`, name, look: randomLook(), stage: 'adult', age: 20 + ((Math.random() * 20) | 0), needs: EMPTY_NEEDS(), tank: slot, x: 0, floor: 0, traits, role: 'neighbour', outfit: 'basic', gen: 1 });
  h.state = 'held'; h.y = TANK.innerTop; h.drop(0, 0);
  t.setLabel(name);
  g.focusTank(t);
  g.narrator.flash(`${name} arrived: ${traits.join(' and ')}.`);
}

/** Family tree on the alien's wall: every human raised, with the drawing each made at age 3. */
export function drawFamilyTree(g: Game) {
  const c = g.roomExtras;
  c.removeChildren().forEach((x) => x.destroy({ children: true }));
  const fam = g.state.family;
  if (!fam.length) return;
  const root = new Container();
  root.position.set(-1180, -330);
  const board = new Graphics();
  const gens = [...new Set(fam.map((f) => f.gen))].sort((a, b) => a - b);
  const W = 300, rowH = 120;
  board.roundRect(-20, -50, W + 40, gens.length * rowH + 70, 18).fill(0xfff3d6).stroke({ width: 4, color: C.ink });
  root.addChild(board);
  const title = new Text({ text: 'FAMILY TREE', style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 26, fill: C.ink }, resolution: 2 });
  title.anchor.set(0.5, 0); title.position.set(W / 2, -42); root.addChild(title);
  gens.forEach((gn, row) => {
    const members = fam.filter((f) => f.gen === gn);
    members.forEach((m, i) => {
      const x = (W / (members.length + 1)) * (i + 1), y = row * rowH + 50;
      const fig = new Container();
      drawFigure(fig, pose(), { eyes: 'open', mouth: 'smile' }, m.look as Look, { head: 1.2, outfit: 'basic' });
      fig.scale.set(1.3); fig.position.set(x - (m.drawing ? 24 : 0), y + 30);
      root.addChild(fig);
      const name = new Text({ text: m.name, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 14, fill: C.ink }, resolution: 2 });
      name.anchor.set(0.5, 0); name.position.set(x, y + 36); root.addChild(name);
      if (m.drawing) { const d = drawingView(m.drawing, 40, 30); d.position.set(x + 24, y); root.addChild(d); }
      if (row > 0) board.moveTo(x, y - 34).lineTo(W / 2, y - 62).stroke({ width: 2, color: C.brown });
    });
  });
  c.addChild(root);
}

export { DAY };
