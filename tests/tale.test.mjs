import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRng } from "../src/lib/rng.js";
import { longestPage, makeTale, onward } from "../src/modules/tale/make.js";
import { blocks, pagesOf, printed, taleAt } from "../scripts/build-tales-pack.mjs";
import { creditsFor } from "../src/modules/credits.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/tales.json", import.meta.url), "utf8"));
const { tales, books } = pack;

test("tales pack: 60 to 120 tales, each short and told in two or three pages", () => {
  assert.ok(tales.length >= 60 && tales.length <= 120, `${tales.length}`);
  assert.equal(new Set(tales.map((t) => t.id)).size, tales.length);
  for (const t of tales) {
    assert.ok(t.title && books[t.from], t.id);
    assert.ok(t.pages.length === 2 || t.pages.length === 3, `${t.id}: ${t.pages.length} pages`);
    assert.ok(t.pages.every((p) => p.length && p.every((x) => x.trim())), `${t.id}: an empty page`);
    assert.ok(t.pages.flat().join(" ").split(/\s+/).length <= 175, `${t.id}: too long`);
    assert.doesNotMatch(t.pages.flat().join(" "), /["_<>[\]]|  /, `${t.id}: marks left over from the file`);
  }
});

test("tales pack: public domain, with the book named", () => {
  for (const b of Object.values(books)) {
    assert.match(b.url, /^https:\/\/www\.gutenberg\.org\/ebooks\/\d+$/);
    assert.ok(+/(\d{4})\)?$|of (\d{4})/.exec(b.book)?.[1] < 1930 || /1912/.test(b.line), b.book);
    for (const [, y] of b.died.matchAll(/(\d{4})/g)) assert.ok(+y < 1966, b.died);
  }
  const [c] = creditsFor({ kind: "tale", data: makeTale(makeRng(1), {}, pack, "nasreddin") });
  assert.match(c.text, /Borrow/);
  assert.match(c.text, /title is ours/);
  assert.equal(c.href, books.nasreddin.url);
});

test("tale: no book tells every story, and a tale that was told waits its turn", () => {
  const from = {};
  for (let i = 0; i < 500; i++) { const t = makeTale(makeRng(i), {}, pack).item; from[t.from] = (from[t.from] || 0) + 1; }
  for (const b of Object.keys(books)) assert.ok(from[b] > 50, `${b}: ${from[b]} of 500`);
  assert.equal(makeTale(makeRng(1), {}, pack, "gibran-the-fox").item.id, "gibran-the-fox");
  assert.equal(makeTale(makeRng(1), {}, null), null);
});

test("tale: the button asks for the ending just before it", () => {
  assert.deepEqual([onward(0, 3), onward(1, 3), onward(0, 2)], ["Go on", "How does it end?", "How does it end?"]);
  assert.deepEqual(longestPage({ pages: [["abc"], ["abcdef", "gh"]], moral: "x" }), { letters: 39, paragraphs: 3 });
});

test("tales script: reads a tale and its moral out of a book, and never cuts where the words aren't", () => {
  const caps = (t) => /^[^a-z]*$/.test(t);
  const all = blocks("x\n*** START OF THE BOOK ***\n\nTHE FOX\n\nTHE CROW\n\nTHE FOX\n\nA fox said, \"Hm.\"\nHe went--away.\n\n    Hm\n\nTHE CROW\n\nCaw.\n\n*** END OF THE BOOK ***\nlicence");
  assert.deepEqual(taleAt(all, "The Fox", caps), { paras: ['A fox said, "Hm." He went--away.'], moral: "Hm" });
  assert.equal(taleAt(all, "The Owl", caps), null);
  assert.deepEqual(pagesOf(['A fox said, "Hm." He went--away.'], ["He went"]), [["A fox said, “Hm.”"], ["He went—away."]]);
  assert.throws(() => pagesOf(["A fox."], ["An owl"]));
  assert.equal(printed("'It's \"_so_\" dogs' ears,' he said"), "‘It’s “so” dogs’ ears,’ he said");
});
