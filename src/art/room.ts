import { Container, Graphics } from 'pixi.js';
import { ROOM, TANK } from '../data/config';
import { C, seeded } from './palette';

const LINE = 3.2; // outline for big alien-scale objects

/** The alien child's bedroom: everything behind the tank. */
export function drawRoom(): Container {
  const c = new Container();
  const g = new Graphics();
  const rnd = seeded(7);
  const W = ROOM.right - ROOM.left, H = ROOM.bottom - ROOM.top;

  // mottled purple wall
  g.rect(ROOM.left, ROOM.top, W, H).fill(C.purple);
  for (let i = 0; i < 900; i++) {
    const x = ROOM.left + rnd() * W, y = ROOM.top + rnd() * H, r = 18 + rnd() * 70;
    g.circle(x, y, r).fill({ color: rnd() < 0.5 ? 0x7d5ba0 : 0x9675b6, alpha: 0.35 + rnd() * 0.3 });
  }
  // alien floor
  g.rect(ROOM.left, 600, W, ROOM.bottom - 600).fill(C.purpleD);
  g.moveTo(ROOM.left, 600).lineTo(ROOM.right, 600).stroke({ width: LINE, color: C.ink });

  // window behind the tank
  const wx = -135, wy = -340, ww = 270, wh = 300;
  g.roundRect(wx - 14, wy - 14, ww + 28, wh + 28, 26).fill(C.teal).stroke({ width: LINE, color: C.ink });
  g.roundRect(wx, wy, ww, wh, 16).fill(0x3d2466).stroke({ width: LINE, color: C.ink });
  for (let i = 0; i < 40; i++) g.circle(wx + 10 + rnd() * (ww - 20), wy + 10 + rnd() * (wh - 20), 0.8 + rnd() * 1.6).fill({ color: C.yellow, alpha: 0.5 + rnd() * 0.5 });
  // ringed planet
  const ring = (from: number, to: number) => {
    for (let k = 0; k <= 24; k++) {
      const a = from + (to - from) * (k / 24), x = wx + 80 + Math.cos(a) * 62, y = wy + 94 + Math.sin(a) * 15;
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke({ width: 9, color: C.ink, cap: 'round' });
    for (let k = 0; k <= 24; k++) {
      const a = from + (to - from) * (k / 24), x = wx + 80 + Math.cos(a) * 62, y = wy + 94 + Math.sin(a) * 15;
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke({ width: 4.5, color: C.mustard, cap: 'round' });
  };
  ring(Math.PI, Math.PI * 2);
  g.circle(wx + 80, wy + 90, 40).fill(C.orangeL).stroke({ width: LINE, color: C.ink });
  g.circle(wx + 66, wy + 78, 9).fill({ color: C.orange, alpha: 0.7 });
  g.circle(wx + 94, wy + 104, 6).fill({ color: C.orange, alpha: 0.7 });
  ring(0, Math.PI);
  // moons
  g.circle(wx + 200, wy + 70, 22).fill(C.grayL).stroke({ width: LINE, color: C.ink });
  g.circle(wx + 193, wy + 64, 5).fill(C.gray);
  g.circle(wx + 230, wy + 150, 11).fill(C.blueL).stroke({ width: LINE * 0.8, color: C.ink });
  g.circle(wx + 150, wy + 200, 7).fill(C.purpleL).stroke({ width: LINE * 0.7, color: C.ink });
  // window cross bars
  g.rect(wx + ww / 2 - 5, wy, 10, wh).fill(C.teal).stroke({ width: LINE, color: C.ink });
  g.rect(wx, wy + wh * 0.55 - 5, ww, 10).fill(C.teal).stroke({ width: LINE, color: C.ink });
  // mustard curtains
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? wx - 70 : wx + ww + 70, x1 = side < 0 ? wx + 10 : wx + ww - 10;
    g.moveTo(x0, wy - 40).lineTo(x1, wy - 40);
    for (let y = wy - 40; y <= wy + wh + 60; y += 40) g.quadraticCurveTo(x1 - side * 12, y + 20, x1 + side * 18 * Math.sin(y / 50), y + 40);
    g.lineTo(x0, wy + wh + 100).closePath().fill(C.mustard).stroke({ width: LINE, color: C.ink, join: 'round' });
    for (let k = 1; k < 3; k++) {
      const fx = x0 + (x1 - x0) * (k / 3);
      g.moveTo(fx, wy - 30).quadraticCurveTo(fx + side * 10, wy + wh / 2, fx, wy + wh + 80).stroke({ width: 2, color: 0xc98f10 });
    }
  }
  g.roundRect(wx - 110, wy - 52, ww + 220, 16, 8).fill(C.tealD).stroke({ width: LINE, color: C.ink });

  // shelf the tank stands on
  const sy = TANK.frontY + TANK.baseH;
  // one long shelf for the whole row of tanks
  g.roundRect(ROOM.left + 40, sy, ROOM.right - ROOM.left - 80, 20, 6).fill(C.teal).stroke({ width: LINE, color: C.ink });
  for (let k = -6; k <= 6; k++) for (const bx of [k * 430 - 200, k * 430 + 180]) if (bx > ROOM.left + 60 && bx < ROOM.right - 80) g.poly([bx, sy + 20, bx + 20, sy + 20, bx + 20, sy + 90]).fill(C.tealD).stroke({ width: LINE, color: C.ink, join: 'round' });

  // teal dresser below
  g.roundRect(-380, 250, 760, 360, 22).fill(C.teal).stroke({ width: LINE, color: C.ink });
  for (let i = 0; i < 3; i++) {
    g.roundRect(-345, 280 + i * 105, 690, 85, 12).fill(0x52c7be).stroke({ width: LINE, color: C.ink });
    for (const kx of [-110, 110]) g.circle(kx, 322 + i * 105, 11).fill(C.mustard).stroke({ width: LINE, color: C.ink });
  }
  // alien toys on the dresser: a squishy blob and a tentacle lamp
  g.ellipse(-250, 238, 46, 20).fill(C.redL).stroke({ width: LINE, color: C.ink });
  g.circle(-262, 232, 4.5).fill(C.ink); g.circle(-238, 232, 4.5).fill(C.ink);
  const lamp = () => g.moveTo(320, 250).bezierCurveTo(300, 170, 380, 130, 340, 40);
  lamp().stroke({ width: 14 + LINE * 2, color: C.ink, cap: 'round' });
  lamp().stroke({ width: 14, color: C.tealD, cap: 'round' });
  g.ellipse(340, 30, 36, 22).fill(C.yellow).stroke({ width: LINE, color: C.ink });

  // poster on the left wall (seen on wider screens)
  g.roundRect(-560, -320, 200, 260, 10).fill(C.blueL).stroke({ width: LINE, color: C.ink });
  g.circle(-460, -210, 60).fill(C.greenL).stroke({ width: LINE, color: C.ink });
  for (const ex of [-485, -460, -435]) { g.circle(ex, -225, 11).fill(C.white).stroke({ width: 2.5, color: C.ink }); g.circle(ex, -222, 5).fill(C.ink); }
  g.moveTo(-490, -185).quadraticCurveTo(-460, -165, -430, -185).stroke({ width: 3, color: C.ink, cap: 'round' });
  g.roundRect(-540, -120, 160, 36, 8).fill(C.mustard).stroke({ width: LINE, color: C.ink });

  // alien bed on the far left
  g.roundRect(-900, 430, 420, 170, 30).fill(C.teal).stroke({ width: LINE, color: C.ink });
  g.roundRect(-880, 390, 380, 70, 30).fill(C.purpleL).stroke({ width: LINE, color: C.ink });
  g.ellipse(-820, 395, 60, 30).fill(C.white).stroke({ width: LINE, color: C.ink });

  // lava lamp on the shelf's right, an alien plant with an eye on the left
  g.roundRect(250, 104, 34, 8, 3).fill(C.grayD).stroke({ width: LINE, color: C.ink });
  g.poly([256, 104, 278, 104, 286, 40, 248, 40]).fill(0x9b5de5).stroke({ width: LINE, color: C.ink, join: 'round' });
  g.circle(262, 84, 7).fill(C.orangeL); g.circle(272, 60, 9).fill(C.orangeL); g.circle(260, 50, 4).fill(C.orangeL);
  g.roundRect(244, 30, 46, 12, 5).fill(C.grayD).stroke({ width: LINE, color: C.ink });
  g.roundRect(-290, 100, 46, 40, 8).fill(C.redL).stroke({ width: LINE, color: C.ink });
  for (const [dx, h0, c] of [[-18, 60, C.green], [0, 80, C.greenL], [16, 54, C.green]] as const) {
    g.moveTo(-267 + dx * 0.4, 100).quadraticCurveTo(-267 + dx, 100 - h0 * 0.6, -267 + dx * 1.6, 100 - h0).stroke({ width: 9 + LINE * 2, color: C.ink, cap: 'round' });
    g.moveTo(-267 + dx * 0.4, 100).quadraticCurveTo(-267 + dx, 100 - h0 * 0.6, -267 + dx * 1.6, 100 - h0).stroke({ width: 9, color: c, cap: 'round' });
  }
  g.circle(-267, 14, 13).fill(C.white).stroke({ width: LINE, color: C.ink });
  g.circle(-264, 16, 6).fill(C.ink);
  // books with alien lettering on the dresser
  for (const [i, c] of [C.blue, C.mustard, C.redL, C.purpleL].entries()) {
    g.roundRect(60 + i * 22, 190 - (i % 2) * 8, 20, 60 + (i % 2) * 8, 3).fill(c).stroke({ width: LINE, color: C.ink });
    g.circle(70 + i * 22, 214 - (i % 2) * 8, 4).stroke({ width: 2, color: C.ink });
  }

  // repeating decoration along the rest of the wall, between tank slots
  for (let k = -14; k <= 14; k++) {
    if (Math.abs(k) < 2) continue;
    const x = k * 430 + 215, kind = ((k % 4) + 4) % 4;
    if (kind === 0) { g.roundRect(x - 60, -330, 120, 90, 8).fill(C.brownL).stroke({ width: LINE, color: C.ink }); g.rect(x - 48, -318, 96, 66).fill(C.blueL); g.circle(x - 12, -290, 16).fill(C.greenL).stroke({ width: 2, color: C.ink }); g.circle(x + 18, -282, 12).fill(C.greenL).stroke({ width: 2, color: C.ink }); }
    if (kind === 1) { g.circle(x, -290, 46).fill(C.white).stroke({ width: LINE, color: C.ink }); g.moveTo(x, -290).lineTo(x, -320).moveTo(x, -290).lineTo(x + 22, -280).stroke({ width: 4, color: C.ink, cap: 'round' }); for (let a = 0; a < 3; a++) g.circle(x + Math.cos(a * 2.1) * 34, -290 + Math.sin(a * 2.1) * 34, 4).fill(C.ink); }
    if (kind === 2) { g.roundRect(x - 80, -250, 160, 14, 5).fill(C.tealD).stroke({ width: LINE, color: C.ink }); g.roundRect(x - 60, -300, 30, 50, 6).fill(C.mustard).stroke({ width: LINE, color: C.ink }); g.circle(x + 20, -272, 22).fill(C.purpleL).stroke({ width: LINE, color: C.ink }); g.circle(x + 20, -276, 6).fill(C.ink); }
    if (kind === 3) { g.roundRect(x - 70, -360, 140, 180, 10).fill(C.orangeL).stroke({ width: LINE, color: C.ink }); g.star(x, -280, 5, 44, 20).fill(C.yellow).stroke({ width: LINE, color: C.ink }); }
  }
  // round alien rug and a toy ship on the right
  g.ellipse(560, 650, 260, 50).fill(C.mustard).stroke({ width: LINE, color: C.ink });
  g.roundRect(420, -300, 220, 280, 110).fill(C.tealD).stroke({ width: LINE, color: C.ink });
  g.ellipse(530, -160, 70, 26).fill(C.grayL).stroke({ width: LINE, color: C.ink });
  g.ellipse(530, -175, 34, 26).fill(C.blueL).stroke({ width: LINE, color: C.ink });
  c.addChild(g);
  return c;
}

const T = TANK;
const GLASS = 0xbfe6f5;

/** Tank parts behind the human: back wall, side glass, sand floor. */
export function drawTankBack(): Graphics {
  const g = new Graphics();
  const L = T.left, R = T.right, i = T.inset;
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? L : R, x1 = s < 0 ? L + i : R - i;
    g.poly([x0, T.top, x1, T.top + i * 0.6, x1, T.backY, x0, T.frontY]).fill({ color: GLASS, alpha: 0.55 }).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  }
  g.rect(L + i, T.top + i * 0.6, R - L - i * 2, T.backY - T.top - i * 0.6).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  // sand floor seen from slightly above
  g.poly([L, T.frontY, L + i, T.backY, R - i, T.backY, R, T.frontY]).fill(C.sand).stroke({ width: 1.4, color: C.ink, join: 'round' });
  const rnd = seeded(3);
  for (let k = 0; k < 60; k++) g.circle(L + 10 + rnd() * (R - L - 20), T.backY + 2 + rnd() * (T.frontY - T.backY - 4), 0.6 + rnd() * 0.7).fill(C.sandD);
  return g;
}

/** Tank parts in front of the human: sand base face and black frame. */
export function drawTankFront(): Graphics {
  const g = new Graphics();
  const L = T.left, R = T.right, F = 7;
  g.rect(L, T.frontY, R - L, T.baseH).fill(C.sandD).stroke({ width: 1.6, color: C.ink });
  const rnd = seeded(5);
  for (let k = 0; k < 40; k++) g.circle(L + 6 + rnd() * (R - L - 12), T.frontY + 4 + rnd() * (T.baseH - 8), 0.8 + rnd()).fill({ color: C.brownL, alpha: 0.5 });
  g.rect(L - F / 2, T.frontY + T.baseH - 6, R - L + F, 8).fill(C.grayD).stroke({ width: 1.6, color: C.ink });
  // front posts and top rim (the front glass is cut away, dollhouse style)
  g.rect(L - F / 2, T.top - F / 2, F, T.frontY + T.baseH - T.top).fill(C.grayD).stroke({ width: 1.6, color: C.ink });
  g.rect(R - F / 2, T.top - F / 2, F, T.frontY + T.baseH - T.top).fill(C.grayD).stroke({ width: 1.6, color: C.ink });
  g.rect(L - F / 2, T.top - F / 2, R - L + F, F).fill(C.grayD).stroke({ width: 1.6, color: C.ink });
  for (const x of [L - 1.5, R - 1.5]) g.rect(x, T.top + 4, 1.6, T.frontY + T.baseH - T.top - 10).fill({ color: 0x8a8a8a, alpha: 0.9 });
  g.rect(L + 4, T.top - 2.2, R - L - 8, 1.4).fill({ color: 0x8a8a8a, alpha: 0.9 });
  for (const [x, y] of [[L, T.top], [R, T.top], [L, T.frontY + T.baseH - 2], [R, T.frontY + T.baseH - 2]] as const) g.circle(x, y, 2).fill(C.gray).stroke({ width: 1, color: C.ink });
  // glints on the side glass
  for (const s of [-1, 1]) {
    const x = s < 0 ? L + 6 : R - 10;
    g.moveTo(x, T.top + 20).lineTo(x + 4, T.top + 12).stroke({ width: 2, color: C.white, alpha: 0.8, cap: 'round' });
    g.moveTo(x, T.top + 34).lineTo(x + 4, T.top + 26).stroke({ width: 1.2, color: C.white, alpha: 0.6, cap: 'round' });
  }
  return g;
}
