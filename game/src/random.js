// Starlight Cartographer — a small seeded random number generator.
// mulberry32: tiny, fast, and fully deterministic for a given seed, so the
// same seed always builds the same sector, the same starfield and the same
// screenshots.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from the generator.
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A value in [min, max) from the generator.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// A generator from a string seed: the string is folded into a number first,
// so a named sector ("K-77") seeds exactly like the number 1 does.
export function makeRngFromString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return makeRng(hash >>> 0);
}

// Shuffle a copy of an array in place, Fisher-Yates, driven by the generator.
export function shuffle(rng, items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
