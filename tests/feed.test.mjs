import { test } from "node:test";
import assert from "node:assert/strict";
import { kindProbabilities, pickKind, applyFloor, likeFactor, breakDue, floorFor, MOOD_WEIGHTS } from "../src/lib/feed.js";
import { makeRng } from "../src/lib/rng.js";

const KINDS = [
  { id: "learn", sound: "optional" },
  { id: "puzzle", sound: "none" },
  { id: "spark", sound: "none" },
  { id: "listen", sound: "variant" },
  { id: "play", sound: "required" },
];
const sum = (p) => Object.values(p).reduce((a, b) => a + b, 0);

test("probabilities sum to 1 and follow the mood", () => {
  const sharp = kindProbabilities({ kinds: KINDS, mood: "sharp" });
  const chill = kindProbabilities({ kinds: KINDS, mood: "chill" });
  assert.ok(Math.abs(sum(sharp) - 1) < 1e-9);
  assert.ok(sharp.learn > sharp.listen);
  assert.ok(chill.listen > chill.learn);
});

test("every kind keeps the floor, even against strong likes", () => {
  const p = kindProbabilities({ kinds: KINDS, mood: "sharp", likes: { learn: 100 }, seen: { learn: 100 } });
  for (const id of Object.keys(p)) assert.ok(p[id] >= floorFor(KINDS.length) - 1e-9, `${id} ${p[id]}`);
  assert.ok(Math.abs(sum(p) - 1) < 1e-9);
});

test("with every kind there is, moods and likes still change the feed", () => {
  // a fixed floor of 10% was more than an even share with ten or more kinds, and flattened everything
  const kinds = Object.keys(MOOD_WEIGHTS.mix).map((id) => ({ id, sound: "none" }));
  assert.ok(kinds.length >= 12);
  const of = (mood, more = {}) => kindProbabilities({ kinds, mood, ...more });
  const [sharp, chill] = [of("sharp"), of("chill")];
  assert.ok(sharp.learn > 2 * sharp.listen, `${sharp.learn} ${sharp.listen}`);
  assert.ok(chill.listen > 2 * chill.learn, `${chill.listen} ${chill.learn}`);
  const liked = of("mix", { likes: { joke: 20 }, seen: { joke: 20 } });
  assert.ok(liked.joke > 1.8 * of("mix").joke);
  for (const p of [sharp, chill, liked]) for (const [id, v] of Object.entries(p)) assert.ok(v >= 1 / (3 * kinds.length) - 1e-9, id);
});

test("likes tilt the mix", () => {
  const plain = kindProbabilities({ kinds: KINDS, mood: "mix" });
  const liked = kindProbabilities({ kinds: KINDS, mood: "mix", likes: { spark: 8 }, seen: { spark: 10 } });
  assert.ok(liked.spark > plain.spark);
  assert.equal(likeFactor(0, 0), 1);
  assert.equal(likeFactor(50, 10), 2.5);
});

test("never three of a kind in a row", () => {
  const p = kindProbabilities({ kinds: KINDS, history: ["spark", "learn", "learn"] });
  assert.equal(p.learn, undefined);
  const rng = makeRng(7);
  const hist = [];
  for (let i = 0; i < 2000; i++) {
    hist.push(pickKind(rng, { kinds: KINDS, mood: "sharp", history: hist }));
    const n = hist.length;
    if (n >= 3) assert.ok(!(hist[n - 1] === hist[n - 2] && hist[n - 2] === hist[n - 3]), `run at ${n}`);
  }
});

test("muted: kinds that need sound still turn up, about half as often", () => {
  const on = kindProbabilities({ kinds: KINDS, muted: false });
  const off = kindProbabilities({ kinds: KINDS, muted: true });
  assert.ok(off.play > 0, "play still shows (as a 'turn sound on' card)");
  assert.ok(off.play < on.play * 0.6 && off.play > on.play * 0.4, `${off.play} vs ${on.play}`);
  assert.ok(off.listen > on.listen && off.learn > on.learn);
  assert.ok(Math.abs(Object.values(off).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test("a single kind is still allowed to repeat", () => {
  const p = kindProbabilities({ kinds: [KINDS[0]], history: ["learn", "learn"] });
  assert.deepEqual(p, { learn: 1 });
});

test("applyFloor with many kinds caps the floor at an even share", () => {
  const ids = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, i === 0 ? 0.9 : 0.1 / 11]));
  const p = applyFloor(ids, 0.1);
  for (const v of Object.values(p)) assert.ok(v >= 1 / 12 - 1e-9);
  assert.ok(Math.abs(sum(p) - 1) < 1e-9);
});

test("break card at 20 minutes, then every 25", () => {
  assert.equal(breakDue(19 * 60000, 0), false);
  assert.equal(breakDue(20 * 60000, 0), true);
  assert.equal(breakDue(30 * 60000, 1), false);
  assert.equal(breakDue(45 * 60000, 1), true);
});

test("seeded picks are reproducible", () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 50; i++) assert.equal(pickKind(a, { kinds: KINDS }), pickKind(b, { kinds: KINDS }));
});
