import { Graphics } from 'pixi.js';
import { SLOTS, STAIRS, TANK, UPPER } from '../data/config';
import type { RoomId, TankSave } from '../engine/state';
import { C, seeded } from './palette';

/** Room colours. Theme 0 follows the brief; later themes give each generation's tank its own look. */
export interface RoomLook { wall: number; wall2: number; floor: number; floor2: number; pattern: 'tiles' | 'dots' | 'panels' | 'bath' | 'plain' | 'clouds' | 'stripes' }
type ThemeSet = Partial<Record<RoomId, RoomLook>>;
export const THEMES: ThemeSet[] = [
  {
    kitchen: { wall: C.yellow, wall2: 0xf6d91f, floor: 0xd2693c, floor2: 0xa84f2a, pattern: 'tiles' },
    bedroom: { wall: C.blueL, wall2: C.blue, floor: C.brownL, floor2: 0x8a6230, pattern: 'dots' },
    living: { wall: C.orangeL, wall2: C.orange, floor: C.green, floor2: 0x4a8527, pattern: 'panels' },
    closet: { wall: C.purpleL, wall2: C.purple, floor: C.purple, floor2: C.purpleD, pattern: 'stripes' },
    bathroom: { wall: 0x7fd8d0, wall2: C.blueD, floor: C.blueD, floor2: C.white, pattern: 'bath' },
    nursery: { wall: 0xfadcbc, wall2: 0xf4b9c8, floor: 0xe9c98f, floor2: C.sandD, pattern: 'clouds' },
  },
  {
    kitchen: { wall: C.greenL, wall2: C.green, floor: C.grayL, floor2: C.gray, pattern: 'tiles' },
    bedroom: { wall: C.purpleL, wall2: C.purple, floor: C.brownL, floor2: C.brown, pattern: 'stripes' },
    living: { wall: C.redL, wall2: C.red, floor: C.blueD, floor2: 0x173e7c, pattern: 'panels' },
    closet: { wall: C.yellow, wall2: C.mustard, floor: C.orange, floor2: C.orangeL, pattern: 'dots' },
    bathroom: { wall: C.white, wall2: C.redL, floor: C.redL, floor2: C.white, pattern: 'bath' },
    nursery: { wall: C.blueL, wall2: C.white, floor: C.sand, floor2: C.sandD, pattern: 'clouds' },
  },
  {
    kitchen: { wall: C.blueL, wall2: C.blue, floor: C.yellow, floor2: C.mustard, pattern: 'tiles' },
    bedroom: { wall: C.orangeL, wall2: C.orange, floor: C.green, floor2: 0x4a8527, pattern: 'dots' },
    living: { wall: C.purpleL, wall2: C.purple, floor: C.brownL, floor2: C.brown, pattern: 'panels' },
    closet: { wall: C.greenL, wall2: C.green, floor: C.grayL, floor2: C.gray, pattern: 'stripes' },
    bathroom: { wall: C.yellow, wall2: C.blueD, floor: C.blueD, floor2: C.yellow, pattern: 'bath' },
    nursery: { wall: C.white, wall2: C.purpleL, floor: C.purpleL, floor2: C.purple, pattern: 'clouds' },
  },
];

export const ROOM_SLOT: Record<string, { floor: number; slot: keyof typeof SLOTS }> = {
  kitchen: { floor: 0, slot: 'A' }, living: { floor: 0, slot: 'B' }, bedroom: { floor: 0, slot: 'C' },
  bathroom: { floor: 1, slot: 'A' }, closet: { floor: 1, slot: 'B' }, nursery: { floor: 1, slot: 'C' },
};

/** Walls with doors, built along with their room. */
export const DOORS = [
  { id: 'bedroom', floor: 0, x: 50 },
  { id: 'bathroom', floor: 1, x: -50 },
  { id: 'nursery', floor: 1, x: 50 },
] as const;

const L = TANK.left, R = TANK.right, IN = TANK.inset;
const LINE = { width: 1.4, color: C.ink, join: 'round' as const };

/** Floor polygon slice between x0 and x1 for a floor whose surface runs from yBack to yFront. */
function floorSlice(x0: number, x1: number, yBack: number, yFront: number) {
  const bx0 = Math.max(x0, L + IN), bx1 = Math.min(x1, R - IN);
  const fx0 = x0 <= L + IN ? L : x0, fx1 = x1 >= R - IN ? R : x1;
  return [fx0, yFront, bx0, yBack, bx1, yBack, fx1, yFront];
}

function wallPattern(g: Graphics, look: RoomLook, x0: number, y0: number, x1: number, y1: number, rnd: () => number) {
  const w = x1 - x0, h = y1 - y0;
  switch (look.pattern) {
    case 'tiles':
      g.rect(x0, y1 - h * 0.38, w, h * 0.38).fill(C.white);
      for (let x = x0; x <= x1; x += 9) g.moveTo(x, y1 - h * 0.38).lineTo(x, y1).stroke({ width: 0.6, color: C.grayL });
      for (let y = y1 - h * 0.38; y <= y1; y += 9) g.moveTo(x0, y).lineTo(x1, y).stroke({ width: 0.6, color: C.grayL });
      break;
    case 'dots':
      for (let y = y0 + 8; y < y1 - 4; y += 14) for (let x = x0 + ((y / 14) % 2 ? 6 : 13); x < x1 - 3; x += 14) g.star(x, y, 4, 2.4, 1.1).fill(look.wall2);
      break;
    case 'panels':
      for (let x = x0 + 10; x < x1; x += 20) g.roundRect(x - 7, y0 + 8, 14, h - 16, 3).stroke({ width: 1.2, color: look.wall2 });
      break;
    case 'stripes':
      for (let x = x0 + 4; x < x1; x += 12) g.rect(x, y0, 5, h).fill({ color: look.wall2, alpha: 0.35 });
      break;
    case 'bath': {
      const mid = y0 + h * 0.5;
      g.rect(x0, mid, w, y1 - mid).fill(look.wall2);
      for (let x = x0; x <= x1; x += 8) { g.moveTo(x, y0).lineTo(x, y1).stroke({ width: 0.6, color: C.white, alpha: 0.6 }); }
      for (let y = y0; y <= y1; y += 8) g.moveTo(x0, y).lineTo(x1, y).stroke({ width: 0.6, color: C.white, alpha: 0.6 });
      break;
    }
    case 'clouds':
      for (let k = 0; k < 4; k++) {
        const cx = x0 + 12 + rnd() * (w - 24), cy = y0 + 10 + rnd() * (h * 0.5);
        for (const [dx, r] of [[-5, 4], [0, 5.5], [5, 4]] as const) g.circle(cx + dx, cy, r).fill(C.white);
      }
      break;
    default:
  }
}

/** Everything behind the humans: back walls, floors, upper slab, stairs. */
export function drawHouseBack(g: Graphics, t: TankSave) {
  g.clear();
  if (t.rooms.includes('garden') || t.rooms.includes('road')) { drawOutdoor(g, t); return; }
  const theme = THEMES[t.theme % THEMES.length];
  const up = t.rooms.includes('upstairs');
  const rnd = seeded(11 + t.slot);
  const has = (r: RoomId) => t.rooms.includes(r);

  // back walls, slot by slot
  const storeys = up ? [{ floor: 0, y0: UPPER.under, y1: TANK.backY }, { floor: 1, y0: TANK.innerTop, y1: UPPER.back }] : [{ floor: 0, y0: TANK.innerTop, y1: TANK.backY }];
  for (const s of storeys) {
    for (const [slot, [x0, x1]] of Object.entries(SLOTS)) {
      const room = (Object.keys(ROOM_SLOT) as RoomId[]).find((r) => ROOM_SLOT[r].floor === s.floor && ROOM_SLOT[r].slot === slot && has(r));
      const look = room ? theme[room] : undefined;
      if (look) { g.rect(x0, s.y0, x1 - x0, s.y1 - s.y0).fill(look.wall); wallPattern(g, look, x0, s.y0, x1, s.y1, rnd); }
      else glassPane(g, x0, s.y0, x1, s.y1);
    }
    g.rect(L + IN, s.y0, R - L - IN * 2, s.y1 - s.y0).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  }
  if (has('living')) {
    // blue rug and a lamp shade glow belong to the living room
  }
  // side glass
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? L : R, x1 = sgn < 0 ? L + IN : R - IN;
    g.poly([x0, TANK.top, x1, TANK.top + IN * 0.6, x1, TANK.backY, x0, TANK.frontY]).fill({ color: 0xbfe6f5, alpha: 0.55 }).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  }

  // ground floor: sand, then materials for built rooms
  g.poly(floorSlice(L, R, TANK.backY, TANK.frontY)).fill(C.sand).stroke(LINE);
  for (let k = 0; k < 60; k++) g.circle(L + 10 + rnd() * (R - L - 20), TANK.backY + 2 + rnd() * (TANK.frontY - TANK.backY - 4), 0.6 + rnd() * 0.7).fill(C.sandD);
  for (const r of ['kitchen', 'living', 'bedroom'] as RoomId[]) if (has(r)) floorMaterial(g, theme[r]!, r, TANK.backY, TANK.frontY);
  if (has('living')) g.ellipse(0, (TANK.backY + TANK.frontY) / 2, 34, 6).fill(C.blue).stroke({ width: 1, color: C.ink });

  if (up) {
    for (const r of ['bathroom', 'closet', 'nursery'] as RoomId[]) {
      const [x0, x1] = SLOTS[ROOM_SLOT[r].slot];
      const look = has(r) ? theme[r] : undefined;
      g.poly(floorSlice(x0, x1, UPPER.back, UPPER.front)).fill(look ? look.floor : C.sand).stroke(LINE);
      if (look) floorMaterial(g, look, r, UPPER.back, UPPER.front);
    }
    // stairs in the living room, a solid stepped block against the back wall
    const steps = 8, x0 = STAIRS.x0 - 6, x1 = STAIRS.x1, y0 = TANK.floorY, y1 = UPPER.front;
    const pts: number[] = [x0, y0];
    for (let i = 0; i < steps; i++) {
      const y = y0 - ((i + 1) * (y0 - y1)) / steps, x = x0 + (i * (x1 - x0)) / steps;
      pts.push(x, y, x + (x1 - x0) / steps, y);
    }
    pts.push(x1, y0);
    g.poly(pts).fill(0xc9a46a).stroke(LINE);
    for (let i = 0; i < steps; i++) {
      const y = y0 - ((i + 1) * (y0 - y1)) / steps, x = x0 + (i * (x1 - x0)) / steps;
      g.moveTo(x, y + 1.5).lineTo(x + (x1 - x0) / steps, y + 1.5).stroke({ width: 1, color: C.brownL });
    }
    // banister
    g.moveTo(x0 + 6, y0 - 22).lineTo(x1, y1 - 22).stroke({ width: 2.2, color: C.ink, cap: 'round' });
    g.moveTo(x0 + 6, y0 - 22).lineTo(x1, y1 - 22).stroke({ width: 1, color: C.brown, cap: 'round' });
  }

  // ceiling lamps in built rooms
  for (const r of t.rooms) {
    const rs = ROOM_SLOT[r];
    if (!rs) continue;
    const [x0, x1] = SLOTS[rs.slot];
    const cx = (x0 + x1) / 2 + (r === 'living' ? -24 : 0);
    const ceil = rs.floor === 1 || !up ? TANK.innerTop : UPPER.under;
    g.moveTo(cx, ceil).lineTo(cx, ceil + 8).stroke({ width: 1, color: C.ink });
    g.moveTo(cx - 6, ceil + 13).quadraticCurveTo(cx, ceil + 4, cx + 6, ceil + 13).closePath().fill(C.grayD).stroke({ width: 1, color: C.ink });
  }
}

function floorMaterial(g: Graphics, look: RoomLook, r: RoomId, yb: number, yf: number) {
  const [x0, x1] = SLOTS[ROOM_SLOT[r].slot];
  g.poly(floorSlice(x0, x1, yb, yf)).fill(look.floor).stroke(LINE);
  if (look.pattern === 'tiles' || look.pattern === 'bath') {
    for (let x = x0 + 10; x < x1; x += 10) g.moveTo(x, yb).lineTo(x + (x / 165) * 4, yf).stroke({ width: 0.7, color: look.floor2 });
    g.moveTo(x0, (yb + yf) / 2).lineTo(x1, (yb + yf) / 2).stroke({ width: 0.7, color: look.floor2 });
  } else for (let y = yb + 4; y < yf; y += 5) g.moveTo(Math.max(x0, L + IN * 0.5), y).lineTo(Math.min(x1, R - IN * 0.5), y).stroke({ width: 0.7, color: look.floor2 });
}

/** Upper slab front face and divider walls with their doors (drawn in front of the humans). */
export function drawHouseFront(g: Graphics, t: TankSave, doors: Record<string, { open: number; locked: boolean }>) {
  g.clear();
  const up = t.rooms.includes('upstairs');
  if (up) g.rect(L, UPPER.front, R - L, UPPER.under - UPPER.front + 2).fill(C.brownL).stroke(LINE);
  if (t.partial?.includes('bedroomWall') && !t.rooms.includes('bedroom')) {
    const ceil = up ? UPPER.front : TANK.innerTop;
    g.rect(46, ceil, 8, TANK.floorY - ceil).fill(C.grayL).stroke(LINE);
  }
  for (const d of DOORS) {
    if (!t.rooms.includes(d.id as RoomId)) continue;
    if (d.floor === 1 && !up) continue;
    const floorY = d.floor === 0 ? TANK.floorY : UPPER.walk;
    const ceil = d.floor === 0 ? (up ? UPPER.front : TANK.innerTop) : TANK.innerTop;
    const doorTop = floorY - 46;
    g.rect(d.x - 4, ceil, 8, doorTop - ceil).fill(C.grayL).stroke(LINE);
    const st = doors[d.id] ?? { open: 0, locked: false };
    g.rect(d.x - 4, doorTop, 8, 46).stroke({ width: 1.4, color: C.ink });
    if (st.open < 0.5) {
      g.rect(d.x - 4, doorTop, 8, 46).fill(C.brownL).stroke(LINE);
      g.circle(d.x + 2, floorY - 22, 1.2).fill(C.mustard).stroke({ width: 0.6, color: C.ink });
      if (st.locked) {
        g.roundRect(d.x - 3.5, floorY - 33, 7, 6, 1.2).fill(C.mustard).stroke({ width: 0.8, color: C.ink });
        g.arc(d.x, floorY - 33, 2.2, Math.PI, 0).stroke({ width: 0.9, color: C.ink });
      }
    } else {
      g.poly([d.x + 4, doorTop, d.x + 15, doorTop + 4, d.x + 15, floorY + 3, d.x + 4, floorY]).fill(C.brownL).stroke(LINE);
    }
  }
}

/** Garden tank (grass, trees, a path) and the practice road. */
function drawOutdoor(g: Graphics, t: TankSave) {
  const rnd = seeded(31 + t.slot);
  g.rect(L + IN, TANK.innerTop, R - L - IN * 2, TANK.backY - TANK.innerTop).fill(0xbfe6f5);
  g.circle(R - IN - 30, TANK.innerTop + 30, 14).fill(C.yellow).stroke({ width: 1.2, color: C.ink });
  const hill = (cx: number, r: number, c: number, lift: number) => {
    const pts: number[] = [];
    for (let k = 0; k <= 24; k++) { const a = Math.PI + (Math.PI * k) / 24; pts.push(clampN(cx + Math.cos(a) * r, L + IN, R - IN), Math.min(TANK.backY, TANK.backY + lift + Math.sin(a) * r)); }
    g.poly(pts).fill(c).stroke({ width: 1.2, color: C.ink, join: 'round' });
  };
  for (const [x, r] of [[-90, 60], [10, 80], [110, 55]] as const) hill(x, r, 0x9bd06a, 30);
  g.rect(L + IN, TANK.innerTop, R - L - IN * 2, TANK.backY - TANK.innerTop).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  for (const sgn of [-1, 1]) {
    const x0 = sgn < 0 ? L : R, x1 = sgn < 0 ? L + IN : R - IN;
    g.poly([x0, TANK.top, x1, TANK.top + IN * 0.6, x1, TANK.backY, x0, TANK.frontY]).fill({ color: 0xbfe6f5, alpha: 0.55 }).stroke({ width: 1.2, color: C.ink, alpha: 0.5 });
  }
  if (t.rooms.includes('road')) {
    g.poly(floorSlice(L, R, TANK.backY, TANK.frontY)).fill(0x5a5a5a).stroke(LINE);
    for (let x = L + 20; x < R - 20; x += 26) g.rect(x, (TANK.backY + TANK.frontY) / 2 - 1, 12, 2).fill(C.white);
    return;
  }
  // far hills, a big tree, a fence, a pond and flowers
  for (const [x, r, c] of [[-120, 70, 0x8fca5c], [60, 95, 0x86c455], [150, 60, 0x8fca5c]] as const) hill(x, r, c, 40);
  g.roundRect(-108, -30, 14, 124, 5).fill(C.brownL).stroke(LINE);
  for (const [dx, dy, r] of [[-101, -60, 42], [-130, -36, 30], [-72, -38, 32], [-101, -92, 28]] as const) g.circle(dx, dy, r).fill(C.green).stroke(LINE);
  for (const [dx, dy] of [[-116, -66], [-86, -50], [-104, -96], [-70, -30]] as const) g.circle(dx, dy, 4).fill(C.redL).stroke({ width: 1, color: C.ink });
  for (let x = 20; x < R - IN; x += 16) { g.rect(x, TANK.backY - 26, 6, 26).fill(C.white).stroke({ width: 1, color: C.ink }); }
  g.rect(16, TANK.backY - 20, R - IN - 18, 4).fill(C.white).stroke({ width: 1, color: C.ink });
  g.poly(floorSlice(L, R, TANK.backY, TANK.frontY)).fill(0x7cc24d).stroke(LINE);
  g.ellipse(95, (TANK.backY + TANK.frontY) / 2 + 2, 30, 5).fill(C.blueL).stroke({ width: 1, color: C.ink });
  g.poly([-30, TANK.frontY, -14, TANK.backY, 14, TANK.backY, 30, TANK.frontY]).fill(C.sand).stroke({ width: 1, color: C.ink });
  for (let k = 0; k < 70; k++) { const x = L + 10 + rnd() * (R - L - 20), y = TANK.backY + 2 + rnd() * 16; g.moveTo(x, y).lineTo(x + 1, y - 3).stroke({ width: 0.8, color: C.green }); }
  for (let k = 0; k < 14; k++) { const x = L + 20 + rnd() * (R - L - 40), y = TANK.backY + 3 + rnd() * 12; g.circle(x, y, 1.8).fill([C.yellow, C.redL, C.white, C.purpleL][k % 4]).stroke({ width: 0.6, color: C.ink }); }
}

const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Back glass where no room has been built yet: you can see the alien's bedroom through it. */
function glassPane(g: Graphics, x0: number, y0: number, x1: number, y1: number) {
  g.rect(x0, y0, x1 - x0, y1 - y0).fill({ color: 0xd9f1fa, alpha: 0.3 });
  const w = x1 - x0;
  for (const [k, sw] of [[0.18, 10], [0.3, 4], [0.72, 7]] as const) {
    const x = x0 + w * k;
    if (x + 30 > x1) continue;
    g.poly([x, y1, x + sw, y1, Math.min(x1, x + sw + 30), y0, Math.min(x1, x + 30), y0]).fill({ color: 0xffffff, alpha: 0.18 });
  }
}
