import { Assets, Container, Graphics, Sprite, Text } from 'pixi.js';
import { C } from '../../art/palette';
import type { Game, Modal } from '../game';
import { button, ui } from '../../ui/dom';

export interface MG {
  g: Game; root: Container; w: number; h: number; cx: number; cy: number;
  panel: Graphics;
  text(s: string, size?: number, color?: number): Text;
  sprite(name: string, h: number): Sprite;
}

/** Run an overlay mini-game. `make` returns the input handlers; call done() to finish. A Skip button is always there. */
export function runMinigame(g: Game, title: string, make: (m: MG, done: () => void) => Omit<Modal, 'view'>, opts: { auto?: boolean; dim?: number } = {}): Promise<void> {
  return new Promise((resolve) => {
    const root = new Container();
    const w = g.cam.sw, h = g.cam.sh;
    const shade = new Graphics().rect(0, 0, w, h).fill({ color: 0x1a0d33, alpha: opts.dim ?? 0.55 });
    const pw = Math.min(w - 20, 460), ph = Math.min(h - 150, 560);
    const panel = new Graphics().roundRect(w / 2 - pw / 2, h / 2 - ph / 2 + 20, pw, ph, 22).fill(0xfff8e1).stroke({ width: 4, color: C.ink });
    root.addChild(shade, panel);
    const m: MG = {
      g, root, w: pw, h: ph, cx: w / 2, cy: h / 2 + 20, panel,
      text: (s, size = 18, color = C.ink) => { const t = new Text({ text: s, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: size, fill: color, align: 'center', wordWrap: true, wordWrapWidth: pw - 30 }, resolution: 2 }); t.anchor.set(0.5); root.addChild(t); return t; },
      sprite: (name, sh) => { const s = new Sprite(Assets.get(name)); s.anchor.set(0.5); s.scale.set(sh / s.texture.height); root.addChild(s); return s; },
    };
    const head = m.text(title, 22);
    head.position.set(w / 2, h / 2 - ph / 2 + 46);
    let finished = false;
    const skip = button('Skip', () => done(), 'btn');
    skip.style.cssText = 'position:absolute;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9';
    const done = () => {
      if (finished) return;
      finished = true;
      skip.remove();
      g.modal = null;
      root.destroy({ children: true });
      g.hand.holding = false;
      resolve();
    };
    const handlers = make(m, done);
    g.overlay.addChild(root);
    g.modal = { view: root, ...handlers };
    ui().append(skip);
    if (opts.auto) setTimeout(done, 300);
  });
}

export const inCircle = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
