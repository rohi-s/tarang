// "Where is this?": which place next, from public/packs/places.json (scripts/build-places-pack.mjs), and how good a guess
// was. Play, without memory: nothing here is asked again. Pure (tested in Node).
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

/** A place card's data: `{ item }`, or null when the pack isn't there. only (?variant=): a place's id, or "india" / "world". */
export function makePlace(rng, ctx = {}, pack, only) {
  let list = pack?.places || [];
  if (only) {
    const one = list.find((p) => p.id === only);
    if (one) return { item: one };
    list = list.filter((p) => p.map === only);
  }
  if (!list.length) return null;
  return { item: pick(rng, fresh(list, "place", ctx)), deck: "place" };
}

// how near counts as what, in km: India is small on the globe and large on its own map
const NEAR = { india: { spot: 60, close: 200 }, world: { spot: 200, close: 800 } };

/** 37 → "40", 1234 → "1,250": as exact as a finger on a map. */
export function roundKm(km) {
  const step = km < 1000 ? 10 : km < 5000 ? 50 : 100;
  return (Math.max(10, Math.round(km / step) * step)).toLocaleString("en-IN");
}

/** What to say about a guess, and whether it was a good one. */
export function verdict(km, map) {
  const { spot, close } = NEAR[map] || NEAR.world;
  if (km <= spot) return { good: true, text: `Spot on: ${roundKm(km)} km away` };
  if (km <= close) return { good: true, text: `Close: ${roundKm(km)} km away` };
  return { good: false, text: `${roundKm(km)} km away` };
}
