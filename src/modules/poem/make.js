// 📜 Which poem next, from public/packs/poems.json (scripts/build-poetry-pack.mjs): never one you saw
// lately. Every line comes from the poem's Wikisource page; nothing is written or translated here.
// Pure (tested in Node).
import { pick } from "../../lib/rng.js";

/** A poem card's data: `{ item }`, or null when the pack is empty or not loaded. only (?variant=):
 * a poem's id, or a language ("hi", "en"). */
export function makePoem(rng, ctx = {}, pack, only) {
  let poems = pack?.poems || [];
  if (only) {
    const one = poems.find((p) => p.id === only);
    if (one) return { item: one };
    poems = poems.filter((p) => p.lang === only);
  }
  if (!poems.length) return null;
  const recent = ctx.recent || new Set();
  const fresh = poems.filter((p) => !recent.has(p.id));
  return { item: pick(rng, fresh.length ? fresh : poems) };
}

/** Text size step for a poem: "" for most, "long" past 14 lines, "longer" past 18 (still no scrolling). */
export function poemSize(item) {
  const lines = item?.lines?.length || 0;
  const chars = (item?.lines || []).join("").length;
  if (lines > 18 || chars > 620) return "longer";
  if (lines > 14 || chars > 480) return "long";
  return "";
}
