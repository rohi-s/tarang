import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, newGame } from "../src/modules/game/make.js";
import { bridgeTap, bridgeClash, bridgeSolve, bridgesAt } from "../src/modules/game/bridges.js";

const g = GAMES.bridges;
const boards = [1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: 80 }, (_, s) => newGame("bridges", l, s * 104729 + l * 31)));

/** All ways to build (at most two): neighbours, crossings and all, worked out from the places of the leaves, only for this test. */
function answers({ leaves }) {
  const ways = [];
  leaves.forEach(([x, y], a) => leaves.forEach(([u, v], b) => {
    if (!((y === v && u > x) || (x === u && v > y))) return;
    if (leaves.some(([p, q]) => (y === v ? q === y && p > x && p < u : p === x && q > y && q < v))) return;
    ways.push({ a, b, flat: y === v, x, y, u, v });
  }));
  const cross = (e, f) => { const [p, q] = e.flat ? [e, f] : [f, e]; return e.flat !== f.flat && p.x < q.x && q.x < p.u && q.y < p.y && p.y < q.v; };
  const left = leaves.map(([, , n]) => n);
  const open = leaves.map((_, k) => ways.filter((e) => e.a === k || e.b === k).length);
  const on = Array(ways.length).fill(0);
  const found = [];
  const whole = () => {
    const seen = new Set([0]);
    for (const k of seen) ways.forEach((e, i) => { if (on[i]) { if (e.a === k) seen.add(e.b); if (e.b === k) seen.add(e.a); } });
    return seen.size === leaves.length;
  };
  const go = (i) => {
    if (found.length > 1) return;
    if (i === ways.length) { if (left.every((x) => !x) && whole()) found.push(Object.fromEntries(ways.map((e, k) => [`${e.a}-${e.b}`, on[k]]))); return; }
    const { a, b } = ways[i];
    open[a]--; open[b]--;
    for (const v of [0, 1, 2]) {
      if (v > left[a] || v > left[b] || left[a] - v > open[a] * 2 || left[b] - v > open[b] * 2) continue;
      if (v && ways.some((f, k) => k < i && on[k] && cross(ways[i], f))) break;
      on[i] = v; left[a] -= v; left[b] -= v;
      go(i + 1);
      on[i] = 0; left[a] += v; left[b] += v;
    }
    open[a]++; open[b]++;
  };
  go(0);
  return found;
}

test("bridges: exactly one answer, on 400 boards", () => {
  for (const { id, board } of boards) {
    const all = answers(board);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], Object.fromEntries(board.ways.map(([a, b], e) => [`${a}-${b}`, board.solution[e]])), id);
  }
});

test("bridges: leaves keep their distance, and the pond is used up to its edges", () => {
  for (const { id, board: { w, h, leaves } } of boards) {
    assert.ok(w <= 8 && h <= 10);
    assert.ok(leaves.every(([x, y, n]) => x >= 0 && y >= 0 && x < w && y < h && n >= 1 && n <= 8), id);
    for (const [k, [x, y]] of leaves.entries()) assert.ok(leaves.every(([u, v], j) => j === k || Math.abs(u - x) + Math.abs(v - y) > 1), `${id}: side by side`);
    assert.ok(leaves.some(([x]) => x === 0) && leaves.some(([x]) => x === w - 1) && leaves.some(([, y]) => y === 0) && leaves.some(([, y]) => y === h - 1), id);
  }
});

test("bridges: steps alone lead to the end, each with its reason", () => {
  for (const { id, board } of boards) {
    let cells = g.start(board);
    let k = 0;
    while (!g.done(board, cells)) {
      const h = g.hint(board, cells);
      assert.ok(h, `${id}: no step`);
      assert.ok(h.why.length < 130 && /[.]$/.test(h.why) && !/undefined|null|NaN/.test(h.why), h.why);
      assert.notDeepEqual(h.cells, cells, id);
      h.cells.forEach((x, e) => assert.ok(x < 0 ? !board.solution[e] : x <= board.solution[e], `${id}: ${h.why}`));
      assert.ok(!g.clash(board, h.cells), `${id}: ${g.clash(board, h.cells)?.why}`);
      cells = h.cells;
      assert.ok(++k < 70, id);
    }
    assert.equal(g.progress(board, cells), 1);
    assert.deepEqual(bridgesAt(board, cells), board.leaves.map(([, , n]) => n));
  }
});

test("bridges: harder levels have more leaves and more to think about", () => {
  const hard = [1, 2, 3, 4, 5].map((l) => boards.filter((b) => b.level === l).reduce((a, b) => { const { count } = bridgeSolve(b.board); return a + count[2] + 2 * count[3] + 2 * count[4]; }, 0) / 80);
  assert.ok(hard.every((x, i) => !i || x > hard[i - 1] + 1), hard.map((x) => x.toFixed(1)).join(" "));
});

test("bridges: from any muddle, steps lead to the answer", () => {
  const rng = makeRng(6);
  for (const { id, board } of boards.filter((_, i) => i % 2 === 0)) {
    let cells = g.start(board);
    for (let i = 0; i < 25; i++) cells = bridgeTap(board, cells, Math.floor(rng() * cells.length)).cells;
    cells = cells.map((x) => (!x && rng() < 0.2 ? -1 : x));
    let k = 0;
    while (!g.done(board, cells)) { const h = g.hint(board, cells); assert.ok(h && h.why, id); cells = h.cells; assert.ok(++k < 120, id); }
  }
});

test("bridges: a tap builds one, two, none; nothing crosses; what is wrong is named", () => {
  //  1 . 2 .      a: 0 (0,0) 1    b: 1 (2,0) 2
  //  . 2 . 1      c: 2 (1,1) 2    d: 3 (3,1) 1
  //  . . 1 .      e: 4 (2,2) 1
  const p = { w: 4, h: 3, leaves: [[0, 0, 1], [2, 0, 2], [1, 1, 2], [3, 1, 1], [2, 2, 1]], ways: [[0, 1], [1, 4], [2, 3]], solution: [1, 1, 0] };
  let c = g.start(p);
  c = bridgeTap(p, c, 1).cells;
  assert.deepEqual(c, [0, 1, 0]);
  assert.match(bridgeTap(p, c, 2).no, /never cross/);
  assert.deepEqual(bridgeTap(p, c, 1).cells, [0, 0, 0], "a 1 takes one bridge only");
  const q = { w: 5, h: 1, leaves: [[0, 0, 2], [2, 0, 2], [4, 0, 2]], ways: [[0, 1], [1, 2]], solution: [1, 1] };
  c = bridgeTap(q, bridgeTap(q, g.start(q), 0).cells, 0).cells;
  assert.deepEqual(c, [2, 0]);
  assert.match(bridgeClash(q, c).why, /cut off/);
  assert.match(bridgeClash(q, [2, 1]).why, /Three bridges end on this 2/);
  assert.deepEqual(bridgeTap(q, c, 0).cells, [0, 0]);
});

test("bridges: making a board is quick, and the same seed gives the same one", () => {
  assert.deepEqual(newGame("bridges", 5, 99), newGame("bridges", 5, 99));
  const times = Array.from({ length: 40 }, (_, s) => { const a = performance.now(); newGame("bridges", 5, s * 7 + 1); return performance.now() - a; }).sort((a, b) => a - b);
  assert.ok(times[20] < 120, `${times[20].toFixed(1)} ms`);
});
