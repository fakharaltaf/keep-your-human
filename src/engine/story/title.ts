import { drawFigure } from '../../art/rig';
import { Container, Graphics, Text } from 'pixi.js';
import { STORE } from '../../data/looks';
import { chapter } from '../../data/chapters';
import { drawHuman, pose } from '../../art/humanArt';
import { C } from '../../art/palette';
import { EMPTY_NEEDS } from '../state';
import { askName, askPronoun } from '../../ui/dialog';
import { narrateAbout } from '../pronouns';
import { button, el } from '../../ui/dom';
import { sfx, unlockAudio } from '../audio';
import { music } from '../music';
import type { Story } from './runner';
import { tween, wait } from '../util';

/** Title screen: a pet store shelf. Tap a human to adopt him, then name him. */
export async function titleScreen(st: Story) {
  const g = st.g;
  const title = document.getElementById('title')!;
  g.hud.hidden(true);
  g.tray.set('hidden');
  g.storyPhase = 'cinema';
  if (st.s.started) {
    const ch = chapter(st.s.chapter);
    const where = st.s.chapter > 28 ? `Generation ${st.s.generation}` : `Chapter ${st.s.chapter}${ch ? ` · ${ch.title}` : ''}`;
    const who = g.byRole('main')?.name ?? '';
    title.replaceChildren(el('h1', {}, 'Keep Your Human', el('small', { text: st.s.chapter > 28 ? 'Generations' : st.s.chapter >= 15 ? 'Part 2: Growing Up' : 'A pet care guide' })), el('div', { class: 'row', style: 'flex-direction:column;align-items:center;gap:6px' }, el('div', { class: 'hint', text: `${where} · Day ${st.s.day}${who ? ` · ${who}` : ''}` }), button('Continue', () => res?.(), 'btn primary')));
    title.className = 'show';
    let res: (() => void) | null = null;
    await new Promise<void>((r) => { res = r; if (st.auto) r(); });
    unlockAudio();
    music.start();
    title.className = '';
    g.hud.hidden(false);
    for (const h of g.humans) if (!h.s.pronoun && ['main', 'friend', 'child', 'gen'].includes(h.s.role)) h.s.pronoun = st.auto ? 'he' : await askPronoun(h.name);
    g.save();
    return;
  }
  // the store
  const scene = new Container();
  const W = () => g.cam.sw, H = () => g.cam.sh;
  const bg = new Graphics();
  const fg = new Graphics();
  const names = ['Bob', 'Kai', 'Robin', 'Sam'];
  const cages: { box: Graphics; fig: Container; x: number; y: number; w: number; h: number; look: (typeof STORE)[number]; phase: number; tag: Text }[] = [];
  scene.addChild(bg);
  const sign = new Text({ text: 'HUMANS', style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 54, fill: C.yellow, stroke: { color: C.ink, width: 8, join: 'round' }, letterSpacing: 4 }, resolution: 2 });
  sign.anchor.set(0.5);
  const sub = new Text({ text: 'fresh today · low maintenance*', style: { fontFamily: 'Fredoka', fontWeight: '600', fontSize: 15, fill: C.white, stroke: { color: C.ink, width: 4, join: 'round' } }, resolution: 2 });
  sub.anchor.set(0.5);
  const fine = new Text({ text: '*not true', style: { fontFamily: 'Fredoka', fontWeight: '600', fontSize: 11, fill: C.white, stroke: { color: C.ink, width: 3 } }, resolution: 2 });
  fine.anchor.set(0.5);
  for (const [i, look] of STORE.entries()) {
    const box = new Graphics(), fig = new Container();
    const tag = new Text({ text: names[i], style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 13, fill: C.ink }, resolution: 2 });
    tag.anchor.set(0.5);
    scene.addChild(box, fig, tag);
    cages.push({ box, fig, x: 0, y: 0, w: 0, h: 0, look, phase: Math.random() * 6, tag });
  }
  scene.addChild(sign, sub, fine, fg);
  let lastW = 0, lastH = 0;
  const glyph = (gr: Graphics, x: number, y: number, k: number) => {
    gr.circle(x, y, 3.4).stroke({ width: 1.6, color: C.ink });
    gr.moveTo(x - 4, y + 5 + k).lineTo(x + 4, y + 5 - k).stroke({ width: 1.6, color: C.ink });
  };
  const layout = () => {
    const w = W(), h = H();
    lastW = w; lastH = h;
    bg.clear();
    // wallpaper and floor
    bg.rect(0, 0, w, h).fill(0xf6e7b8);
    for (let x = -h; x < w; x += 54) bg.poly([x, 0, x + 26, 0, x + 26 + h * 0.6, h, x + h * 0.6, h]).fill({ color: C.mustard, alpha: 0.35 });
    const floorY = h * 0.86;
    bg.rect(0, floorY, w, h - floorY).fill(C.brownL).stroke({ width: 3, color: C.ink });
    for (let x = 0; x < w; x += 70) bg.moveTo(x, floorY).lineTo(x - 30, h).stroke({ width: 2, color: C.brown });
    const cols = w > h ? 4 : 2;
    const cw = Math.min(170, (w - 40) / cols - 18), ch = cw * 1.05;
    const rows = Math.ceil(cages.length / cols);
    const top = Math.max(h * 0.34, h * 0.56 - (rows * (ch + 46)) / 2);
    // hanging sign
    const sy = Math.max(70, top - 92);
    bg.moveTo(w / 2 - 110, 0).lineTo(w / 2 - 110, sy - 34).moveTo(w / 2 + 110, 0).lineTo(w / 2 + 110, sy - 34).stroke({ width: 3, color: C.ink });
    bg.roundRect(w / 2 - 170, sy - 40, 340, 96, 18).fill(C.purple).stroke({ width: 4, color: C.ink });
    bg.roundRect(w / 2 - 160, sy - 30, 320, 76, 12).stroke({ width: 2, color: C.purpleL });
    sign.position.set(w / 2, sy - 2); sign.scale.set(Math.min(1, w / 420));
    sub.position.set(w / 2, sy + 36); sub.scale.set(Math.min(1, w / 420));
    fine.position.set(w / 2 + 150 * Math.min(1, w / 420), sy + 64);
    cages.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      c.w = cw; c.h = ch;
      c.x = w / 2 + (col - (cols - 1) / 2) * (cw + 18);
      c.y = top + row * (ch + 46) + ch;
      // shelf board with brackets
      bg.roundRect(c.x - cw / 2 - 14, c.y + 2, cw + 28, 14, 5).fill(C.brownL).stroke({ width: 3, color: C.ink });
      for (const bx of [c.x - cw / 2, c.x + cw / 2 - 12]) bg.poly([bx, c.y + 16, bx + 12, c.y + 16, bx + 12, c.y + 34]).fill(C.brown).stroke({ width: 2, color: C.ink, join: 'round' });
      const b = c.box;
      b.clear();
      b.rect(c.x - cw / 2, c.y - ch, cw, ch).fill({ color: 0xe3f4fb, alpha: 0.85 });
      for (const k of [0.2, 0.32]) b.poly([c.x - cw / 2 + cw * k, c.y, c.x - cw / 2 + cw * k + 8, c.y, c.x - cw / 2 + cw * k + 30, c.y - ch, c.x - cw / 2 + cw * k + 22, c.y - ch]).fill({ color: 0xffffff, alpha: 0.5 });
      b.rect(c.x - cw / 2, c.y - 14, cw, 14).fill(C.sand).stroke({ width: 2, color: C.ink });
      b.rect(c.x - cw / 2 - 4, c.y - ch - 4, cw + 8, ch + 4).stroke({ width: 5, color: C.grayD });
      b.rect(c.x - cw / 2 - 4, c.y - ch - 4, cw + 8, ch + 4).stroke({ width: 1.5, color: C.ink });
      // price tag with alien numbers
      const tx = c.x + cw / 2 - 26, ty = c.y - ch + 10;
      b.moveTo(tx + 12, ty - 4).lineTo(tx + 12, ty + 2).stroke({ width: 1.5, color: C.ink });
      b.roundRect(tx - 2, ty + 2, 30, 22, 4).fill(C.white).stroke({ width: 2, color: C.ink });
      glyph(b, tx + 6, ty + 9, i); glyph(b, tx + 18, ty + 9, -i);
      c.tag.position.set(c.x, c.y + 9);
    });
    // counter with a till
    fg.clear();
    if (w < h) return;
    const cy0 = h * 0.86;
    fg.roundRect(-20, cy0 - 26, Math.min(260, w * 0.34) + 20, h - cy0 + 40, 12).fill(C.teal).stroke({ width: 3, color: C.ink });
    fg.roundRect(18, cy0 - 62, 70, 38, 6).fill(C.grayL).stroke({ width: 3, color: C.ink });
    fg.rect(28, cy0 - 56, 50, 14).fill(0x3d2466);
    fg.circle(40, cy0 - 32, 3).fill(C.redL); fg.circle(52, cy0 - 32, 3).fill(C.yellow); fg.circle(64, cy0 - 32, 3).fill(C.greenL);
  };
  layout();
  g.overlay.addChild(scene);
  title.replaceChildren(el('h1', {}, 'Keep Your Human', el('small', { text: 'You are a giant alien child. You just bought a pet.' })), el('div', { class: 'hint', text: 'Tap a human to take one home' }));
  title.className = 'show';
  let t = 0;
  let chosen: number | null = null;
  let hover = -1;
  const pick = new Promise<number>((res) => {
    const at = (x: number, y: number) => cages.findIndex((c) => Math.abs(x - c.x) < c.w / 2 && y < c.y + 4 && y > c.y - c.h);
    g.modal = {
      view: scene, handIn: true,
      down: () => {}, move: (x, y) => { const k = at(x, y); if (k !== hover && k >= 0) sfx.mumble(2, 1.4); hover = k; },
      up: (x, y) => { const i = at(x, y); if (i >= 0) { chosen = i; sfx.squish(); res(i); } },
      update: (dt) => {
        t += dt;
        if (W() !== lastW || H() !== lastH) layout();
        cages.forEach((c, i) => {
          const s = (c.h * 0.62) / 52;
          const hov = hover === i;
          const p = chosen === i ? pose({ aL: [2.8, 0.2], aR: [2.8, 0.2], hop: -Math.abs(Math.sin(t * 10)) * 4 })
            : hov ? pose({ aR: [2.7, 0.5 + 0.5 * Math.sin(t * 14)], aL: [0.4, 0.3], head: -0.5, hop: -Math.abs(Math.sin(t * 7)) * 1.5 })
            : Math.floor(t / 3 + c.phase) % 4 === 0 ? pose({ aR: [1.55, -0.2 + 0.35 * Math.sin(t * 18)], lean: 0.1 })
            : pose({ lean: 0.05 * Math.sin(t + c.phase), head: 0.2 * Math.sin(t * 0.7 + c.phase), aL: [0.2, 0.2], aR: [-0.1, 0.2] });
          drawFigure(c.fig, p, { eyes: hov || chosen === i ? 'wide' : Math.sin(t * 2 + i) > 0.97 ? 'closed' : 'open', mouth: hov || chosen === i ? 'smile' : 'line' }, c.look, { head: 1, outfit: 'basic' });
          c.fig.position.set(c.x, c.y - 14);
          c.fig.scale.set(s * (c.x < W() / 2 ? 1 : -1), s);
        });
      },
    };
    if (st.auto) res(0);
  });
  const i = await pick;
  unlockAudio();
  music.start();
  await wait(0.5);
  const { name, pronoun } = st.auto ? { name: 'Bob', pronoun: 'he' as const } : await askName('Name your human', 'e.g. Bob', 'Bob');
  g.modal = null;
  scene.destroy({ children: true });
  title.className = '';
  g.hud.hidden(false);
  const s = st.s;
  s.started = true;
  const h = g.spawnHuman({ id: 'h1', name, look: { ...STORE[i] }, stage: 'adult', age: 25, needs: EMPTY_NEEDS(), tank: 0, x: -60, floor: 0, traits: [], role: 'main', outfit: 'basic', gen: 1, pronoun });
  g.home.setLabel(name);
  narrateAbout(pronoun, name);
  g.save();
  if (st.auto) return;
  // the hand carries him home and drops him into the bare tank
  g.focusTank(g.home);
  h.scripted++;
  h.pickUp();
  const c = g.cam;
  g.hand.want = true; g.hand.holding = true;
  await tween(1.4, (k) => {
    const wx = -60, wy = -260 + k * 150;
    h.holdAt(wx, wy + 34, Math.sin(k * 9) * 300);
    g.hand.x = c.sw / 2 + (wx - c.x) * c.zoom; g.hand.y = c.sh / 2 + (wy - c.y) * c.zoom;
  });
  g.hand.holding = false;
  h.drop(0, 0);
  await wait(1.6);
  h.scripted--;
  await st.say(`This is ${name}. ${name} lives in a tank on your shelf now.`);
}
