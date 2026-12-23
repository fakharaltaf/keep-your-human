// All sound is synthesised with Web Audio. Nothing plays until the first user gesture.
let ctx: AudioContext | null = null;
let out: GainNode;
let musicOut: GainNode;
let noiseBuf: AudioBuffer;
let vol = { music: 0.6, sound: 0.8 };

export const audioCtx = () => ctx;
export const musicBus = () => musicOut;

export function setVolumes(music: number, sound: number) {
  vol = { music, sound };
  if (ctx) { out.gain.value = 0.5 * sound; musicOut.gain.value = 0.35 * music; }
}

export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0.5 * vol.sound;
      out.connect(ctx.destination);
      musicOut = ctx.createGain();
      musicOut.gain.value = 0.35 * vol.music;
      musicOut.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } else if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function envelope(t: number, attack: number, peak: number, decay: number) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(envelope(t, 0.008, vol, dur));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, q = 1, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(envelope(t, 0.01, vol, dur));
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

/** Tiny nonsense speech: a few formant-filtered blips. */
function mumble(syllables = 3, pitch = 1, vol = 0.18) {
  if (!ctx) return;
  for (let i = 0; i < syllables; i++) {
    const t = ctx.currentTime + i * (0.09 + Math.random() * 0.04);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f = (260 + Math.random() * 160) * pitch;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (0.8 + Math.random() * 0.5), t + 0.08);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.value = [700, 1100, 1600, 2300][(Math.random() * 4) | 0];
    o.connect(bp).connect(envelope(t, 0.01, vol, 0.08));
    o.start(t);
    o.stop(t + 0.12);
  }
}

/** A tiny buzz on phones for big moments (skipped with reduced motion or no support). */
let buzzOk = true;
export function setBuzz(on: boolean) { buzzOk = on; }
const buzz = (ms: number | number[]) => { if (buzzOk && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches) try { navigator.vibrate(ms); } catch { /* ignore */ } };

export const sfx = {
  squish: () => { noise(0.18, 'lowpass', 2400, 300, 0.45, 5); tone('sine', 320, 90, 0.15, 0.22); buzz(12); },
  pop: () => tone('sine', 520, 1150, 0.09, 0.28),
  thud: (power = 1) => { tone('sine', 150, 45, 0.22, 0.5 * power); noise(0.12, 'lowpass', 700, 200, 0.3 * power); if (power > 0.6) buzz(18); },
  bonk: () => { tone('triangle', 950, 700, 0.12, 0.22); tone('sine', 1900, 1500, 0.08, 0.1); },
  tap: () => tone('sine', 2600, 2400, 0.035, 0.1),
  whoosh: () => noise(0.25, 'bandpass', 400, 2200, 0.22, 1.5),
  poof: () => noise(0.3, 'bandpass', 1400, 300, 0.3, 0.8),
  nom: () => { tone('square', 320, 200, 0.05, 0.06); tone('square', 300, 180, 0.05, 0.06, 0.09); },
  sneeze: () => { mumble(1, 1.6, 0.15); noise(0.25, 'highpass', 3000, 1500, 0.3, 0.7, 0.15); },
  kick: () => { tone('sine', 200, 80, 0.08, 0.35); noise(0.05, 'lowpass', 2000, 500, 0.2); },
  mumble,
  buzzer: () => { tone('square', 140, 110, 0.35, 0.18); tone('sawtooth', 145, 112, 0.35, 0.1); buzz([30, 40, 30]); },
  ding: () => { tone('sine', 880, 880, 0.25, 0.22); tone('sine', 1320, 1320, 0.35, 0.14, 0.08); },
  fanfare: () => { [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.22, 0.2, i * 0.11)); },
  tick: () => tone('square', 1800, 1700, 0.03, 0.12),
  knock: () => { tone('sine', 180, 120, 0.09, 0.5); tone('sine', 180, 120, 0.09, 0.5, 0.22); },
  blow: () => noise(0.5, 'lowpass', 1200, 300, 0.3, 1),
  splash: () => noise(0.25, 'bandpass', 2400, 600, 0.25, 1.2),
  horn: () => { tone('square', 440, 440, 0.2, 0.12); tone('square', 554, 554, 0.2, 0.1); },
  bark: () => { tone('sawtooth', 600, 300, 0.09, 0.2); tone('sawtooth', 620, 280, 0.09, 0.2, 0.18); },
  zap: () => tone('sawtooth', 1200, 80, 0.3, 0.15),
};
