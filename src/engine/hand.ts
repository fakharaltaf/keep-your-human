import { Container, Graphics } from 'pixi.js';
import { C } from '../art/palette';

const OUT = 4.5;
const SKIN = C.greenL, DARK = C.green, NAIL = 0xe2ee9a;

/** The alien's arm: screen space, always enormous. Fingertips sit exactly on the pointer. */
export class Hand {
  view = new Container();
  private arm = new Graphics();
  private palm = new Graphics();
  x = -300; y = -300; // fingertip target (screen px)
  private fx = -300; private fy = -300;
  show = 0; // 0 hidden above the screen, 1 reaching in
  want = false;
  grip = 0; // 0 open, 1 pinching
  holding = false;
  fromSide = false; // reach in from the top right (mini-games) so the arm does not cover the middle
  private pulse = 0;

  constructor() { this.view.addChild(this.arm, this.palm); }

  squeeze() { this.pulse = 1; }

  get tipX() { return this.fx; }
  get tipY() { return this.fy; }

  update(dt: number, sw: number) {
    this.fx = this.x; this.fy = this.y;
    this.show += ((this.want ? 1 : 0) - this.show) * (1 - Math.exp(-dt * (this.want ? 16 : 7)));
    this.pulse = Math.max(0, this.pulse - dt * 4);
    const g = this.holding ? 1 : this.pulse;
    this.grip += (g - this.grip) * (1 - Math.exp(-dt * 20));
    this.view.visible = this.show > 0.01;
    if (this.view.visible) this.draw(sw);
  }

  private draw(sw: number) {
    const tipX = this.fx, tipY = this.fy - (1 - this.show) * (this.fy + 260);
    const shX = this.fromSide ? sw + 60 : sw / 2 + (tipX - sw / 2) * 0.55, shY = this.fromSide ? -40 : -160;
    let dx = tipX - shX, dy = tipY - shY;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const nx = -dy, ny = dx;
    const wx = tipX - dx * 64, wy = tipY - dy * 64;

    const a = this.arm;
    a.clear();
    const pts = [shX + nx * 40, shY + ny * 40, wx + nx * 27, wy + ny * 27, wx - nx * 27, wy - ny * 27, shX - nx * 40, shY - ny * 40];
    a.poly(pts).fill(SKIN).stroke({ width: OUT, color: C.ink, join: 'round' });
    // one shadow tone down the far side, then spots
    a.poly([shX - nx * 40, shY - ny * 40, wx - nx * 27, wy - ny * 27, wx - nx * 14, wy - ny * 14, shX - nx * 16, shY - ny * 16]).fill({ color: DARK, alpha: 0.45 });
    for (let i = 1; i < 7; i++) {
      const t = i / 7, px = shX + (wx - shX) * t, py = shY + (wy - shY) * t, off = (i % 2 ? 14 : -8) * (1 - t * 0.3);
      a.circle(px + nx * off, py + ny * off, 6 - t * 2).fill(DARK);
    }

    const p = this.palm;
    p.clear();
    p.position.set(wx, wy);
    p.rotation = Math.atan2(dy, dx) - Math.PI / 2;
    const gr = this.grip;
    const fingers: [number, number, number][] = [-0.38, 0, 0.38].map((s, i) => [s * (1 - gr * 0.75), i === 1 ? 40 - gr * 6 : 34 - gr * 5, (i - 1) * 12 * (1 - gr * 0.55)]);
    const thumb = { x: -24, y: 18, a: -0.9 + gr * 0.75, l: 26 };
    const tipOf = (bx: number, by: number, ang: number, l: number) => [bx + Math.sin(ang) * l, by + Math.cos(ang) * l] as const;
    const strokeFingers = (w: number, color: number) => {
      for (const [ang, l, bx] of fingers) { const [ex, ey] = tipOf(bx, 26, ang, l); p.moveTo(bx, 26).lineTo(ex, ey).stroke({ width: w, color, cap: 'round' }); }
      const [ex, ey] = tipOf(thumb.x, thumb.y, thumb.a, thumb.l);
      p.moveTo(thumb.x, thumb.y).lineTo(ex, ey).stroke({ width: w * 0.95, color, cap: 'round' });
    };
    strokeFingers(17 + OUT * 2, C.ink);
    p.ellipse(0, 16, 30, 24).fill(SKIN).stroke({ width: OUT, color: C.ink });
    strokeFingers(17, SKIN);
    for (const [ang, l, bx] of fingers) {
      const [ex, ey] = tipOf(bx, 26, ang, l - 4);
      p.circle(ex, ey, 4.5).fill(NAIL).stroke({ width: 2, color: C.ink });
      const [kx, ky] = tipOf(bx, 26, ang, l * 0.45);
      p.moveTo(kx - 4, ky).lineTo(kx + 4, ky).stroke({ width: 2, color: DARK, cap: 'round' });
    }
    p.circle(-8, 10, 5).fill(DARK);
    p.circle(10, 4, 3.5).fill(DARK);
  }
}
