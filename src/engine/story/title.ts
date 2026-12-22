import { Container, Graphics, Text } from 'pixi.js';
import { STORE } from '../../data/looks';
import { drawHuman, pose } from '../../art/humanArt';
import { C } from '../../art/palette';
import { EMPTY_NEEDS } from '../state';
import { askName } from '../../ui/dialog';
import { button, el } from '../../ui/dom';
import { sfx, unlockAudio } from '../audio';
import { music } from '../music';
import type { Story } from './runner';
import { wait } from '../util';

/** Title screen: a pet store shelf. Tap a human to adopt him, then name him. */
export async function titleScreen(st: Story) {
  const g = st.g;
  const title = document.getElementById('title')!;
  g.hud.hidden(true);
  g.tray.set('hidden');
  g.storyPhase = 'cinema';
  if (st.s.started) {
    title.replaceChildren(el('h1', {}, 'Keep Your Human', el('small', { text: st.s.chapter > 28 ? `Generation ${st.s.generation}` : st.s.chapter >= 15 ? 'Part 2: Growing Up' : 'A pet care guide' })), el('div', { class: 'row' }, button('Continue', () => res?.(), 'btn primary')));
    title.className = 'show';
    let res: (() => void) | null = null;
    await new Promise<void>((r) => { res = r; if (st.auto) r(); });
    unlockAudio();
    music.start();
    title.className = '';
    g.hud.hidden(false);
    return;
  }
  // the store
  const scene = new Container();
  const W = () => g.cam.sw, H = () => g.cam.sh;
  const bg = new Graphics();
  const cages: { box: Graphics; fig: Graphics; x: number; y: number; w: number; h: number; look: (typeof STORE)[number]; phase: number }[] = [];
  scene.addChild(bg);
  const sign = new Text({ text: 'PET STORE · HUMANS', style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 30, fill: C.yellow, stroke: { color: C.ink, width: 6, join: 'round' } }, resolution: 2 });
  sign.anchor.set(0.5);
  scene.addChild(sign);
  for (const look of STORE) {
    const box = new Graphics(), fig = new Graphics();
    scene.addChild(box, fig);
    cages.push({ box, fig, x: 0, y: 0, w: 0, h: 0, look, phase: Math.random() * 6 });
  }
  const layout = () => {
    const w = W(), h = H();
    bg.clear();
    bg.rect(0, 0, w, h).fill(0x3fb8af);
    for (let x = 0; x < w; x += 46) bg.rect(x, 0, 23, h).fill({ color: 0x52c7be, alpha: 0.6 });
    const cols = w > h ? 4 : 2;
    const cw = Math.min(160, (w - 40) / cols - 14), ch = cw * 1.15;
    const rows = Math.ceil(cages.length / cols);
    const top = h * 0.5 - (rows * (ch + 34)) / 2 + 20;
    cages.forEach((c, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      c.w = cw; c.h = ch;
      c.x = w / 2 + (col - (cols - 1) / 2) * (cw + 14);
      c.y = top + row * (ch + 34) + ch;
      bg.roundRect(c.x - cw / 2 - 12, c.y + 4, cw + 24, 14, 6).fill(C.brownL).stroke({ width: 3, color: C.ink });
      c.box.clear();
      c.box.rect(c.x - cw / 2, c.y - ch, cw, ch).fill(0xe3f4fb).stroke({ width: 3, color: C.ink });
      c.box.rect(c.x - cw / 2, c.y - 12, cw, 12).fill(C.sand).stroke({ width: 2, color: C.ink });
      c.box.rect(c.x - cw / 2, c.y - ch, cw, 8).fill(C.grayD);
      c.box.roundRect(c.x + cw / 2 - 34, c.y - ch + 14, 30, 18, 4).fill(C.white).stroke({ width: 2, color: C.ink });
    });
    sign.position.set(w / 2, Math.max(70, top - 70));
    sign.scale.set(Math.min(1, w / 520));
  };
  layout();
  g.overlay.addChild(scene);
  title.replaceChildren(el('h1', {}, 'Keep Your Human', el('small', { text: 'You are a giant alien child. You just bought a pet.' })), el('div', { class: 'hint', text: 'Tap a human to adopt him' }));
  title.className = 'show';
  let t = 0;
  let chosen: number | null = null;
  const pick = new Promise<number>((res) => {
    g.modal = {
      view: scene, handIn: true,
      down: () => {}, move: () => {},
      up: (x, y) => { const i = cages.findIndex((c) => Math.abs(x - c.x) < c.w / 2 && y < c.y && y > c.y - c.h); if (i >= 0) { chosen = i; sfx.squish(); res(i); } },
      update: (dt) => {
        t += dt;
        if (scene.width && (scene.children[0] as Graphics).width !== W()) layout();
        cages.forEach((c, i) => {
          const s = (c.h * 0.6) / 50;
          const p = chosen === i ? pose({ aL: [2.8, 0.2], aR: [2.8, 0.2], hop: -Math.abs(Math.sin(t * 10)) * 4 }) : (Math.floor(t / 3 + c.phase) % 3 === 0 ? pose({ aR: [2.7, 0.5 + 0.5 * Math.sin(t * 12)], head: -0.3 }) : pose({ lean: 0.05 * Math.sin(t + c.phase), head: 0.2 * Math.sin(t * 0.7 + c.phase) }));
          drawHuman(c.fig, p, { eyes: Math.sin(t * 2 + i) > 0.97 ? 'closed' : 'open', mouth: chosen === i ? 'smile' : 'line' }, c.look, { head: 1, outfit: 'basic' });
          c.fig.position.set(c.x, c.y - 12);
          c.fig.scale.set(s * (i % 2 ? -1 : 1), s);
        });
      },
    };
    if (st.auto) res(0);
  });
  const i = await pick;
  unlockAudio();
  music.start();
  await wait(0.5);
  const name = st.auto ? 'Bob' : await askName('Name your human', 'e.g. Bob', 'Bob');
  g.modal = null;
  scene.destroy({ children: true });
  title.className = '';
  g.hud.hidden(false);
  const s = st.s;
  s.started = true;
  g.spawnHuman({ id: 'h1', name, look: { ...STORE[i] }, stage: 'adult', age: 25, needs: EMPTY_NEEDS(), tank: 0, x: -60, floor: 0, traits: [], role: 'main', outfit: 'basic', gen: 1 });
  g.home.setLabel(name);
  g.save();
}
