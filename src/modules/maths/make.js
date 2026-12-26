// 🧮 Mental maths: which card next. Three kinds of card, all made by code from a seed. Pure.
//   maths-sprint  sixty seconds of sums, one after the other (skills.js, progress.js)
//   maths-trick   a shortcut, shown on real numbers so that one sees why it works (tricks.js); its check, maths-ask, comes later
//   maths-quick   one question with four options, the kind that timed tests ask (quick.js)
// Topics: maths:<shortcut> and maths:q-<kind of question>.
import { pick, pickWeighted } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";
import { TRICKS, trickById, trickCard, askCard } from "./tricks.js";
import { KINDS, QUICK, quickCard, nextKind, hardness } from "./quick.js";

export const REVIEW_PREFIXES = ["maths:"];
export const sprintCard = () => ({ type: "maths-sprint", label: "Rapid fire", item: { id: "maths-sprint" } });

/** variant: sprint, trick, quick; a shortcut ("sq5", "ask-sq5" for its check); a kind of question ("speed"). */
export function makeMaths(rng, ctx = {}, variant) {
  const [head, tail] = String(variant || "").split("-");
  if (trickById(variant)) return trickCard(rng, trickById(variant));
  if (head === "ask" && trickById(tail)) return askCard(rng, trickById(tail));
  if (QUICK[head]) return quickCard(rng, head, tail && QUICK[head].asks.some((a) => a.id === tail) ? 1 : Number(tail) || hardness(ctx.stats, head), QUICK[head].asks.some((a) => a.id === tail) ? tail : null);
  const had = (id) => ctx.recent?.has(id);
  const type = ["sprint", "trick", "quick"].includes(variant) ? variant
    : pickWeighted(rng, [["trick", 4], ["quick", 3], ["sprint", had("maths-sprint") ? 0.6 : 3]], (x) => x[1])[0];
  if (type === "sprint") return sprintCard();
  if (type === "quick") { const kind = nextKind(rng, ctx); return quickCard(rng, kind, hardness(ctx.stats, kind)); }
  // the easier and more useful ones stand first in each group: from what is new, one of the first dozen
  return trickCard(rng, pick(rng, fresh(TRICKS, "maths", ctx).slice(0, 12)));
}

/** What is due again (lib/memory.js), asked with other numbers; null when it no longer exists. */
export function reviewMaths(rng, ctx, topic) {
  const id = topic.replace(/^maths:/, ""), kind = id.replace(/^q-/, "");
  if (id !== kind) return KINDS.includes(kind) ? quickCard(rng, kind, hardness(ctx?.stats, kind)) : null;
  return trickById(id) ? askCard(rng, trickById(id)) : null;
}
