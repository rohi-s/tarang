// 😂 Which joke next: never one you saw lately, naughty ones only with the setting on, and a lean
// towards the kinds you laughed at (😂 / 🙂 / 😐 on the card). Pure (tested in Node).
import { JOKES } from "../../data/jokes.js";
import { pickWeighted } from "../../lib/rng.js";

export const emptyJokes = () => ({ rated: {}, kinds: {} });

/** How much a kind is wanted, from your reactions: 0.3 (always 😐) to 2.5 (always 😂). */
export const kindFactor = (prefs, kind) => Math.min(2.5, Math.max(0.3, 1 + 0.25 * (prefs?.kinds?.[kind] || 0)));

export function pickJoke(rng, { naughty = false, recent = new Set(), prefs = emptyJokes(), pool = JOKES } = {}) {
  const allowed = pool.filter((j) => (naughty || !j.naughty) && !recent.has(j.id));
  const usable = allowed.length ? allowed : pool.filter((j) => naughty || !j.naughty);
  const joke = pickWeighted(rng, usable, (j) => {
    const r = prefs?.rated?.[j.id];
    const fresh = !r ? 1 : r === "lol" ? 0.5 : r === "seen" ? 0.3 : 0.15; // new jokes first; a favourite can come back
    return fresh * kindFactor(prefs, j.kind);
  });
  return joke ? { item: joke, label: "by Claude" } : null;
}

/**
 * Your reaction to a joke: "lol" (😂), "ok" (🙂) or "meh" (😐); "seen" when you only read the punchline.
 * Changing your mind replaces it.
 */
export function reactJoke(jokes = emptyJokes(), joke, r) {
  const score = { lol: 1, ok: 0, meh: -1, seen: 0 };
  const before = jokes.rated?.[joke.id];
  const kinds = { ...(jokes.kinds || {}) };
  kinds[joke.kind] = (kinds[joke.kind] || 0) - (before ? score[before] : 0) + score[r];
  return { rated: { ...(jokes.rated || {}), [joke.id]: r }, kinds };
}
