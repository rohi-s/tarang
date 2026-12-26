// What the learner knows: per-topic right/wrong counts, which keys to practise next, and wrong
// answers that come back a few cards later. Pure functions over a plain `stats` object.
//
// stats = { topics: { "key:D": { right, wrong, last } }, missed: [{ card, due }], seen: n }

import { keyTier } from "./music.js";

// onlyRead: "met" means read, not swiped past (see readCard in state.js)
export const emptyStats = () => ({ topics: {}, missed: [], seen: 0, memory: {}, onlyRead: true });

/** Record an answer for one or more topic keys (e.g. "key:Bb", "sa:G", "thaat:kafi"). */
export function recordAnswer(stats, topics, correct, now = Date.now()) {
  const next = { ...stats, topics: { ...stats.topics } };
  for (const t of [].concat(topics).filter(Boolean)) {
    const cur = next.topics[t] || { right: 0, wrong: 0, last: 0 };
    next.topics[t] = {
      // a wrong answer also takes back one earlier right one, so a slip is noticed quickly
      right: correct ? cur.right + 1 : Math.max(0, cur.right - 1),
      wrong: cur.wrong + (correct ? 0 : 1),
      last: now,
    };
  }
  return next;
}

/** Known well enough: at least 3 right and at least 3 in 4 right overall. */
export function isMastered(stats, topic) {
  const t = stats.topics[topic];
  return !!t && t.right >= 3 && t.right / (t.right + t.wrong) >= 0.75;
}

/**
 * The hardest key tier now open. Tier 1 (C G D A F) is always open; each next tier opens once
 * every key of the tier below is mastered for that topic family (prefix, e.g. "key:").
 */
export function openTier(stats, keys, prefix) {
  let tier = 1;
  for (let t = 1; t < 4; t++) {
    const inTier = keys.filter((k) => keyTier(k) === t);
    if (inTier.length && inTier.every((k) => isMastered(stats, prefix + k))) tier = t + 1;
    else break;
  }
  return tier;
}

/**
 * Weight for practising a key: open tiers are common, the next tier is a rare preview, harder
 * tiers rarer still. Within open tiers, keys not yet mastered (or recently missed) come up more.
 */
export function keyWeight(stats, key, prefix, open) {
  const tier = keyTier(key);
  const t = stats.topics[prefix + key];
  let w = tier <= open ? 1 : tier === open + 1 ? 0.25 : 0.06;
  if (tier <= open) {
    if (isMastered(stats, prefix + key)) w *= 0.45;
    else if (t && t.wrong > 0) w *= 1.6;
  }
  return w;
}

// ---------------- wrong answers come back ----------------
const RETURN_AFTER = [6, 10]; // cards

/** Queue a missed card to come back after 6–10 more cards (no duplicates by question key). */
export function queueMissed(stats, card, rng = Math.random) {
  const key = card.data?.qkey;
  const missed = stats.missed.filter((m) => !key || m.card.data?.qkey !== key);
  const gap = RETURN_AFTER[0] + Math.floor(rng() * (RETURN_AFTER[1] - RETURN_AFTER[0] + 1));
  missed.push({ card, due: stats.seen + gap });
  return { ...stats, missed: missed.slice(-20) };
}

/** A missed card that is due now, or null. */
export const dueMissed = (stats, fits = () => true) => stats.missed.find((m) => m.due <= stats.seen && fits(m.card)) || null;

/** Remove a missed card once it has been shown again. */
export const dropMissed = (stats, qkey) => ({ ...stats, missed: stats.missed.filter((m) => m.card.data?.qkey !== qkey) });

export const countSeen = (stats) => ({ ...stats, seen: stats.seen + 1 });

/** A missed card was shown again: push it back so an unanswered repeat doesn't come up every time. */
export const bumpMissed = (stats, qkey, by = 8) => ({
  ...stats,
  missed: stats.missed.map((m) => (m.card.data?.qkey === qkey ? { ...m, due: stats.seen + by } : m)),
});

// ---------------- chess puzzles: a simple rating that follows how you do ----------------
export const CHESS_START = 1000;
/** Clean solve: +40; solved after a slip: +5; gave up: −40. Kept within 600–2100 (the pack's range). */
export function nextChessRating(rating = CHESS_START, outcome) {
  const d = outcome === "clean" ? 40 : outcome === "slip" ? 5 : -40;
  return Math.max(600, Math.min(2100, rating + d));
}
