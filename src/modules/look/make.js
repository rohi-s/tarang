// Which painting next, from public/packs/look.json (scripts/build-look-pack.mjs): one you haven't had yet (lib/deck.js).
// The words are sentences chosen from Wikipedia or written by the museum's curators, never by us. Pure (tested in Node).
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

/** A painting card's data: `{ item }`, or null when the pack isn't there. only (?variant=): a painting's id, or "india" / "world". */
export function makeLook(rng, ctx = {}, pack, only) {
  let list = pack?.paintings || [];
  if (only) {
    const one = list.find((p) => p.id === only);
    if (one) return { item: one };
    list = list.filter((p) => p.region === only);
  }
  if (!list.length) return null;
  return { item: pick(rng, fresh(list, "look", ctx)), deck: "look" };
}

/**
 * The same Commons picture at another of its standard widths (mediawiki.org/wiki/Common_thumbnail_sizes); the original
 * when it isn't larger than that. The width stands right before the file's name, after "lossy-page1-" for a TIFF.
 */
export function atWidth(item, width) {
  if (item.w <= width) return item.full || item.src;
  return item.src.replace(/(\/(?:lossy-page1-)?)960px-(?=[^/]*$)/, `$1${width}px-`);
}

/** The label under a painting: who, when, where it hangs. */
export const labelOf = (p) => [p.artist, p.date, p.where].filter(Boolean).join(", ");
