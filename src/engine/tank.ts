import { Assets, Container, Graphics, Sprite, Text } from 'pixi.js';
import { MAX_ITEMS_PER_TANK, PHYS, SLOT_X, SLOTS, STAIRS, TANK, UPPER, WALK } from '../data/config';
import { ITEMS, spriteOf, type ItemDef } from '../data/items';
import { DOORS, ROOM_SLOT, drawHouseBack, drawHouseFront } from '../art/house';
import { drawTankBack, drawTankFront } from '../art/room';
import { C } from '../art/palette';
import { drawingView } from '../art/drawing';
import { Fx } from './fx';
import type { Human, HumanEnv } from './human';
import type { NavMap } from './nav';
import type { RoomId, TankSave } from './state';
import type { Item } from './types';
import { sfx } from './audio';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
let uidSeq = 1;

export class Tank {
  root = new Container();
  fx = new Fx();
  items: Item[] = [];
  humans: Human[] = [];
  nav!: NavMap;
  doors: Record<string, { open: number; locked: boolean }> = {};
  /** Set by the game: is the camera zoomed into this room? */
  cameraInRoom: ((room: RoomId) => boolean) | null = null;
  onLand: ((t: Tank, it: Item, speed: number) => void) | null = null;

  private glassBack = drawTankBack();
  private house = new Graphics();
  private cords = new Graphics();
  private glows = new Graphics();
  private shadows = new Graphics();
  private wallLayer = new Container();
  private itemLayer = new Container();
  readonly humanLayer = new Container();
  private houseFront = new Graphics();
  private dark = new Graphics();
  private frame = drawTankFront();
  private glass = new Graphics();
  readonly overlay = new Container(); // emotes and speech bubbles, above the darkness
  private plate: Text;
  private scribbles: { x: number; y: number; pts: number[]; color: number }[] = [];
  private nightK = 0;

  constructor(public s: TankSave) {
    this.plate = new Text({ text: s.label, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 9, fill: C.ink }, resolution: 4 });
    this.plate.anchor.set(0.5);
    this.plate.position.set(0, TANK.frontY + TANK.baseH / 2 - 2);
    this.root.addChild(this.glassBack, this.house, this.cords, this.glows, this.shadows, this.wallLayer, this.itemLayer, this.humanLayer, this.houseFront, this.dark, this.frame, this.plate, this.glass, this.fx.layer, this.overlay);
    this.root.x = s.slot * SLOT_X;
    this.glows.blendMode = 'add';
    for (const d of DOORS) this.doors[d.id] = { open: 0, locked: false };
    this.redraw();
    for (const it of s.items) {
      const def = ITEMS[it.id];
      if (def) { const item = this.addItem(def, it.x, it.floor ?? 0); item.grounded = true; item.labelled = true; item.on = typeof it.on === 'number' ? it.on : it.on ? 1 : 0; if (it.onTop) item.onTop = true; }
    }
    // put things back on the tables they were left on
    for (const it of this.items) if (it.onTop) { const s = this.surfaceAt(it, -Infinity, Infinity); if (s) this.restOn(it, s); else it.onTop = false; }
  }

  get x() { return this.root.x; }
  has(r: RoomId) { return this.s.rooms.includes(r); }
  get upstairs() { return this.has('upstairs'); }

  build(...rooms: RoomId[]) {
    for (const r of rooms) if (!this.has(r)) this.s.rooms.push(r);
    if (rooms.some((r) => ['closet', 'bathroom', 'nursery'].includes(r)) && !this.has('upstairs')) this.s.rooms.push('upstairs');
    this.redraw();
  }

  setLabel(text: string) { this.s.label = text; this.plate.text = text; }

  private picture: Container | null = null;
  showDrawing() {
    this.picture?.destroy({ children: true });
    this.picture = null;
    if (!this.s.drawing) return;
    this.picture = drawingView(this.s.drawing, 34, 26);
    this.picture.position.set(112, this.upstairs ? -95 : 30);
    this.wallLayer.addChildAt(this.picture, 0);
  }

  redraw() {
    drawHouseBack(this.house, this.s);
    this.showDrawing();
    this.house.visible = true;
    this.rebuildNav();
    this.drawGlass();
    for (const it of this.items) this.placeMounted(it);
  }

  rebuildNav() {
    const g = { y: TANK.floorY, x0: WALK.x0, x1: WALK.x1, walls: DOORS.filter((d) => d.floor === 0 && this.has(d.id as RoomId)).map((d) => ({ x: d.x, door: true })) };
    if (this.s.partial?.includes('bedroomWall') && !this.has('bedroom')) g.walls.push({ x: 50, door: false });
    this.nav = { floors: [g], stairs: [] };
    if (this.upstairs) {
      this.nav.floors.push({ y: UPPER.walk, x0: WALK.x0, x1: WALK.x1, walls: DOORS.filter((d) => d.floor === 1 && this.has(d.id as RoomId)).map((d) => ({ x: d.x, door: true })) });
      this.nav.stairs.push({ a: { floor: 0, x: STAIRS.x0 }, b: { floor: 1, x: STAIRS.x1 }, gated: this.s.gates.top && this.s.gates.bottom });
    }
  }

  floorY(floor: number) { return floor === 1 && this.upstairs ? UPPER.walk : TANK.floorY; }
  ceilingY(floor: number) { return floor === 0 && this.upstairs ? UPPER.under : TANK.innerTop; }
  /** The floor something falling at (x, y) lands on. */
  floorBelow(_x: number, y: number) { return this.upstairs && y <= UPPER.walk + 0.5 ? 1 : 0; }
  floorAtY(y: number) { return this.upstairs && y < UPPER.under ? 1 : 0; }

  roomAt(x: number, floor: number): RoomId | undefined {
    for (const [r, rs] of Object.entries(ROOM_SLOT)) {
      const [x0, x1] = SLOTS[rs.slot];
      if (rs.floor === floor && x >= x0 && x < x1 && this.has(r as RoomId)) return r as RoomId;
    }
    return undefined;
  }

  // ---------- items ----------

  get full() { return this.items.filter((i) => !i.temp).length >= MAX_ITEMS_PER_TANK; }

  addItem(def: ItemDef, x: number, floor: number, opts: { y?: number; temp?: boolean } = {}): Item {
    const sprite = new Sprite(Assets.get(spriteOf(def)));
    sprite.anchor.set(0.5, def.roll ? 0.5 : 1);
    if (def.tint) { sprite.tint = def.tint; sprite.alpha = 0.75; }
    if (!this.upstairs) floor = 0;
    const it: Item = { uid: uidSeq++, def, sprite, x, y: opts.y ?? this.floorY(floor), floor, vx: 0, vy: 0, rot: 0, squash: 0, squashV: 0, grounded: false, carried: false, inUse: false, removed: false, eaten: 0, labelled: false, on: def.control === 'lights' ? 1 : 0, temp: !!opts.temp, scale: 1 };
    (def.mount && def.mount !== 'floor' ? this.wallLayer : this.itemLayer).addChild(sprite);
    this.items.push(it);
    this.placeMounted(it);
    if (opts.y === undefined && !def.mount) { it.grounded = true; if (def.roll) it.y -= def.h / 2; }
    this.renderItem(it, 0);
    return it;
  }

  private placeMounted(it: Item) {
    const m = it.def.mount;
    if (!m || m === 'floor') return;
    it.floor = this.upstairs ? it.floor : 0;
    it.grounded = true;
    if (m === 'ceiling') it.y = this.ceilingY(it.floor) + 12 + it.def.h;
    else it.y = this.floorY(it.floor) - (it.def.wallY ?? 30);
  }

  /** Re-home an item (e.g. after it was dragged in by hand). */
  adopt(it: Item) {
    if (!this.items.includes(it)) this.items.push(it);
    (it.def.mount && it.def.mount !== 'floor' ? this.wallLayer : this.itemLayer).addChild(it.sprite);
    this.placeMounted(it);
  }

  removeItem(it: Item, poof = true) {
    if (it.removed) return;
    if (poof) { this.fx.poof(it.x, it.y - it.def.h / 2); sfx.poof(); }
    for (const h of this.humans) if (it.inUse && h.state === 'act') h.perform('confused');
    it.removed = true;
    it.sprite.destroy();
    this.items = this.items.filter((i) => i !== it);
  }

  /** A table (or similar) under a small falling item whose top lies between y0 and y1. */
  surfaceAt(it: Item, y0: number, y1: number): Item | undefined {
    if (it.def.h > 20 || it.def.top || it.def.mount) return undefined;
    return this.items.find((s) => {
      if (!s.def.top || s === it || s.removed || s.carried || !s.grounded || s.temp) return false;
      const top = s.y - s.def.h * s.def.top;
      return Math.abs(it.x - s.x) < this.halfW(s) * 0.85 && top >= y0 - 0.5 && top <= y1;
    });
  }

  restOn(it: Item, s: Item) {
    it.y = s.y - s.def.h * s.def.top!; it.floor = s.floor; it.onTop = true; it.grounded = true; it.vy = 0;
    if (this.itemLayer.children.indexOf(it.sprite) < this.itemLayer.children.indexOf(s.sprite)) this.itemLayer.addChild(it.sprite); // drawn in front of the table
  }

  /** Lifting a table drops whatever was on it. */
  liftFrom(s: Item) {
    if (!s.def.top) return;
    for (const it of this.items) if (it.onTop && it.grounded && Math.abs(it.x - s.x) < this.halfW(s) && it.y < s.y) { it.grounded = false; it.onTop = false; it.vy = 0; }
  }

  find(id: string) { return this.items.find((i) => i.def.id === id && !i.removed && !i.temp); }
  count(id: string) { return this.items.filter((i) => i.def.id === id && !i.removed && !i.temp).length; }

  halfW(it: Item) { return (it.def.h * it.sprite.texture.width) / it.sprite.texture.height / 2; }

  private stepItem(it: Item, dt: number) {
    if (it.def.mount && it.def.mount !== 'floor') return;
    if (it.def.id === 'dog' && it.grounded && !it.inUse && Math.random() < dt * 0.5) { it.vx = (Math.random() < 0.5 ? -1 : 1) * 60; it.sprite.scale.x = Math.abs(it.sprite.scale.x) * Math.sign(it.vx); if (Math.random() < 0.3) sfx.bark(); }
    const hw = this.halfW(it);
    const minX = TANK.left + TANK.inset + hw * 0.8, maxX = TANK.right - TANK.inset - hw * 0.8;
    const wall = () => {
      if (it.x < minX || it.x > maxX) {
        it.x = clamp(it.x, minX, maxX);
        if (Math.abs(it.vx) > 150) sfx.bonk();
        it.vx = -it.vx * PHYS.wallBounce;
      }
    };
    if (!it.grounded) {
      const prevBottom = it.def.roll ? it.y + it.def.h / 2 : it.y;
      it.vy += PHYS.gravity * dt;
      it.x += it.vx * dt; it.y += it.vy * dt;
      wall();
      const floor = this.floorBelow(it.x, prevBottom);
      const fy = this.floorY(floor);
      const bottom = it.def.roll ? it.y + it.def.h / 2 : it.y;
      const table = it.vy > 0 && !it.def.roll ? this.surfaceAt(it, prevBottom, bottom) : undefined;
      if (table) {
        const sp = it.vy;
        this.restOn(it, table);
        it.squashV = -Math.min(sp, 1000) * 0.0035;
        this.onLand?.(this, it, sp);
      } else if (it.vy > 0 && bottom >= fy) {
        it.onTop = false;
        const sp = it.vy;
        it.y -= bottom - fy;
        it.floor = floor;
        if (it.def.roll && sp > 220) { it.vy = -sp * 0.5; sfx.thud(0.25); }
        else { it.vy = 0; it.grounded = true; }
        it.squashV = -Math.min(sp, 1000) * 0.0035;
        this.onLand?.(this, it, sp);
      }
    } else if (it.vx) {
      it.x += it.vx * dt;
      it.vx *= Math.exp(-(it.def.roll ? 1.1 : it.def.id === 'dog' ? 1.5 : 9) * dt);
      if (Math.abs(it.vx) < 3) it.vx = 0;
      wall();
      if (it.onTop && !this.surfaceAt(it, it.y - 1, it.y + 1)) { it.onTop = false; it.grounded = false; } // slid off the edge
    }
    if (it.def.roll) it.rot += (it.vx * dt) / (it.def.h / 2);
  }

  renderItem(it: Item, dt: number) {
    for (let left = dt; left > 0; left -= 1 / 60) {
      const sdt = Math.min(left, 1 / 60);
      it.squashV += (-it.squash * 240 - it.squashV * 12) * sdt;
      it.squash += it.squashV * sdt;
    }
    it.squash = Math.max(-0.6, Math.min(0.6, it.squash));
    const base = (it.def.h / it.sprite.texture.height) * it.scale;
    const shrink = 1 - it.eaten * 0.75;
    const fanWobble = it.def.control === 'fan' && it.on ? Math.sin(performance.now() / (60 / it.on)) * 0.05 : 0;
    it.sprite.position.set(it.x, it.y);
    const flip = it.def.id === 'dog' && it.vx < 0 ? -1 : 1;
    it.sprite.scale.set(flip * base * (1 - it.squash * 0.6) * shrink, base * (1 + it.squash + fanWobble) * shrink);
    if (it.def.roll) it.sprite.rotation = it.rot;
  }

  // ---------- doors, glass, lighting ----------

  lockDoor(id: string, locked: boolean) { if (this.doors[id]) this.doors[id].locked = locked; }

  addScribble(x: number, y: number) {
    const pts: number[] = [];
    let px = x, py = y;
    for (let i = 0; i < 6; i++) { px += (Math.random() - 0.5) * 14; py += (Math.random() - 0.5) * 10; pts.push(px, py); }
    this.scribbles.push({ x, y, pts, color: [C.red, C.blue, C.green, C.orange, C.purple][this.scribbles.length % 5] });
    this.s.glassArt = this.scribbles.length;
    if (this.scribbles.length > 40) this.scribbles.shift();
    this.drawGlass();
  }

  clearScribbles() { this.scribbles = []; this.s.glassArt = 0; this.drawGlass(); }

  private drawGlass() {
    const g = this.glass;
    g.clear();
    // persisted scribbles regrow from the count so a reload keeps the glass covered
    if (this.scribbles.length === 0 && this.s.glassArt > 0) {
      const n = this.s.glassArt;
      this.s.glassArt = 0;
      for (let i = 0; i < n; i++) this.addScribble(-110 + ((i * 37) % 220), -100 + ((i * 53) % 180));
      return;
    }
    for (const s of this.scribbles) {
      g.moveTo(s.x, s.y);
      for (let i = 0; i < s.pts.length; i += 2) g.lineTo(s.pts[i], s.pts[i + 1]);
      g.stroke({ width: 2.6, color: s.color, cap: 'round', join: 'round', alpha: 0.85 });
    }
    if (this.s.curtains) for (const side of [-1, 1]) {
      const x0 = side * TANK.right, x1 = side * (TANK.right - 28);
      g.moveTo(x0, TANK.top).lineTo(x1, TANK.top).quadraticCurveTo(x1 + side * 10, 0, x1 - side * 4, TANK.frontY).lineTo(x0, TANK.frontY).closePath().fill({ color: C.redL, alpha: 0.95 }).stroke({ width: 1.4, color: C.ink });
    }
  }

  // ---------- frame ----------

  update(dt: number, env: HumanEnv, nightK: number) {
    this.nightK = nightK;
    for (const h of this.humans) h.update(dt, env);
    for (const it of [...this.items]) {
      if (!it.carried) this.stepItem(it, dt);
      if (!it.removed) this.renderItem(it, dt);
    }
    for (const d of DOORS) {
      const st = this.doors[d.id];
      const near = this.humans.some((h) => h.floor === d.floor && Math.abs(h.x - d.x) < 16 && h.state === 'walk');
      st.open += ((near && !st.locked ? 1 : 0) - st.open) * Math.min(1, dt * 10);
    }
    drawHouseFront(this.houseFront, this.s, this.doors);
    this.fx.update(dt);
    this.drawLights();
    this.drawShadows();
  }

  private drawLights() {
    const sun = this.find('sun');
    const sunOn = sun && sun.on > 0;
    const lightsOn = this.s.lights;
    const k = this.nightK;
    let dark = k * (lightsOn ? 0.12 : 0.55);
    if (sunOn) dark = Math.max(0, dark - 0.4);
    this.dark.clear();
    if (dark > 0.01) this.dark.rect(TANK.left, TANK.top, TANK.right - TANK.left, TANK.frontY - TANK.top + TANK.baseH).fill({ color: 0x0b0630, alpha: dark });
    const g = this.glows;
    g.clear();
    this.cords.clear();
    for (const it of this.items) {
      if (it.def.mount === 'ceiling') {
        const top = this.ceilingY(it.floor);
        this.cords.moveTo(it.x, top).lineTo(it.x, it.y - it.def.h + 2).stroke({ width: 1, color: C.ink });
      }
      if (it.def.id === 'sun' && it.on > 0) {
        for (let r = 3; r > 0; r--) g.circle(it.x, it.y - it.def.h / 2, 10 + r * 9 * it.on).fill({ color: 0xffd23a, alpha: 0.07 * it.on });
      }
      if (it.def.id === 'moon' && k > 0.2) g.circle(it.x, it.y - it.def.h / 2, 22).fill({ color: 0x9fc8ff, alpha: 0.12 * k });
    }
    if (lightsOn && k > 0.1) for (const r of this.s.rooms) {
      const rs = ROOM_SLOT[r];
      if (!rs) continue;
      const [x0, x1] = SLOTS[rs.slot];
      const cx = (x0 + x1) / 2 + (r === 'living' ? -24 : 0);
      g.circle(cx, this.ceilingY(rs.floor) + 14, 18).fill({ color: 0xfff2a8, alpha: 0.18 * k });
    }
  }

  private drawShadows() {
    const g = this.shadows;
    g.clear();
    const blob = (x: number, y: number, floor: number, rx: number) => {
      const fy = this.floorY(floor);
      const kk = clamp(1 - (fy - y) / 260, 0.25, 1);
      g.ellipse(x, fy + 0.5, rx * kk, 3 * kk).fill({ color: C.shadow, alpha: 0.2 * kk });
    };
    for (const it of this.items) {
      if (it.carried || (it.def.mount && it.def.mount !== 'floor')) continue;
      blob(it.x, it.def.roll ? it.y + it.def.h / 2 : it.y, it.grounded ? it.floor : this.floorBelow(it.x, it.y), this.halfW(it) * 0.9 * (1 - it.eaten * 0.7));
    }
    for (const h of this.humans) {
      if (h.state === 'held') continue;
      if (h.rot) blob(h.x - 22 * h.scale, this.floorY(h.floor), h.floor, 26 * h.scale);
      else blob(h.x, h.state === 'fall' ? h.y : this.floorY(h.floor), h.state === 'fall' ? this.floorBelow(h.x, h.y) : h.floor, 9 * h.scale);
    }
  }

  addHuman(h: Human) {
    h.tank = this;
    if (!this.humans.includes(h)) this.humans.push(h);
    this.humanLayer.addChild(h.view);
    this.overlay.addChild(h.emoteView, h.bubble);
    h.s.tank = this.s.slot;
    h.y = this.floorY(h.floor);
  }

  removeHuman(h: Human) {
    this.humans = this.humans.filter((o) => o !== h);
    h.view.removeFromParent(); h.emoteView.removeFromParent(); h.bubble.removeFromParent();
    if (h.tank === this) h.tank = null;
  }

  /** Write runtime state back into the save object. */
  sync() {
    this.s.items = this.items.filter((i) => !i.temp && !i.carried && !i.removed).map((i) => ({ id: i.def.id, x: Math.round(i.x), floor: i.floor, on: i.on || undefined, onTop: i.onTop || undefined }));
    for (const h of this.humans) h.sync();
  }
}
