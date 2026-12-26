import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, newGame } from "../src/modules/game/make.js";
import { cageSolve, cageClash, cagePut, marksOf, makes, labelOf } from "../src/modules/game/cages.js";

const g = GAMES.cages;
const boards = [1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: 60 }, (_, s) => newGame("cages", l, s * 104729 + l * 31)));

/** All fillings the rules allow (at most two): square by square, written only for this test. */
function answers({ n, cages }) {
  const found = [];
  const v = Array(n * n).fill(0);
  const cage = [];
  for (const c of cages) for (const i of c.cells) cage[i] = c;
  const ok = (i) => {
    const c = cage[i];
    const l = c.cells.map((j) => v[j]).filter(Boolean);
    const [sum, product] = [l.reduce((a, x) => a + x, 0), l.reduce((a, x) => a * x, 1)];
    if (c.op === "+" ? sum > c.target : c.op === "×" ? c.target % product : false) return false;
    if (l.length < c.cells.length) return true;
    if (c.op === "+") return sum === c.target;
    if (c.op === "×") return product === c.target;
    if (c.op === "−") return Math.abs(l[0] - l[1]) === c.target;
    if (c.op === "÷") return l[0] === l[1] * c.target || l[1] === l[0] * c.target;
    return l[0] === c.target;
  };
  const go = (i) => {
    if (found.length > 1) return;
    if (i === n * n) { found.push([...v]); return; }
    for (let d = 1; d <= n; d++) {
      let free = true;
      for (let k = i % n; k < i && free; k += n) free = v[k] !== d;
      for (let k = i - (i % n); k < i && free; k++) free = v[k] !== d;
      if (!free) continue;
      v[i] = d;
      if (ok(i)) go(i + 1);
      v[i] = 0;
    }
  };
  go(0);
  return found;
}

test("cages: exactly one answer, on 300 boards", () => {
  for (const { id, board } of boards) {
    const all = answers(board);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], board.solution, id);
  }
});

test("cages: every square is in one cage, in one piece, and the signs fit", () => {
  for (const { id, board: { n, cages, solution } } of boards) {
    assert.deepEqual(cages.flatMap((c) => c.cells).sort((a, b) => a - b), Array.from({ length: n * n }, (_, i) => i), id);
    for (const c of cages) {
      assert.ok(makes(c, c.cells.map((i) => solution[i])), `${id} ${labelOf(c)}`);
      if (c.op === "−" || c.op === "÷") assert.equal(c.cells.length, 2);
      assert.equal(c.op === "", c.cells.length === 1);
      const seen = new Set([c.cells[0]]);
      for (const i of seen) for (const j of c.cells) if ((Math.abs(i - j) === n || (Math.abs(i - j) === 1 && Math.floor(i / n) === Math.floor(j / n)))) seen.add(j);
      assert.equal(seen.size, c.cells.length, id);
      assert.ok(c.target < 1000, labelOf(c));
    }
  }
});

test("cages: steps alone lead to the end; a pencil mark never leaves out what is right", () => {
  for (const { id, board } of boards) {
    let cells = g.start(board);
    let k = 0;
    while (!g.done(board, cells)) {
      const h = g.hint(board, cells);
      assert.ok(h, `${id}: no step`);
      assert.ok(h.why.length < 130 && /[.]$/.test(h.why) && !/undefined|null|NaN/.test(h.why), h.why);
      assert.notDeepEqual(h.cells, cells, id);
      h.cells.forEach((x, i) => assert.ok(x > 0 ? x === board.solution[i] : !x || marksOf(x).includes(board.solution[i]), `${id}: ${h.why}`));
      assert.ok(!g.clash(board, h.cells), id);
      cells = h.cells;
      assert.ok(++k < 100, id);
    }
    assert.equal(g.progress(board, cells), 1);
  }
});

test("cages: harder levels are larger and need more than one cage at a time", () => {
  const hard = [1, 2, 3, 4, 5].map((l) => boards.filter((b) => b.level === l).reduce((a, b) => { const { count } = cageSolve(b.board); return a + count[3] + 2 * count[4]; }, 0) / 60);
  assert.ok(hard[0] === 0 && hard[2] > hard[1] && hard[3] > hard[2] + 2 && hard[4] > hard[3] + 2, hard.map((x) => x.toFixed(1)).join(" "));
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => boards.find((b) => b.level === l).board.n), [4, 4, 5, 6, 6]);
  assert.ok(boards.filter((b) => b.level === 1).every((b) => b.board.cages.every((c) => !/[×÷]/.test(c.op))), "the first ones only add and take away");
});

test("cages: from any muddle, steps lead to the answer", () => {
  const rng = makeRng(6);
  for (const { id, board } of boards.filter((_, i) => i % 3 === 0)) {
    const { n } = board;
    let cells = g.start(board).map(() => (rng() < 0.6 ? 0 : rng() < 0.5 ? 1 + Math.floor(rng() * n) : -(1 + Math.floor(rng() * (2 ** n - 1)))));
    let k = 0;
    while (!g.done(board, cells)) { const h = g.hint(board, cells); assert.ok(h, id); cells = h.cells; assert.ok(++k < 150, id); }
  }
});

test("cages: numbers, pencil marks and broken rules", () => {
  const p = { n: 4, cages: [{ cells: [0, 1], op: "−", target: 2 }, { cells: [2, 3], op: "÷", target: 2 }, ...Array.from({ length: 12 }, (_, i) => ({ cells: [i + 4], op: "", target: 1 }))], solution: [] };
  let c = Array(16).fill(0);
  c = cagePut(p, c, 1, 3, true);
  c = cagePut(p, c, 1, 1, true);
  assert.deepEqual(marksOf(c[1]), [1, 3]);
  c = cagePut(p, c, 0, 3);
  assert.deepEqual([c[0], marksOf(c[1])], [3, [1]], "a number strikes itself from the pencil marks of its row");
  assert.equal(cagePut(p, c, 0, 3)[0], 0, "the same number again takes it out");
  assert.equal(cageClash(p, c), null);
  assert.match(cageClash(p, cagePut(p, c, 1, 4)).why, /makes 1, not 2/);
  assert.match(cageClash(p, cagePut(p, c, 3, 3)).why, /row has the 3 twice/);
  const odd = Array(16).fill(0); odd[2] = 3; odd[3] = 2;
  assert.match(cageClash(p, odd).why, /don't divide evenly/);
});

test("cages: making a board is quick, and the same seed gives the same one", () => {
  assert.deepEqual(newGame("cages", 5, 99), newGame("cages", 5, 99));
  const times = Array.from({ length: 40 }, (_, s) => { const a = performance.now(); newGame("cages", 5, s * 7 + 1); return performance.now() - a; }).sort((a, b) => a - b);
  assert.ok(times[20] < 120, `${times[20].toFixed(1)} ms`);
});
