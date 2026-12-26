import { test } from "node:test";
import assert from "node:assert/strict";
import { TEACHERS, genTaal, raagCheck, teachShare } from "../src/modules/learn/teach.js";
import { makeLearn } from "../src/modules/learn/gen.js";
import { SA_CHOICES } from "../src/lib/music.js";
import { emptyStats, dueMissed } from "../src/lib/mastery.js";
import { initialState, seeCard, readCard, answer } from "../src/lib/state.js";
import { makeRng } from "../src/lib/rng.js";
import { RAAGS } from "../src/data/raags.js";
import { TAALS } from "../src/data/taals.js";
import { pathOf, swaraByName } from "../src/modules/learn/path.js";
import { parseSwara } from "../src/lib/music.js";

const BAD = /undefined|NaN|null|\[object/;
const ctxFor = (sa) => ({ sa, stats: emptyStats(), muted: true, recent: new Set() });

test("every teach card, for every Sa, has a title, clean text and a valid follow-up question", () => {
  const rng = makeRng(11);
  for (const sa of SA_CHOICES) {
    for (const t of TEACHERS) {
      for (let k = 0; k < 15; k++) {
        const d = t.gen(rng, ctxFor(sa));
        if (!d) continue;
        assert.equal(d.teach, true);
        assert.ok(d.title && !BAD.test(d.title), `${t.id}: ${d.title}`);
        assert.ok(d.body.length >= 2);
        for (const line of d.body) assert.ok(typeof line === "string" && !BAD.test(line), `${t.id}: ${line}`);
        for (const r of d.sargamRows || []) for (const c of r.cells) assert.ok(c.s && c.w && !BAD.test(c.w));
        const f = d.followUp;
        assert.ok(f && f.qkey && f.prompt, `${t.id} follow-up`);
        assert.ok(f.answer >= 0 && f.answer < f.options.length);
        assert.equal(new Set(f.options).size, f.options.length, `${t.id}: duplicate options ${f.options}`);
      }
    }
  }
});

test("a teach card's follow-up asks about the same thing it taught", () => {
  const rng = makeRng(5);
  for (let k = 0; k < 60; k++) {
    const key = TEACHERS.find((t) => t.id === "teach-key").gen(rng, ctxFor("D"));
    assert.ok(key.followUp.options[key.followUp.answer].startsWith(key.title.split(":")[0]));
    const sw = TEACHERS.find((t) => t.id === "teach-swaras").gen(rng, ctxFor("D"));
    assert.ok(sw.followUp.prompt.startsWith(sw.title.split(":")[0]), `${sw.title} / ${sw.followUp.prompt}`);
  }
});

test("taal questions are right for every taal", () => {
  const rng = makeRng(2);
  for (const id of Object.keys(TAALS)) {
    for (let k = 0; k < 20; k++) {
      const q = genTaal(rng, { force: { taal: id } });
      const right = q.options[q.answer];
      if (q.type === "taal-matras") assert.equal(right, String(TAALS[id].matras));
      if (q.type === "taal-theka") assert.equal(right, TAALS[id].name);
      if (q.type === "taal-khali") assert.ok(id !== "ektaal");
      assert.equal(new Set(q.options).size, 4);
    }
  }
  const tk = genTaal(makeRng(1), { force: { taal: "teentaal" } });
  // Teentaal: khali on matra 9
  for (let s = 0; s < 50; s++) { const q = genTaal(makeRng(s), { force: { taal: "teentaal" } }); if (q.type === "taal-khali") assert.equal(q.options[q.answer], "9"); }
  assert.ok(tk);
});

test("raag checks are right and their wrong options differ", () => {
  const rng = makeRng(4);
  for (const r of RAAGS) {
    for (let k = 0; k < 6; k++) {
      const q = raagCheck(rng, r);
      const right = q.options[q.answer];
      assert.ok(right === r.thaat || right === r.aroh);
      assert.equal(new Set(q.options).size, 4);
    }
  }
});

test("reading a teach card queues its quick check once; answering it right clears it", () => {
  const rng = makeRng(9);
  const teach = { id: "c1", kind: "learn", data: TEACHERS[0].gen(rng, ctxFor("D")) };
  let s = readCard(initialState(), teach, () => 0);
  assert.equal(s.stats.missed.length, 1);
  assert.equal(s.stats.missed[0].card.check, true);
  s = readCard(s, teach, () => 0); // read again (e.g. from Saved): not queued twice
  assert.equal(s.stats.missed.length, 1);
  for (let i = 0; i < 12; i++) s = seeCard(s, { id: `x${i}`, kind: "puzzle", data: {} });
  const due = dueMissed(s.stats);
  assert.ok(due && due.card.check);
  const shown = { ...due.card, id: "c2" };
  s = answer(s, shown, true);
  assert.equal(s.stats.missed.length, 0);
});

test("learn cards teach more at the start, and ?learn=teach-raag forces a teach card", () => {
  assert.equal(teachShare({ seen: 0 }), 0.45);
  assert.equal(teachShare({ seen: 100 }), 0.3);
  const rng = makeRng(8);
  let teach = 0;
  for (let k = 0; k < 1000; k++) if (makeLearn(rng, ctxFor("D")).teach) teach++;
  assert.ok(teach > 350 && teach < 550, `teach share ${teach / 1000}`);
  assert.equal(makeLearn(rng, ctxFor("D"), "teach-raag").type, "teach-raag");
});

test("a raag's path: every note at its height, the vadi and samvadi found, the top drawn once", () => {
  for (const r of RAAGS) {
    const p = pathOf(r);
    const count = (s) => s.split(/\s+/).filter((t) => parseSwara(t)).length;
    assert.equal(p.steps.length, count(r.aroh) + count(r.avroh) - p.joined, r.id);
    assert.ok(p.steps.every((s) => s.h >= p.low && s.h <= p.high));
    if (r.vadi) assert.ok(swaraByName(r.vadi) >= 0 && swaraByName(r.samvadi) >= 0 && swaraByName(r.vadi) !== swaraByName(r.samvadi), r.id);
    assert.ok(p.steps.some((s) => s.role === "vadi"), `${r.id}: its vadi is not on the way`);
  }
  assert.deepEqual(pathOf(RAAGS.find((r) => r.id === "bageshri")).steps.slice(0, 3).map((s) => s.h), [0, -2, -3]);
});
