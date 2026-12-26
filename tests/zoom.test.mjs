import { test } from "node:test";
import assert from "node:assert/strict";
import { home, clamp, scaled, maxScale, stepIn, pinch, fileFor } from "../src/lib/zoom.js";

const W = 400, H = 800;

test("home: the whole picture, as large as fits, in the middle", () => {
  assert.deepEqual(home(W, H, 2), { x: 0, y: 300, w: 400, h: 200 });
  assert.deepEqual(home(W, H, 0.25), { x: 100, y: 0, w: 200, h: 800 });
});

test("clamp: a large picture always covers the room, a small side is centred", () => {
  assert.deepEqual(clamp({ x: 50, y: -2000, w: 800, h: 1000 }, W, H), { x: 0, y: -200, w: 800, h: 1000 });
  assert.deepEqual(clamp({ x: -500, y: 0, w: 800, h: 400 }, W, H), { x: -400, y: 200, w: 800, h: 400 });
});

test("scaled: the point under the finger stays where it is", () => {
  const r = scaled({ x: 0, y: 300, w: 400, h: 200 }, 3, 100, 350);
  assert.deepEqual(r, { x: -200, y: 200, w: 1200, h: 600 });
});

test("maxScale: about one pixel of the file to one of the page, within reason", () => {
  assert.equal(maxScale({ w: 400 }, 960), 4);
  assert.equal(maxScale({ w: 400 }, 3840), 9.6);
  assert.equal(maxScale({ w: 100 }, 3840), 10);
});

test("stepIn: a wide picture fills the height; whatever is tapped stays in sight", () => {
  const whole = home(W, H, 1.6);
  const r = stepIn(whole, W, H, 390, 400, 2, 9);
  assert.ok(r.h >= H - 1 && r.x <= 0 && r.x + r.w >= W, JSON.stringify(r));
  for (const [x, y] of [[0, 0], [399, 799], [200, 400]]) {
    const q = stepIn(home(W, H, 0.7), W, H, x, y, 3.4, 9);
    assert.ok(q.x <= 0.01 && q.y <= 0.01 && q.x + q.w >= W - 0.01 && q.y + q.h >= H - 0.01, `tap at ${x},${y}: ${JSON.stringify(q)}`);
  }
});

test("pinch: fingers twice as far apart, a picture twice as large, and it moves along", () => {
  const whole = home(W, H, 1);
  const r = pinch(whole, whole, 8, { x: 150, y: 400 }, { x: 250, y: 400 }, { x: 110, y: 420 }, { x: 310, y: 420 });
  assert.equal(r.w, 800);
  assert.equal(r.x, 210 - 400);
  assert.ok(pinch(whole, whole, 8, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0 }, { x: 900, y: 0 }).w <= 400 * 8 * 1.15 + 1);
  assert.ok(pinch(whole, whole, 8, { x: 0, y: 0 }, { x: 300, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 0 }).w >= 400 * 0.6 - 1);
});

test("fileFor: nothing until somebody goes in, the largest only right up close", () => {
  const first = { i: 0, px: 1920 };
  assert.equal(fileFor(1, 412, 2.6, null), -1);
  assert.equal(fileFor(2.8, 1156, 2.6, null), 0);
  assert.equal(fileFor(2.8, 1156, 2.6, first), 0); // a tap: the first is enough
  assert.equal(fileFor(4.6, 1900, 2.6, first), 1);
  assert.equal(fileFor(4.6, 1900, 1, first), 1); // also on a coarse screen, or one couldn't go on
  assert.equal(fileFor(9, 3800, 2.6, { i: 1, px: 3840 }), 2); // there is none: nothing is asked for
});
