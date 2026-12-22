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
export type Backdrop = 'check' | 'gym' | 'bedroom' | 'nursery' | 'playroom' | 'night' | 'garden' | 'road' | 'party';

export function runMinigame(g: Game, title: string, make: (m: MG, done: () => void) => Omit<Modal, 'view'>, opts: { auto?: boolean; dim?: number; bg?: Backdrop } = {}): Promise<void> {
  return new Promise((resolve) => {
    const root = new Container();
    const w = g.cam.sw, h = g.cam.sh;
    const shade = new Graphics().rect(0, 0, w, h).fill({ color: 0x1a0d33, alpha: opts.dim ?? 0.55 });
    const pw = Math.min(w - 20, 460), ph = Math.min(h - 150, 560);
    const px = w / 2 - pw / 2, py = h / 2 - ph / 2 + 20;
    const panel = new Graphics().roundRect(px, py, pw, ph, 22).fill(0xfff8e1);
    const deco = new Graphics();
    backdrop(deco, opts.bg ?? 'check', px, py, pw, ph);
    const mask = new Graphics().roundRect(px, py, pw, ph, 22).fill(0xffffff);
    deco.mask = mask;
    const rim = new Graphics().roundRect(px, py, pw, ph, 22).stroke({ width: 4, color: C.ink });
    // header ribbon
    rim.roundRect(w / 2 - Math.min(pw - 40, 320) / 2, py - 16, Math.min(pw - 40, 320), 46, 14).fill(C.mustard).stroke({ width: 4, color: C.ink });
    root.addChild(shade, panel, deco, mask, rim);
    const m: MG = {
      g, root, w: pw, h: ph, cx: w / 2, cy: h / 2 + 20, panel,
      text: (s, size = 18, color = C.ink) => { const t = new Text({ text: s, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: size, fill: color, align: 'center', wordWrap: true, wordWrapWidth: pw - 30 }, resolution: 2 }); t.anchor.set(0.5); root.addChild(t); return t; },
      sprite: (name, sh) => { const s = new Sprite(Assets.get(name)); s.anchor.set(0.5); s.scale.set(sh / s.texture.height); root.addChild(s); return s; },
    };
    const head = m.text(title, 22);
    head.position.set(w / 2, py + 7);
    let finished = false;
    const skip = button('Skip', () => done(), 'btn');
    skip.style.cssText = 'position:absolute;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9';
    const done = () => {
      if (finished) return;
      finished = true;
      skip.remove();
      g.tray.hide(false);
      g.modal = null;
      root.destroy({ children: true });
      g.hand.holding = false;
      resolve();
    };
    const handlers = make(m, done);
    g.overlay.addChild(root);
    g.modal = { view: root, ...handlers };
    ui().append(skip);
    g.tray.hide(true);
    if (opts.auto) setTimeout(done, 300);
  });
}

export const inCircle = (x: number, y: number, cx: number, cy: number, r: number) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;

/** A light themed pattern inside the mini-game panel. */
function backdrop(g: Graphics, kind: Backdrop, x: number, y: number, w: number, h: number) {
  const band = (c: number, a: number, step: number, size: number) => { for (let i = -h; i < w + h; i += step) g.poly([x + i, y + h, x + i + size, y + h, x + i + size + h * 0.5, y, x + i + h * 0.5, y]).fill({ color: c, alpha: a }); };
  switch (kind) {
    case 'check': for (let i = 0; i < w; i += 28) for (let j = 0; j < h; j += 28) if (((i + j) / 28) % 2 === 0) g.rect(x + i, y + j, 28, 28).fill({ color: C.redL, alpha: 0.14 }); break;
    case 'gym': g.rect(x, y + h * 0.66, w, h * 0.34).fill({ color: C.blueL, alpha: 0.35 }); for (let i = 0; i < w; i += 40) g.rect(x + i, y + h * 0.66, 2, h * 0.34).fill({ color: C.blue, alpha: 0.3 }); break;
    case 'bedroom': for (let i = 14; i < w; i += 34) for (let j = 14; j < h; j += 34) g.star(x + i + ((j / 34) % 2) * 17, y + j, 4, 5, 2.4).fill({ color: C.blue, alpha: 0.2 }); break;
    case 'nursery': for (let i = 0; i < 8; i++) { const cx = x + ((i * 97) % w), cy = y + 60 + ((i * 61) % (h - 80)); for (const [dx, r] of [[-12, 12], [0, 17], [12, 12]] as const) g.circle(cx + dx, cy, r).fill({ color: 0xf4b9c8, alpha: 0.28 }); } break;
    case 'playroom': band(C.yellow, 0.22, 46, 20); break;
    case 'night': g.rect(x, y, w, h).fill(0x2b1d55); for (let i = 0; i < 40; i++) g.circle(x + ((i * 53) % w), y + ((i * 37) % h), 1.4).fill({ color: C.yellow, alpha: 0.7 }); break;
    case 'garden': g.rect(x, y, w, h).fill({ color: C.greenL, alpha: 0.18 }); break;
    case 'road': g.rect(x, y, w, h).fill({ color: C.grayL, alpha: 0.4 }); break;
    case 'party': band(0xf7a8c4, 0.25, 40, 18); for (let i = 0; i < 30; i++) g.circle(x + ((i * 71) % w), y + ((i * 43) % h), 3).fill({ color: [C.yellow, C.blue, C.greenL][i % 3], alpha: 0.5 }); break;
  }
}
