// The feed engine: which kind of card comes next. Pure, so the rules are tested in Node.
//
// Rules (docs/PLAN.md + agreed changes):
// - Mood sets the base mix: Sharp = more learning and puzzles, Chill = more listening and art.
// - Likes tilt the mix towards kinds you like, but every available kind keeps at least FLOOR of the
//   feed, so it never narrows into one thing.
// - Never the same kind three times in a row.
// - Muted: kinds that need sound (and have no silent version) are left out.
// - A "nice session" card after ~20 minutes, then every 25 minutes; never a streak or a badge.

import { pickWeighted } from "./rng.js";

export const MOODS = ["sharp", "chill", "mix"];

export const MOOD_WEIGHTS = {
  sharp: { learn: 3, puzzle: 2.2, spark: 1.2, listen: 0.6, play: 0.8, make: 0.7, sign: 1.6 },
  chill: { learn: 0.8, puzzle: 0.6, spark: 1.6, listen: 3, play: 1.8, make: 1.5, sign: 1 },
  mix: { learn: 1.6, puzzle: 1.2, spark: 1.2, listen: 1.3, play: 1, make: 0.9, sign: 1.3 },
};

export const FLOOR = 0.1;

/** How much likes tilt a kind: 1 (no likes) up to 2.5 (you like most of them). */
export function likeFactor(likes = 0, seen = 0) {
  const rate = likes / Math.max(seen, 5);
  return Math.min(2.5, 1 + 2 * rate);
}

/** Raise every probability to at least `floor` (when possible) and renormalise. */
export function applyFloor(probs, floor = FLOOR) {
  const ids = Object.keys(probs);
  if (!ids.length) return {};
  const f = Math.min(floor, 1 / ids.length);
  let p = { ...probs };
  for (let round = 0; round < 10; round++) {
    const low = ids.filter((id) => p[id] < f - 1e-9);
    if (!low.length) break;
    const highSum = ids.filter((id) => !low.includes(id)).reduce((a, id) => a + p[id], 0);
    const left = 1 - f * low.length;
    p = Object.fromEntries(ids.map((id) => [id, low.includes(id) ? f : (p[id] / highSum) * left]));
  }
  return p;
}

/**
 * Probability of each kind for the next card.
 * @param {object} o
 * @param {{id: string, sound: "none"|"optional"|"variant"|"required"}[]} o.kinds available kinds
 * @param {string} o.mood sharp | chill | mix
 * @param {Record<string, number>} [o.likes] likes per kind
 * @param {Record<string, number>} [o.seen] cards seen per kind
 * @param {boolean} [o.muted]
 * @param {string[]} [o.history] kinds of the cards so far, oldest first
 */
export function kindProbabilities({ kinds, mood = "mix", likes = {}, seen = {}, muted = false, history = [] }) {
  const base = MOOD_WEIGHTS[mood] || MOOD_WEIGHTS.mix;
  let usable = kinds.filter((k) => !(muted && k.sound === "required"));
  const [a, b] = history.slice(-2);
  if (a && a === b && usable.length > 1) usable = usable.filter((k) => k.id !== a);
  const raw = Object.fromEntries(usable.map((k) => [k.id, (base[k.id] ?? 1) * likeFactor(likes[k.id], seen[k.id])]));
  const total = Object.values(raw).reduce((x, y) => x + y, 0);
  if (!total) return {};
  return applyFloor(Object.fromEntries(Object.entries(raw).map(([id, w]) => [id, w / total])));
}

/** Pick the next kind id (or null when nothing is available). */
export function pickKind(rng, opts) {
  const p = kindProbabilities(opts);
  const ids = Object.keys(p);
  return pickWeighted(rng, ids, (id) => p[id]);
}

export const BREAK_FIRST_MIN = 20;
export const BREAK_EVERY_MIN = 25;

/** Is a "nice session" card due? `shown` = how many were already shown this session. */
export function breakDue(elapsedMs, shown) {
  const min = elapsedMs / 60000;
  return min >= BREAK_FIRST_MIN + shown * BREAK_EVERY_MIN;
}
