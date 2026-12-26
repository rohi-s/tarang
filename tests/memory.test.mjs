import { test } from "node:test";
import assert from "node:assert/strict";
import { meet, recall, rerate, entryOf, status, dueReviews, recallNote, weekSummary, isLearned, dayOf, INTERVAL_DAYS } from "../src/lib/memory.js";
import { emptyStats } from "../src/lib/mastery.js";
import { initialState, migrate, seeCard, readCard, readMs, answer, rateRecall, rateTeach } from "../src/lib/state.js";

const H = 3600000, D = 24 * H;
const T0 = new Date(2026, 11, 14, 10, 0).getTime(); // a morning, local time
const sign = "sign:hello";

test("seeing a teach card only meets a topic; it is never 'learned' from being on screen", () => {
  const s = meet(emptyStats(), [sign], T0);
  assert.equal(entryOf(s, sign).level, 0);
  assert.equal(status(entryOf(s, sign), T0), "met");
  assert.equal(isLearned(entryOf(s, sign)), false);
});

test("the user's case: glanced at a sign, unsure, then got the quick check right", () => {
  let s = meet(emptyStats(), [sign], T0);
  s = recall(s, [sign], { correct: true, sure: true }, T0 + 5 * 60000);
  const e = entryOf(s, sign);
  assert.equal(e.level, 1, "remembered once");
  assert.equal(status(e, T0 + 6 * 60000), "once");
  assert.equal(isLearned(e), false, "one recall isn't learned yet");
  assert.equal(e.due, T0 + 5 * 60000 + INTERVAL_DAYS[1] * D, "checked again tomorrow");
  // right again the same day: no promotion
  s = recall(s, [sign], { correct: true, sure: true }, T0 + 3 * H);
  assert.equal(entryOf(s, sign).level, 1);
  // right the next day: learned ✓, next check in 3 days
  s = recall(s, [sign], { correct: true, sure: true }, T0 + D + H);
  const e2 = entryOf(s, sign);
  assert.equal(e2.level, 2);
  assert.ok(isLearned(e2));
  assert.equal(e2.due, T0 + D + H + 3 * D);
  assert.deepEqual(e2.days, [dayOf(T0), dayOf(T0 + D)]);
});

test("a right guess doesn't count; a wrong answer drops two levels and marks a slip", () => {
  let s = recall(emptyStats(), [sign], { correct: true, sure: false }, T0);
  assert.equal(entryOf(s, sign).level, 0);
  assert.ok(entryOf(s, sign).due <= T0 + D);
  s = recall(s, [sign], { correct: true, sure: true }, T0);
  s = recall(s, [sign], { correct: true, sure: true }, T0 + D);
  s = recall(s, [sign], { correct: true, sure: true }, T0 + 4 * D);
  assert.equal(entryOf(s, sign).level, 3);
  s = recall(s, [sign], { correct: false }, T0 + 11 * D);
  const e = entryOf(s, sign);
  assert.equal(e.level, 1);
  assert.equal(status(e, T0 + 11 * D), "slipped");
  assert.equal(e.lapses, 1);
  // relearned: the slip clears once it's learned again
  s = recall(s, [sign], { correct: true, sure: true }, T0 + 12 * D);
  assert.equal(status(entryOf(s, sign), T0 + 12 * D), "learned");
});

test("re-rating the last answer: 'Was a guess' undoes the promotion, 'Knew it' restores it", () => {
  let s = recall(emptyStats(), [sign], { correct: true, sure: true }, T0);
  assert.equal(entryOf(s, sign).level, 1);
  s = rerate(s, [sign], false, T0);
  assert.equal(entryOf(s, sign).level, 0);
  s = rerate(s, [sign], true, T0);
  assert.equal(entryOf(s, sign).level, 1);
});

test("old progress (answered before memory existed) counts as met", () => {
  const s = { ...emptyStats(), topics: { "key:D": { right: 4, wrong: 0, last: T0 } } };
  assert.equal(entryOf(s, "key:D").level, 0);
});

test("reviews: due topics, most overdue first, by family", () => {
  let s = recall(emptyStats(), ["key:D"], { correct: true, sure: true }, T0);
  s = recall(s, [sign], { correct: true, sure: true }, T0 + H);
  s = recall(s, ["raag:yaman"], { correct: true, sure: true }, T0 + 10 * D);
  assert.deepEqual(dueReviews(s, T0 + 2 * D), ["key:D", sign]);
  assert.deepEqual(dueReviews(s, T0 + 2 * D, ["sign:"]), [sign]);
  assert.equal(status(entryOf(s, "key:D"), T0 + 3 * D), "review");
});

test("notes after answering speak to what changed", () => {
  const a = recall(emptyStats(), [sign], { correct: true, sure: true }, T0);
  assert.match(recallNote(null, entryOf(a, sign), { correct: true, sure: true }), /Remembered! It comes back tomorrow/);
  const b = recall(a, [sign], { correct: true, sure: true }, T0 + D);
  assert.match(recallNote(entryOf(a, sign), entryOf(b, sign), { correct: true, sure: true }), /✓ Learned: .* Next check in 3 days/);
  assert.match(recallNote(entryOf(a, sign), entryOf(a, sign), { correct: true, sure: false }), /guess doesn't count/);
  const c = recall(b, [sign], { correct: false }, T0 + 5 * D);
  assert.match(recallNote(entryOf(b, sign), entryOf(c, sign), { correct: false }), /slipped/);
});

test("week summary counts by family, learned this week, and tricky topics", () => {
  let s = meet(emptyStats(), ["sign:a", "sign:b", "raag:yaman"], T0);
  s = recall(s, ["sign:a"], { correct: true, sure: true }, T0);
  s = recall(s, ["sign:a"], { correct: true, sure: true }, T0 + D);
  s = recall(s, ["raag:yaman"], { correct: false }, T0 + D);
  s = recall(s, ["raag:yaman"], { correct: false }, T0 + D + H);
  const w = weekSummary(s, T0 + 2 * D);
  assert.equal(w.met, 3);
  assert.equal(w.learned, 1);
  assert.deepEqual(w.learnedTopics, ["sign:a"]);
  assert.equal(w.groups.sign.met, 2);
  assert.deepEqual(w.tricky, ["raag:yaman"]);
});

test("state: teach card meets its follow-up topics; slow right answers come back; ratings move checks", () => {
  const follow = { type: "sign-watch", qkey: "sg:hello", topics: [sign] };
  const teach = { id: "t", kind: "sign", data: { teach: true, followUp: follow } };
  let st = readCard(seeCard(initialState(), teach, T0), teach, () => 0, T0);
  assert.equal(entryOf(st.stats, sign).level, 0);
  const due0 = st.stats.missed[0].due;
  st = rateTeach(st, teach, false);
  assert.ok(st.stats.missed[0].due < due0 || st.stats.missed[0].due === st.stats.seen + 4);
  const check = { id: "c", kind: "sign", check: true, data: follow };
  // a slow right answer: not sure, so it stays queued once more
  st = answer(st, check, true, () => 0, { ms: 12000, now: T0 + 60000 });
  assert.equal(entryOf(st.stats, sign).level, 0);
  assert.ok(st.stats.missed.some((m) => m.card.data.qkey === "sg:hello"));
  // "Knew it": promoted and the re-check is cleared
  st = rateRecall(st, check, true, () => 0, T0 + 61000);
  assert.equal(entryOf(st.stats, sign).level, 1);
  assert.ok(!st.stats.missed.some((m) => m.card.data.qkey === "sg:hello"));
});

test("a teach card you swiped past was not read: nothing is met, and nothing is asked about it", () => {
  const follow = { type: "sign-watch", qkey: "sg:hello", topics: [sign] };
  const teach = { id: "t", kind: "sign", data: { teach: true, title: "New sign: hello", body: ["One.", "Two."], followUp: follow, meets: ["sign:bye"] } };
  let st = initialState();
  for (let i = 0; i < 20; i++) st = seeCard(st, { ...teach, id: `t${i}` }, T0);
  assert.equal(st.stats.seen, 20);
  assert.equal(entryOf(st.stats, sign), null);
  assert.deepEqual(st.stats.missed, []);
  assert.deepEqual(dueReviews(st.stats, T0 + 30 * D), []);
  const read = readCard(st, teach, () => 0, T0);
  assert.equal(entryOf(read.stats, sign).level, 0);
  assert.equal(entryOf(read.stats, "sign:bye").level, 0);
  assert.equal(read.stats.missed.length, 1);
  assert.equal(readCard(read, teach, () => 0, T0).stats.missed.length, 1, "read again: asked once");
  // "Not sure yet" before the time is up is an answer to having read it
  assert.equal(rateTeach(st, teach, false).stats.missed[0].due, 24);
  // a card that teaches nothing changes nothing
  assert.equal(readCard(st, { id: "p", kind: "puzzle", data: {} }), st);
  assert.equal(readMs(teach), 3000);
  assert.equal(readMs({ data: { title: "x", body: [Array(40).fill("word").join(" ")] } }), 1500 + 41 * 120);
  assert.equal(readMs({ data: { body: [Array(400).fill("word").join(" ")] } }), 9000);
});

test("once, old progress forgets what was only on screen and keeps every answer", () => {
  const met = { level: 0, met: T0, last: T0, due: T0 + H, days: [], lapses: 0 };
  const old = {
    stats: {
      topics: { "key:D": { right: 0, wrong: 1, last: T0 } }, seen: 9,
      memory: { "sign:a": met, "key:D": met, "sign:b": { ...met, level: 2, days: ["2026-12-01", "2026-12-02"] } },
      missed: [{ due: 1, card: { check: true, data: { qkey: "a", topics: ["sign:a"] } } }, { due: 2, card: { again: true, data: { qkey: "d", topics: ["key:D"] } } }],
    },
  };
  const s = migrate(old);
  assert.deepEqual(Object.keys(s.stats.memory).sort(), ["key:D", "sign:b"]);
  assert.deepEqual(s.stats.missed.map((m) => m.card.data.qkey), ["d"]);
  assert.equal(s.stats.seen, 9);
  // only once: what is met from now on was read, and stays
  const next = migrate({ stats: { ...s.stats, memory: { ...s.stats.memory, "sign:c": met } } });
  assert.ok(next.stats.memory["sign:c"]);
  assert.equal(migrate(null).stats.onlyRead, true);
});

test("before you rate a right answer, the note says how it was counted (nothing looks pre-tapped)", async () => {
  const { autoRateNote } = await import("../src/lib/memory.js");
  assert.match(autoRateNote(14200, false), /took 14 s, so it counts as a guess/);
  assert.match(autoRateNote(3100, true), /Quick answer \(3 s\), so it counts as known/);
});
