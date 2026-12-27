import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { initialState, migrate } from "../src/lib/state.js";
import { TRICKS, trickCard, askCard } from "../src/modules/maths/tricks.js";
import { KINDS, QUICK, quickCard } from "../src/modules/maths/quick.js";
import { SKILLS, TOP, makeSum, wayOf } from "../src/modules/maths/skills.js";
import { makeMaths, reviewMaths, REVIEW_PREFIXES } from "../src/modules/maths/make.js";
import { newRound, nextSum, tally, press, outcome, compare, finishRound, moveLevel, START_LEVEL, SHOW_MS } from "../src/modules/maths/progress.js";
import { of, size } from "../src/modules/maths/num.js";
import { equations, value } from "./maths-read.mjs";

const SEEDS = 120;
const lines = (x) => (x == null ? [] : Array.isArray(x) ? x.flatMap(lines) : [String(x)]);
let checked = 0;
/** Every "a = b" in these texts is true, worked out by maths-read.mjs and not by the app. */
const holds = (where, ...texts) => { for (const t of lines(texts)) if (!t.includes("?")) for (const e of equations(t)) { checked++; assert.ok(e.ok, `${where}: ${t} (${e.sides.join(" and ")})`); } };
const fraction = (x) => { const v = of(x); return `${v.n}/${v.d}`; };
/** A sum comes to this answer, also one with a gap in it: "9 is ?% of 12". */
const comes = (where, q, a) => {
  const v = of(a), t = v.d === 1 ? String(v.n) : `${v.n}/${v.d}`;
  if (q.includes("?")) assert.ok(equations(q.replace(" is ", " = ").replace("?", t))[0].ok, `${where}: ${q} ${t}`); else assert.equal(value(q), `${v.n}/${v.d}`, `${where}: ${q}`);
};
const options = (where, c) => {
  assert.equal(c.options.length, 4, where);
  assert.equal(new Set(c.options).size, 4, `${where}: two options read the same: ${c.options}`);
  assert.equal(new Set(c.values.map(fraction)).size, 4, where);
  assert.ok(c.answer >= 0 && c.answer < 4, where);
  assert.ok(c.values.every((v) => size(v) >= 0), `${where}: an option below nothing: ${c.options}`);
};

test("the reader finds a wrong sum, so that it can be trusted", () => {
  assert.equal(equations("43 × 11 = 473")[0].ok, true);
  assert.equal(equations("43 × 11 = 474")[0].ok, false);
  assert.equal(value("15% of 80"), "12/1");
});

test("shortcuts: every line is right, with any numbers, and so is the answer that is marked", () => {
  assert.equal(new Set(TRICKS.map((t) => t.id)).size, TRICKS.length);
  for (const t of TRICKS) for (let s = 0; s < SEEDS; s++) {
    const c = trickCard(makeRng(s * 7919 + 3), t), w = `${t.id} ${s}`;
    holds(w, c.body, c.hi.body, c.tries.map((x) => x.way), c.ask.way, askCard(makeRng(s), t).way);
    assert.ok(c.body.length >= 2 && c.hi.body.length === c.body.length && c.figs.length === c.body.length, w);
    for (const x of c.tries) if (x.q) comes(w, x.q, x.a);
    options(w, c.ask);
    if (c.ask.q) comes(w, c.ask.q, c.ask.values[c.ask.answer]);
    assert.ok(!/undefined|NaN|null|\[object/.test(lines([c.body, c.hi.body, c.q, c.text, c.rule, c.tries.map((x) => [x.q, x.text, x.way]), c.ask.options]).join(" ")), w);
  }
});

test("one against the clock: four different options, a way that is right and that ends at the marked one", () => {
  for (const k of KINDS) for (const a of QUICK[k].asks) for (let s = 0; s < SEEDS; s++) {
    const lv = 1 + (s % 3), c = quickCard(makeRng(s * 104729 + 11), k, lv, a.id), w = `${k}-${a.id} ${lv} ${s}`;
    options(w, c); holds(w, c.way);
    assert.ok(!/undefined|NaN|null|\[object/.test(lines([c.text, c.options, c.way]).join(" ")), w);
    if (a.id === "divides") { const by = Number(c.text.match(/divided by (\d+)/)[1]); assert.ok(c.values.every((v, i) => (size(v) % by === 0) === (i === c.answer)), w); continue; }
    const said = lines(c.way).join(" ").replace(/,/g, ""), num = c.options[c.answer].replace(/,/g, "").match(/\d+(_\d+\/\d+|\/\d+|\.\d+)?/)[0];
    assert.ok(said.includes(num), `${w}: the way doesn't come to ${c.options[c.answer]}: ${said}`);
  }
});

test("rapid fire: every sum has the answer it says, and its quick way is right", () => {
  for (const k of SKILLS) for (let l = 1; l <= TOP; l++) for (let s = 0; s < SEEDS; s++) {
    const sum = makeSum(makeRng(s * 31 + l), k, l), w = `${k} ${l}: ${sum.q}`;
    assert.ok(Number.isInteger(sum.a) && sum.a >= 0, w);
    comes(w, sum.q, sum.a);
    holds(w, wayOf(sum));
  }
});

test("a round: levels move with speed, no skill twice running, the best is kept", () => {
  const rng = makeRng(5);
  let r = newRound(initialState().maths);
  for (let i = 0; i < 40; i++) { const sum = nextSum(rng, r); assert.notEqual(sum.skill, r.log.at(-1)?.skill); r = tally(r, sum, { ms: 700 }); }
  assert.ok(Object.values(r.level).every((l) => l > START_LEVEL));
  assert.ok(moveLevel(4, { ms: 9e4 }, 3000) < 4 && moveLevel(4, { ms: 1, skipped: true }, 3000) < 4 && moveLevel(1, { ms: 9e4, slips: 9 }, 3000) >= 1);
  let s = finishRound(initialState(), r, 9);
  assert.deepEqual([s.maths.best.n, s.maths.best.at, s.maths.rounds], [40, 9, 1]);
  s = finishRound(s, newRound(s.maths), 10);
  assert.deepEqual([s.maths.best.n, s.maths.rounds], [40, 2]);
  assert.match(compare(outcome(r), { n: 12, hard: 1 }), /best so far/);
});

test("the number pad: right as soon as it is complete, a wrong number begins again", () => {
  let t = ""; for (const k of ["4", "7"]) t = press(t, k, 473).typed;
  assert.equal(press(t, "3", 473).right, true);
  const no = press(t, "4", 473);
  assert.deepEqual([no.wrong, press(no.typed, "4", 473).typed, press(no.typed, "del", 473).typed], [true, "4", "47"]);
});

test("the number pad: \"=\" judges a number with too few digits, which nothing else would", () => {
  assert.deepEqual(press("95", "=", 105), { typed: "95", right: false, wrong: true });
  assert.deepEqual(press("", "=", 105), { typed: "", right: false, wrong: false });
  assert.equal(press("105", "=", 105).right, true);
  // it stands there crossed out, and the next digit begins again although there would be room for one more
  assert.equal(press("95", "1", 105, true).typed, "1");
  assert.equal(press("95", "1", 105).typed, "951");
  assert.ok(SHOW_MS.right >= 500 && SHOW_MS.skipped >= 1500);
});

test("the feed: all three kinds come, each can be asked for, what is due comes with other numbers, old state is fine", () => {
  const rng = makeRng(2), seen = new Set();
  for (let i = 0; i < 80; i++) seen.add(makeMaths(rng, {}).type);
  assert.deepEqual([...seen].sort(), ["maths-quick", "maths-sprint", "maths-trick"]);
  for (const v of ["sprint", "trick", "quick", ...KINDS, ...TRICKS.map((t) => t.id)]) assert.ok(makeMaths(rng, {}, v).item.id, v);
  for (const t of TRICKS) assert.equal(reviewMaths(rng, {}, `maths:${t.id}`).trick, t.id);
  for (const k of KINDS) assert.equal(reviewMaths(rng, {}, `maths:q-${k}`).kind, k);
  assert.equal(reviewMaths(rng, {}, "maths:gone"), null);
  assert.deepEqual(REVIEW_PREFIXES, ["maths:"]);
  assert.deepEqual(migrate({}).maths, { level: {}, best: null, rounds: 0 });
  assert.ok(checked > 20000, `${checked} sums read`);
});
