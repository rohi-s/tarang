import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERATORS, TEACHERS, makeEar, reviewEar, swaraPool, genEarSwara, genEarKomal, genEarPhrase, genEarInterval, genEarMajMin, KOMAL_PAIRS, INTERVALS, EAR_TAALS } from "../src/modules/ear/gen.js";
import { emptyStats, recordAnswer } from "../src/lib/mastery.js";
import { SA_CHOICES, SWARA_LONG, saMidi } from "../src/lib/music.js";
import { TAALS } from "../src/data/taals.js";
import { makeRng } from "../src/lib/rng.js";

const notes = (seq) => seq.filter(([m]) => m != null).flatMap(([m]) => [].concat(m));

test("every ear question, in every Sa: the answer is an option, sound is playable, the why is there", () => {
  const rng = makeRng(1);
  for (const sa of SA_CHOICES) {
    for (const g of GENERATORS) {
      for (let k = 0; k < 6; k++) {
        const d = g.gen(rng, { sa, stats: emptyStats() });
        assert.ok(d.prompt && d.explain && d.topics?.length && d.qkey, `${g.id} ${sa}`);
        if (d.type !== "ear-phrase") assert.ok(d.answer >= 0 && d.answer < d.options.length, `${g.id} ${sa}`);
        if (d.play.seq) for (const m of notes(d.play.seq)) assert.ok(Number.isInteger(m) && m > 30 && m < 100, `${g.id} midi ${m}`);
        else assert.ok(TAALS[d.play.theka] && d.play.bpm > 0);
      }
    }
  }
});

test("swaras: the note played is the answer, measured from Sa", () => {
  const rng = makeRng(2);
  for (const sa of SA_CHOICES) {
    const d = genEarSwara(rng, { sa, stats: emptyStats() });
    const [first, , second] = d.play.seq;
    assert.equal(first[0], saMidi(sa));
    assert.equal(d.options[d.answer], SWARA_LONG[second[0] - first[0]]);
    assert.ok(!d.options.includes("Sa"), "Sa is the reference, never an option");
  }
});

test("harder swaras open only once the easier ones are mastered", () => {
  assert.deepEqual(swaraPool(emptyStats()), [0, 2, 4, 7]);
  let s = emptyStats();
  for (const sw of ["R", "G", "P"]) for (let k = 0; k < 3; k++) s = recordAnswer(s, [`ear-sw:${sw}`], true);
  assert.deepEqual(swaraPool(s), [0, 2, 4, 5, 7, 9, 11]);
  const rng = makeRng(3);
  for (let k = 0; k < 40; k++) {
    const d = genEarSwara(rng, { sa: "D", stats: emptyStats() });
    assert.ok(["Re", "Ga", "Pa"].includes(d.options[d.answer]), d.options[d.answer]);
  }
});

test("komal or shuddha: a semitone apart, the right one is the answer", () => {
  const rng = makeRng(4);
  for (const p of KOMAL_PAIRS) for (const which of ["shuddha", "other"]) {
    const d = genEarKomal(rng, { sa: "D", stats: emptyStats(), force: { pair: p.id, which } });
    const [first, , second] = d.play.seq;
    assert.equal(second[0] - first[0], p[which]);
    assert.ok(d.options[d.answer].startsWith(SWARA_LONG[p[which]]));
    assert.equal(Math.abs(p.shuddha - p.other), 1);
  }
});

test("phrases start on Sa and use only open swaras; intervals and chords are measured right", () => {
  const rng = makeRng(5);
  for (let k = 0; k < 50; k++) {
    const d = genEarPhrase(rng, { sa: "D", stats: emptyStats() });
    assert.equal(d.phrase[0], 0);
    assert.equal(d.phrase.length, 3);
    assert.ok(d.phrase.every((x) => [0, 2, 4, 7].includes(x)));
    assert.deepEqual(notes(d.play.seq).map((m) => m - saMidi("D")), d.phrase);
    const iv = genEarInterval(rng, { sa: "D", stats: emptyStats() });
    const [a, b] = notes(iv.play.seq);
    assert.equal(INTERVALS.find((x) => x.name === iv.options[iv.answer]).n, b - a);
    const mm = genEarMajMin(rng, { sa: "D", stats: emptyStats() });
    const [r, third] = notes(mm.play.seq);
    assert.equal(mm.options[mm.answer], third - r === 4 ? "Major" : "Minor");
  }
});

test("teach cards come first for a new learner, with a follow-up on the same swara", () => {
  const rng = makeRng(6);
  const t = TEACHERS[0].gen(rng, { sa: "D", stats: emptyStats() });
  assert.equal(t.title, "Hear Re against Sa");
  assert.equal(t.followUp.topics[0], "ear-sw:R");
  assert.equal(TEACHERS[1].open(emptyStats()), false, "komal pairs wait until R G P are mastered");
  let teach = 0;
  for (let k = 0; k < 200; k++) if (makeEar(rng, { sa: "D", stats: emptyStats() }).teach) teach++;
  assert.ok(teach > 40 && teach < 110, `teach share ${teach}/200`);
});

test("reviews ask about exactly the due topic", () => {
  const rng = makeRng(7);
  const ctx = { sa: "G", stats: emptyStats() };
  for (const t of ["ear-sw:g", "ear-sw:N", "ear-ks:ma", "ear-taal:rupak", "ear-raag:malkauns", "ear-int:7", "ear-int:11", "ear-mm:minor"]) {
    assert.deepEqual(reviewEar(rng, ctx, t).topics, [t], t);
  }
  assert.equal(reviewEar(rng, ctx, "ear-sw:S"), null);
  for (const id of EAR_TAALS) assert.ok(TAALS[id].bols.every((b) => b.strokes.length === 1), id);
});

test("the 🌱 card names ear topics in words", async () => {
  const { topicLabel, GROUPS } = await import("../src/modules/you/summary.js");
  assert.equal(topicLabel("ear-sw:g"), "komal Ga by ear");
  assert.equal(topicLabel("ear-int:7"), "the perfect 5th by ear");
  assert.equal(topicLabel("ear-taal:rupak"), "Rupak by ear");
  for (const p of ["ear-sw", "ear-ks", "ear-taal", "ear-raag", "ear-int", "ear-mm", "ear-phrase"]) assert.ok(GROUPS[p], p);
});
