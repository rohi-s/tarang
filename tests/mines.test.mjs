import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, newGame } from "../src/modules/game/make.js";
import { OPEN, MARK, fieldOf, near, mineSolve, minesTap, minesHit, minesLeft, mineClash } from "../src/modules/game/mines.js";
import { contour, loopsPath } from "../src/modules/game/contour.js";

const g = GAMES.mines;
const boards = [1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: 100 }, (_, s) => newGame("mines", l, s * 104729 + l * 31)));

/**
 * Could square `at` be `value` (1 a mine, 0 safe), by what can be seen? A plain search written only for this test: it sees the open
 * numbers, the squares known so far and how many mines there are, and tries every way to lay the mines.
 */
function possible(p, cells, known, at, value) {
  const all = near(p.w, p.h);
  const { num } = fieldOf(p);
  const v = cells.map((x, i) => (x === OPEN ? 0 : known[i] ? 1 : -1));
  const seen = cells.flatMap((x, i) => (x === OPEN && !known[i] && all[i].some((j) => v[j] < 0) ? [i] : []));
  const edge = [...new Set(seen.flatMap((i) => all[i].filter((j) => v[j] < 0)))];
  const inner = v.filter((x) => x < 0).length - edge.length;
  const fits = (list) => list.every((i) => {
    let [mines, open] = [0, 0];
    for (const j of all[i]) if (v[j] === 1) mines++; else if (v[j] < 0) open++;
    return mines <= num[i] && mines + open >= num[i];
  });
  const go = (k) => {
    if (k === edge.length) {
      const rest = p.mines.length - v.filter((x) => x === 1).length;
      const free = inner - (v[at] >= 0 && !edge.includes(at) ? 1 : 0);
      return rest >= 0 && rest <= free;
    }
    const i = edge[k];
    if (v[i] >= 0) return go(k + 1);
    for (const x of [0, 1]) {
      v[i] = x;
      if (fits(all[i].filter((j) => seen.includes(j))) && go(k + 1)) return true;
      v[i] = -1;
    }
    return false;
  };
  v[at] = value;
  return fits(seen) && go(0);
}

test("mines: nobody has to guess: every step is the only possibility, on 500 boards", () => {
  boards.forEach(({ id, board, level }, n) => {
    let cells = g.start(board);
    const { mine } = fieldOf(board);
    let k = 0;
    while (!g.done(board, cells)) {
      const known = cells.map((x) => x === MARK);
      const h = g.hint(board, cells);
      assert.ok(h, `${id}: no step`);
      assert.ok(h.why.length < 130 && /[.]$/.test(h.why) && !/undefined|null|NaN/.test(h.why), h.why);
      const marked = h.cells.flatMap((x, i) => (x === MARK && cells[i] !== MARK ? [i] : []));
      const opened = h.cells.flatMap((x, i) => (x === OPEN && cells[i] !== OPEN ? [i] : []));
      assert.ok(marked.length + opened.length, `${id}: a step that changes nothing`);
      assert.ok(marked.every((i) => mine[i]) && opened.every((i) => !mine[i]), `${id}: ${h.why}`);
      assert.ok(!g.clash(board, h.cells), id);
      // the last levels lean on the count and on two numbers at once: check all of those, and a third of the easy boards
      if (level > 2 || n % 3 === 0) {
        for (const i of marked) assert.ok(!possible(board, cells, known, i, 0), `${id}: ${i} could be safe. ${h.why}`);
        if (opened.length) assert.ok(!possible(board, cells, known, h.at, 1), `${id}: ${h.at} could be a mine. ${h.why}`);
      }
      cells = h.cells;
      assert.ok(++k < 80, id);
    }
    assert.equal(minesHit(board, cells).length, 0);
    assert.equal(g.progress(board, cells), 1);
  });
});

test("mines: the numbers count, the start is open, and harder boards need more than one number at a time", () => {
  const hard = [0, 0, 0, 0, 0, 0];
  let counted = 0;
  for (const { board: p, level } of boards) {
    const { mine, num } = fieldOf(p);
    assert.equal(new Set(p.mines).size, p.mines.length);
    assert.equal(num[p.first], 0);
    assert.ok(!mine[p.first]);
    p.mines.forEach((i) => assert.ok(near(p.w, p.h)[i].every((j) => num[j] > 0)));
    assert.equal(g.progress(p, g.start(p)), 0);
    const { count } = mineSolve(p);
    hard[level] += count[2] + 3 * count[3] + 3 * count[4];
    if (count[4]) counted++;
    if (level === 1) assert.ok(mineSolve(p, 1).done);
  }
  assert.ok(hard[1] === 0 && hard[2] > 200 && hard[3] > hard[2] && hard[4] > hard[3] && hard[5] > hard[4], hard.join(" "));
  assert.ok(counted > 40, `the mines that are left matter on ${counted} boards`);
});

test("mines: what a finger does", () => {
  const p = { w: 5, h: 5, mines: [0, 24], first: 12 };
  let cells = g.start(p);
  assert.ok(g.done(p, cells), "everything opens at once here");
  cells = Array(25).fill(0);
  cells = minesTap(p, cells, 6).cells;
  assert.equal(cells.filter((x) => x === OPEN).length, 1, "a number opens alone");
  assert.match(minesTap(p, cells, 6).no, /marked/);
  cells = minesTap(p, cells, 0, true).cells;
  assert.equal(cells[0], MARK);
  assert.equal(minesLeft(p, cells), 1);
  assert.equal(minesTap(p, cells, 0).cells, cells, "a mark protects its square");
  const rest = minesTap(p, cells, 6);
  assert.deepEqual([rest.hit, rest.cells[1], rest.cells[12]], [[], OPEN, OPEN], "a number with its mark opens the rest");
  assert.equal(minesTap(p, cells, 0, true).cells[0], 0);
  // a wrong mark, and the mine beside it goes off; the board can still be finished
  const wrong = minesTap(p, minesTap(p, Array(25).fill(0), 6).cells, 1, true).cells;
  const hit = minesTap(p, wrong, 6);
  assert.deepEqual(hit.hit, [0]);
  assert.equal(hit.cells[1], OPEN, "clear water takes a wrong mark along");
  assert.match(mineClash(p, minesTap(p, wrong, 0, true).cells).why, /one mark too many/);
  let k = 0;
  for (cells = hit.cells; !g.done(p, cells) && k < 20; k++) cells = g.hint(p, cells).cells;
  assert.ok(k < 20 && g.progress(p, cells) === 1);
});

test("mines: from any muddle, steps lead to the end", () => {
  const rng = makeRng(5);
  for (const { id, board } of boards.filter((_, i) => i % 5 === 0)) {
    let cells = g.start(board);
    for (let i = 0; i < cells.length; i++) if (cells[i] !== OPEN && rng() < 0.25) cells = minesTap(board, cells, i, rng() < 0.7).cells;
    let k = 0;
    while (!g.done(board, cells)) { const h = g.hint(board, cells); assert.ok(h, id); cells = h.cells; assert.ok(++k < 120, id); }
  }
});

test("mines: making a board is quick, and the same seed gives the same one", () => {
  assert.deepEqual(newGame("mines", 5, 99), newGame("mines", 5, 99));
  const times = Array.from({ length: 40 }, (_, s) => { const a = performance.now(); newGame("mines", 5, s * 7 + 1); return performance.now() - a; }).sort((a, b) => a - b);
  assert.ok(times[20] < 60, `${times[20].toFixed(1)} ms`);
});

test("depth lines are closed and go around what is high", () => {
  const f = (x, y) => Math.exp(-((x - 50) ** 2 + (y - 50) ** 2) / 900) + Math.exp(-((x - 150) ** 2 + (y - 50) ** 2) / 900);
  const two = contour(f, 0.5, [0, 0, 200, 100], 5);
  assert.equal(two.length, 2);
  for (const l of two) for (const [x, y] of l) assert.ok(Math.abs(f(x, y) - 0.5) < 0.05);
  assert.equal(contour(f, 0.1, [0, 0, 200, 100], 5).length, 1, "lower down they join");
  assert.equal(contour((x) => (x > 100 ? 1 : 0), 0.5, [0, 0, 200, 100], 10).length, 1, "the edge closes what runs out of the picture");
  assert.match(loopsPath(two), /^M.*Z$/);
});
