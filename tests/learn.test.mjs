import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERATORS, makeLearn, pentatonicNo, genRaag } from "../src/modules/learn/gen.js";
import { emptyStats } from "../src/lib/mastery.js";
import { makeRng } from "../src/lib/rng.js";
import { SA_CHOICES, sargamSemis, spellAbove, SWARA_LONG, swaraToWestern, pretty, pitchClass, nameToMidi } from "../src/lib/music.js";
import { RAAGS } from "../src/data/raags.js";
import { staffPos, printedAccidentals } from "../src/lib/staff.js";

function check(d, where) {
  assert.ok(d.prompt && d.explain, `${where}: prompt/explain`);
  assert.ok(Array.isArray(d.options) && d.options.length >= 2, `${where}: options`);
  if (!d.tapOnly) assert.equal(new Set(d.options).size, d.options.length, `${where}: duplicate options ${d.options}`);
  assert.ok(d.answer >= 0 && d.answer < d.options.length, `${where}: answer index`);
  const text = JSON.stringify(d);
  assert.ok(!/undefined|null"|NaN/.test(text.replace(/"qkey":null/, "")), `${where}: bad text ${text}`);
  for (const n of d.staff?.notes || []) staffPos(n.name);
  if (d.sound) for (const [m, b] of d.sound.seq) assert.ok(m > 40 && m < 100 && b > 0, `${where}: sound ${m}`);
}

test("every generator makes valid cards for every Sa, thousands of times", () => {
  for (const sa of SA_CHOICES) {
    const rng = makeRng(pitchClass(sa) + 1);
    const ctx = { sa, stats: emptyStats(), muted: false };
    for (const g of GENERATORS) {
      for (let i = 0; i < 150; i++) {
        const d = g.gen(rng, ctx);
        if (d) check(d, `${g.id} Sa=${sa} #${i}`);
      }
    }
  }
});

test("swara → Western answers are the degree spelling for that Sa", () => {
  const rng = makeRng(3);
  for (let i = 0; i < 2000; i++) {
    const d = GENERATORS[0].gen(rng, { sa: "D", stats: emptyStats() });
    const [, sa, idx] = d.qkey.split(":");
    if (d.type === "swara-western") assert.equal(d.options[d.answer], pretty(swaraToWestern(Number(idx), sa)));
    else assert.equal(d.options[d.answer], SWARA_LONG[Number(idx)]);
  }
});

test("the 'Sa = G: what is Ga?' example answers B", () => {
  const rng = makeRng(11);
  let found = false;
  for (let i = 0; i < 5000 && !found; i++) {
    const d = GENERATORS[0].gen(rng, { sa: "G", stats: emptyStats() });
    if (d.qkey === "sw:G:4") { assert.equal(d.options[d.answer], "B"); found = true; }
  }
  assert.ok(found);
});

test("ear question needs sound; muted feeds never get it", () => {
  const rng = makeRng(5);
  for (let i = 0; i < 300; i++) {
    const d = makeLearn(rng, { sa: "D", stats: emptyStats(), muted: true });
    assert.notEqual(d.type, "phrase-sa");
  }
  const g = GENERATORS.find((x) => x.id === "phrase-sa");
  const d = g.gen(makeRng(1), { sa: "D", stats: emptyStats(), muted: false });
  assert.equal(d.tones.length, 3);
  // the answer tone is the phrase's first note (Sa)
  assert.equal(d.tones[d.answer], d.sound.seq[0][0]);
});

test("transpose: exactly the tapped note differs from the correct spelling", () => {
  const g = GENERATORS.find((x) => x.id === "transpose");
  const rng = makeRng(9);
  for (let i = 0; i < 500; i++) {
    const d = g.gen(rng, { sa: "D", stats: emptyStats() });
    if (!d) continue;
    const [a, b] = d.staffRows;
    const shift = nameToMidi(b.notes[(d.answer + 1) % b.notes.length].name) - nameToMidi(a.notes[(d.answer + 1) % a.notes.length].name);
    b.notes.forEach((n, j) => {
      const diff = nameToMidi(n.name) - nameToMidi(a.notes[j].name);
      if (j === d.answer) assert.notEqual(diff, shift);
      else assert.equal(diff, shift);
    });
  }
});

test("raag 'has no X' questions use the data's own pentatonic statements, and they agree with aroh/avroh", () => {
  const stated = RAAGS.filter(pentatonicNo);
  assert.ok(stated.length >= 4);
  const rng = makeRng(2);
  for (let i = 0; i < 400; i++) {
    const d = genRaag(rng);
    if (d.type !== "raag-omit") continue;
    const r = RAAGS.find((x) => x.name === d.options[d.answer]);
    assert.ok(pentatonicNo(r), r.name);
  }
});

test("staff accidentals follow the key signature and last for the bar", () => {
  assert.equal(staffPos("E4"), 0);
  assert.equal(staffPos("F5"), 8);
  assert.equal(staffPos("C4"), -2);
  assert.deepEqual(printedAccidentals(["F#4", "C#5", "C5", "C5"], "D"), ["", "", "n", ""]);
  assert.deepEqual(printedAccidentals(["F#4", "F4", "F5"], "C"), ["#", "n", ""]);
  assert.deepEqual(printedAccidentals(["Bb4", "Eb5"], "F"), ["", "b"]);
});

test("thaat explanations show your Sa's notes", () => {
  const g = GENERATORS.find((x) => x.id === "thaat");
  const d = g.gen(makeRng(4), { sa: "A", stats: emptyStats() });
  assert.match(d.explain, /With your Sa \(A\)/);
});
