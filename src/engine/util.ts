/** Global time scale: 1 normally, higher in the automated playthrough. */
export const clock = { scale: 1, paused: false };
export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, (s * 1000) / clock.scale));
export const pick = <T,>(a: readonly T[], rnd = Math.random) => a[(rnd() * a.length) | 0];
export const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Run fn(k) every frame for `secs` seconds (k goes 0..1). */
export function tween(secs: number, fn: (k: number) => void): Promise<void> {
  return new Promise((res) => {
    const start = performance.now();
    const step = () => {
      const k = Math.min(1, ((performance.now() - start) / 1000) * clock.scale / secs);
      try { fn(k); } catch { res(); return; }
      if (k >= 1) res(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
export const ease = (k: number) => 1 - (1 - k) * (1 - k);
