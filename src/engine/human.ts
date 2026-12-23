import { Assets, Container, Graphics, Sprite, Text } from 'pixi.js';
import { HUMAN, PHYS, WALK } from '../data/config';
import type { Emote } from '../data/items';
import { stageById } from '../data/stages';
import { blend, pose, type Extras, type Face, type Look, type Pose } from '../art/humanArt';
import { drawFigure } from '../art/rig';
import { C } from '../art/palette';
import { findPath, type Spot } from './nav';
import { sfx } from './audio';
import { ADULT_IDLES, BABY_SIT, CRAWL, WALK as WALK_POSE, idleAct, reaction, symptomAct, useAct, type Act } from './acts';
import type { HumanSave, Need } from './state';
import type { Item } from './types';
import type { Tank } from './tank';

type State = 'idle' | 'walk' | 'act' | 'held' | 'fall';
export interface HumanEnv { hand: { x: number; y: number } | null; trust: number; auto: boolean; night: boolean; story: boolean }

const sin = Math.sin;
const pick = <T,>(a: T[]) => a[(Math.random() * a.length) | 0];

export class Human {
  view = new Container();
  emoteView = new Sprite();
  bubble = new Container();
  tank: Tank | null = null;
  x = 0; y = 104; vx = 0; vy = 0; dir = 1; floor = 0;
  rot = 0; yOff = 0; spin = 0;
  state: State = 'idle';
  extras: Partial<Extras> = {};
  scripted = 0; // > 0 while the story drives him; no free will
  private g = new Container(); // holds the character rig
  private cur = pose(); private face: Face = { eyes: 'open', mouth: 'line' };
  private act: Act | null = null; private actT = 0; private actDone: (() => void) | null = null;
  private path: Spot[] = []; private arrive: ((ok: boolean) => void) | null = null; private walkPhase = 0;
  private symptom: Act | null = null;
  private next = 1.2; private time = 0; private blinkT = 2;
  private swing = 0; private swingV = 0; private swingTarget = 0;
  private squash = 0; private squashV = 0;
  private pokes: number[] = [];
  private emoteT = 0; private emoteMax = 1;
  private bubbleT = 0;
  private env: HumanEnv = { hand: null, trust: 50, auto: false, night: false, story: false };
  private handSeen = 0;
  onLand: ((h: Human, speed: number) => void) | null = null;

  constructor(public s: HumanSave) {
    this.view.addChild(this.g);
    this.emoteView.anchor.set(0.5, 1);
    this.emoteView.visible = false;
    this.bubble.visible = false;
    this.x = s.x;
    this.floor = s.floor;
  }

  get stage() { return stageById(this.s.stage); }
  get scale() { return this.stage.scale; }
  get name() { return this.s.name; }
  get needs() { return this.s.needs; }
  get busy() { return this.state === 'held' || this.state === 'fall'; }
  get actName() { return this.act?.name ?? ''; }

  // ---------- scripting (the story awaits these) ----------

  /** Play an act to its end. Resolves early if something interrupts it. */
  perform(a: Act | string): Promise<void> {
    const act = typeof a === 'string' ? reaction(this, a) : a;
    return new Promise((res) => {
      this.stopAct();
      this.path = []; this.finishWalk(false);
      if (this.busy) { res(); return; }
      this.startAct(act, res);
    });
  }

  walkTo(x: number, floor = this.floor): Promise<boolean> {
    return new Promise((res) => {
      this.stopAct();
      this.finishWalk(false);
      if (this.busy || !this.tank) { res(false); return; }
      const p = findPath(this.tank.nav, { floor: this.floor, x: this.x }, { floor, x }, { avoidGates: this.s.stage === 'toddler' || this.s.stage === 'baby' });
      if (!p) { res(false); return; }
      this.path = p;
      this.arrive = res;
      this.state = 'walk';
    });
  }

  setSymptom(name: string | null, near?: () => Item | undefined) {
    if (this.act && this.act === this.symptom) this.stopAct();
    this.symptom = name ? symptomAct(this, name, near) : null;
    this.next = 0;
    // a new symptom takes over at once, unless the story is moving him
    if (name && this.scripted === 0 && !this.busy) { this.stopAct(); this.finishWalk(false); }
  }

  get hasSymptom() { return !!this.symptom; }

  say(text: string, secs = 1.6) {
    this.bubble.removeChildren().forEach((c) => c.destroy());
    const t = new Text({ text, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 9, fill: C.ink }, resolution: 5 });
    t.anchor.set(0.5);
    const w = t.width + 8, h = t.height + 4;
    const bg = new Graphics().roundRect(-w / 2, -h / 2, w, h, 5).fill(C.white).stroke({ width: 1, color: C.ink }).poly([-3, h / 2 - 0.5, 3, h / 2 - 0.5, 0, h / 2 + 4]).fill(C.white);
    bg.moveTo(-3, h / 2).lineTo(0, h / 2 + 4).lineTo(3, h / 2).stroke({ width: 1, color: C.ink });
    this.bubble.addChild(bg, t);
    this.bubble.visible = true;
    this.bubbleT = secs;
    this.mumble(Math.max(1, Math.min(4, text.length / 2)));
  }

  thought(sprite: string) {
    this.bubble.removeChildren().forEach((c) => c.destroy());
    const bg = new Graphics();
    for (const [dx, dy, r] of [[-7, 0, 7], [0, -4, 8], [7, 0, 7], [0, 3, 7]] as const) bg.circle(dx, dy, r).fill(C.white).stroke({ width: 1, color: C.ink });
    for (const [dx, dy, r] of [[-7, 0, 6.4], [0, -4, 7.4], [7, 0, 6.4], [0, 3, 6.4]] as const) bg.circle(dx, dy, r).fill(C.white);
    bg.circle(-2, 13, 2).fill(C.white).stroke({ width: 1, color: C.ink });
    const sp = new Sprite(Assets.get(sprite));
    sp.anchor.set(0.5);
    sp.scale.set(13 / sp.texture.height);
    this.bubble.addChild(bg, sp);
    this.bubble.visible = true;
    this.bubbleT = 2.4;
  }

  mumble(n: number, pitch = 1) { sfx.mumble(Math.round(n), this.stage.pitch * pitch); }

  emote(name: Emote, secs = 1.4) {
    this.emoteView.texture = Assets.get(name);
    this.emoteT = this.emoteMax = secs;
  }

  faceHand() { if (this.env.hand) this.dir = Math.sign(this.env.hand.x - this.x) || this.dir; }

  /** Rough position of his right hand, for props in gags. */
  handPos() { return { x: this.x + this.dir * 7 * this.scale, y: this.y + this.yOff - 30 * this.scale }; }
  headPos() { return { x: this.x + this.dir * 2 * this.scale, y: this.y + this.yOff - 44 * this.scale * (this.stage.head > 1.2 ? 0.9 : 1) }; }

  drip(t: number) {
    if (!this.tank || ((t * 60) | 0) % 18 !== 0) return;
    this.tank.fx.drop(this.x + (Math.random() - 0.5) * 8, this.y - 38 * this.scale, this.tank.floorY(this.floor));
  }

  scribble(t: number) { if (this.tank && ((t * 60) | 0) % 40 === 0) this.tank.addScribble(this.x + this.dir * 12, this.y - 30 * this.scale); }

  showerDrops(t: number, item: Item) {
    if (!this.tank || ((t * 60) | 0) % 5 !== 0) return;
    this.tank.fx.drop(item.x + (Math.random() - 0.5) * 10, item.y - 4, this.tank.floorY(this.floor), 0x92d3f5);
  }

  // ---------- player actions ----------

  contains(wx: number, wy: number, pad: number) {
    const sc = this.scale;
    const fy = this.y + this.yOff;
    const tall = (this.stage.crawl ? 30 : 49) * sc;
    if (this.state === 'held') return Math.abs(wx - this.x) < 10 * sc + pad && wy > this.y - 50 * sc - pad && wy < this.y + pad;
    if (this.rot) return wx > this.x - 50 * sc - pad && wx < this.x + 4 + pad && wy > fy - 10 - pad && wy < fy + 10 + pad;
    return Math.abs(wx - this.x) < (this.stage.crawl ? 14 : 9) * sc + pad && wy > fy - tall - pad && wy < fy + 2 + pad;
  }

  poke(handX: number) {
    if (this.busy) return;
    const trust = this.env.trust;
    this.stopAct();
    this.finishWalk(false);
    this.pokes = this.pokes.filter((t) => this.time - t < 5);
    this.pokes.push(this.time);
    const toward = Math.sign(handX - this.x) || 1;
    if (trust >= 75 && this.pokes.length < 3) { this.dir = toward; this.startAct(reaction(this, 'highFive')); this.mumble(2, 1.3); return; }
    if (trust < 20) { this.dir = -toward; this.startAct(reaction(this, 'hide')); this.mumble(2, 0.8); return; }
    if (this.pokes.length >= HUMAN.annoyPokes) {
      this.pokes = [];
      this.dir = -toward;
      this.mumble(4, 0.75);
      this.startAct({ ...reaction(this, 'refuse'), emote: 'anger', dur: 2.6 });
    } else {
      this.dir = toward;
      this.mumble(2, 1.4);
      this.startAct({ ...reaction(this, 'jumpScared'), dur: 0.75 });
    }
  }

  pickUp() {
    this.stopAct();
    this.finishWalk(false);
    this.state = 'held';
    this.swing = 0; this.swingV = 0;
    this.emote('sweat', 1.2);
    this.mumble(3, 1.7);
  }

  holdAt(x: number, y: number, handVx: number) {
    this.x = x; this.y = y;
    this.swingTarget = Math.max(-1.1, Math.min(1.1, -handVx * 0.0011));
  }

  drop(vx: number, vy: number) {
    this.state = 'fall';
    this.vx = vx; this.vy = vy;
    if (Math.hypot(vx, vy) > 400) this.mumble(2, 1.9);
  }

  /** Put him somewhere directly (story teleport). */
  place(x: number, floor: number) {
    this.stopAct(); this.finishWalk(false);
    this.x = x; this.floor = floor; this.y = this.tank ? this.tank.floorY(floor) : this.y;
    this.state = 'idle'; this.vx = this.vy = 0; this.rot = 0; this.yOff = 0;
  }

  // ---------- internals ----------

  private startAct(a: Act, done?: () => void) {
    this.state = 'act';
    this.act = a;
    this.actT = 0;
    this.actDone = done ?? null;
    a.start?.();
    if (a.emote) this.emote(a.emote, Math.min(a.dur, 2));
  }

  private stopAct() {
    const a = this.act, d = this.actDone;
    this.act = null; this.actDone = null;
    if (a) { a.end?.(); }
    this.rot = 0; this.yOff = 0;
    if (this.state === 'act') this.state = 'idle';
    d?.();
  }

  private finishWalk(ok: boolean) {
    const a = this.arrive; this.arrive = null;
    if (this.state === 'walk') this.state = 'idle';
    a?.(ok);
  }

  update(dt: number, env: HumanEnv) {
    this.time += dt;
    this.env = env;
    const st = this.stage;
    let target: Pose = st.crawl ? BABY_SIT(this.time) : pose({ lean: st.slouch ? 0.1 : 0, head: st.slouch ? 0.2 : 0 });
    let face: Face = { eyes: 'open', mouth: 'line' };
    let extra: Partial<Extras> = {};

    switch (this.state) {
      case 'held': {
        const t = this.time;
        target = pose({ lL: [0.45 * sin(t * 14), -0.35 - 0.3 * sin(t * 14)], lR: [-0.45 * sin(t * 14), -0.35 + 0.3 * sin(t * 14)], aL: [2.5 + 0.35 * sin(t * 11), 0.5], aR: [2.7 + 0.35 * sin(t * 11 + 2), 0.4], head: -0.2 });
        face = { eyes: 'wide', mouth: 'o' };
        this.swingV += ((this.swingTarget - this.swing) * 70 - this.swingV * 4.5) * dt;
        this.swing += this.swingV * dt;
        break;
      }
      case 'fall':
        target = pose({ aL: [2.9, 0.1], aR: [3.0, 0.1], lL: [0.25, -0.2], lR: [-0.2, -0.2] });
        face = { eyes: 'wide', mouth: 'o' };
        this.swing *= Math.exp(-dt * 6);
        this.fallStep(dt);
        break;
      case 'walk':
        target = this.walkStep(dt);
        break;
      case 'act': {
        const a = this.act!;
        this.actT += dt;
        a.tick?.(this.actT, dt);
        if (this.act !== a) break;
        const r = a.run(this.actT);
        target = r.p;
        face = { ...face, ...r.f };
        extra = r.x ?? {};
        if (this.actT >= a.dur) this.stopAct();
        break;
      }
      case 'idle':
        this.idleStep(dt);
        if (this.env.hand && this.inTank(this.env.hand) && this.env.trust >= 20 && this.env.trust < 90 && !this.symptom) {
          this.dir = Math.sign(this.env.hand.x - this.x) || this.dir;
          target = { ...target, head: -0.55 };
        }
        break;
    }

    this.blinkT -= dt;
    if (this.blinkT < 0.12 && face.eyes === 'open') face.eyes = 'closed';
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;

    this.cur = blend(this.cur, target, 1 - Math.exp(-Math.min(dt, 0.1) * 16));
    this.face = face;
    // stiff spring: integrate in small steps so a long frame cannot blow it up
    for (let left = dt; left > 0; left -= 1 / 60) {
      const sdt = Math.min(left, 1 / 60);
      this.squashV += (-this.squash * 260 - this.squashV * 13) * sdt;
      this.squash += this.squashV * sdt;
    }
    this.squash = Math.max(-0.6, Math.min(0.6, this.squash));
    if (this.spin > 0) this.spin = Math.max(0, this.spin - dt);
    if (this.emoteT > 0) this.emoteT -= dt;
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble.visible = false; }
    this.render(extra);
  }

  private idleStep(dt: number) {
    if (this.symptom && this.scripted === 0) { this.startAct(this.symptom); return; }
    if (this.scripted > 0) return;
    // trust decides what he does about the hand
    const hand = this.env.hand && this.inTank(this.env.hand) ? this.env.hand : null;
    this.handSeen = hand ? this.handSeen + dt : 0;
    if (hand && this.env.trust < 20 && this.handSeen > 0.4 && !this.stage.crawl) {
      const far = hand.x > 0 ? WALK.x0 + 10 : WALK.x1 - 10;
      this.handSeen = -6;
      void this.walkTo(far).then((ok) => { if (ok && this.state === 'idle') this.startAct(reaction(this, 'hide')); });
      return;
    }
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 1.2 + Math.random() * 2.8;
    if (hand && this.env.trust >= 45 && Math.random() < (this.env.trust >= 75 ? 0.6 : 0.35)) { const w = idleAct(this, 'wave'); if (w) this.startAct(w); return; }
    if (this.env.auto && this.seekNeed()) return;
    const items = (this.tank?.items ?? []).filter((i) => i.def.use && i.grounded && !i.carried && !i.inUse && !i.removed && !i.temp && i.floor === this.floor && !i.def.satisfies);
    const r = Math.random();
    const idles = this.stage.idles.length ? this.stage.idles : ADULT_IDLES;
    if (items.length && r < 0.35 && !this.stage.crawl) void this.goUse(pick(items));
    else if (r < 0.72) { const a = idleAct(this, pick(idles)); if (a) this.startAct(a); }
    else if (!this.stage.crawl || Math.random() < 0.5) void this.walkTo(WALK.x0 + Math.random() * (WALK.x1 - WALK.x0));
  }

  /** Free will: go to whatever in the house fixes his lowest need. */
  private seekNeed(): boolean {
    const t = this.tank;
    if (!t) return false;
    const n = this.s.needs;
    const wants: Need[] = (['food', 'sleep', 'hygiene', 'fitness', 'company'] as Need[]).filter((k) => n[k] < 60).sort((a, b) => n[a] - n[b]);
    if (this.env.night && n.sleep < 85) wants.unshift('sleep');
    for (const need of wants) {
      if (need === 'company') {
        const other = t.humans.find((o) => o !== this && !o.busy && o.state !== 'act');
        if (other) { void this.chat(other); return true; }
        continue;
      }
      if (need === 'food' && !t.items.some((i) => i.def.id === 'stove')) {
        const pz = t.items.find((i) => i.def.id === 'pizza' && !i.inUse);
        if (!pz) continue;
      }
      const item = t.items.find((i) => i.def.satisfies?.[need] && !i.inUse && !i.carried && !i.temp && (i.grounded || i.def.mount === 'wall'));
      if (!item) continue;
      if (need === 'hygiene' && item.def.use === 'toilet' && t.cameraInRoom?.('bathroom')) continue; // he will not use it while you watch
      void this.goUse(item, () => { for (const [k, v] of Object.entries(item.def.satisfies ?? {})) n[k as Need] = Math.min(100, n[k as Need] + (v as number)); });
      return true;
    }
    return false;
  }

  private async chat(other: Human) {
    this.scripted++; other.scripted++;
    try {
      const meet = (this.x + other.x) / 2;
      if (other.floor !== this.floor) return;
      await Promise.all([this.walkTo(meet - 10, other.floor), other.walkTo(meet + 10, other.floor)]);
      this.dir = 1; other.dir = -1;
      this.say(pick(['blah', 'hmm!', 'ha ha', 'yes!', 'and then']));
      await Promise.all([this.perform('mirrorTalk'), other.perform('laugh')]);
      this.s.needs.company = Math.min(100, this.s.needs.company + 50);
      other.s.needs.company = Math.min(100, other.s.needs.company + 50);
    } finally { this.scripted--; other.scripted--; }
  }

  async goUse(item: Item, onDone?: () => void) {
    const use = item.def.use;
    const side = use === 'dine' ? -1 : item.x >= this.x ? -1 : 1;
    const gap = use === 'watch' ? 30 : use === 'dine' ? 28 : use === 'sit' || use === 'lie' || use === 'wash' || use === 'toilet' || use === 'run' || use === 'rock' ? 6 : 12;
    const tx = Math.max(WALK.x0, Math.min(WALK.x1, item.x + side * gap));
    const plannedX = item.x;
    const ok = await this.walkTo(tx, item.floor);
    if (!ok || item.removed || item.carried || item.inUse || Math.abs(item.x - plannedX) > 8) return;
    if (item.def.mount !== 'wall' && !item.grounded) return;
    this.dir = Math.sign(item.x - this.x) || 1;
    await this.perform(useAct(this, item, () => onDone?.()));
  }

  private inTank(p: { x: number; y: number }) {
    return p.x > WALK.x0 - 40 && p.x < WALK.x1 + 40 && p.y < 130;
  }

  private walkStep(dt: number): Pose {
    const tgt = this.path[0];
    if (!tgt || !this.tank) { this.finishWalk(true); return pose(); }
    const ty = this.tank.floorY(tgt.floor);
    const dx = tgt.x - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    const step = this.stage.walk * (this.s.traits.includes('slow') ? 0.6 : 1) * dt;
    if (d <= step) { this.x = tgt.x; this.y = ty; this.floor = tgt.floor; this.path.shift(); }
    else { this.x += (dx / d) * step; this.y += (dy / d) * step; }
    if (Math.abs(dx) > 0.5) this.dir = Math.sign(dx);
    this.walkPhase += dt * (this.stage.crawl ? 5 : 11);
    if (this.stage.crawl) return CRAWL(this.walkPhase);
    return WALK_POSE(this.walkPhase, { waddle: this.stage.waddle, slouch: this.stage.slouch });
  }

  private fallStep(dt: number) {
    const t = this.tank!;
    const prevY = this.y;
    this.vy += PHYS.gravity * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const minX = WALK.x0 - 4, maxX = WALK.x1 + 4;
    if (this.x < minX || this.x > maxX) {
      this.x = Math.max(minX, Math.min(maxX, this.x));
      if (Math.abs(this.vx) > 160) { sfx.bonk(); this.squashV += 3; }
      this.vx = -this.vx * PHYS.wallBounce;
    }
    const floor = t.floorBelow(this.x, prevY);
    const fy = t.floorY(floor);
    if (this.vy > 0 && this.y >= fy) {
      const speed = this.vy;
      this.y = fy; this.floor = floor; this.vx = 0; this.vy = 0;
      this.squashV = -Math.min(speed, 1000) * 0.004;
      this.swing = 0;
      this.state = 'idle';
      this.onLand?.(this, speed);
      if (speed > 520) this.startAct(reaction(this, 'dizzy'));
      else this.startAct({ ...reaction(this, 'sit'), name: 'landed', dur: 0.5, run: (k) => ({ p: pose({ crouch: 4 * (1 - k / 0.5), aL: [1.2, 0.3], aR: [1.1, 0.3] }), f: { mouth: 'o' } }) });
    }
  }

  private render(extra: Partial<Extras>) {
    const held = this.state === 'held';
    const sc = this.scale;
    const collar = HUMAN.collar * sc;
    this.view.pivot.set(0, held ? -HUMAN.collar : 0);
    this.view.position.set(this.x, (held ? this.y - collar : this.y) + this.yOff);
    this.view.rotation = held || this.state === 'fall' ? this.swing : this.rot;
    const spinK = this.spin > 0 ? Math.cos(this.spin * 12) : 1;
    this.view.scale.set(this.dir * sc * (1 - this.squash * 0.5) * spinK, sc * (1 + this.squash));
    const st = this.stage;
    const outfit = st.id === 'adult' ? (this.s.outfit as Extras['outfit']) || 'basic' : st.outfit;
    drawFigure(this.g, this.cur, this.face, this.s.look as Look, { head: st.head, outfit, ...this.extras, ...extra });

    const headY = this.rot ? this.y + this.yOff - 12 : this.y + this.yOff - (held ? 52 : 54) * sc - (st.head - 1) * 8 * sc + this.cur.hop * sc;
    const headX = this.rot ? this.x - 42 * sc : this.x;
    const e = this.emoteView;
    e.visible = this.emoteT > 0;
    if (e.visible) {
      const k = 1 - this.emoteT / this.emoteMax;
      const pop = k < 0.1 ? k / 0.1 : 1;
      e.position.set(headX + 6 * this.dir, headY + sin(this.time * 5) * 1.2);
      e.scale.set((13 / e.texture.height) * pop);
      e.alpha = this.emoteT < 0.25 ? this.emoteT / 0.25 : 1;
    }
    if (this.bubble.visible) this.bubble.position.set(headX - 4 * this.dir, headY - (e.visible ? 18 : 6));
  }

  /** Quick squash and stretch (birthdays, landing in a new tank). */
  boing() { this.squashV = -5; }

  /** Persist position and needs back into the save object. */
  sync() { this.s.x = Math.round(this.x); this.s.floor = this.floor; }
}
