import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, migrate, toggleLike, likeOnce, toggleSave, isSaved, isLiked, seeCard, answer, setSetting } from "../src/lib/state.js";

const card = { id: "c1", kind: "learn", data: { qkey: "sw:G:4", topics: ["sa:G"] } };

test("defaults: Sa = D, mix mood, muted", () => {
  const s = initialState();
  assert.equal(s.settings.sa, "D");
  assert.equal(s.settings.mood, "mix");
  assert.equal(s.settings.muted, true);
});

test("migrate keeps good data and repairs bad", () => {
  assert.equal(migrate(null).settings.sa, "D");
  const s = migrate({ settings: { sa: "G", mood: "nope" }, saves: "x" });
  assert.equal(s.settings.sa, "G");
  assert.equal(s.settings.mood, "mix");
  assert.deepEqual(s.saves, []);
  assert.equal(migrate({ settings: { sa: "H" } }).settings.sa, "D");
});

test("like toggles and counts per kind; double-tap only likes", () => {
  let s = toggleLike(initialState(), card);
  assert.ok(isLiked(s, card));
  assert.equal(s.kindLikes.learn, 1);
  s = likeOnce(s, card);
  assert.equal(s.kindLikes.learn, 1);
  s = toggleLike(s, card);
  assert.ok(!isLiked(s, card));
  assert.equal(s.kindLikes.learn, 0);
});

test("save keeps the whole card", () => {
  let s = toggleSave(initialState(), card);
  assert.ok(isSaved(s, card));
  assert.deepEqual(s.saves[0].card, card);
  s = toggleSave(s, card);
  assert.equal(s.saves.length, 0);
});

test("wrong answers queue the card to come back; a right repeat clears it", () => {
  let s = seeCard(initialState(), card);
  assert.equal(s.kindSeen.learn, 1);
  s = answer(s, card, false, () => 0);
  assert.equal(s.stats.missed.length, 1);
  assert.equal(s.stats.missed[0].card.again, true);
  s = answer(s, s.stats.missed[0].card, true);
  assert.equal(s.stats.missed.length, 0);
  assert.equal(s.stats.topics["sa:G"].wrong, 1);
});

test("settings", () => {
  assert.equal(setSetting(initialState(), "sa", "Bb").settings.sa, "Bb");
});

import { puzzleDone } from "../src/lib/state.js";
import { bumpMissed } from "../src/lib/mastery.js";
test("chess rating follows results within the pack's range", () => {
  let s = initialState();
  assert.equal(s.chess.rating, 1000);
  s = puzzleDone(s, "clean");
  assert.equal(s.chess.rating, 1040);
  assert.equal(s.chess.solved, 1);
  for (let i = 0; i < 50; i++) s = puzzleDone(s, "gave-up");
  assert.equal(s.chess.rating, 600);
});
test("a repeated missed card is pushed back when shown", () => {
  let s = answer(initialState(), card, false, () => 0);
  const due = s.stats.missed[0].due;
  s = { ...s, stats: bumpMissed(s.stats, "sw:G:4") };
  assert.equal(s.stats.missed[0].due, s.stats.seen + 8);
  assert.ok(due !== undefined);
});
