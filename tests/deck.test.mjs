import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, meetItems } from "../src/lib/deck.js";
import { initialState, migrate, readCard, seeCard, teaches } from "../src/lib/state.js";
import { makePoem } from "../src/modules/poem/make.js";
import { makeRng } from "../src/lib/rng.js";

const poems = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, lang: "hi", lines: ["x"] }));

test("nothing comes twice until everything has come once", () => {
  const rng = makeRng(3);
  let s = initialState();
  const order = [];
  for (let i = 0; i < 60; i++) {
    const recent = new Set(order.slice(-5));
    const card = { id: `c${i}`, kind: "poem", data: makePoem(rng, { met: s.met, recent }, { poems }) };
    order.push(card.data.item.id);
    s = readCard(seeCard(s, card), card);
  }
  assert.equal(new Set(order.slice(0, 30)).size, 30);
  // The second round starts with what was longest ago.
  assert.ok(order.slice(0, 15).includes(order[30]), order[30]);
  assert.equal(s.met.poem.length, 30);
});

test("swiped past, a card can come again", () => {
  const card = { id: "a", kind: "poem", data: { item: poems[0], deck: "poem" } };
  assert.ok(teaches(card));
  const s = seeCard(initialState(), card);
  assert.deepEqual(s.met, {});
  assert.ok(fresh(poems, "poem", { met: s.met }).includes(poems[0]));
});

test("a new item in the pack comes before the known ones", () => {
  const met = { poem: poems.map((p) => p.id) };
  const more = [...poems, { id: "new" }];
  assert.deepEqual(fresh(more, "poem", { met }), [{ id: "new" }]);
});

test("cards without a deck, and state from before decks", () => {
  const s = initialState();
  assert.equal(meetItems(s, { data: { item: { id: "x" } } }), s);
  assert.deepEqual(migrate({ settings: {} }).met, {});
});
