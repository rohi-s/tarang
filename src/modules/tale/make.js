// 🌙 Which tale next, from public/packs/tales.json (scripts/build-tales-pack.mjs). Pure (tested in Node).
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

/** only (?variant=): a tale's id, or a book: "aesop", "tolstoy", "gibran", "nasreddin". */
export function makeTale(rng, ctx = {}, pack, only) {
  let tales = pack?.tales || [];
  if (only) {
    const one = tales.find((t) => t.id === only);
    if (one) return cardOf(one, pack);
    tales = tales.filter((t) => t.from === only);
  }
  if (!tales.length) return null;
  // a book first, so that Aesop (most of the pack) doesn't tell every story
  const books = [...new Set(tales.map((t) => t.from))], waiting = fresh(tales, "tale", ctx);
  const from = pick(rng, books.flatMap((b) => (b === "aesop" ? [b, b] : [b]))), its = waiting.filter((t) => t.from === from);
  return cardOf(pick(rng, its.length ? its : waiting), pack);
}
const cardOf = (tale, pack) => ({ item: tale, deck: "tale", book: pack.books?.[tale.from] });

/** What the button says: how the story goes on, then how it ends. */
export const onward = (at, pages) => (at === pages - 2 ? "How does it end?" : "Go on");
