import { Assets, Graphics, Sprite } from 'pixi.js';
import { TANK, UPPER, WALK } from '../data/config';
import { ITEMS, spriteOf, type ItemDef } from '../data/items';
import type { GagStep, Motion } from '../data/chapters';
import { pose } from '../art/humanArt';
import { C } from '../art/palette';
import { RUN } from './acts';
import { sfx } from './audio';
import type { Game } from './game';
import type { Human } from './human';
import type { Tank } from './tank';
import type { Item } from './types';
import { clamp, ease, tween, wait } from './util';

export interface GagCtx { g: Game; tank: Tank; subject: Human; others: Human[]; item: Item | null; def: ItemDef }

/** Play a wrong-item gag. The item is removed at the end if it is still there. */
export async function playGag(c: GagCtx, steps: GagStep[]) {
  const all = [c.subject, ...c.others];
  for (const h of all) h.scripted++;
  let held: (() => void) | null = null;
  let looping = false;
  const loop = () => { if (held) { held(); requestAnimationFrame(loop); } else looping = false; };
  // start following straight away, so a held item moves with the hand from the first frame
  const follow = (fn: () => void) => { held = fn; fn(); if (!looping) { looping = true; requestAnimationFrame(loop); } };
  // keep the close-up on him while the gag plays, even if he runs
  let cam = true;
  const camLoop = () => { if (!cam) return; if (c.subject.tank) c.g.cam.focus(c.subject.tank.x + c.subject.x, c.subject.y - 30, c.g.cam.tz / c.g.cam.base); requestAnimationFrame(camLoop); };
  requestAnimationFrame(camLoop);
  try {
    for (const s of steps) {
      if ('m' in s) { held = null; await motion(c, s.m, s.n ?? 6, follow); }
      else if ('act' in s) {
        const who = s.who === 'other' ? c.others : s.who === 'all' ? all : [c.subject];
        await Promise.all(who.map((h) => h.perform(s.act)));
      } else if ('extra' in s) { const k = s.extra; c.subject.extras[k] = true; setTimeout(() => { delete c.subject.extras[k]; }, (s.secs ?? 3) * 1000); }
      else if ('say' in s) c.subject.say(s.say);
      else if ('sfx' in s) (sfx as unknown as Record<string, () => void>)[s.sfx]?.();
      else if ('fx' in s) fx(c, s.fx);
      else if ('special' in s) { held = null; await special(c, s.special); }
      else if ('wait' in s) await wait(s.wait);
      else if ('trust' in s) c.g.trust(s.trust);
      else if ('indep' in s) c.g.state.independence = clamp(c.g.state.independence + s.indep, 0, 100);
    }
  } finally {
    held = null;
    cam = false;
    for (const h of all) h.scripted = Math.max(0, h.scripted - 1);
    if (c.item && !c.item.removed) c.tank.removeItem(c.item);
  }
}

function fx(c: GagCtx, kind: string) {
  const h = c.subject, t = c.tank, hp = h.headPos();
  if (kind === 'snow') for (let i = 0; i < 3; i++) setTimeout(() => t.fx.burst(spriteOf(c.def), hp.x + (Math.random() - 0.5) * 20, hp.y - 40, 6, 6, 30), i * 250);
  else if (kind === 'smoke') t.fx.poof(hp.x, hp.y);
  else if (kind === 'notes') t.fx.burst('note', hp.x, hp.y - 6, 6, 8, 30);
  else if (kind === 'sparkle') t.fx.burst('sparkle', hp.x, hp.y, 6, 8, 30);
  else if (kind === 'zzz') t.fx.burst('zzz', hp.x, hp.y, 3, 9, 15);
  else if (kind === 'hearts') t.fx.burst('heart', hp.x, hp.y, 5, 8, 30);
  else if (kind === 'anger') t.fx.burst('anger', hp.x, hp.y, 3, 9, 20);
  else if (kind === 'drips') for (let i = 0; i < 8; i++) setTimeout(() => t.fx.drop(h.x + (Math.random() - 0.5) * 10, h.y - 38 * h.scale, t.floorY(h.floor)), i * 120);
  else if (kind === 'splash') { sfx.splash(); for (let i = 0; i < 6; i++) t.fx.drop(h.x + (Math.random() - 0.5) * 20, h.y - 20, t.floorY(h.floor)); }
}

async function motion(c: GagCtx, m: Motion, n: number, follow: (fn: () => void) => void) {
  const { tank: t, subject: h } = c;
  const it = c.item;
  if (!it || it.removed) return;
  const sp = it.sprite;
  const base = (it.def.h / sp.texture.height);
  switch (m) {
    case 'stay': await wait(0.3); break;
    case 'onHead': {
      const x0 = it.x, y0 = it.y;
      await tween(0.4, (k) => { const hp = h.headPos(); it.x = x0 + (hp.x - x0) * k; it.y = y0 + (hp.y + 4 - y0) * ease(k) - Math.sin(k * Math.PI) * 20; });
      sfx.bonk();
      follow(() => { if (!it.removed) { const hp = h.headPos(); it.x = hp.x; it.y = hp.y + 6; it.grounded = true; } });
      break;
    }
    case 'bounce': {
      const x0 = it.x, y0 = it.y, hp = h.headPos();
      await tween(0.35, (k) => { it.x = x0 + (hp.x - x0) * k; it.y = y0 + (hp.y - y0) * k - Math.sin(k * Math.PI) * 25; });
      sfx.bonk(); h.extras = { ...h.extras };
      it.grounded = false; it.vx = (Math.random() < 0.5 ? -1 : 1) * 200; it.vy = -300;
      await wait(0.8);
      break;
    }
    case 'spinAway': case 'throwOut': {
      if (m === 'throwOut') { await h.perform({ ...(await import('./acts')).reaction(h, 'kickAway'), name: 'throw', run: (k: number) => ({ p: pose({ aR: [k < 0.4 ? -0.8 : 2.6, 0.3], lean: k < 0.4 ? -0.15 : 0.2 }), f: { mouth: 'frown' } }) }); }
      it.grounded = true;
      const x0 = it.x, y0 = it.y, dir = Math.sign(it.x - h.x) || 1;
      sfx.whoosh();
      await tween(0.8, (k) => { it.x = x0 + dir * 160 * k; it.y = y0 - Math.sin(k * Math.PI * 0.6) * 220; sp.rotation = k * 12; });
      t.removeItem(it);
      break;
    }
    case 'grow': await tween(0.8, (k) => { it.scale = 1 + ease(k) * 1.3; }); sfx.pop(); await wait(0.5); break;
    case 'shrink': await tween(0.6, (k) => { it.scale = 1 - k; }); t.removeItem(it); break;
    case 'shake': { const x0 = it.x; await tween(1.4, (k) => { it.x = x0 + Math.sin(k * 80) * 2.5; }); it.x = x0; break; }
    case 'float': { const y0 = it.y; it.grounded = true; await tween(1.4, (k) => { it.y = y0 - k * 60; sp.alpha = 1 - k; }); t.removeItem(it, false); break; }
    case 'roll': { it.grounded = true; const x0 = it.x, dir = it.x > 0 ? -1 : 1; sfx.kick(); await tween(1.2, (k) => { it.x = clamp(x0 + dir * 120 * ease(k), WALK.x0, WALK.x1); sp.rotation = dir * k * 10; }); break; }
    case 'snow': sp.visible = false; fx(c, 'snow'); await wait(1.2); break;
    case 'hold': follow(() => { if (!it.removed) { const p = h.handPos(); it.x = p.x; it.y = p.y + it.def.h * 0.4; it.grounded = true; } }); await wait(0.2); break;
    case 'topple': await tween(0.4, (k) => { sp.rotation = (Math.PI / 2) * ease(k); }); sfx.thud(0.5); t.fx.dust(it.x, it.y, 0.6); await wait(0.4); break;
    case 'pile': for (let i = 0; i < n; i++) { const p = t.addItem(it.def, it.x + (Math.random() - 0.5) * 40, it.floor, { temp: true, y: TANK.innerTop }); p.grounded = false; p.vy = 100; await wait(0.08); } await wait(0.8); break;
    case 'parentTake': {
      const parent = c.others.find((o) => o.s.stage === 'adult') ?? t.humans.find((o) => o !== h && o.s.stage === 'adult');
      if (parent) {
        await parent.walkTo(clamp(it.x + 10, WALK.x0, WALK.x1), it.floor);
        parent.dir = -1;
        follow(() => { if (!it.removed) { const p = parent.handPos(); it.x = p.x; it.y = p.y + 4; it.grounded = true; } });
        parent.say('Nope.');
        await parent.walkTo(it.x > 0 ? WALK.x0 + 10 : WALK.x1 - 10, 0);
      } else {
        await tween(0.6, (k) => { it.y -= 6 * k; sp.alpha = 1 - k; });
      }
      t.removeItem(it);
      break;
    }
    case 'handTake': await tween(0.6, (k) => { it.y -= 8; sp.alpha = 1 - k; }); t.removeItem(it, false); break;
    case 'flash': for (let i = 0; i < 3; i++) { sp.tint = 0xffff99; it.scale = 1.25; sfx.zap(); await wait(0.12); sp.tint = 0xffffff; it.scale = 1; await wait(0.12); } break;
    case 'sitOn': {
      await h.walkTo(clamp(it.x, WALK.x0, WALK.x1), it.floor);
      h.yOff = -it.def.h * 0.6;
      await h.perform('sit');
      h.yOff = 0;
      break;
    }
    case 'hideBehind': await h.walkTo(clamp(it.x + 4, WALK.x0, WALK.x1), it.floor); break;
    case 'chew': {
      follow(() => { if (!it.removed) { const p = h.headPos(); it.x = p.x + h.dir * 4; it.y = p.y + 8; it.grounded = true; } });
      for (let i = 0; i < 3; i++) { sfx.nom(); await tween(0.25, (k) => { it.scale = 1 - 0.08 * Math.sin(k * Math.PI); }); }
      break;
    }
    default: void base;
  }
}

/** Hand-made gags that need more than a motion. */
async function special(c: GagCtx, name: string) {
  const { g, tank: t, subject: h } = c;
  const it = c.item;
  switch (name) {
    case 'tower': {
      if (it) it.sprite.visible = false;
      const x = clamp(h.x + h.dir * 18, WALK.x0, WALK.x1);
      const piece = ITEMS.kibble;
      const bits: Item[] = [];
      for (let i = 0; i < 7; i++) {
        const b = t.addItem({ ...piece, id: 'kibblepiece', h: 6, label: '' }, x + (i % 2 ? 1.5 : -1.5), h.floor, { temp: true });
        b.y = t.floorY(h.floor) - i * 5.2; b.grounded = true; b.sprite.texture = Assets.get('kibblepiece');
        bits.push(b);
        await h.perform({ ...(await import('./acts')).reaction(h, 'pushAway'), name: 'stack', dur: 0.25 });
        sfx.tick();
      }
      await wait(0.6);
      for (const b of bits) { b.grounded = false; b.vx = (Math.random() - 0.5) * 120; b.vy = -120; }
      sfx.thud(0.4);
      await wait(1);
      for (const b of bits) t.removeItem(b, false);
      break;
    }
    case 'biggerWindow': {
      if (!it) break;
      await tween(1, (k) => { it.scale = 1 + k * 2.5; });
      g.showFace(t, 0, h);
      g.face.view.scale.set(1.25);
      await wait(1.6);
      g.face.view.scale.set(1);
      break;
    }
    case 'stareSign': {
      if (!it) break;
      g.cam.focus(t.x + it.x, it.y - 20, 3.2);
      g.showFace(t, 0, h);
      g.face.lookX = clamp(it.x / 150, -1, 1);
      await wait(1.8);
      g.focusTank(t);
      break;
    }
    case 'shakeHuman': {
      h.state = 'held';
      const x0 = h.x, y0 = h.y;
      g.hand.want = true; g.hand.holding = true;
      sfx.squish();
      await tween(1.4, (k) => { h.holdAt(x0 + Math.sin(k * 50) * 10, y0 - 40 * Math.sin(k * Math.PI), Math.cos(k * 50) * 900); const s = g.cam; g.hand.x = s.sw / 2 + (t.x + h.x - s.x) * s.zoom; g.hand.y = s.sh / 2 + (h.y - 34 - s.y) * s.zoom; });
      g.hand.holding = false;
      h.drop(0, 0);
      await wait(0.6);
      break;
    }
    case 'sugarRush': {
      let ph = 0;
      await h.perform({ name: 'rush', dur: 1.6, run: () => ({ p: RUN(ph), f: { eyes: 'wide', mouth: 'open' } }), tick: (_k, dt) => { ph += dt * 30; h.x = clamp(h.x + h.dir * 140 * dt, WALK.x0, WALK.x1); if (h.x <= WALK.x0 || h.x >= WALK.x1) h.dir *= -1; } });
      break;
    }
    case 'sunLap': {
      const sun = t.find('sun');
      if (sun) { const x0 = sun.x, y0 = sun.y; await tween(0.6, (k) => { sun.x = x0 + (h.x - x0) * k; sun.y = y0 + (h.y - 14 - y0) * k; }); sfx.zap(); await wait(0.3); await tween(0.6, (k) => { sun.x = h.x + (x0 - h.x) * k; sun.y = h.y - 14 + (y0 - h.y + 14) * k; }); }
      break;
    }
    case 'hamsterWheel': await hamsterWheel(c); break;
    case 'freezer': {
      if (!it) break;
      await h.walkTo(clamp(it.x - 14, WALK.x0, WALK.x1), it.floor);
      await h.perform('climbOut');
      h.view.visible = false;
      sfx.thud(0.4);
      it.squashV = 3;
      await wait(0.5);
      t.fx.cross(it.x, it.y - 40);
      sfx.buzzer();
      await wait(0.4);
      h.view.visible = true;
      h.extras.icicle = true;
      t.fx.burst('sparkle', h.x, h.y - 40, 6, 6, 30);
      await h.perform('climbOut');
      await h.perform('shiver');
      setTimeout(() => { delete h.extras.icicle; }, 4000);
      break;
    }
    case 'cutRemote': {
      const r = t.items.find((i) => i.def.id === 'remote');
      if (r) { sfx.zap(); r.sprite.texture = Assets.get('remotehalf'); const half = t.addItem({ ...r.def, sprite: 'remotehalf' }, r.x + 10, r.floor, { temp: true }); half.grounded = true; await wait(0.6); setTimeout(() => t.removeItem(half, false), 2500); }
      break;
    }
    case 'removePizza': {
      for (const p of t.items.filter((i) => i.def.id === 'pizza' || i.def.id === 'pizzabox')) t.removeItem(p);
      await wait(0.8);
      break;
    }
    case 'louder': { for (let i = 0; i < 4; i++) { h.mumble(3, 1.3); t.fx.burst('exclaim', h.x, h.y - 30, 2, 8, 25); await wait(0.35); } await h.perform('cry'); break; }
    case 'earplugs': {
      g.narrator.flash('…', 'alien');
      const prev = g.state.trust;
      await h.perform('cry');
      g.state.trust = prev;
      break;
    }
    case 'babyFront': {
      if (it) it.sprite.visible = false;
      h.rot = Math.PI / 2;
      await wait(0.6);
      const parent = t.humans.find((o) => o.s.stage === 'adult');
      if (parent) { await parent.walkTo(clamp(h.x + 14, WALK.x0, WALK.x1), h.floor); parent.dir = -1; await parent.perform('pointAt'); parent.say('On the back.'); }
      h.rot = -Math.PI / 2;
      await wait(0.6);
      break;
    }
    case 'slide': {
      if (it) { it.x = 0; it.sprite.rotation = -0.9; }
      await h.walkTo(-30, 0);
      let ph = 0;
      const x0 = h.x, y0 = h.y;
      await h.perform({ name: 'climbSlide', dur: 1.6, run: () => ({ p: (pose({ lean: 0.6, lL: [Math.sin(ph) * 0.7, -1], lR: [-Math.sin(ph) * 0.7, -1], aL: [2.2, 0.4], aR: [2.4, 0.4] })), f: { mouth: 'smile', eyes: 'wide' } }), tick: (k, dt) => { ph += dt * 10; h.x = x0 + k * 40; h.y = y0 - k * 60; } });
      g.hand.want = true;
      sfx.squish();
      t.fx.label(h.x, h.y - 30, 'caught!', C.greenL);
      h.place(-60, 0);
      await wait(0.4);
      break;
    }
    case 'carryBack': {
      for (let i = 0; i < 3; i++) {
        h.place(WALK.x1 - 10, 0);
        t.fx.poof(h.x, h.y - 10);
        sfx.squish();
        await wait(0.2);
        let ph = 0;
        const sp = 40 + i * 50;
        await h.perform({ name: 'dash', dur: 1.2 - i * 0.2, run: () => ({ p: RUN(ph), f: { mouth: 'smile' } }), tick: (_k, dt) => { ph += dt * 18; h.x = Math.max(-30, h.x - sp * dt); h.dir = -1; } });
      }
      break;
    }
    case 'wipe': {
      t.clearScribbles();
      sfx.splash();
      await wait(0.5);
      for (let i = 0; i < 10; i++) { t.addScribble(h.x + h.dir * 14 + (Math.random() - 0.5) * 30, h.y - 30 * h.scale + (Math.random() - 0.5) * 30); await wait(0.08); }
      break;
    }
    case 'soupArt': {
      for (let i = 0; i < 6; i++) { t.addScribble(h.x + h.dir * 14, h.y - 25 * h.scale + i * 2); await wait(0.1); }
      break;
    }
    case 'puppet': {
      if (it) { it.grounded = true; const s = g.cam; await tween(1.6, (k) => { it.y = TANK.innerTop + 30 + Math.sin(k * 12) * 6; it.x = h.x + 30; g.hand.x = s.sw / 2 + (t.x + it.x - s.x) * s.zoom; g.hand.y = s.sh / 2 + (it.y - it.def.h - 4 - s.y) * s.zoom; g.hand.want = true; }); }
      break;
    }
    case 'alienDance': {
      const s = g.cam; g.hand.want = true;
      await tween(2, (k) => { g.hand.x = s.sw / 2 + Math.sin(k * 20) * 80; g.hand.y = s.sh * 0.3 + Math.abs(Math.sin(k * 16)) * 60; g.cam.shake(1.5); });
      sfx.fanfare();
      break;
    }
    case 'returnStore': {
      const bag = t.addItem(ITEMS.suitcase ?? ITEMS.shopbag, h.x + 14, h.floor, { temp: true });
      bag.grounded = true;
      g.narrator.flash('The pet store says: "Losing teeth is normal. No refunds."');
      await wait(1.5);
      t.removeItem(bag, false);
      break;
    }
    case 'liftBlanket': {
      const s = g.cam; g.hand.want = true; g.hand.holding = true;
      await tween(0.8, (k) => { g.hand.x = s.sw / 2 + (t.x + h.x - 20 - s.x) * s.zoom; g.hand.y = s.sh / 2 + (h.y - 20 - k * 30 - s.y) * s.zoom; });
      g.hand.holding = false;
      h.rot = 0;
      await h.perform('scream');
      break;
    }
    case 'closetMove': {
      const d = t.doors.nursery; if (d) { d.locked = false; d.open = 1; }
      await h.walkTo(0, 1);
      h.view.visible = false;
      sfx.thud(0.3);
      await wait(1.4);
      h.view.visible = true;
      await h.walkTo(100, 1);
      if (d) d.locked = true;
      break;
    }
    case 'stareTeen': {
      g.cam.focus(t.x + h.x, h.y - 20, 3);
      await wait(0.6);
      h.dir = -h.dir;
      await h.perform('hide');
      g.focusTank(t);
      break;
    }
    case 'pizza5': {
      for (let i = 0; i < 5; i++) {
        const p = t.addItem(ITEMS.pizza, h.x + 10, h.floor, { temp: true, y: h.y - 60 });
        p.vx = -40; p.vy = 0; p.grounded = false;
        sfx.whoosh();
        await wait(0.35);
        await h.perform('eat');
        t.removeItem(p, false);
      }
      break;
    }
    case 'bigRoom': { g.cam.shake(3); sfx.thud(0.6); t.fx.label(h.x, h.y - 50, 'still not mine', C.yellow); await wait(1); break; }
    case 'longBus': {
      const bus = t.addItem(ITEMS.bus, WALK.x0, h.floor, { temp: true });
      bus.grounded = true; h.view.visible = false;
      await tween(1.2, (k) => { bus.x = WALK.x0 + k * 400; });
      await wait(0.8);
      await tween(1.2, (k) => { bus.x = WALK.x0 + 400 - k * 400 + 40; });
      h.view.visible = true;
      t.removeItem(bus, false);
      await h.perform('armsCrossed');
      break;
    }
    default: await wait(0.5);
  }
}

/** The best gag in the game: he runs, trips, and goes round and round inside the wheel. */
async function hamsterWheel(c: GagCtx) {
  const { g, tank: t, subject: h } = c;
  const it = c.item;
  if (!it) return;
  it.grounded = true;
  it.x = clamp(h.x + h.dir * 30, WALK.x0 + 24, WALK.x1 - 24);
  const floorY = t.floorY(h.floor);
  const ringR = it.def.h * 0.44;
  const cy = floorY - it.def.h * 0.56;
  it.sprite.visible = false;
  const stand = new Graphics();
  stand.moveTo(it.x - 12, floorY).lineTo(it.x, cy).lineTo(it.x + 12, floorY).stroke({ width: 3.4, color: C.ink, join: 'round' });
  stand.moveTo(it.x - 12, floorY).lineTo(it.x, cy).lineTo(it.x + 12, floorY).stroke({ width: 1.6, color: C.gray, join: 'round' });
  stand.rect(it.x - 15, floorY - 2, 30, 3).fill(C.gray).stroke({ width: 1, color: C.ink });
  const ring = new Sprite(Assets.get('wheelring'));
  ring.anchor.set(0.5);
  ring.scale.set((ringR * 2.15) / ring.texture.height);
  ring.position.set(it.x, cy);
  t.root.addChildAt(stand, t.root.getChildIndex(t.humanLayer));
  t.root.addChildAt(ring, t.root.getChildIndex(t.humanLayer) + 1);
  try {
    await h.walkTo(it.x - 10, h.floor);
    h.dir = 1;
    await h.perform('climbOut');
    h.x = it.x;
    const bottom = cy + ringR - 2 - floorY;
    let spin = 0, ph = 0, speed = 2;
    // he starts jogging and it goes well
    await h.perform({ name: 'wheelRun', dur: 2.2, run: () => ({ p: RUN(ph), f: { mouth: 'smile' } }), start: () => { h.yOff = bottom; }, tick: (_k, dt) => { speed = Math.min(9, speed + dt * 4); ph += dt * speed * 1.6; spin += dt * speed * 0.55; ring.rotation = spin; } });
    // he trips, and the wheel takes him round with it
    sfx.bonk();
    h.say('!!');
    let a = 0;
    await h.perform({
      name: 'wheelLoop', dur: 2.6,
      run: (k) => ({ p: pose({ aL: [2.6 + Math.sin(k * 30), 0.3], aR: [2.4 - Math.sin(k * 30), 0.3], lL: [0.6 * Math.sin(k * 25), -0.3], lR: [-0.6 * Math.sin(k * 25), -0.3] }), f: { eyes: 'wide', mouth: 'open' } }),
      tick: (_k, dt) => {
        a += dt * 9; spin += dt * 9; ring.rotation = spin;
        h.rot = a;
        h.yOff = 0;
        h.x = it.x + Math.sin(a) * (ringR - 9);
        h.y = cy + Math.cos(a) * (ringR - 9) + 9;
        if (Math.floor(a / (Math.PI * 2)) !== Math.floor((a - dt * 9) / (Math.PI * 2))) sfx.squish();
      },
      end: () => { h.rot = 0; },
    });
    // ejected
    h.y = cy; h.yOff = 0;
    h.state = 'held';
    h.drop(150 * (h.x > 0 ? -1 : 1), -380);
    g.cam.shake(4);
    for (let i = 0; i < 90 && (h.state as string) === 'fall'; i++) await wait(1 / 30);
    const slow = { v: 9 };
    void tween(2.5, (k) => { slow.v = 9 * (1 - k); spin += slow.v / 60; ring.rotation = spin; });
    await h.perform('dizzy');
    await h.perform('dizzy');
  } finally {
    h.rot = 0; h.yOff = 0;
    if (h.state !== 'idle' && h.state !== 'act') h.place(h.x, h.floor);
    stand.destroy(); ring.destroy();
  }
  void UPPER;
}
