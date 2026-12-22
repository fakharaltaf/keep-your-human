import type { Container } from 'pixi.js';
import { CAMERA, ROOM, VIEW } from '../data/config';

import { settings } from './settings';

/** Reduced motion follows the in-game setting (which starts from the system preference). */
export const isReduced = () => settings.reducedMotion;

export class Camera {
  x = 0; y = VIEW.cy; zoom = 1;
  tx = 0; ty = VIEW.cy; tz = 1;
  base = 1;
  sw = 1; sh = 1;
  private shakeT = 0; private shakeAmp = 0; private ready = false;

  resize(w: number, h: number) {
    this.sw = w; this.sh = h;
    const old = this.base;
    this.base = Math.min(w / VIEW.w, h / VIEW.h);
    if (!this.ready) { this.zoom = this.tz = this.base; this.ready = true; }
    else { this.tz *= this.base / old; this.zoom *= this.base / old; }
    this.clamp();
  }

  get zoomedIn() { return this.tz > this.base * 1.9; }

  zoomAt(sx: number, sy: number, factor: number) {
    const wx = this.tx + (sx - this.sw / 2) / this.tz;
    const wy = this.ty + (sy - this.sh / 2) / this.tz;
    this.tz = Math.min(this.base * CAMERA.maxZoom, Math.max(this.base * CAMERA.minZoom, this.tz * factor));
    this.tx = wx - (sx - this.sw / 2) / this.tz;
    this.ty = wy - (sy - this.sh / 2) / this.tz;
    this.clamp();
  }

  /** Smoothly frame a world point at a zoom multiple of the default view. */
  focus(wx: number, wy: number, mult: number) {
    this.tz = this.base * mult; this.tx = wx; this.ty = wy; this.clamp();
  }

  reset() { this.focus(0, VIEW.cy, 1); }

  panBy(dx: number, dy: number) {
    this.tx -= dx / this.tz; this.ty -= dy / this.tz;
    this.clamp();
    this.x = this.tx; this.y = this.ty; // panning follows the finger exactly
  }

  shake(amp: number, dur = 0.25) {
    if (isReduced()) return;
    this.shakeAmp = Math.max(this.shakeAmp, amp); this.shakeT = Math.max(this.shakeT, dur);
  }

  private clamp() {
    const hw = this.sw / 2 / this.tz, hh = this.sh / 2 / this.tz;
    const cx = (ROOM.left + ROOM.right) / 2, cy = (ROOM.top + ROOM.bottom) / 2;
    this.tx = hw * 2 >= ROOM.right - ROOM.left ? cx : Math.min(ROOM.right - hw, Math.max(ROOM.left + hw, this.tx));
    this.ty = hh * 2 >= ROOM.bottom - ROOM.top ? cy : Math.min(ROOM.bottom - hh, Math.max(ROOM.top + hh, this.ty));
  }

  update(dt: number, world: Container) {
    const k = 1 - Math.exp(-dt * CAMERA.ease);
    this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    this.zoom += (this.tz - this.zoom) * k;
    let ox = 0, oy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeT) * 4;
      ox = (Math.random() - 0.5) * a; oy = (Math.random() - 0.5) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    world.scale.set(this.zoom);
    world.position.set(this.sw / 2 - this.x * this.zoom + ox, this.sh / 2 - this.y * this.zoom + oy);
  }

  toWorld(sx: number, sy: number) {
    return { x: this.x + (sx - this.sw / 2) / this.zoom, y: this.y + (sy - this.sh / 2) / this.zoom };
  }
}
