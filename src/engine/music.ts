import { audioCtx, musicBus } from './audio';

// Soft plinky music made on the fly. One instrument joins for each new room.
// Part 2 starts as a music box for the baby, gains drums as a teen, and the last scene
// returns to the first melody alone.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const MELODY = [5, -1, 7, 6, 5, -1, 3, -1, 4, -1, 5, 4, 2, -1, 0, -1, 5, -1, 7, 8, 9, -1, 7, -1, 6, 5, 4, -1, 5, -1, -1, -1];
const COUNTER = [0, -1, -1, 2, -1, -1, 4, -1, 3, -1, -1, 1, -1, -1, 2, -1];
const BASS = [0, 0, 5, 5, 3, 3, 4, 4];
const CHORDS = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];

type Mode = 'normal' | 'baby' | 'teen' | 'final' | 'quiet';

class Music {
  private layers = 1;
  private mode: Mode = 'normal';
  private step = 0;
  private next = 0;
  private timer: number | null = null;
  private tempo = 100;
  enabled = true;

  start() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  setLayers(n: number) { this.layers = Math.max(1, Math.min(6, n)); }
  setMode(m: Mode) { this.mode = m; this.tempo = m === 'baby' || m === 'quiet' ? 76 : m === 'teen' ? 112 : 100; }

  private schedule() {
    const ctx = audioCtx();
    if (!ctx || !this.enabled || ctx.state !== 'running') return;
    const spb = 60 / this.tempo / 2; // eighth notes
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.2) {
      this.play(this.step, this.next);
      this.step = (this.step + 1) % 32;
      this.next += spb;
    }
  }

  private note(freq: number, t: number, dur: number, type: OscillatorType, vol: number) {
    const ctx = audioCtx()!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(musicBus());
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(t: number, dur: number, vol: number, hp: number) {
    const ctx = audioCtx()!;
    const len = Math.floor(ctx.sampleRate * dur);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource();
    s.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = ctx.createGain();
    g.gain.value = vol;
    s.connect(f).connect(g).connect(musicBus());
    s.start(t);
  }

  private play(step: number, t: number) {
    const root = 261.63;
    const f = (deg: number, oct = 0) => root * Math.pow(2, (SCALE[((deg % SCALE.length) + SCALE.length) % SCALE.length] + 12 * oct) / 12);
    const bar = Math.floor(step / 8) % 4;
    const m = this.mode;
    const L = m === 'final' || m === 'baby' || m === 'quiet' ? 1 : m === 'teen' ? 6 : this.layers;
    const mel = MELODY[step];
    if (mel >= 0) this.note(f(mel, 1), t, m === 'baby' ? 0.9 : 0.45, m === 'baby' ? 'sine' : 'triangle', m === 'quiet' ? 0.06 : 0.12);
    if (L >= 2 && step % 4 === 0) this.note(f(BASS[(step / 4) | 0 % 8], -1), t, 0.5, 'triangle', 0.16);
    if (L >= 3 && step % 8 === 0) for (const n of CHORDS[bar]) this.note(root * Math.pow(2, n / 12), t, 1.6, 'sine', 0.035);
    if (L >= 4 && step % 2 === 1) this.noise(t, 0.04, 0.05, 6000);
    if (L >= 5 && step % 2 === 0 && COUNTER[step % 16] >= 0) this.note(f(COUNTER[step % 16], 0), t, 0.25, 'square', 0.025);
    if (L >= 6) {
      if (step % 8 === 0 || step % 8 === 5) { this.note(90, t, 0.18, 'sine', 0.3); }
      if (step % 8 === 4) this.noise(t, 0.12, 0.12, 1500);
    }
  }
}

export const music = new Music();
