import { test } from "node:test";
import assert from "node:assert/strict";
import { shelfOf, drag, nearest, settle, bow, TRAVEL, SAVED_ON_SHELF } from "../src/lib/shelf.js";
import { initialState, migrate, togglePin, toggleSave, isPinned, isSaved, updateSaved, PINS } from "../src/lib/state.js";

const card = (id) => ({ id, kind: "tale", data: { item: { id: `t-${id}` } } });

test("pinned first, newest first, then the saved ones; a card that is both comes once", () => {
  let s = initialState();
  for (const id of ["a", "b", "c"]) s = toggleSave(s, card(id));
  s = togglePin(togglePin(s, card("b")), card("d"));
  assert.deepEqual(shelfOf(s).map((x) => [x.card.id, x.pinned]), [["d", true], ["b", true], ["c", false], ["a", false]]);
  s = togglePin(s, card("b"));
  assert.ok(!isPinned(s, card("b")) && isSaved(s, card("b")));
  for (let k = 0; k < 60; k++) s = toggleSave(togglePin(s, card(`p${k}`)), card(`s${k}`));
  assert.equal(shelfOf(s).length, PINS + SAVED_ON_SHELF);
  assert.deepEqual(shelfOf({}), []);
});

test("a pinned card that changes is kept up to date, a card that is neither pinned nor saved is left alone", () => {
  const s = togglePin(toggleSave(initialState(), card("a")), card("b"));
  const next = updateSaved(s, "b", { item: { id: "other" } });
  assert.equal(next.pins[0].card.data.item.id, "other");
  assert.equal(next.saves, s.saves);
  assert.equal(updateSaved(s, "zz", { item: 1 }), s);
});

test("state from before the shelf has no pins, and nonsense is repaired", () => {
  assert.deepEqual(migrate({}).pins, []);
  assert.deepEqual(migrate({ pins: 7 }).pins, []);
});

test("the list follows the finger and stops at its ends: it doesn't go round", () => {
  assert.equal(drag(0, -TRAVEL * 3, 9), 3);
  assert.equal(drag(3, TRAVEL * 2, 9), 1);
  assert.ok(drag(0, 5000, 9) > -0.5 && drag(0, -5000, 9) < 8.5);
  assert.deepEqual([nearest(-0.4, 9), nearest(8.4, 9), nearest(2.6, 9), nearest(0.3, 1)], [0, 8, 3, 0]);
  for (const at of [0.2, 1.4, 1.6, 7.9]) assert.ok(Math.abs(settle(at, 9) - nearest(at, 9)) < Math.abs(at - nearest(at, 9)));
});

test("the bow: the middle is the largest and the furthest in, and no two cards touch", () => {
  const all = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((d) => bow(d, 0));
  assert.ok(all.every((b) => b.size <= all[4].size && b.x <= all[4].x));
  for (let k = 1; k < all.length; k++) assert.ok(all[k].y - all[k - 1].y >= (all[k].size + all[k - 1].size) / 2, `${k}`);
});
