import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, newGame } from "../src/modules/game/make.js";
import { N, WAYS, slide, bowlsMove, moveBetween, noteOf, nameOf } from "../src/modules/game/bowls.js";

const g = GAMES.bowls;
const ways = Object.keys(WAYS);
const boards = [1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: 40 }, (_, s) => newGame("bowls", l, s * 104729 + l * 31)));
const water = (cells) => cells.slice(0, N * N).reduce((a, x) => a + (x ? 2 ** (x - 1) : 0), 0);

/** The rule told a second time, on one line only: push together, then join from the front, each bowl once. */
function pushed(line, top) {
  const full = line.filter(Boolean);
  const to = [];
  while (full.length) {
    const x = full.shift();
    if (full[0] === x && x < top) { full.shift(); to.push(x + 1); } else to.push(x);
  }
  return [...to, ...Array(N - to.length).fill(0)];
}
const lineOf = (way, k) => Array.from({ length: N }, (_, j) => { const i = way === "right" || way === "down" ? N - 1 - j : j; return way === "left" || way === "right" ? k * N + i : i * N + k; });

test("bowls: the same seed is the same board, and the notes climb from Sa to the high Sa", () => {
  for (const [k, { board }] of boards.entries()) {
    assert.deepEqual(board, newGame("bowls", Math.floor(k / 40) + 1, (k % 40) * 104729 + (Math.floor(k / 40) + 1) * 31).board);
    assert.equal(board.steps[0], 0);
    assert.equal(board.steps.at(-1), 12);
    assert.ok(board.steps.every((s, i) => !i || s > board.steps[i - 1]), `${board.raag}: ${board.steps}`);
    assert.equal(noteOf(board, board.steps.length), "S'");
    assert.ok(board.steps.every((_, i) => nameOf(board, i + 1)));
    assert.deepEqual(g.start(board), g.start(board));
    assert.equal(g.start(board).filter(Boolean).length, 3);
  }
});

test("bowls: sliding follows the rule, and a chain never joins twice in one move", () => {
  const p = boards[0].board;
  assert.deepEqual(slide(p, [1, 1, 2, 0, ...Array(13).fill(0)], "left").tiles.slice(0, 4), [2, 2, 0, 0]);
  assert.deepEqual(slide(p, [1, 1, 1, 1, ...Array(13).fill(0)], "right").tiles.slice(0, 4), [0, 0, 2, 2]);
  assert.equal(slide(p, [1, 2, 0, 0, ...Array(13).fill(0)], "left"), null);
  const rng = makeRng(5);
  for (let k = 0; k < 2000; k++) {
    const top = p.steps.length;
    const cells = [...Array.from({ length: N * N }, () => (rng() < 0.4 ? 0 : 1 + Math.floor(rng() * top))), 0];
    for (const way of ways) {
      const want = Array(N * N).fill(0);
      for (let l = 0; l < N; l++) { const line = lineOf(way, l); pushed(line.map((i) => cells[i]), top).forEach((x, j) => { want[line[j]] = x; }); }
      const s = slide(p, cells, way);
      if (s) assert.deepEqual(s.tiles, want); else assert.deepEqual(cells.slice(0, N * N), want);
    }
  }
});

test("bowls: any play goes on until the high Sa: never stuck, never lost", () => {
  for (const [k, { board }] of boards.entries()) {
    const rng = makeRng(k + 1);
    let cells = g.start(board);
    let n = 0;
    while (!g.done(board, cells)) {
      const can = ways.map((w) => bowlsMove(board, cells, w)).filter(Boolean);
      assert.ok(can.length, "nothing can move");
      const m = can[Math.floor(rng() * can.length)];
      if (!m.gone.length) assert.equal(water(m.cells) - water(cells), 2 ** (m.cells[m.fresh] - 1)); // joining keeps the water
      const seen = moveBetween(board, cells, m.cells);
      assert.deepEqual(seen.cells, m.cells);
      const part = g.progress(board, m.cells);
      assert.ok(part >= 0 && part <= 1 && (part === 1) === g.done(board, m.cells));
      cells = m.cells;
      assert.ok(++n < 3000, "no end");
    }
  }
});

test("bowls: steps alone reach the high Sa, each with its reason", () => {
  for (const { board } of boards) {
    let cells = g.start(board);
    for (let n = 0; !g.done(board, cells); n++) {
      assert.ok(n < 400, "steps take too long");
      const h = g.hint(board, cells);
      assert.match(h.why, /^Slide .*\.$/);
      assert.ok(h.why.length < 130 && !/undefined|NaN/.test(h.why), h.why);
      cells = h.cells;
    }
  }
});

test("bowls: going back shows no move", () => {
  const { board } = boards[3];
  const a = g.start(board);
  const b = g.hint(board, a).cells;
  assert.equal(moveBetween(board, b, a), null);
  assert.equal(moveBetween(board, null, a), null);
});
