// A tap is a tap although the finger slips, the feed follows only a swipe, and a tap belongs to what the finger was put down on.
import test from "node:test";
import assert from "node:assert/strict";
import { follows, isTap, steady, SLIP, START, LONG } from "../src/lib/touch.js";

test("the feed follows a finger that clearly goes up or down, later on something that is tapped", () => {
  for (const s of [1, -1]) {
    assert.equal(follows(s * START, false), false);
    assert.equal(follows(s * (START + 1), false), true);
    assert.equal(follows(s * (START + 1), true), false);
    assert.equal(follows(s * SLIP, true), false);
    assert.equal(follows(s * (SLIP + 1), true), true);
  }
  assert.ok(isTap(0, 50) && isTap(SLIP, 200));
  assert.ok(!isTap(SLIP + 1, 50) && !isTap(2, LONG));
});

// just enough of a page: elements that know what they are inside of
globalThis.MouseEvent ??= class extends Event { constructor(t, o) { super(t, o); Object.assign(this, { detail: o.detail }); } };
globalThis.window ??= undefined;
globalThis.getComputedStyle ??= (e) => ({ touchAction: e.tag === ".gm-board" ? "none" : "auto" });
const el = (tag, inside = null) => ({ tag, inside, parentElement: inside, isConnected: true, disabled: false, got: [], closest(sel) { const want = sel.split(",").map((x) => x.trim()); for (let e = this; e; e = e.inside) if (want.includes(e.tag)) return e; return null; }, dispatchEvent(e) { this.got.push(e.type); } });
function feed() {
  const on = {}; let clock = 0;
  const box = { scrollTop: 800, clientHeight: 800, went: [], scrollTo(o) { this.went.push(o.top); }, addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; } };
  const stop = steady(box);
  const e = (target, x, y, more) => ({ target, timeStamp: clock, touches: [{ clientX: x, clientY: y }], cancelable: true, held: false, stopped: false, preventDefault() { this.held = true; }, stopPropagation() { this.stopped = true; }, ...more });
  return { on, e, stop, box, wait: (ms) => { clock += ms; } };
}

test("a finger that slips on a button moves nothing, and the button is tapped once", () => {
  const { on, e, wait } = feed(), b = el("button");
  on.touchstart(e(b, 100, 500));
  const m = e(b, 104, 480); on.touchmove(m); assert.equal(m.held, true);
  wait(90);
  const u = e(b, 104, 480, { touches: [] }); on.touchend(u);
  assert.equal(u.held, true); // the browser must not add a click of its own
  assert.deepEqual(b.got, ["click"]);
});

test("a finger that lay still is left to the browser, and so is a swipe", () => {
  const { on, e, wait } = feed(), b = el("button");
  on.touchstart(e(b, 100, 500)); wait(60);
  const u = e(b, 100, 500); on.touchend(u);
  assert.equal(u.held, false);
  on.touchstart(e(b, 100, 500));
  const m1 = e(b, 100, 480), m2 = e(b, 100, 460), m3 = e(b, 100, 495);
  on.touchmove(m1); on.touchmove(m2); on.touchmove(m3);
  assert.deepEqual([m1.held, m2.held, m3.held], [true, false, false]); // once it is a swipe it stays one
  on.touchend(e(b, 100, 495));
  assert.deepEqual(b.got, []);
});

test("sliders and links keep their fingers, two fingers are nobody's tap, and a rest is no tap", () => {
  const { on, e, wait } = feed(), input = el("input"), b = el("button");
  on.touchstart(e(input, 10, 10)); const m = e(input, 30, 12); on.touchmove(m); assert.equal(m.held, false);
  on.touchstart(e(b, 10, 10, { touches: [{ clientX: 1, clientY: 1 }, { clientX: 9, clientY: 9 }] })); const m2 = e(b, 12, 20); on.touchmove(m2); assert.equal(m2.held, false);
  on.touchstart(e(b, 10, 10)); on.touchmove(e(b, 14, 18)); wait(LONG + 1); on.touchend(e(b, 14, 18));
  b.disabled = true; on.touchstart(e(b, 10, 10)); on.touchmove(e(b, 14, 18)); wait(50); on.touchend(e(b, 14, 18));
  assert.deepEqual(b.got, []);
});

test("a button that comes up under the finger is not pressed by letting go", () => {
  const { on, e } = feed(), key = el("button"), next = el("button"), inside = el("svg", key);
  on.pointerdown({ target: inside, pointerId: 7 });
  const own = e(key, 0, 0, { detail: 1, pointerId: 7 }); on.click(own); assert.equal(own.stopped, false);
  const other = e(next, 0, 0, { detail: 1, pointerId: 7 }); on.click(other); assert.equal(other.stopped, true);
  // the keyboard, and a finger nobody saw come down
  const enter = e(next, 0, 0, { detail: 0, pointerId: -1 }); on.click(enter); assert.equal(enter.stopped, false);
  const later = e(next, 0, 0, { detail: 1, pointerId: 8 }); on.click(later); assert.equal(later.stopped, false);
});

test("a swipe that the browser did nothing with still turns the card, once, and never while a board is drawing", async () => {
  const later = () => new Promise((f) => setTimeout(f, 170));
  const swipe = ({ on, e }, target, dy, more) => { on.touchstart(e(target, 100, 500)); on.touchmove(e(target, 100, 500 + dy / 2, more)); on.touchmove(e(target, 100, 500 + dy, more)); on.touchend(e(target, 100, 500 + dy)); };
  const a = feed(), up = feed(), did = feed(), board = feed(), drawing = feed(), small = feed();
  swipe(a, el("p"), -120); swipe(up, el("p"), 120); swipe(small, el("p"), -40);
  swipe(did, el("p"), -120); did.box.scrollTop = 1100; // the browser is on its way
  swipe(board, el("path", el(".gm-board")), -120);
  swipe(drawing, el("p"), -120, { defaultPrevented: true });
  await later();
  assert.deepEqual([a, up, small, did, board, drawing].map((f) => f.box.went), [[1600], [0], [], [1600], [], []]); // did: a flick, on its way to the same place
  const slow = feed(), far = feed(); // dragged slowly it is the feed that decides, and one that is half way there needs no help
  slow.on.touchstart(slow.e(el("p"), 100, 500)); slow.on.touchmove(slow.e(el("p"), 100, 440)); slow.wait(900); slow.on.touchend(slow.e(el("p"), 100, 440)); slow.box.scrollTop = 830;
  swipe(far, el("p"), -120); far.box.scrollTop = 1300;
  await later();
  assert.deepEqual([slow.box.went, far.box.went], [[], []]);
});
