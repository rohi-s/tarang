import { test } from "node:test";
import assert from "node:assert/strict";
import { stepsDue, stepPeriod, emptyCols, tapCell, lines } from "../src/lib/sequencer.js";
import { GRID_STROKES, GRID_TAALS, thekaCols, changesFromTheka, PENTA_RAAGS, melodyRows, randomMelody, melodyMidis } from "../src/modules/make/patterns.js";
import { TAALS } from "../src/data/taals.js";
import { makeRng } from "../src/lib/rng.js";

test("stepsDue schedules every step inside the lookahead window, in order", () => {
  const r = stepsDue({ nextTime: 1, step: 0, now: 1, period: 0.05, steps: 8, lookahead: 0.12 });
  assert.deepEqual(r.due.map((d) => d.step), [0, 1, 2]);
  assert.ok(Math.abs(r.due[2].time - 1.1) < 1e-9);
  assert.equal(r.step, 3);
  assert.ok(Math.abs(r.nextTime - 1.15) < 1e-9);
});

test("stepsDue wraps around the cycle and schedules nothing when it's ahead", () => {
  const r = stepsDue({ nextTime: 2, step: 7, now: 1.95, period: 0.5, steps: 8, lookahead: 0.12 });
  assert.deepEqual(r.due.map((d) => d.step), [7]);
  assert.equal(r.step, 0);
  assert.equal(stepsDue({ nextTime: 3, step: 2, now: 1, period: 0.5, steps: 8 }).due.length, 0);
});

test("stepsDue skips ahead after a long stall instead of bursting old steps", () => {
  const r = stepsDue({ nextTime: 1, step: 0, now: 10, period: 0.5, steps: 8, lookahead: 0.12 });
  assert.ok(r.due.length <= 1);
  assert.ok(r.due.every((d) => d.time >= 10 - 1e-9));
});

test("a long run of ticks plays steps evenly with no gaps or repeats", () => {
  let s = { nextTime: 0.1, step: 0 };
  const played = [];
  for (let now = 0; now < 10; now += 0.025) {
    const r = stepsDue({ ...s, now, period: stepPeriod(120), steps: 6 });
    played.push(...r.due);
    s = r;
  }
  for (let i = 1; i < played.length; i++) {
    assert.ok(Math.abs(played[i].time - played[i - 1].time - 0.5) < 1e-9);
    assert.equal(played[i].step, (played[i - 1].step + 1) % 6);
  }
  assert.equal(played.length, 20);
});

test("tapCell picks one row per step and a second tap clears it", () => {
  let c = emptyCols(4);
  c = tapCell(c, 1, 3);
  assert.deepEqual(c, [null, 3, null, null]);
  c = tapCell(c, 1, 2);
  assert.deepEqual(c, [null, 2, null, null]);
  c = tapCell(c, 1, 2);
  assert.deepEqual(c, [null, null, null, null]);
});

test("lines breaks long cycles at vibhag edges, at most 8 a line", () => {
  assert.deepEqual(lines(8, [4, 4]), [[0, 1, 2, 3, 4, 5, 6, 7]]);
  assert.deepEqual(lines(16, [4, 4, 4, 4]).map((l) => l.length), [8, 8]);
  assert.deepEqual(lines(10, [2, 3, 2, 3]).map((l) => l.length), [5, 5]);
  assert.deepEqual(lines(7, [3, 2, 2]).map((l) => l.length), [7]);
  for (const l of lines(20, [10, 10])) assert.ok(l.length <= 8);
});

test("thekas map onto the grid exactly, one stroke per matra", () => {
  assert.ok(GRID_TAALS.includes("teentaal") && GRID_TAALS.includes("keherwa") && GRID_TAALS.includes("dadra"));
  assert.ok(!GRID_TAALS.includes("ektaal")); // has TiRaKiTa (four strokes in a matra)
  for (const id of GRID_TAALS) {
    const cols = thekaCols(id);
    assert.equal(cols.length, TAALS[id].matras);
    assert.ok(cols.every((r) => r != null && r >= 0 && r < GRID_STROKES.length), id);
    assert.equal(changesFromTheka(id, cols), 0);
  }
  // Teentaal: Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
  const label = (r) => GRID_STROKES[r].label;
  assert.equal(thekaCols("teentaal").map(label).join(" "), "Dha Dhin Dhin Dha Dha Dhin Dhin Dha Dha Tin Tin Na Na Dhin Dhin Dha");
  assert.equal(changesFromTheka("keherwa", tapCell(thekaCols("keherwa"), 0, 5)), 1);
});

test("pentatonic raags for the melody maker have their five stated swaras", () => {
  const byId = Object.fromEntries(PENTA_RAAGS.map((r) => [r.id, r.semis]));
  assert.deepEqual(byId.bhoopali, [0, 2, 4, 7, 9]);
  assert.deepEqual(byId.durga, [0, 2, 5, 7, 9]);
  assert.deepEqual(byId.malkauns, [0, 3, 5, 8, 10]);
  assert.deepEqual(byId.hamsadhwani, [0, 2, 4, 7, 11]);
  assert.equal(byId["brindavani-sarang"], undefined); // both Ni forms: six swaras
  assert.equal(PENTA_RAAGS.find((r) => r.id === "malkauns").first, "m"); // no Pa: tanpura to Ma
  assert.equal(PENTA_RAAGS.find((r) => r.id === "bhoopali").first, "P");
});

test("random melodies stay in range, move mostly by step and end on Sa", () => {
  const rng = makeRng(7);
  for (let k = 0; k < 2000; k++) {
    const cols = randomMelody(rng, 8, 6);
    assert.equal(cols.length, 8);
    assert.ok([0, 5].includes(cols[7]), `ends on ${cols[7]}`);
    assert.ok(cols[6] === 1 || cols[6] === 4);
    assert.notEqual(cols[0], null);
    const notes = cols.filter((c) => c != null);
    assert.ok(notes.every((r) => r >= 0 && r <= 5));
    for (let i = 1; i < notes.length; i++) assert.ok(Math.abs(notes[i] - notes[i - 1]) <= 2, cols.join(","));
  }
});

test("melody rows and MIDI follow the raag and Sa", () => {
  assert.deepEqual(melodyRows([0, 2, 4, 7, 9]), [0, 2, 4, 7, 9, 12]);
  assert.deepEqual(melodyMidis([0, null, 5, 3], [0, 2, 4, 7, 9], 62), [62, null, 74, 69]);
});

import { scaleRun, kalimbaOrder, glidePitch } from "../src/modules/play/scales.js";

test("scaleRun climbs the scale across octaves", () => {
  assert.deepEqual(scaleRun([0, 2, 4, 5, 7, 9, 11], 9), [0, 2, 4, 5, 7, 9, 11, 12, 14]);
  assert.deepEqual(scaleRun([7, 0, 2, 4, 9], 6), [0, 2, 4, 7, 9, 12]);
});

test("kalimba: lowest tine in the middle, rising outwards alternately", () => {
  assert.deepEqual(kalimbaOrder(5), [4, 2, 0, 1, 3]); // 2nd note right of centre, 3rd left (17-key layout)
  const o = kalimbaOrder(11);
  assert.equal(o[5], 0);
  assert.deepEqual([...o].sort((a, b) => a - b), [...Array(11).keys()]);
  // pitch rises towards both edges
  for (let i = 5; i < 10; i++) assert.ok(o[i + 1] > o[i]);
  for (let i = 5; i > 0; i--) assert.ok(o[i - 1] > o[i]);
});

test("glide pad maps the finger across the scale, snapping or gliding", () => {
  const notes = [0, 2, 4, 7, 9, 12];
  assert.equal(glidePitch(0, notes), 0);
  assert.equal(glidePitch(1, notes), 12);
  assert.equal(glidePitch(0.5, notes), 7); // position 2.5 rounds to index 3
  assert.equal(glidePitch(0.5, notes, false), 5.5);
  assert.equal(glidePitch(-1, notes), 0);
  assert.equal(glidePitch(0.1, notes, false), 1);
});
