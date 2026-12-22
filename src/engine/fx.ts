import { Assets, Container, Graphics, Sprite, Text } from 'pixi.js';
import { C } from '../art/palette';
import { isReduced } from './camera';

interface Particle { obj: Container; life: number; max: number; tick: (p: Particle, k: number, dt: number) => void; vx: number; vy: number }

/** Short-lived world-space effects: dust, word labels, crumbs, emote pops. */
export class Fx {
  layer = new Container();
  private list: Particle[] = [];

  private add(obj: Container, max: number, tick: Particle['tick'], vx = 0, vy = 0) {
    this.layer.addChild(obj);
    this.list.push({ obj, life: 0, max, tick, vx, vy });
  }

  dust(x: number, y: number, power = 1) {
    const n = Math.round(4 + power * 5);
    for (let i = 0; i < n; i++) {
      const g = new Graphics().circle(0, 0, 4).fill(0xf3ead8).stroke({ width: 1, color: C.ink });
      g.position.set(x, y - 2);
      const s = (i / (n - 1) - 0.5) * 2;
      this.add(g, 0.45 + Math.random() * 0.25, (p, k, dt) => {
        p.obj.x += p.vx * dt; p.obj.y += p.vy * dt; p.vy += 120 * dt;
        p.obj.scale.set((0.6 + k * 1.4) * (0.6 + power * 0.4)); p.obj.alpha = 1 - k;
      }, s * (40 + power * 50), -20 - Math.random() * 30);
    }
  }

  crumbs(x: number, y: number, color: number) {
    for (let i = 0; i < 6; i++) {
      const g = new Graphics().circle(0, 0, 1.4).fill(color).stroke({ width: 0.6, color: C.ink });
      g.position.set(x, y);
      this.add(g, 0.6, (p, k, dt) => { p.obj.x += p.vx * dt; p.obj.y += p.vy * dt; p.vy += 400 * dt; p.obj.alpha = 1 - k * k; }, (Math.random() - 0.5) * 80, -60 - Math.random() * 60);
    }
  }

  /** Bold rounded word that pops in where something lands. */
  label(x: number, y: number, text: string, color: number = C.yellow) {
    const t = new Text({ text, style: { fontFamily: 'Fredoka', fontWeight: '700', fontSize: 17, fill: color, stroke: { color: C.ink, width: 4.5, join: 'round' }, letterSpacing: 0.5 }, resolution: 4 });
    t.anchor.set(0.5);
    t.position.set(x, y);
    t.rotation = (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.08);
    this.add(t, 1.6, (p, k) => {
      const pop = isReduced() ? 1 : k < 0.12 ? (k / 0.12) * 1.2 : k < 0.2 ? 1.2 - ((k - 0.12) / 0.08) * 0.2 : 1;
      p.obj.scale.set(pop);
      p.obj.y = y - k * 10;
      p.obj.alpha = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
    });
  }

  /** Puff of smoke for things leaving the tank. */
  poof(x: number, y: number) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const g = new Graphics().circle(0, 0, 6).fill(C.white).stroke({ width: 1.2, color: C.ink });
      g.position.set(x, y);
      this.add(g, 0.4, (p, k, dt) => { p.obj.x += p.vx * dt; p.obj.y += p.vy * dt; p.obj.scale.set(1 - k * 0.8); p.obj.alpha = 1 - k; }, Math.cos(a) * 80, Math.sin(a) * 80);
    }
  }

  /** A drop of water (sweat, shower) that falls to the floor and splashes. */
  drop(x: number, y: number, floorY: number, color: number = 0x92d3f5) {
    const g = new Graphics().moveTo(0, -3).quadraticCurveTo(2.2, 0, 0, 1.6).quadraticCurveTo(-2.2, 0, 0, -3).fill(color).stroke({ width: 0.6, color: C.ink });
    g.position.set(x, y);
    this.add(g, 1.2, (p, k, dt) => {
      if (p.obj.y < floorY - 1) { p.vy += 500 * dt; p.obj.y = Math.min(floorY - 1, p.obj.y + p.vy * dt); }
      else { p.obj.scale.set(1 + k * 1.8, Math.max(0.2, 1 - k)); }
      p.obj.alpha = k > 0.8 ? (1 - k) / 0.2 : 1;
    });
  }

  /** Big red X for wrong answers. Never the only signal: a buzzer and the narrator line come with it. */
  cross(x: number, y: number) {
    const g = new Graphics();
    for (const [w, c] of [[9, C.ink], [5.5, C.red]] as const) {
      g.moveTo(-14, -14).lineTo(14, 14).stroke({ width: w, color: c, cap: 'round' });
      g.moveTo(14, -14).lineTo(-14, 14).stroke({ width: w, color: c, cap: 'round' });
    }
    g.position.set(x, y);
    this.add(g, 1.3, (p, k) => { const pop = k < 0.1 ? (k / 0.1) * 1.3 : k < 0.2 ? 1.3 - (k - 0.1) * 3 : 1; p.obj.scale.set(pop); p.obj.alpha = k > 0.75 ? (1 - k) / 0.25 : 1; });
  }

  /** Burst of little things (sparkles, snow, notes...) using any sprite. */
  burst(name: string, x: number, y: number, n = 6, h = 8, spread = 40) {
    for (let i = 0; i < n; i++) {
      const s = new Sprite(Assets.get(name));
      s.anchor.set(0.5);
      const sc = h / s.texture.height;
      s.scale.set(sc);
      s.position.set(x, y);
      this.add(s, 0.9 + Math.random() * 0.5, (p, k, dt) => { p.obj.x += p.vx * dt; p.obj.y += p.vy * dt; p.vy += 60 * dt; p.obj.alpha = 1 - k * k; p.obj.rotation += dt * 2; }, (Math.random() - 0.5) * spread * 2, -Math.random() * spread - 10);
    }
  }

  sprite(name: string, x: number, y: number, h: number, rise = 20, life = 1) {
    const s = new Sprite(Assets.get(name));
    s.anchor.set(0.5, 1);
    const sc = h / s.texture.height;
    s.position.set(x, y);
    this.add(s, life, (p, k) => { p.obj.y = y - rise * k; p.obj.scale.set(sc * Math.min(1, k * 8)); p.obj.alpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; });
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life += dt;
      const k = Math.min(1, p.life / p.max);
      p.tick(p, k, dt);
      if (k >= 1) { p.obj.destroy(); this.list.splice(i, 1); }
    }
  }
}
