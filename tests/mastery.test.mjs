import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyStats, recordAnswer, isMastered, openTier, keyWeight, queueMissed, dueMissed, dropMissed, countSeen } from "../src/lib/mastery.js";
import { MAJOR_KEY_NAMES } from "../src/lib/music.js";

const times = (n, f, s) => { for (let i = 0; i < n; i++) s = f(s); return s; };

test("mastery needs 3 right and 75 %", () => {
  let s = emptyStats();
  s = times(2, (x) => recordAnswer(x, "key:G", true), s);
  assert.equal(isMastered(s, "key:G"), false);
  s = recordAnswer(s, "key:G", true);
  assert.equal(isMastered(s, "key:G"), true);
  s = recordAnswer(s, "key:G", false); // a slip takes one right back
  assert.equal(s.topics["key:G"].right, 2);
  assert.equal(isMastered(s, "key:G"), false);
});

test("easy keys first; harder tiers open as the easy ones are mastered", () => {
  let s = emptyStats();
  assert.equal(openTier(s, MAJOR_KEY_NAMES, "key:"), 1);
  const w1 = keyWeight(s, "D", "key:", 1);
  const w4 = keyWeight(s, "F#", "key:", 1);
  assert.ok(w1 > w4 * 10, `${w1} vs ${w4}`);
  for (const k of ["C", "G", "D", "A", "F"]) s = times(3, (x) => recordAnswer(x, "key:" + k, true), s);
  assert.equal(openTier(s, MAJOR_KEY_NAMES, "key:"), 2);
  // an open, unmastered key now outweighs a mastered easy one
  assert.ok(keyWeight(s, "Bb", "key:", 2) > keyWeight(s, "C", "key:", 2));
});

test("missed cards come back after 6-10 cards, once", () => {
  let s = emptyStats();
  const card = { kind: "learn", data: { qkey: "sw:G:4" } };
  s = queueMissed(s, card, () => 0); // gap 6
  s = queueMissed(s, card, () => 0); // no duplicate
  assert.equal(s.missed.length, 1);
  s = times(5, countSeen, s);
  assert.equal(dueMissed(s), null);
  s = countSeen(s);
  assert.equal(dueMissed(s).card, card);
  s = dropMissed(s, "sw:G:4");
  assert.equal(s.missed.length, 0);
});
