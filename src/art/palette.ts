// OpenMoji's palette, so code-drawn art matches the item sprites. Outline weight follows
// OpenMoji's 2px-on-72px rule, scaled to each object's size.
export const C = {
  ink: 0x000000,
  white: 0xffffff,
  grayL: 0xd0cfce, gray: 0x9b9b9a, grayD: 0x3f3f3f,
  blueL: 0x92d3f5, blue: 0x61b2e4, blueD: 0x1e50a0,
  redL: 0xea5a47, red: 0xd22f27,
  greenL: 0xb1cc33, green: 0x5c9e31,
  yellow: 0xfcea2b, mustard: 0xf1b31c,
  orangeL: 0xf4aa41, orange: 0xe27022,
  purpleL: 0xb399c8, purple: 0x8967aa, purpleD: 0x5b3f80,
  brownL: 0xa57939, brown: 0x6a462f,
  skin: 0xdebb90, skinL: 0xfadcbc,
  teal: 0x3fb8af, tealD: 0x2a8a83,
  sand: 0xe9c98f, sandD: 0xc9a46a,
  shadow: 0x000000, // drawn at low alpha: the single soft shadow tone
};

/** Deterministic random, so the room looks the same every load. */
export function seeded(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
