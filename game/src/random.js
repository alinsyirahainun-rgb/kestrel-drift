// A small seeded generator plus the noise the sector uses for its dust and nebula bands. The same
// seed always lays out the same sector, which is what makes the screenshot scenes reproducible.

/** Mulberry32: cheap, well mixed, and deterministic for a given 32-bit seed. */
export function makeRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [low, high). */
    range: (low, high) => low + next() * (high - low),
    /** An integer in [low, high]. */
    int: (low, high) => Math.floor(low + next() * (high - low + 1)),
    /** One element of `list`. */
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

/** Smooth value noise in one dimension, used for the nebula band edges. */
export function smoothNoise(seed, x) {
  const r = makeRandom(seed);
  const a = r.next();
  const b = r.next();
  const c = r.next();
  return (Math.sin(x * 0.013 + a * 7) + Math.sin(x * 0.027 + b * 5) + Math.sin(x * 0.005 + c * 11)) / 3;
}
