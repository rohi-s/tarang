// 👁 The next illusion: one you haven't had, until you've had them all. ?variant=<id>
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";
import { ILLUSIONS, illusionById } from "./list.js";

export function makeIllusion(rng, ctx = {}, variant) {
  const it = illusionById(variant) || pick(rng, fresh(ILLUSIONS, "illusion", ctx));
  // where the slider stands at first: well off, on either side
  const start = it.set ? pick(rng, it.set.starts) : null;
  return { item: { id: it.id }, label: it.label, deck: "illusion", start };
}
