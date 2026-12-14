import { test } from "node:test";
import assert from "node:assert/strict";
import { playFromStart, barLength, fmt, CLIP } from "../src/modules/listen/player.js";

test("▶ after the one-minute taste ended starts from 0:00 (the 'plays a split second then stops' bug)", () => {
  assert.equal(playFromStart({ clipDone: true, full: false, ended: false, currentTime: 60.2, len: CLIP }), true);
});
test("▶ after the whole piece ended starts again; a pause in the middle resumes", () => {
  assert.equal(playFromStart({ clipDone: false, full: true, ended: true, currentTime: 200, len: 200 }), true);
  assert.equal(playFromStart({ clipDone: false, full: true, ended: false, currentTime: 42, len: 200 }), false);
  assert.equal(playFromStart({ clipDone: false, full: false, ended: false, currentTime: 20, len: CLIP }), false);
});
test("Keep listening after the taste carries on from where it stopped", () => {
  assert.equal(playFromStart({ clipDone: true, full: true, ended: false, currentTime: 60.2, len: 200 }), false);
});
test("bar length and times", () => {
  assert.equal(barLength(false, 245), 60);
  assert.equal(barLength(false, 40), 40);
  assert.equal(barLength(true, 245), 245);
  assert.equal(fmt(65.9), "1:05");
  assert.equal(fmt(NaN), "–:––");
});
