import { test } from "node:test";
import assert from "node:assert/strict";
import * as G from "../src/modules/illusion/geometry.js";
import { ILLUSIONS, illusionById, verdict } from "../src/modules/illusion/list.js";
import { makeIllusion } from "../src/modules/illusion/make.js";
import { makeRng } from "../src/lib/rng.js";
import { meetItems } from "../src/lib/deck.js";
import { creditsFor } from "../src/modules/credits.js";

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ${b}`);
const len = ([x1, y1, x2, y2]) => Math.hypot(x2 - x1, y2 - y1);
const angle = ([x1, y1, x2, y2]) => ((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 360) % 180;

test("every illusion has its question, an answer, a tool, a reason and a link", () => {
  assert.ok(ILLUSIONS.length >= 10 && ILLUSIONS.length <= 15);
  assert.equal(new Set(ILLUSIONS.map((x) => x.id)).size, ILLUSIONS.length);
  for (const x of ILLUSIONS) {
    assert.ok(x.ask && x.tool && x.look.length === 4, x.id);
    assert.ok(x.set ? x.set.starts.length === 2 : x.options.length > 1 && x.truth < x.options.length && x.found, x.id);
    assert.ok(x.why.length > 60 && x.why.length < 225, `${x.id}: ${x.why.length}`);
    assert.equal((x.why.match(/[.](\s|$)/g) || []).length, 2, `${x.id}: two sentences`);
    assert.match(x.url, /^https:\/\/en\.wikipedia\.org\/wiki\/[^ ]+$/);
    assert.ok(creditsFor({ kind: "illusion", data: { item: { id: x.id } } }).some((c) => /Claude/.test(c.text) && c.href === x.url));
  }
});

test("text can be read on every ground (AA)", () => {
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const x of ILLUSIONS) {
    const [a, b] = [lum(x.look[0]), lum(x.look[1])];
    assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, x.id);
    assert.ok(a < 0.13, `${x.id}: the bar at the top needs a dark ground`);
  }
});

test("what the eye set is judged by the truth", () => {
  for (const x of ILLUSIONS.filter((y) => y.set)) {
    assert.match(verdict(x.set, x.set.truth), /Right/);
    assert.ok(x.set.starts.every((s) => s >= x.set.min && s <= x.set.max && Math.abs(x.set.off(s)) > 0.15), x.id);
    assert.ok(x.set.truth > x.set.min && x.set.truth < x.set.max);
    assert.notEqual(verdict(x.set, x.set.starts[0]), verdict(x.set, x.set.starts[1]));
  }
  assert.equal(verdict(illusionById("muller-lyer").set, G.FIN.upper * 1.1), "You made it 10% too long.");
  assert.equal(verdict(illusionById("poggendorff").set, -30), "Too low, by 30% of the strip's width.");
});

test("what is called equal, straight, parallel or the same grey, is", () => {
  // Shepard's table tops: every side and both diagonals agree after the turn
  const [a, b] = [G.tableTop(G.TABLE.left), G.tableTop(G.TABLE.right, G.TABLE.turn)];
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) near(len([...a[i], ...a[j]]), len([...b[i], ...b[j]]));
  // checker shadow: a dark square in the light, a light one in the shadow
  assert.ok(!G.isLight(G.CHECK.A) && G.isLight(G.CHECK.B));
  assert.equal(G.greyOf(G.CHECK.A, false), G.greyOf(G.CHECK.B, true));
  assert.notEqual(G.greyOf(G.CHECK.A, false), G.greyOf(G.CHECK.B, false));
  // Zöllner: the long lines are parallel whatever the short ones do; straight across at the middle
  for (const lean of [28, 90, 152]) for (const l of G.zollner(lean).long) near(angle(l), angle(G.zollner(28).long[0]), 1e-4);
  near(Math.abs(angle(G.zollner(90).short[0]) - angle(G.zollner(90).long[0])), 90, 1e-4);
  // White: slid together, the pieces of both sides fill the same column without a gap
  const bars = G.whiteBars(1);
  assert.equal(new Set(bars.map((x) => x.x)).size, 1);
  assert.deepEqual(bars.map((x) => x.row).sort(), [2, 3, 4, 5, 6, 7]);
  // Hering: folded, no ray leaves the level line
  assert.ok(G.heringRays(1).every((r) => Math.abs(r[1] - r[3]) < 1e-6));
  // Poggendorff: with nothing added both ends lie on one line
  near((G.pogY(300) - G.pogY(250)) / 50, (G.pogY(150) - G.pogY(100)) / 50);
  // Fraser: the strokes stand on circles; untwisted they lie along them
  const s = G.fraser(0)[0];
  const mid = [(s.line[0] + s.line[2]) / 2 - 200, (s.line[1] + s.line[3]) / 2 - 190];
  near(Math.hypot(...mid), G.FRASER.rings[0]);
  near(mid[0] * (s.line[2] - s.line[0]) + mid[1] * (s.line[3] - s.line[1]), 0);
  assert.equal(new Set(G.fraser(19).map((x) => Math.round(Math.hypot((x.line[0] + x.line[2]) / 2 - 200, (x.line[1] + x.line[3]) / 2 - 190)))).size, G.FRASER.rings.length);
  // Ponzo: both bars are one width by definition; the rails narrow upwards
  assert.ok(G.railHalf(G.RAIL.upper) < G.RAIL.bar / 2 && G.railHalf(G.RAIL.lower) > G.RAIL.bar / 2);
});

test("café wall: shifted tiles stay on the wall, in line they form columns", () => {
  for (const s of [0.5, 0.2, 0, -0.5]) for (const t of G.cafeTiles(s)) assert.ok(t.x >= G.CAFE.left && t.x + t.w <= G.CAFE.right + 0.01 && t.w > 0);
  assert.equal(new Set(G.cafeTiles(0).map((t) => t.x)).size, 4);
});

test("Müller-Lyer: the fins point out, stand across, point in", () => {
  const x = (turn) => G.fins(0, 0, true, 1, turn)[0][0];
  assert.ok(x(0) > 20 && Math.abs(x(0.5)) < 1e-6 && x(1) < -20);
  assert.ok(G.fins(0, 0, false, 1, 0)[0][0] < -20);
});

test("all come before any comes again", () => {
  let state = { met: {} };
  const rng = makeRng(4);
  const seen = [];
  for (let i = 0; i < ILLUSIONS.length; i++) {
    const d = makeIllusion(rng, { met: state.met, recent: new Set() });
    seen.push(d.item.id);
    assert.equal(d.start == null, !illusionById(d.item.id).set);
    state = meetItems(state, { data: d });
  }
  assert.equal(new Set(seen).size, ILLUSIONS.length);
  assert.equal(makeIllusion(rng, {}, "ponzo").item.id, "ponzo");
});
