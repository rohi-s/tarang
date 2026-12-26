import test from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { emptyStats } from "../src/lib/mastery.js";
import { initialState, practised } from "../src/lib/state.js";
import { SWARA_NAMES } from "../src/lib/music.js";
import { EXERCISES, newSitting, nextQuestion, afterAnswer, poolFor, known } from "../src/modules/ear/practice.js";

const run = (ex, n, right, o = {}) => {
  const rng = makeRng(7);
  let sitting = newSitting(), state = { ...initialState(), stats: emptyStats() };
  const all = [];
  for (let i = 0; i < n; i++) {
    const q = nextQuestion(rng, { ex, stats: state.stats, sa: "D", sitting, ...o });
    all.push(q);
    const ok = right(q, i);
    sitting = afterAnswer(sitting, q, ok);
    state = practised(state, q.topics, ok);
  }
  return { all, sitting, state };
};

test("every exercise asks something that can be answered", () => {
  for (const { id, pad } of EXERCISES) {
    const { all } = run(id, 30, () => true);
    for (const q of all) {
      assert.ok(q.play.seq?.length || q.play.theka, `${id}: nothing to hear`);
      if (id === "phrase") assert.ok(q.phrase.length >= 3 && q.phrase[0] === 0);
      else if (pad) assert.ok(q.keys.includes(q.swara), `${id}: the answer has no key`);
      else if (id === "sing") assert.ok(q.swara > 0 && q.swara < 12);
      else assert.ok(q.options[q.answer], `${id}: no right option`);
    }
  }
});

test("a mistake comes back after two others, and is gone once it's right", () => {
  for (const ex of ["swara", "komal", "phrase", "sing", "interval", "chord", "raag", "taal"]) {
    const { all } = run(ex, 8, (_, i) => i !== 1);
    const same = (i) => JSON.stringify(all[i].force) === JSON.stringify(all[1].force);
    // (of two chords, the missed one may come by chance before its turn, and is right then)
    if (!same(2) && !same(3)) assert.ok(same(4) && all[4].again, ex);
    assert.ok(all.slice(5).every((q) => !q.again), `${ex}: asked again although it was right`);
  }
});

test("phrases grow with three right in a row, up to seven, and shrink after a mistake", () => {
  assert.equal(run("phrase", 3, () => true).sitting.len, 4);
  assert.equal(run("phrase", 60, () => true).sitting.len, 7);
  const s = run("phrase", 4, (_, i) => i < 3).sitting;
  assert.equal(s.len, 3);
  assert.equal(run("phrase", 5, () => false).sitting.len, 3);
});

test("your own choice of swaras is kept to; otherwise they open as you learn", () => {
  assert.deepEqual(poolFor(emptyStats(), [3, 10]), [0, 3, 10]);
  assert.deepEqual(poolFor(emptyStats(), null), [0, 2, 4, 7]);
  assert.deepEqual(poolFor(emptyStats(), []), [0, 2, 4, 7]);
  for (const ex of ["swara", "phrase", "sing"]) {
    for (const q of run(ex, 40, () => true, { swaras: [3, 10] }).all) for (const i of q.phrase || [q.swara]) assert.ok([0, 3, 10].includes(i), ex);
  }
});

test("one swara only still works", () => {
  for (const ex of ["swara", "phrase", "sing"]) assert.equal(run(ex, 10, () => true, { swaras: [7] }).all.length, 10);
});

test("a swara new to you is shown first, and what is asked varies", () => {
  const { all } = run("swara", 60, () => true);
  assert.equal(all[0].intro, true);
  assert.ok(!all.at(-1).intro);
  let same = 0;
  for (let i = 1; i < all.length; i++) if (all[i].swara === all[i - 1].swara) same++;
  assert.ok(same < 15, `${same} times the same swara twice running`);
  assert.ok(new Set(all.map((q) => q.swara)).size > 3, "no further swaras opened");
});

test("what's known goes from nothing to full with right answers", () => {
  let s = { ...initialState(), stats: emptyStats() };
  const i = SWARA_NAMES.indexOf("P");
  assert.equal(known(s.stats, i), null);
  s = practised(s, ["ear-sw:P"], true);
  assert.equal(known(s.stats, i), 0.25);
  for (let k = 0; k < 3; k++) s = practised(s, ["ear-sw:P"], true);
  assert.equal(known(s.stats, i), 1);
  assert.equal(s.stats.missed.length, 0);
});
