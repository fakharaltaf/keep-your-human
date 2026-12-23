import { Application, Container, Graphics, Sprite, Texture, TilingSprite, Assets } from 'pixi.js';
import { DAY, HUMAN, INPUT, PHYS, SLOT_X, STARE_SECONDS, TANK, TRUST, VIEW, WALK } from '../data/config';
import { ITEMS, spriteOf, type ItemDef } from '../data/items';
import { CHAPTERS } from '../data/chapters';
import { drawRoom } from '../art/room';
import { AlienFace } from '../art/face';
import { C } from '../art/palette';
import { Camera } from './camera';
import { Hand } from './hand';
import { Fx } from './fx';
import { Human, type HumanEnv } from './human';
import { Tank } from './tank';
import { tickNeeds } from './needs';
import { sfx, unlockAudio } from './audio';
import { loadSave, writeSave } from './save';
import { migrate, newSave, newTank, type HumanSave, type Save } from './state';
import { clamp, clock } from './util';
import type { Item } from './types';
import { Hud } from '../ui/hud';
import { Narrator } from '../ui/narrator';
import { Tray } from '../ui/tray';
import { closePopover, openPopover, slider } from '../ui/popover';
import { button, el } from '../ui/dom';

interface Ptr { id: number; x: number; y: number; t: number; moved: boolean; target: 'human' | 'item' | 'empty'; item?: Item; human?: Human; tank?: Tank; mode: 'pending' | 'pan' | 'pinch' }
type Carry = { what: 'human'; human: Human } | { what: 'item'; item: Item; from: Tank | null };

/** Hooks the story uses to take over input. Return true when handled. */
export interface StoryHooks {
  drop?(tank: Tank, def: ItemDef, x: number, y: number, item: Item | null): boolean | Promise<boolean>;
  tapHuman?(h: Human): boolean;
  tapItem?(it: Item, tank: Tank): boolean;
  control?(it: Item, tank: Tank): void;
  dragOut?(it: Item, tank: Tank): void;
  pickHuman?(h: Human): boolean; // false = not allowed
  dropHuman?(h: Human, tank: Tank): void;
  tapEmpty?(tank: Tank | null, x: number, y: number): boolean;
}

/** An overlay mini-game takes all pointer input while active. */
export interface Modal { down(x: number, y: number): void; move(x: number, y: number): void; up(x: number, y: number): void; update(dt: number): void; view: Container; handIn?: boolean }

export class Game {
  state: Save;
  readonly world = new Container();
  readonly cam = new Camera();
  readonly hand = new Hand();
  readonly fx = new Fx(); // world-space effects
  readonly face = new AlienFace();
  readonly overlay = new Container(); // screen-space, for mini-games
  readonly hud: Hud;
  readonly narrator = new Narrator();
  readonly tray: Tray;
  tanks: Tank[] = [];
  hooks: StoryHooks = {};
  modal: Modal | null = null;
  needsOn = true; // needs drain only when the story allows
  storyPhase: 'free' | 'puzzle' | 'cinema' = 'free';
  weekAllowed = false;
  onWeek: (() => void) | null = null;
  debug = location.search.includes('debug');
  actions: { manual(): void; scanner(): void; settings(): void; shop(): void; part2(): void; debug(): void } = { manual() {}, scanner() {}, settings() {}, shop() {}, part2() {}, debug() {} };
  manualNew = false;

  private room = drawRoom();
  private roomDark = new Graphics();
  readonly roomExtras = new Container(); // family tree, things on the alien's wall
  private tankLayer = new Container();
  private carryLayer = new Container();
  private grain: TilingSprite;
  private vignette = new Sprite();
  private beams = new Graphics();
  private dropGlow = new Graphics();
  private ptrs = new Map<number, Ptr>();
  private carry: Carry | null = null;
  private carryPtr = -1;
  private hist: { x: number; y: number; t: number }[] = [];
  private lastTap = { t: 0, x: 0, y: 0 };
  private pinchD = 0;
  private pinchMid = { x: 0, y: 0 };
  private now = 0;
  private stareT = 0;
  private faceT = 0;
  private saveT = 0;
  private weekFast = 0;
  roomLight = 1; // 0..1, the alien's lamp (power system)
  private frameNo = 0;
  private offDt = new Map<Tank, number>();

  constructor(private app: Application) {
    this.state = migrate(loadSave()) ?? newSave();
    this.hud = new Hud({
      manual: () => this.actions.manual(), scanner: () => this.actions.scanner(), settings: () => this.actions.settings(),
      week: () => { if (this.weekAllowed) { this.weekAllowed = false; this.onWeek?.(); } },
      shop: () => this.actions.shop(), part2: () => this.actions.part2(), debug: () => this.actions.debug(),
    });
    this.tray = new Tray((id, e) => this.beginCarryNew(ITEMS[id], e), (id) => this.placeFromTray(ITEMS[id]));
    this.world.addChild(this.room, this.roomExtras, this.roomDark, this.face.view, this.tankLayer, this.carryLayer, this.fx.layer);
    this.grain = new TilingSprite({ texture: grainTexture(), width: 10, height: 10 });
    this.vignette.texture = vignetteTexture();
    this.world.addChildAt(this.beams, this.world.getChildIndex(this.roomDark));
    this.world.addChild(this.dropGlow);
    this.beams.blendMode = 'add';
    app.stage.addChild(this.world, this.vignette, this.overlay, this.hand.view, this.grain);
    for (const t of this.state.tanks) this.addTank(t);
    for (const h of this.state.humans) this.spawnHuman(h);
    this.bindInput();
    const resize = () => { this.cam.resize(app.screen.width, app.screen.height); this.grain.width = app.screen.width; this.grain.height = app.screen.height; this.vignette.width = app.screen.width; this.vignette.height = app.screen.height; };
    app.renderer.on('resize', resize);
    resize();
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    app.ticker.add((t) => this.frame(t.deltaMS / 1000));
  }

  // ---------- tanks and humans ----------

  tank(slot: number) { return this.tanks.find((t) => t.s.slot === slot); }

  /** Nearest free shelf slot to the home tank (-1 and -2 are kept for the garden and the road). */
  freeSlot(): number {
    const used = new Set(this.tanks.map((t) => t.s.slot));
    for (let k = 2; k < 40; k++) for (const s of [k, -k - 1]) if (!used.has(s)) return s;
    return 40;
  }
  get home() { return this.tank(0)!; }

  addTank(s = newTank(this.tanks.length)): Tank {
    if (!this.state.tanks.includes(s)) this.state.tanks.push(s);
    const t = new Tank(s);
    t.cameraInRoom = (room) => this.cam.zoomedIn && Math.abs(this.cam.x - t.x - (room === 'bathroom' ? -100 : room === 'bedroom' ? 100 : 0)) < 70;
    t.onLand = (tk, it, sp) => this.itemLanded(tk, it, sp);
    this.tanks.push(t);
    this.tankLayer.addChild(t.root);
    return t;
  }

  removeTank(t: Tank) {
    for (const h of [...t.humans]) this.removeHuman(h);
    t.root.destroy({ children: true });
    this.tanks = this.tanks.filter((o) => o !== t);
    this.state.tanks = this.state.tanks.filter((s) => s !== t.s);
  }

  get humans() { return this.tanks.flatMap((t) => t.humans); }
  byRole(role: string) { return this.humans.find((h) => h.s.role === role); }
  byId(id: string) { return this.humans.find((h) => h.s.id === id); }

  spawnHuman(s: HumanSave): Human {
    if (!this.state.humans.includes(s)) this.state.humans.push(s);
    const h = new Human(s);
    h.onLand = (hh, sp) => {
      const t = hh.tank;
      if (!t) return;
      t.fx.dust(hh.x, hh.y, Math.min(1.6, sp / 600));
      this.cam.shake(Math.min(8, sp / 140));
      sfx.thud(Math.min(1, sp / 900));
    };
    (this.tank(s.tank) ?? this.home).addHuman(h);
    return h;
  }

  removeHuman(h: Human) {
    h.tank?.removeHuman(h);
    this.state.humans = this.state.humans.filter((s) => s !== h.s);
  }

  moveHuman(h: Human, t: Tank, x: number, floor = 0) {
    h.tank?.removeHuman(h);
    t.addHuman(h);
    h.place(x, floor);
  }

  /** Tank nearest to the camera centre. */
  get activeTank(): Tank {
    let best = this.home, d = Infinity;
    for (const t of this.tanks) { const dd = Math.abs(t.x - this.cam.tx); if (dd < d) { d = dd; best = t; } }
    return best;
  }

  tankAt(wx: number): Tank | null {
    for (const t of this.tanks) if (wx > t.x + TANK.left - 30 && wx < t.x + TANK.right + 30) return t;
    return null;
  }

  // ---------- time ----------

  get hour() { const t = this.state.time; return t < DAY.light ? 6 + (t / DAY.light) * 16 : (22 + ((t - DAY.light) / (DAY.length - DAY.light)) * 8) % 24; }
  get clockText() { const h = this.hour; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 6) * 10).padStart(2, '0')}`; }
  get nightK() { const t = this.state.time; if (t < DAY.light - 5) return 0; if (t < DAY.light) return (t - (DAY.light - 5)) / 5; if (t < DAY.length - 5) return 1; return (DAY.length - t) / 5; }
  get night() { return this.nightK > 0.5; }
  setHour(h: number) { this.state.time = h >= 6 && h < 22 ? ((h - 6) / 16) * DAY.light : DAY.light + (((h - 22 + 24) % 24) / 8) * (DAY.length - DAY.light); }

  /** The "1 week" fast-forward: light, clock and mess change quickly. */
  async skipWeek(onMess?: (k: number) => void) {
    const start = this.state.day;
    this.weekFast = 1;
    const ff = await import('../ui/overlays');
    ff.fastForward(true);
    sfx.whoosh();
    let k = 0;
    while (k < 1) {
      await new Promise((r) => setTimeout(r, 60 / clock.scale));
      k += 0.025;
      this.state.time = (this.state.time + DAY.length * 0.2) % DAY.length;
      this.state.day = start + Math.floor(k * 7);
      if (Math.random() < 0.3) sfx.tick();
      onMess?.(k);
    }
    this.state.day = start + 7;
    this.setHour(9);
    this.weekFast = 0;
    ff.fastForward(false);
    this.save();
  }

  // ---------- trust, manual ----------

  trust(delta: number) {
    const before = this.state.trust;
    this.state.trust = clamp(this.state.trust + delta, 0, 100);
    this.hud.trustPop(this.state.trust - before);
    if (this.state.trust > before) sfx.ding();
    this.save();
  }

  addFact(key: string) { if (!this.state.manual.facts.includes(key)) { this.state.manual.facts.push(key); this.manualNew = true; } this.save(); }
  addMistake(key: string) {
    if (!this.state.manual.mistakes.includes(key)) {
      this.state.manual.mistakes.push(key);
      this.manualNew = true;
      const total = CHAPTERS.reduce((n, c) => n + Object.keys(c.wrong).length, 0);
      this.hud.toast(`Mistake collected · ${this.state.manual.mistakes.filter((m) => /^\d+:/.test(m)).length} / ${total}`, 'book');
    }
    this.save();
  }
  unlock(...ids: string[]) { for (const id of ids) if (!this.state.unlocked.includes(id)) this.state.unlocked.push(id); }

  // ---------- items ----------

  private itemLanded(t: Tank, it: Item, sp: number) {
    if (sp > 140) {
      t.fx.dust(it.x, t.floorY(it.floor), Math.min(1.5, sp / 700));
      this.cam.shake(Math.min(6, sp / 160));
      sfx.thud(Math.min(1, sp / 800));
    }
    if (!it.labelled && !it.temp) {
      it.labelled = true; t.fx.label(it.x, it.y - it.def.h - 14, it.def.label); sfx.pop();
      // a new toy in free time: someone notices and goes to play with it
      if (this.storyPhase === 'free' && it.def.use && it.grounded) {
        const h = t.humans.filter((x) => !x.scripted && !x.busy && x.floor === it.floor && !x.stage.crawl).sort((a, b) => Math.abs(a.x - it.x) - Math.abs(b.x - it.x))[0];
        if (h) { h.emote('exclaim', 1); h.mumble(2, 1.4); setTimeout(() => { if (!it.removed && !h.scripted) void h.goUse(it); }, 500); }
      }
    }
    if (it.grounded) this.save();
  }

  /** Put an item into a tank as part of the house, flying it to its home spot. */
  placeAt(t: Tank, def: ItemDef, x: number, floor: number, fromY?: number): Item {
    const it = t.addItem(def, x, floor, fromY !== undefined && !def.mount ? { y: fromY } : {});
    if (fromY !== undefined && !def.mount) { it.grounded = false; it.vy = 80; }
    else { it.squashV = -2.5; t.fx.dust(it.x, it.y, 0.8); sfx.thud(0.5); this.cam.shake(2.5); }
    if (def.mount) { it.labelled = true; t.fx.label(it.x, it.y - it.def.h - 12, def.label); sfx.pop(); }
    this.save();
    return it;
  }

  /** Keyboard / click on a tray card: the story decides, otherwise the hand drops it in from above. */
  placeFromTray(def: ItemDef) {
    unlockAudio();
    const t = this.activeTank;
    const subject = t.humans[0];
    const x = subject ? clamp(subject.x + (subject.x > 0 ? -26 : 26), WALK.x0 + 10, WALK.x1 - 10) : WALK.x0 + 20 + Math.random() * (WALK.x1 - WALK.x0 - 40);
    const floor = subject?.floor ?? 0;
    void this.deliver(t, def, x, t.floorY(floor) - 80, null);
  }

  private async deliver(t: Tank, def: ItemDef, x: number, y: number, item: Item | null) {
    if (item) item.sprite.visible = false;
    if (this.hooks.drop && (await this.hooks.drop(t, def, x, y, item))) { if (item && !item.removed && item.carried) this.discard(item); return; }
    if (item && !item.removed) item.sprite.visible = true;
    if (def.action) { if (item) this.discard(item); return; }
    if (t.full) { if (item) this.discard(item); else sfx.buzzer(); return; }
    if (item) {
      item.carried = false;
      item.x = clamp(x, TANK.left + TANK.inset + t.halfW(item) * 0.8, TANK.right - TANK.inset - t.halfW(item) * 0.8);
      item.y = y;
      item.floor = t.floorAtY(y);
      item.sprite.rotation = 0;
      t.adopt(item);
    } else {
      const it = t.addItem(def, x, t.floorAtY(y), def.mount ? {} : { y });
      if (!def.mount) { it.grounded = false; it.vy = 60; } else { it.labelled = true; t.fx.label(it.x, it.y - def.h - 12, def.label); sfx.pop(); }
    }
    this.save();
  }

  private discard(it: Item) {
    it.removed = true;
    it.sprite.destroy();
    for (const t of this.tanks) t.items = t.items.filter((i) => i !== it);
  }

  beginCarryNew(def: ItemDef, e: PointerEvent) {
    unlockAudio();
    closePopover();
    if (this.modal) return;
    this.hand.x = e.clientX; this.hand.y = e.clientY;
    const w = this.cam.toWorld(e.clientX, e.clientY);
    const sprite = new Sprite(Assets.get(spriteOf(def)));
    sprite.anchor.set(0.5, def.roll ? 0.5 : 1);
    if (def.tint) { sprite.tint = def.tint; sprite.alpha = 0.75; }
    const it: Item = { uid: -1, def, sprite, x: w.x, y: w.y + def.h, floor: 0, vx: 0, vy: 0, rot: 0, squash: 0, squashV: 0, grounded: false, carried: true, inUse: false, removed: false, eaten: 0, labelled: false, on: def.control === 'lights' ? 1 : 0, temp: false, scale: 1 };
    sprite.scale.set(def.h / sprite.texture.height);
    this.startCarry({ what: 'item', item: it, from: null }, e.pointerId);
  }

  private startCarry(c: Carry, pointerId: number) {
    this.carry = c;
    this.carryPtr = pointerId;
    this.hist = [];
    this.hand.want = true;
    this.hand.holding = true;
    sfx.squish();
    if (c.what === 'human') c.human.pickUp();
    else {
      const it = c.item;
      if (it.inUse) for (const h of c.from?.humans ?? []) if (h.state === 'act') void h.perform('confused');
      c.from?.liftFrom(it);
      it.carried = true; it.grounded = false; it.onTop = false; it.vx = it.vy = 0;
      if (c.from) { it.x += c.from.x; }
      this.carryLayer.addChild(it.sprite);
    }
  }

  private release() {
    this.dropGlow.clear();
    const c = this.carry!;
    this.carry = null; this.carryPtr = -1;
    this.hand.holding = false;
    const h = this.hist, a = h[0], b = h[h.length - 1];
    let vx = 0, vy = 0;
    if (a && b && b.t - a.t > 0.01) { vx = (b.x - a.x) / (b.t - a.t); vy = (b.y - a.y) / (b.t - a.t); }
    const sp = Math.hypot(vx, vy);
    if (sp > PHYS.throwMax) { vx *= PHYS.throwMax / sp; vy *= PHYS.throwMax / sp; }
    if (sp > 500) sfx.whoosh();
    const tip = this.cam.toWorld(this.hand.tipX, this.hand.tipY);
    if (c.what === 'human') {
      const hm = c.human;
      const target = this.tankAt(tip.x) ?? hm.tank!;
      if (target !== hm.tank) { const wx = hm.x + hm.tank!.x; this.moveHuman(hm, target, wx - target.x, 0); hm.state = 'held'; hm.y = tip.y + HUMAN.collar * hm.scale; }
      hm.drop(vx, vy);
      this.hooks.dropHuman?.(hm, target);
      return;
    }
    const it = c.item;
    const t = this.tankAt(it.x);
    const inside = t && it.y - it.def.h < TANK.frontY + 30 && it.y > TANK.top - 260;
    if (!t || !inside) {
      if (c.from) { this.fx.poof(it.x, it.y - it.def.h / 2); sfx.poof(); this.discard(it); this.hooks.dragOut?.(it, c.from); this.save(); }
      else if (it.def.action && t) void this.deliver(t, it.def, it.x - t.x, it.y, it);
      else { this.fx.poof(it.x, it.y - it.def.h / 2); this.discard(it); if (this.storyPhase === 'puzzle') this.narrator.flash('Drop it inside the tank.'); }
      return;
    }
    const lx = it.x - t.x;
    if (c.from) {
      if (c.from !== t) c.from.items = c.from.items.filter((i) => i !== it);
      it.carried = false; it.vx = vx; it.vy = vy; it.x = lx; it.sprite.rotation = 0;
      it.floor = t.floorAtY(it.y);
      t.adopt(it);
      if (it.def.mount && it.def.mount !== 'floor') this.save();
      return;
    }
    it.vx = vx; it.vy = vy;
    void this.deliver(t, it.def, lx, it.y, it);
  }

  // ---------- input ----------

  private bindInput() {
    const cv = this.app.canvas;
    cv.addEventListener('pointerdown', (e) => this.onDown(e));
    addEventListener('pointermove', (e) => this.onMove(e));
    addEventListener('pointerup', (e) => this.onUp(e, true));
    addEventListener('pointercancel', (e) => this.onUp(e, false));
    document.addEventListener('pointerleave', () => { if (!this.carry) this.hand.want = false; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.modal) { this.cam.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); this.stareT = 0; } }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const cx = this.cam.sw / 2, cy = this.cam.sh / 2;
      if (e.key === '+' || e.key === '=') this.cam.zoomAt(cx, cy, 1.25);
      else if (e.key === '-') this.cam.zoomAt(cx, cy, 0.8);
      else if (e.key === '0') this.focusTank(this.activeTank);
      else if (e.key === 'ArrowLeft') this.focusNeighbour(-1);
      else if (e.key === 'ArrowRight') this.focusNeighbour(1);
    });
  }

  focusNeighbour(d: number) {
    const sorted = [...this.tanks].sort((a, b) => a.x - b.x);
    const i = sorted.indexOf(this.activeTank);
    const n = sorted[clamp(i + d, 0, sorted.length - 1)];
    if (n) this.focusTank(n);
  }

  private hit(wx: number, wy: number, pad: number): Partial<Ptr> {
    const t = this.tankAt(wx);
    if (!t) return { target: 'empty' };
    const lx = wx - t.x;
    const human = t.humans.find((h) => h.state !== 'held' && h.contains(lx, wy, pad));
    if (human && !human.rot) return { target: 'human', human, tank: t };
    for (let i = t.items.length - 1; i >= 0; i--) {
      const it = t.items[i];
      if (it.carried || it.temp || it.def.id === 'crib' || it.def.id === 'bed') continue;
      const hw = t.halfW(it), top = it.def.roll ? it.y - it.def.h / 2 : it.y - it.def.h, bot = it.def.roll ? it.y + it.def.h / 2 : it.y;
      if (Math.abs(lx - it.x) < hw + pad * 0.6 && wy > top - pad * 0.6 && wy < bot + pad * 0.6) return { target: 'item', item: it, tank: t };
    }
    if (human) return { target: 'human', human, tank: t }; // a lying human comes after the small things on top of him
    for (let i = t.items.length - 1; i >= 0; i--) {
      const it = t.items[i];
      if (it.carried || it.temp || (it.def.id !== 'crib' && it.def.id !== 'bed')) continue;
      const hw = t.halfW(it);
      if (Math.abs(lx - it.x) < hw && wy > it.y - it.def.h && wy < it.y + 2) return { target: 'item', item: it, tank: t };
    }
    return { target: 'empty', tank: t };
  }

  private onDown(e: PointerEvent) {
    unlockAudio();
    closePopover();
    this.hand.x = e.clientX; this.hand.y = e.clientY; this.hand.want = true;
    this.stareT = 0;
    if (this.modal) { this.modal.down(e.clientX, e.clientY); this.carryPtr = e.pointerId; return; }
    const p: Ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, target: 'empty', mode: 'pending' };
    this.ptrs.set(e.pointerId, p);
    if (this.ptrs.size === 2 && !this.carry) {
      const [a, b] = [...this.ptrs.values()];
      a.mode = b.mode = 'pinch';
      this.pinchD = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return;
    }
    if (this.ptrs.size > 1) { p.mode = 'pinch'; return; }
    const w = this.cam.toWorld(e.clientX, e.clientY);
    Object.assign(p, this.hit(w.x, w.y, (e.pointerType === 'touch' ? 18 : 6) / this.cam.zoom));
  }

  private lastMouse = 0;

  private onMove(e: PointerEvent) {
    if (e.pointerType === 'mouse') this.lastMouse = this.now;
    if (e.pointerType === 'mouse') this.hand.want = e.target === this.app.canvas || !!this.carry || (!!this.modal && e.target === this.app.canvas);
    const p = this.ptrs.get(e.pointerId);
    if (e.pointerType === 'mouse' || p || e.pointerId === this.carryPtr) { this.hand.x = e.clientX; this.hand.y = e.clientY; }
    if (this.modal) { this.modal.move(e.clientX, e.clientY); return; }
    if (!p) return;
    if (p.mode === 'pinch') {
      p.x = e.clientX; p.y = e.clientY;
      const pts = [...this.ptrs.values()].filter((q) => q.mode === 'pinch');
      if (pts.length < 2) return;
      const [a, b] = pts;
      const d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (this.pinchD > 0) this.cam.zoomAt(mid.x, mid.y, d / this.pinchD);
      this.cam.panBy(mid.x - this.pinchMid.x, mid.y - this.pinchMid.y);
      this.pinchD = d; this.pinchMid = mid;
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (p.mode === 'pending' && !this.carry) {
      if (Math.hypot(dx, dy) < INPUT.dragPx) return;
      p.moved = true;
      if (p.target === 'human' && p.human && (this.hooks.pickHuman?.(p.human) ?? true)) this.startCarry({ what: 'human', human: p.human }, p.id);
      else if (p.target === 'item' && p.item && !p.item.removed && p.tank) this.startCarry({ what: 'item', item: p.item, from: p.tank }, p.id);
      else p.mode = 'pan';
    }
    if (p.mode === 'pan' && !this.carry) this.cam.panBy(dx, dy);
    p.x = e.clientX; p.y = e.clientY;
  }

  private onUp(e: PointerEvent, isUp: boolean) {
    if (this.modal) { this.modal.up(e.clientX, e.clientY); if (e.pointerType !== 'mouse' && !this.modal?.handIn) this.hand.want = false; return; }
    const p = this.ptrs.get(e.pointerId);
    this.ptrs.delete(e.pointerId);
    if (this.carry && e.pointerId === this.carryPtr) this.release();
    else if (p && isUp && p.mode === 'pending' && !p.moved && performance.now() - p.t < INPUT.tapMs) this.tap(p);
    if (this.ptrs.size < 2) for (const q of this.ptrs.values()) if (q.mode === 'pinch') q.mode = 'pan';
    if (e.pointerType !== 'mouse' && this.ptrs.size === 0 && !this.carry) this.hand.want = false;
  }

  private tap(p: Ptr) {
    const w = this.cam.toWorld(p.x, p.y);
    if (p.target === 'human' && p.human) {
      this.hand.squeeze(); sfx.squish();
      if (this.hooks.tapHuman?.(p.human)) return;
      p.human.poke(w.x - (p.human.tank?.x ?? 0));
      return;
    }
    if (p.target === 'item' && p.item && p.tank) {
      this.hand.squeeze();
      if (this.hooks.tapItem?.(p.item, p.tank)) return;
      if (p.item.def.control) { this.openControl(p.item, p.tank, p.x, p.y); return; }
      if (p.item.def.roll) { p.item.vx = (Math.sign(p.item.x - (w.x - p.tank.x)) || 1) * 260; p.item.vy = -220; p.item.grounded = false; sfx.kick(); }
      else { p.item.squashV = 3; sfx.pop(); }
      return;
    }
    if (this.hooks.tapEmpty?.(p.tank ?? null, w.x, w.y)) return;
    const now = performance.now();
    if (now - this.lastTap.t < INPUT.doubleTapMs && Math.hypot(p.x - this.lastTap.x, p.y - this.lastTap.y) < 30) {
      if (this.cam.zoomedIn) this.focusTank(this.activeTank); else this.cam.focus(w.x, w.y, 2.2);
      this.lastTap.t = 0;
    } else this.lastTap = { t: now, x: p.x, y: p.y };
  }

  /** Dials and switches for placed items. */
  openControl(it: Item, t: Tank, sx: number, sy: number) {
    const changed = () => { this.hooks.control?.(it, t); this.save(); };
    const c = it.def.control;
    if (c === 'sun') {
      const content: Node[] = [slider('Strength', 0, 3, it.on, (v) => { it.on = v; changed(); }, ['off', 'gentle', 'warm', 'scorching'])];
      if (this.state.part2Unlocked && this.state.chapter >= 25) content.push(slider('Comes on at', 5, 11, t.s.sunStart, (v) => { t.s.sunStart = v; changed(); }, ['', '', '', '', '', '05:00', '06:00', '07:00', '08:00', '09:00', '10:00', '11:00']));
      openPopover(sx, sy, 'Artificial sun', content);
    } else if (c === 'fan') openPopover(sx, sy, 'Fan', [slider('Speed', 0, 3, it.on, (v) => { it.on = v; changed(); }, ['off', 'breeze', 'windy', 'hurricane'])]);
    else if (c === 'lights') {
      const b = button(t.s.lights ? 'Turn lights off' : 'Turn lights on', () => { t.s.lights = !t.s.lights; it.on = t.s.lights ? 1 : 0; sfx.tick(); b.querySelector('span')!.textContent = t.s.lights ? 'Turn lights off' : 'Turn lights on'; changed(); }, 'btn primary');
      openPopover(sx, sy, 'Room lights', [b]);
    } else if (c === 'power') {
      const p = this.state.power;
      const row = el('div', { class: 'row' });
      const opts: [string, number, boolean][] = [['Off', 0, false], ['2 h', 2, true], ['4 h', 4, true], ['8 h', 8, true]];
      for (const [label, shift, on] of opts) row.append(button(label, () => { p.shift = shift; p.on = on; if (!on && !p.offFound) { p.offFound = true; this.addFact('power'); } changed(); closePopover(); }, `btn ${p.on === on && (!on || p.shift === shift) ? 'primary' : ''}`));
      openPopover(sx, sy, 'Power box: treadmill shift', [el('p', { text: 'Long shifts: brighter room, more Stars, tired parents. Short shifts: a dim room.' }), row]);
    } else if (c === 'closet') {
      const row = el('div', { class: 'row' });
      for (const h of t.humans.filter((hh) => hh.s.stage === 'adult')) for (const [id, label] of [['basic', 'Everyday'], ['warm', 'Thick jumper']]) row.append(button(`${h.name}: ${label}`, () => { h.s.outfit = id; sfx.squish(); changed(); }, `btn ${h.s.outfit === id ? 'primary' : ''}`));
      openPopover(sx, sy, 'Closet: dress your humans', [row]);
    }
  }

  /** Render a display object to an HTML canvas (for showing art inside dialogs). */
  snapshot(target: Container): HTMLCanvasElement {
    const src = this.app.renderer.extract.canvas({ target, resolution: 3 }) as HTMLCanvasElement;
    const out = document.createElement('canvas'); // pixi may reuse its canvas, so copy it
    out.width = src.width; out.height = src.height;
    out.getContext('2d')!.drawImage(src, 0, 0);
    return out;
  }

  /** Screen-space confetti for big moments. */
  confetti() {
    const g = new Graphics();
    this.overlay.addChild(g);
    const cols = [C.redL, C.yellow, C.blue, C.greenL, C.orangeL, C.purpleL];
    const bits = Array.from({ length: 90 }, () => ({ x: Math.random() * this.cam.sw, y: -20 - Math.random() * this.cam.sh * 0.4, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: cols[(Math.random() * cols.length) | 0] }));
    let t = 0;
    const tick = () => {
      t += 1 / 60;
      g.clear();
      for (const b of bits) {
        b.x += b.vx / 60; b.y += b.vy / 60; b.r += b.vr / 60; b.vx *= 0.99;
        const w = 14 * Math.abs(Math.cos(b.r * 2)) + 3;
        g.rect(b.x - w / 2, b.y - 6, w, 12).fill(b.c).stroke({ width: 1, color: C.ink });
      }
      if (t < 3.2) requestAnimationFrame(tick); else g.destroy();
    };
    tick();
  }

  get isCarrying() { return !!this.carry; }

  focusTank(t: Tank, mult = 1) { this.cam.focus(t.x, VIEW.cy, mult); }
  focusHuman(h: Human, mult = 1.8) { if (h.tank) this.cam.focus(h.tank.x + h.x, h.y - 30, mult); }

  // ---------- frame ----------

  private frame(raw: number) {
    let left = Math.min(raw, 0.1) * clock.scale;
    while (left > 0) { const dt = Math.min(left, 1 / 30); this.update(dt); left -= dt; }
  }

  private update(dt: number) {
    this.now += dt;
    if (!this.weekFast && !clock.paused && this.storyPhase === 'free') {
      this.state.time += dt;
      if (this.state.time >= DAY.length) { this.state.time -= DAY.length; this.state.day++; }
    }
    this.cam.update(dt, this.world);
    // on desktop, an idle hand retracts so it does not hide the tank
    if (!this.carry && !this.modal && this.ptrs.size === 0 && this.lastMouse && this.now - this.lastMouse > 2.5) this.hand.want = false;
    this.hand.fromSide = !!this.modal && this.storyPhase !== 'cinema' || (!!this.modal && !this.modal.handIn);
    this.hand.update(dt, this.cam.sw);
    const tip = this.cam.toWorld(this.hand.tipX, this.hand.tipY);

    if (this.carry) {
      // carrying something to the edge of the screen pans the view along the shelf
      const edge = 46, hx = this.hand.tipX;
      if (hx < edge) this.cam.panBy((edge - hx) * dt * 14, 0);
      else if (hx > this.cam.sw - edge) this.cam.panBy(-(hx - (this.cam.sw - edge)) * dt * 14, 0);
      this.hist.push({ x: tip.x, y: tip.y, t: this.now });
      while (this.hist.length > 2 && this.now - this.hist[0].t > 0.1) this.hist.shift();
      const h = this.hist, vx = h.length > 1 ? (h[h.length - 1].x - h[0].x) / Math.max(0.016, h[h.length - 1].t - h[0].t) : 0;
      if (this.carry.what === 'human') { const hm = this.carry.human; hm.holdAt(tip.x - hm.tank!.x, tip.y + HUMAN.collar * hm.scale, vx); }
      else {
        const it = this.carry.item;
        it.x = tip.x; it.y = tip.y + (it.def.roll ? it.def.h / 2 : it.def.h);
        // glow the tank the item would land in
        const over = this.tankAt(it.x);
        this.dropGlow.clear();
        if (over && it.y > TANK.top - 260) this.dropGlow.roundRect(over.x + TANK.left - 8, TANK.top - 8, TANK.right - TANK.left + 16, TANK.frontY + TANK.baseH - TANK.top + 16, 10).stroke({ width: 6, color: C.yellow, alpha: 0.5 + 0.3 * Math.sin(this.now * 8) });
        it.sprite.position.set(it.x, it.y);
        it.sprite.rotation += (clamp(-vx * 0.0006, -0.5, 0.5) - it.sprite.rotation) * 0.2;
      }
    }

    const nk = this.nightK;
    const introduced = this.state.introduced;
    const s0 = this.state;
    const endlessFree = s0.endless && this.storyPhase === 'free' && (s0.chapter >= 29 || (s0.chapter === 15 && s0.phase === 'intro'));
    this.frameNo++;
    for (const t of this.tanks) {
      const visible = Math.abs(t.x - this.cam.x) < this.cam.sw / this.cam.zoom / 2 + 700;
      // tanks off screen tick less often, to keep phones at 60 fps as the shelf grows
      const acc = (this.offDt.get(t) ?? 0) + dt;
      if (!visible && this.frameNo % 6 !== 0) { this.offDt.set(t, acc); continue; }
      this.offDt.set(t, 0);
      const tdt = visible ? dt : Math.min(acc, 0.2);
      const env: HumanEnv = { hand: this.hand.want ? { x: tip.x - t.x, y: tip.y } : null, trust: this.state.trust, auto: this.storyPhase === 'free', night: nk > 0.5, story: !this.state.endless || this.storyPhase !== 'free' };
      t.update(tdt, env, nk);
      if (this.needsOn && !this.weekFast) for (const h of t.humans) tickNeeds(h, t, tdt, { introduced, night: nk > 0.5, story: !endlessFree });
    }
    this.fx.update(dt);
    this.face.update(dt);
    this.updateStare(dt);
    // soft daylight beams from the window, fading at night
    this.beams.clear();
    const day = 1 - nk;
    if (day > 0.05) for (const [x0, w0] of [[-110, 40], [-20, 26], [60, 46]] as const) {
      const sway = Math.sin(this.now * 0.3 + x0) * 6;
      this.beams.poly([x0 + sway, -330, x0 + w0 + sway, -330, x0 + w0 + 170, 140, x0 + 120, 140]).fill({ color: 0xfff4c2, alpha: 0.05 * day });
    }
    this.roomDark.clear();
    const dim = Math.min(0.62, nk * 0.45 + (1 - this.roomLight) * 0.35);
    if (dim > 0.01) this.roomDark.rect(-3000, -900, 6000, 1800).fill({ color: 0x120a35, alpha: dim });

    this.saveT += dt;
    if (this.saveT > 10) { this.saveT = 0; this.save(); }
    if (this.modal) this.modal.update(dt);
    const p2 = this.state.chapter >= 15 && this.state.chapter < 100;
    const child = this.byRole('child');
    const genHuman = s0.chapter >= 29 ? this.humans.find((h) => h.s.role === 'gen' && h.s.gen === s0.generation) : undefined;
    this.hud.update({
      day: this.state.day, clock: this.clockText, night: this.night, name: (genHuman ? `${genHuman.name} · gen ${s0.generation}` : p2 && child ? child.name : this.byRole('main')?.name) ?? '…',
      age: p2 && child ? `age ${child.s.age}` : undefined, trust: this.state.trust, independence: p2 && child && child.s.age >= 2 ? this.state.independence : undefined,
      scanner: this.state.scanner, week: this.weekAllowed, shop: this.state.endless, part2: this.state.part2Unlocked && this.state.chapter === 15 && this.state.phase === 'intro' && this.storyPhase === 'free',
      debug: this.debug, stars: this.state.endless ? this.state.stars : undefined, manualNew: this.manualNew,
    });
  }

  /** Stare rule: zoomed in on a human for 6 s without tapping, and the alien's face fills the glass. */
  stareEnabled = true;
  private updateStare(dt: number) {
    if (this.faceT > 0) { this.faceT -= dt; if (this.faceT <= 0) this.face.target = 0; }
    if (!this.stareEnabled || !this.state.introduced.includes('privacy') || this.storyPhase === 'cinema' || this.modal || !this.cam.zoomedIn || this.carry) { this.stareT = 0; return; }
    const t = this.activeTank;
    const h = t.humans.find((hh) => Math.abs(t.x + hh.x - this.cam.x) < 60 && Math.abs(hh.y - this.cam.y) < 90);
    if (!h) { this.stareT = 0; return; }
    const room = t.roomAt(h.x, h.floor);
    if (room === 'bedroom' || room === 'bathroom' || room === 'nursery') { this.stareT = 0; return; } // rooms with doors are private
    this.stareT += dt;
    if (this.stareT > STARE_SECONDS) {
      this.stareT = -4;
      this.showFace(t, 3.5);
      this.state.stares++;
      h.s.needs.privacy = Math.max(0, h.s.needs.privacy - 25);
      if (h.state !== 'held' && h.scripted === 0) void h.perform('hide');
    }
  }

  showFace(t: Tank, secs = 0, lookAt?: Human) {
    this.face.view.x = t.x;
    this.face.target = 1;
    this.face.lookX = lookAt ? clamp(lookAt.x / 150, -1, 1) : 0;
    this.faceT = secs ? Math.max(secs, 2.6) : 0;
    if (secs) sfx.whoosh();
  }
  hideFace() { this.face.target = 0; this.faceT = 0; }

  /** Set before a debug jump or reset reload, so the page-hide save does not overwrite the new save. */
  suppressSave = false;

  save() {
    if (this.suppressSave) return;
    for (const t of this.tanks) t.sync();
    writeSave(this.state);
  }

  resetSave() {
    this.suppressSave = true;
    writeSave(newSave());
    location.reload();
  }

  get trustRight() { return TRUST; }
  get slotX() { return SLOT_X; }
}

function vignetteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const gr = ctx.createRadialGradient(128, 128, 70, 128, 128, 182);
  gr.addColorStop(0, 'rgba(20,8,45,0)');
  gr.addColorStop(1, 'rgba(20,8,45,0.38)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  return Texture.from(c);
}

function grainTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(192, 192);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = Math.random() * 16;
  }
  ctx.putImageData(img, 0, 0);
  return Texture.from(c);
}
export { C as PALETTE, Graphics as G };
