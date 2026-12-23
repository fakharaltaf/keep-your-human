import { Container, Graphics } from 'pixi.js';
import { C } from './palette';

/** The alien child's enormous face, rising behind a tank. Three eyes, like the poster. */
export class AlienFace {
  view = new Container();
  private g = new Graphics();
  private pupils = new Graphics();
  private k = 0;
  target = 0;
  lookX = 0;
  baseY = -90;
  travel = 260;
  private blinkT = 3;
  constructor() {
    this.view.addChild(this.g, this.pupils);
    const g = this.g;
    g.circle(0, 0, 300).fill(C.greenL).stroke({ width: 6, color: C.ink });
    for (const [x, y, r] of [[-170, 60, 26], [150, 110, 20], [60, -170, 16], [-90, 170, 18], [210, -40, 14]] as const) g.circle(x, y, r).fill(C.green);
    for (const ex of [-110, 0, 110]) g.circle(ex, -110, 44).fill(C.white).stroke({ width: 6, color: C.ink });
    g.moveTo(-60, 40).quadraticCurveTo(0, 70, 60, 40).stroke({ width: 7, color: C.ink, cap: 'round' });
    this.view.visible = false;
  }
  get shown() { return this.k > 0.5; }
  update(dt: number) {
    // ease in and out slowly; a big face should loom, not pop
    const speed = this.target > this.k ? 1.6 : 1.2;
    this.k += (this.target - this.k) * Math.min(1, dt * speed);
    this.view.visible = this.k > 0.01;
    this.view.y = this.baseY + (1 - this.k) * this.travel;
    this.view.alpha = Math.min(1, this.k * 1.6);
    this.blinkT -= dt;
    if (this.blinkT < -0.15) this.blinkT = 2 + Math.random() * 3;
    const p = this.pupils;
    p.clear();
    for (const ex of [-110, 0, 110]) {
      if (this.blinkT < 0) p.roundRect(ex - 46, -116, 92, 14, 7).fill(C.green).stroke({ width: 5, color: C.ink });
      else p.circle(ex + this.lookX * 16, -96, 18).fill(C.ink);
    }
  }
}
