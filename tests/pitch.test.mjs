import test from "node:test";
import assert from "node:assert/strict";
import { detectPitch, centsAboveSa, centsOff } from "../src/lib/pitch.js";
import { makeRng } from "../src/lib/rng.js";
import { midiToHz, saMidi } from "../src/lib/music.js";

const N = 2048;
/** A note as an instrument makes it: `parts` are the strengths of its overtones. */
function tone(hz, rate, parts = [1], noise = 0, rng = makeRng(1)) {
  const b = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let x = 0;
    parts.forEach((a, k) => { x += a * Math.sin((2 * Math.PI * hz * (k + 1) * i) / rate + k); });
    b[i] = 0.2 * x + noise * (rng() * 2 - 1);
  }
  return b;
}
const cents = (a, b) => 1200 * Math.log2(a / b);

test("a bowed string, a voice and a pure tone are heard within 5 cents, never an octave off", () => {
  const VIOLIN = [1, 0.8, 0.6, 0.5, 0.35, 0.3, 0.2], VOICE = [0.4, 1, 0.7, 0.2, 0.3]; // the voice's second partial is the loudest
  for (const rate of [44100, 48000]) {
    for (let midi = 48; midi <= 88; midi++) {
      for (const parts of [[1], VIOLIN, VOICE]) {
        const hz = midiToHz(midi + 0.13);
        const got = detectPitch(tone(hz, rate, parts), rate);
        assert.ok(got, `${midi} at ${rate}: nothing heard`);
        assert.ok(Math.abs(cents(got.hz, hz)) < 5, `${midi} at ${rate}: ${cents(got.hz, hz).toFixed(1)} cents off`);
        assert.ok(got.clear > 0.7, `${midi}: clear ${got.clear}`);
      }
    }
  }
});

test("some noise is put up with; silence and noise alone are no note", () => {
  const got = detectPitch(tone(440, 48000, [1, 0.5, 0.3], 0.04), 48000);
  assert.ok(Math.abs(cents(got.hz, 440)) < 8);
  assert.equal(detectPitch(new Float32Array(N), 48000), null);
  assert.equal(detectPitch(tone(440, 48000, [0.01]), 48000), null);
  const noise = detectPitch(tone(440, 48000, [0], 0.3), 48000);
  assert.ok(!noise || noise.clear < 0.7);
});

test("how far from a swara, in any octave", () => {
  const sa = midiToHz(saMidi("D"));
  assert.ok(Math.abs(centsAboveSa(sa * 2, sa)) < 1e-6);
  assert.ok(Math.abs(centsOff(sa * 2 ** (7 / 12), sa, 7)) < 1e-6);
  assert.ok(Math.abs(centsOff((sa / 2) * 2 ** (7.2 / 12), sa, 7) - 20) < 1e-6);
  assert.ok(Math.abs(centsOff(sa * 2 ** (6.7 / 12), sa, 7) + 30) < 1e-6);
  // just below Sa is a little low, and not eleven semitones high
  assert.ok(Math.abs(centsOff(sa * 2 ** (-0.1 / 12), sa, 0) + 10) < 1e-6);
});
