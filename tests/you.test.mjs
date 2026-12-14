import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { youDue, makeYou, topicLabel, YOU_EVERY } from "../src/modules/you/summary.js";
import { meet, recall } from "../src/lib/memory.js";
import { initialState } from "../src/lib/state.js";
import { reviewSign } from "../src/modules/sign/gen.js";
import { reviewLearn, REVIEW_PREFIXES } from "../src/modules/learn/gen.js";
import { makeRng } from "../src/lib/rng.js";
import { emptyStats } from "../src/lib/mastery.js";

const asl = JSON.parse(readFileSync(new URL("../public/packs/asl.json", import.meta.url)));
const D = 86400000;
const T0 = new Date(2026, 11, 14, 10).getTime();
const cards = (n) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, kind: "learn" }));

function withWeek() {
  const st = initialState();
  let s = meet(st.stats, ["sign:hello", "sign:bye", "raag:yaman", "keym:D"], T0);
  s = recall(s, ["sign:hello"], { correct: true, sure: true }, T0);
  s = recall(s, ["sign:hello"], { correct: true, sure: true }, T0 + D);
  s = recall(s, ["raag:yaman"], { correct: false }, T0 + D);
  s = recall(s, ["raag:yaman"], { correct: false }, T0 + D + 1000);
  return { ...st, stats: s, chess: { rating: 1080, solved: 3, history: [{ t: T0 - 9 * D, r: 1000 }, { t: T0, r: 1040 }, { t: T0 + D, r: 1080 }] } };
}

test("the 🌱 card: only with something to say, a few cards in, at most once a day", () => {
  const st = withWeek();
  assert.equal(youDue(st, cards(3), T0 + D), false, "not right at the start");
  assert.equal(youDue(st, cards(8), T0 + D), true);
  assert.equal(youDue({ ...st, stats: { ...st.stats, youAt: T0 + D - 1000 } }, cards(8), T0 + D), false, "not twice a day");
  assert.equal(youDue({ ...st, stats: { ...st.stats, youAt: T0 + D - YOU_EVERY - 1 } }, cards(8), T0 + D), true);
  assert.equal(youDue(initialState(), cards(8), T0), false, "nothing to say yet");
  assert.equal(youDue(st, [...cards(8), { kind: "you" }], T0 + D), false);
});

test("the 🌱 card's numbers and words", () => {
  const y = makeYou(withWeek(), T0 + 2 * D, asl);
  assert.equal(y.learned, 1);
  assert.deepEqual(y.learnedList, ["hello (sign)"]);
  assert.deepEqual(y.tricky, ["Raag Yaman"]);
  assert.deepEqual(y.chess, { from: 1000, to: 1080, puzzles: 2 });
  assert.equal(y.groups[0].label, "Signs");
  assert.equal(topicLabel("keym:D"), "B minor");
  assert.equal(topicLabel("letter:A"), "the letter A");
  assert.equal(topicLabel("thaat:kafi"), "Kafi thaat");
});

test("reviews ask about exactly the due topic", () => {
  const rng = makeRng(9);
  for (const t of ["sign:hello", "sign:thank-you", "letter:Q"]) assert.deepEqual(reviewSign(rng, asl, t).topics, [t]);
  assert.equal(reviewSign(rng, asl, "sign:nope"), null);
  const ctx = { sa: "D", stats: emptyStats() };
  for (const t of ["sa:F#", "key:Eb", "keym:A", "scale:G", "thaat:bhairav", "raag:bhoopali", "taal:teentaal"]) {
    assert.ok(REVIEW_PREFIXES.some((p) => t.startsWith(p)));
    const d = reviewLearn(rng, ctx, t);
    assert.ok(d, t);
    assert.deepEqual(d.topics, [t]);
    assert.equal(d.options[d.answer] !== undefined, true);
  }
});
