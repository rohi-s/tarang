// Small seeded random helpers, so generators are testable and a card can be remade from its seed.

/** mulberry32: a fast 32-bit seeded PRNG returning floats in [0, 1). */
export function makeRng(seed = Date.now()) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.seed = seed;
  return next;
}

export const randInt = (rng, n) => Math.floor(rng() * n);
export const pick = (rng, list) => list[randInt(rng, list.length)];

export function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Weighted pick: `weight(item)` ≥ 0. Returns null for an empty list or all-zero weights. */
export function pickWeighted(rng, items, weight) {
  const ws = items.map((x) => Math.max(0, weight(x)));
  const total = ws.reduce((a, b) => a + b, 0);
  if (!items.length || total <= 0) return null;
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

/** `n` distinct items from `list` (fewer if the list is short). */
export const sample = (rng, list, n) => shuffle(rng, list).slice(0, n);
