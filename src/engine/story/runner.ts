import { TANK, TRUST, WALK } from '../../data/config';
import { ITEMS, TOYBOX, spriteOf, type ItemDef } from '../../data/items';
import { chapter, type ChapterDef } from '../../data/chapters';
import { GENERIC } from '../../data/text';
import { stageFor } from '../../data/stages';
import type { Game } from '../game';
import type { Human } from '../human';
import type { Tank } from '../tank';
import type { Item } from '../types';
import { playGag } from '../gags';
import { sfx } from '../audio';
import { clamp, clock, pick, shuffle, wait } from '../util';
import { factCard, dialog } from '../../ui/dialog';
import { chapterCard } from '../../ui/overlays';
import { closePopover } from '../../ui/popover';
import { C } from '../../art/palette';
import type { Need } from '../state';
import { music } from '../music';
import { narrateAbout, pro } from '../pronouns';
import { Graphics } from 'pixi.js';

export const RESTART = Symbol('restart');

export interface PuzzleOpts {
  tank?: Tank; subject?: Human; others?: Human[];
  near?: () => Item | undefined;
  placeRight?: (def: ItemDef, x: number, y: number) => Promise<void>;
  check?: () => boolean;
  hint?: () => string | null;
  onDrop?: (def: ItemDef, x: number, y: number) => Promise<boolean> | boolean;
  nod?: boolean;
  noSymptom?: boolean;
}

export interface Script {
  setup?(st: Story, ch: ChapterDef): Promise<void> | void;
  opts?(st: Story, ch: ChapterDef): PuzzleOpts;
  play?(st: Story, ch: ChapterDef): Promise<void>;
  solved?(st: Story, ch: ChapterDef): Promise<void>;
  week?(st: Story, k: number): void;
}

/** Drives the chapters. Each chapter: intro, symptom, clues, guesses, fact card, side effect. */
export class Story {
  scripts: Record<number, Script> = {};
  auto = false; // automated playthrough (debug)
  solveNow: (() => void) | null = null;
  constructor(public g: Game) {}

  get s() { return this.g.state; }
  get main() { return this.g.byRole('main')!; }
  get friend() { return this.g.byRole('friend'); }
  get child() { return this.g.byRole('child'); }
  get home() { return this.g.home; }

  say(lines: string | string[], who: 'guide' | 'alien' = 'guide') { return this.g.narrator.say(lines, who); }
  think(lines: string | string[]) { return this.say(lines, 'alien'); }

  subject(ch: ChapterDef): Human {
    if (ch.who === 'friend') return this.friend ?? this.main;
    if (ch.who === 'child') return this.child ?? this.main;
    return this.main;
  }

  introduce(...needs: Need[]) { for (const n of needs) if (!this.s.introduced.includes(n)) this.s.introduced.push(n); }

  // ---------- chapter flow ----------

  async playChapter(id: number) {
    const ch = chapter(id);
    if (!ch) { this.s.chapter++; return; }
    const sc = this.scripts[id] ?? {};
    const g = this.g;
    if (this.s.phase !== 'free') {
      try {
        this.s.phase = 'puzzle';
        g.save();
        g.storyPhase = 'cinema';
        g.weekAllowed = false;
        g.tray.set('hidden');
        if (ch.introduce) this.introduce(...ch.introduce);
        await sc.setup?.(this, ch);
        music.setLayers(this.layers());
        g.focusTank(this.subject(ch).tank ?? this.home);
        const subj = ch.who === 'friend' || ch.who === 'pair' ? this.main : this.subject(ch);
        narrateAbout(subj?.s.pronoun, subj?.name ?? '');
        if (!this.auto) await chapterCard(ch.part === 2 && ch.age !== undefined ? `Age ${ch.age} · chapter ${ch.id} of 28` : `Chapter ${ch.id} of 14`, pro(ch.title));
        await this.say(ch.intro);
        g.storyPhase = 'puzzle';
        if (sc.play) await sc.play(this, ch);
        else await this.puzzle(ch, sc.opts?.(this, ch) ?? {});
        g.storyPhase = 'cinema';
        g.tray.set('hidden');
        g.hooks = {};
        await this.celebrate(this.subject(ch));
        await sc.solved?.(this, ch);
        g.addFact(`f${ch.id}`);
        if (!this.auto) await factCard(ch.fact, ch.icon, `Chapter ${ch.id} solved · new page in the Human Care Manual`);
        if (!this.s.solvedKinds.includes(ch.kind)) this.s.solvedKinds.push(ch.kind);
        if (ch.part === 2 && (ch.age ?? 0) >= 5) { this.s.independence = clamp(this.s.independence + 9, 0, 100); g.narrator.flash('He did more of it himself. Independence went up.'); }
        await this.say(ch.side);
        g.focusTank(this.subject(ch).tank ?? this.home);
        g.unlock(...ch.need.filter((n) => ITEMS[n] && !ITEMS[n].action), ...(ch.unlock ?? []));
        this.s.phase = 'free';
        g.save();
      } catch (e) {
        g.hooks = {};
        if (e === RESTART) return;
        throw e;
      }
    }
    if (ch.next === 'week') await this.freeTime(sc);
    else await wait(1);
    await this.advance(ch);
  }

  /** The happy moment after a solve: close-up, hearts, confetti. Then the fact card. */
  async celebrate(h: Human) {
    const g = this.g;
    g.focusHuman(h, 2);
    sfx.fanfare();
    g.confetti();
    h.tank?.fx.burst('heart', h.x, h.y - 40 * h.scale, 7, 8, 40);
    setTimeout(() => h.tank?.fx.label(h.x, h.y - 92 * h.scale, 'Solved!', C.greenL), 350);
    await h.perform('happy');
    await wait(0.3);
  }

  /** Layers of music: one more instrument for each room. */
  layers() { return Math.min(6, 1 + this.home.s.rooms.length); }

  async advance(ch: ChapterDef) {
    const next = chapter(ch.id + 1);
    const child = this.child;
    if (next?.age !== undefined && child && next.age > child.s.age) await this.birthday(child, next.age);
    this.s.chapter = ch.id + 1;
    this.s.phase = 'intro';
    this.g.save();
  }

  /** Free time: toys in the tray, needs tick, and "1 week" moves the story on. */
  async freeTime(sc: Script = {}, allowWeek = true) {
    const g = this.g;
    g.storyPhase = 'free';
    g.hooks = {};
    this.setFreeTray();
    g.weekAllowed = allowWeek;
    if (this.auto) { g.weekAllowed = false; await g.skipWeek((k) => sc.week?.(this, k)); return; }
    if (!this.s.manual.facts.includes('hint:free')) { this.s.manual.facts.push('hint:free'); void this.say(['Free time. Play with him, give him toys, or just watch.', 'Press "1 week" at the top when you want the story to move on.']); }
    const stop = this.s.endless ? (await import('../endless')).startEndless(this) : null;
    await new Promise<void>((res) => { g.onWeek = res; });
    stop?.();
    g.onWeek = null;
    g.storyPhase = 'cinema';
    g.tray.set('hidden');
    await g.skipWeek((k) => sc.week?.(this, k));
  }

  setFreeTray() {
    const ids = [...new Set([...TOYBOX, ...this.s.unlocked, ...this.s.owned.filter((i) => ITEMS[i])])].filter((id) => ITEMS[id] && !ITEMS[id].action && !['friend', 'walls', 'lock', 'door'].includes(id));
    this.g.tray.set('free', ids, 'Toys');
  }

  // ---------- the puzzle ----------

  async puzzle(ch: ChapterDef, o: PuzzleOpts = {}): Promise<void> {
    const g = this.g;
    const tank = o.tank ?? this.subject(ch).tank ?? this.home;
    const subject = o.subject ?? this.subject(ch);
    const others = o.others ?? tank.humans.filter((h) => h !== subject);
    const pending = [...ch.need];
    for (const id of [...pending]) if (ITEMS[id] && !ITEMS[id].action && ITEMS[id].spot && tank.find(id) && pending.filter((p) => p === id).length === 1) pending.splice(pending.indexOf(id), 1);
    let wrongs = 0, clue = 0, gained = 0, busy = false, hinted = 0;
    if (!o.noSymptom && ch.symptom) { subject.setSymptom(ch.symptom, o.near); if (ch.who === 'pair') for (const h of others) h.setSymptom(ch.symptom, o.near); }
    g.focusHuman(subject, 1.45);
    setTimeout(() => { if (g.storyPhase === 'puzzle' && !g.isCarrying) g.focusHuman(subject, 1.45); }, 400); // after the symptom has moved him
    g.tray.set('puzzle', shuffle(ch.tray), o.nod ? 'You know this one' : 'Give');
    // gentle hints for new players: nudge the tray, then suggest tapping him for clues
    const totalGiven = () => Object.values(this.s.given).reduce((a, b) => a + b, 0);
    const startGiven = totalGiven();
    let idle = 0, tappedClue = false, hintShown = false;
    if (this.s.chapter <= 2 && !this.auto) {
      const ring = new Graphics();
      tank.overlay.addChild(ring);
      let k = 0;
      const tick = () => {
        if (tappedClue || wrongs > 0 || ring.destroyed || g.storyPhase !== 'puzzle') { if (!ring.destroyed) ring.destroy(); return; }
        k += 1 / 60;
        ring.clear();
        if (busy) { requestAnimationFrame(tick); return; }
        const r = 24 + Math.sin(k * 4) * 3;
        ring.circle(subject.x, subject.y - 24 * subject.scale, r).stroke({ width: 3, color: C.yellow, alpha: 0.85 });
        ring.circle(subject.x, subject.y - 24 * subject.scale, r + 5).stroke({ width: 1.5, color: C.ink, alpha: 0.5 });
        requestAnimationFrame(tick);
      };
      setTimeout(tick, 2500);
    }
    const hintIv = this.auto ? 0 : setInterval(() => {
      if (busy || g.modal) return;
      idle += 1;
      const acted = totalGiven() > startGiven;
      if (!acted && this.s.chapter <= 3 && idle % 8 === 6) { g.tray.nudge(); if (idle < 10) void this.say('Drag something from the tray into the tank.'); }
      if (acted && !tappedClue && wrongs > 0 && idle === 10 && clue === 0) void this.say('Not sure? Tap him to look closer.');
      const rights = ch.need.length - pending.length;
      if (ch.hint && !hintShown && rights === 0 && (wrongs >= 2 || (clue >= ch.clues.length && idle >= 30))) { hintShown = true; void this.say(`Hint: ${ch.hint}`); }
    }, 1000);

    let fail: (e: unknown) => void = () => {};
    let solving = false;
    const done = new Promise<void>((resolve, reject) => {
      fail = reject;
      const finish = () => { clearInterval(watch); resolve(); };
      const watch = setInterval(() => {
        if (busy || solving || pending.length) return;
        if (!o.check || o.check()) finish();
        else if (o.hint && hinted++ % 24 === 0) { const h = o.hint(); if (h) g.narrator.flash(h); }
      }, 250);
      this.solveNow = () => { if (solving) return; solving = true; pending.length = 0; void this.autoSolve(ch, tank, subject, o).then(() => { solving = false; finish(); }); };

      g.hooks.tapHuman = (h) => {
        if (h !== subject && !others.includes(h)) return false;
        tappedClue = true; idle = 0;
        if (!h.hasSymptom || busy) return false;
        g.focusHuman(h, 2.2);
        const text = ch.clues[clue] ?? GENERIC.clueDone;
        clue++;
        const myClue = clue;
        void this.think(text).then(() => { if (clue === myClue && g.storyPhase === 'puzzle') g.focusHuman(h, 1.45); });
        return true;
      };

      g.hooks.drop = async (t, def, x, y) => {
        idle = 0;
        if (o.onDrop && (await o.onDrop(def, x, y))) return true;
        if (busy) { g.narrator.flash(GENERIC.busy); while (busy) await wait(0.2); }
        if (t !== tank && !def.action) { tank === this.home ? null : null; }
        const id = def.id;
        if (pending.includes(id)) {
          pending.splice(pending.indexOf(id), 1);
          busy = true;
          const add = gained < 15 ? Math.min(15 - gained, wrongs === 0 ? TRUST.firstTry : TRUST.laterTry) : 0;
          gained += add;
          g.trust(add);
          this.s.given[id] = (this.s.given[id] ?? 0) + 1;
          g.tray.markUsed(id);
          g.tray.progress(ch.need.length - pending.length, ch.need.length);
          if (o.nod) subject.say('✓');
          try {
            if (o.placeRight) await o.placeRight(def, x, y);
            else await this.placeRight(tank, subject, def, x, y);
            if (ch.right?.[id]) void this.say(ch.right[id]);
            if (o.nod && pending.length) { await subject.perform('nod'); await this.autoSolve(ch, tank, subject, o, pending); pending.length = 0; }
            else if (pending.length) await subject.perform('nod');
          } finally { busy = false; }
          return true;
        }
        const w = ch.wrong[id];
        if (w) {
          busy = true;
          wrongs++;
          this.s.given[id] = (this.s.given[id] ?? 0) + 1;
          const side = subject.x > 0 ? -1 : 1;
          const it = tank.addItem(def, clamp(subject.x + side * 22, WALK.x0 + 8, WALK.x1 - 8), subject.floor, { temp: true, y: tank.floorY(subject.floor) - 70 });
          it.grounded = !!def.mount; it.vy = 120;
          g.focusHuman(subject, 2.3);
          await wait(0.45);
          tank.fx.cross(it.x, it.y - it.def.h / 2 - 6);
          sfx.buzzer();
          void this.say(w.line);
          try { await playGag({ g, tank, subject, others, item: it, def }, w.gag); }
          finally { busy = false; g.focusHuman(subject, 1.45); }
          g.trust(-TRUST.wrong);
          if (w.help) this.s.independence = clamp(this.s.independence - 6, 0, 100);
          g.addMistake(`${ch.id}:${id}`);
          if (this.s.trust <= 0) { clearInterval(watch); await this.returnToStore(subject, tank); fail(RESTART); }
          return true;
        }
        // not part of this problem
        if (!def.action) { const it = tank.addItem(def, clamp(subject.x + 22, WALK.x0, WALK.x1), subject.floor, { temp: true }); it.grounded = true; await subject.perform('shrug'); tank.removeItem(it); }
        else await subject.perform('shrug');
        g.narrator.flash(pick(GENERIC.neutral));
        return true;
      };
    });
    if (this.auto) {
      await wait(0.4);
      for (const id of Object.keys(ch.wrong)) { if (this.s.trust > 30 && ITEMS[id]) await g.hooks.drop?.(tank, ITEMS[id], subject.x, tank.floorY(subject.floor) - 60, null); }
      this.solveNow?.();
    }
    try { await done; }
    finally {
      clearInterval(hintIv);
      closePopover();
      this.solveNow = null;
      subject.setSymptom(null);
      for (const h of others) h.setSymptom(null);
      g.hooks = {};
    }
    g.tray.set('hidden');
    await wait(0.4);
  }

  /** Default way a right item lands: build its room, fly to its spot, or drop next to the human. */
  async placeRight(tank: Tank, subject: Human, def: ItemDef, x: number, y: number) {
    const g = this.g;
    if (def.action) { tank.fx.label(subject.x, subject.y - 60 * subject.scale, def.label); sfx.pop(); await wait(0.4); return; }
    if (def.builds) await this.buildRooms(tank, def.builds);
    if (def.id === 'table' && !tank.find('chair')) { const ch = g.placeAt(tank, ITEMS.chair, (def.spot?.x ?? x) - 34, 0); ch.labelled = true; }
    if (def.spot) {
      const old = tank.find(def.id);
      if (old && !def.control) tank.removeItem(old, false);
      g.placeAt(tank, def, def.spot.x, tank.upstairs ? def.spot.floor : 0);
    } else {
      g.placeAt(tank, def, clamp(x, WALK.x0 + 10, WALK.x1 - 10), tank.floorAtY(y), Math.min(y, tank.floorY(subject.floor) - 40));
    }
    await wait(0.5);
  }

  async buildRooms(tank: Tank, rooms: string[]) {
    const g = this.g;
    const fresh = rooms.filter((r) => !tank.has(r as never));
    if (!fresh.length) return;
    tank.build(...(fresh as never[]));
    g.focusTank(tank, 0.85);
    g.cam.shake(5);
    sfx.thud(1);
    for (const r of fresh) if (r !== 'upstairs') tank.fx.label(0, -60, r === 'living' ? 'living room' : r, C.orangeL);
    music.setLayers(this.layers());
    await wait(1.1);
    g.focusTank(tank);
  }

  /** Debug and "nod" mode: put every remaining right item in place. */
  async autoSolve(ch: ChapterDef, tank: Tank, subject: Human, o: PuzzleOpts, list = ch.need) {
    for (const id of [...list]) {
      const def = ITEMS[id];
      if (!def) continue;
      if (o.placeRight) await o.placeRight(def, subject.x + 20, tank.floorY(subject.floor) - 40);
      else await this.placeRight(tank, subject, def, subject.x + 20, tank.floorY(subject.floor) - 40);
    }
    if (o.check && !o.check()) await this.forceCheck(ch, tank);
  }

  /** Make control-based checks pass (lights off, sun down...). Used by the automated playthrough. */
  async forceCheck(ch: ChapterDef, tank: Tank) {
    const sun = tank.find('sun'), fan = tank.find('fan');
    if (ch.id === 4) tank.s.lights = false;
    if (ch.id === 6 && sun) sun.on = 1;
    if (fan && fan.on === 0) fan.on = 1;
    if (ch.kind === 'teen-sleep' || ch.kind === 'nightshift') tank.s.sunStart = 9;
    await wait(0.2);
  }

  /** Trust hit zero: he packs a tiny suitcase. The chapter restarts at Trust 40. */
  async returnToStore(h: Human, t: Tank) {
    const g = this.g;
    g.storyPhase = 'cinema';
    g.tray.set('hidden');
    h.setSymptom(null);
    await h.walkTo(WALK.x1 - 8, h.floor);
    const bag = t.addItem(ITEMS.suitcase, WALK.x1 - 26, h.floor, { temp: true });
    const sign = t.addItem(ITEMS.sign, WALK.x1 - 44, h.floor, { temp: true });
    t.fx.label(sign.x, sign.y - 40, 'RETURN TO STORE', C.red);
    h.dir = 1;
    const sit = h.perform({ name: 'wait', dur: 30, run: () => ({ p: { lean: 0.1, crouch: 15, head: 0.3, aL: [1.2, 1.9], aR: [1.1, 2.0], lL: [1.55, -0.05], lR: [1.45, 0], hop: 0 }, f: { mouth: 'frown' } }) });
    await this.say(GENERIC.returnStore);
    if (!this.auto) await dialog({ title: 'Return to store?', body: ['Your human is not happy with you.'], buttons: [{ label: 'Promise to do better', value: true, primary: true }] });
    h.place(h.x, h.floor);
    void sit;
    t.removeItem(bag, false); t.removeItem(sign, false);
    this.s.trust = TRUST.restart;
    this.s.phase = 'intro';
    await this.say(GENERIC.returnStore2);
    g.save();
  }

  // ---------- birthdays ----------

  async birthday(child: Human, age: number) {
    const g = this.g;
    g.storyPhase = 'cinema';
    g.tray.set('hidden');
    g.focusHuman(child, 1.6);
    const { candles } = await import('../minigames/candles');
    await this.say(age - child.s.age > 1 ? [`Years go by. You were busy.`, `He is ${age}.`] : [`It is his birthday. He is ${age}.`]);
    await candles(g, age, this.auto);
    child.s.age = age;
    const st = stageFor(age);
    child.s.stage = st.id;
    sfx.pop();
    child.boing();
    await wait(0.35);
    child.boing();
    child.tank?.fx.burst('sparkle', child.x, child.y - 30, 8, 8, 40);
    child.mumble(3);
    if (!this.s.ages.includes(age)) this.s.ages.push(age);
    g.save();
    await wait(0.6);
  }

  async run() {
    const { titleScreen } = await import('./title');
    await titleScreen(this);
    for (;;) {
      const s = this.s;
      try {
        if (s.chapter <= 14) await this.playChapter(s.chapter);
        else if (s.chapter === 15 && s.phase === 'intro' && s.endless) await (await import('../endless')).endlessUntilPart2(this);
        else if (s.chapter <= 28) await this.playChapter(s.chapter);
        else await (await import('./generations')).generationStep(this);
      } catch (e) {
        console.error(e);
        await wait(1);
      }
    }
  }
}

export const STORY_HELPERS = { TANK, spriteOf, clock };
