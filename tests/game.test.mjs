import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, TYPES, newGame, makeGame } from "../src/modules/game/make.js";
import { levelOf, nextLevel, keepBoard, finishBoard, boardOf, leftBoards, START_LEVEL } from "../src/modules/game/progress.js";
import { crownTap, crownClash, ruledOut, CROWN, DOT, STONES } from "../src/modules/game/crowns.js";
import { drawTo, openSides, randomPath } from "../src/modules/game/line.js";
import { sunClash, sunTap } from "../src/modules/game/suns.js";
import { sudokuClash, sudokuPut, boxOf } from "../src/modules/game/sudoku.js";
import { outline, stonePath, threadPath } from "../src/modules/game/shapes.js";
import { initialState, migrate } from "../src/lib/state.js";
import { creditsFor } from "../src/modules/credits.js";

const HERE = ["crowns", "line", "sudoku", "suns"]; // mines, pictures and the rest have test files of their own
const SEEDS = 60; // per level, five levels of each: 300 boards of every kind
const boards = Object.fromEntries(HERE.map((t) => [t, [1, 2, 3, 4, 5].flatMap((l) => Array.from({ length: SEEDS }, (_, s) => newGame(t, l, s * 104729 + l * 31)))]));

// ---------------- exactly one answer: counted by solvers written only for these tests ----------------
// They know nothing of the makers' own solvers: plain search, straight from the rules.

function countCrowns({ n, regions }) {
  const found = [];
  const go = (r, cols, used) => {
    if (r === n) { found.push(cols); return; }
    for (let c = 0; c < n; c++) {
      const g = regions[r * n + c];
      if (cols.includes(c) || used.includes(g) || (r && Math.abs(cols[r - 1] - c) <= 1)) continue;
      go(r + 1, [...cols, c], [...used, g]);
    }
  };
  go(0, [], []);
  return found;
}

function countLines({ n, stops, walls }) {
  const total = n * n;
  const shut = new Set(walls.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`]));
  const near = Array.from({ length: total }, (_, i) => [i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < total && !shut.has(`${i},${j}`)));
  const number = Array(total).fill(0);
  stops.forEach((i, k) => { number[i] = k + 1; });
  const been = Array(total).fill(false);
  const found = [];
  const path = [];
  const whole = (head) => { // is everything still empty in one piece, next to the head?
    const seen = Array(total).fill(false);
    const queue = [head];
    let k = 0;
    while (queue.length) for (const j of near[queue.pop()]) if (!been[j] && !seen[j]) { seen[j] = true; k++; queue.push(j); }
    return k === total - path.length;
  };
  const go = (i, next) => {
    been[i] = true;
    path.push(i);
    if (path.length === total) { if (i === stops.at(-1)) found.push([...path]); }
    else if (i !== stops.at(-1) && whole(i)) {
      for (const j of near[i]) if (found.length < 2 && !been[j] && (!number[j] || number[j] === next)) go(j, number[j] ? next + 1 : next);
    }
    path.pop();
    been[i] = false;
  };
  go(stops[0], 2);
  return found;
}

function countGrids(cells, values, ok, max = 2) {
  const found = [];
  const go = () => {
    if (found.length >= max) return;
    let best = null;
    cells.forEach((x, i) => {
      if (x || (best && best.can.length < 2)) return;
      const can = values.filter((v) => { cells[i] = v; const y = ok(cells, i); cells[i] = 0; return y; });
      if (!best || can.length < best.can.length) best = { i, can };
    });
    if (!best) { found.push([...cells]); return; }
    for (const v of best.can) { cells[best.i] = v; go(); cells[best.i] = 0; }
  };
  go();
  return found;
}
const row = (i) => Array.from({ length: 6 }, (_, c) => Math.floor(i / 6) * 6 + c);
const col = (i) => Array.from({ length: 6 }, (_, r) => r * 6 + (i % 6));

test("crowns: exactly one answer, on 300 boards", () => {
  for (const { id, board } of boards.crowns) {
    const all = countCrowns(board);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], board.solution, id);
  }
});

test("one line: exactly one answer, on 300 boards", () => {
  for (const { id, board } of boards.line) {
    const all = countLines(board);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], board.path, id);
  }
});

test("sudoku: exactly one answer, on 300 boards", () => {
  const ok = (cells, i) => [row(i), col(i), cells.map((_, j) => j).filter((j) => Math.floor(j / 12) === Math.floor(i / 12) && Math.floor((j % 6) / 3) === Math.floor((i % 6) / 3))]
    .every((l) => l.every((j) => j === i || cells[j] !== cells[i]));
  for (const { id, board } of boards.sudoku) {
    const all = countGrids([...board.given], [1, 2, 3, 4, 5, 6], ok);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], board.solution, id);
  }
});

test("suns and moons: exactly one answer, on 300 boards", () => {
  for (const { id, board } of boards.suns) {
    const ok = (cells, i) => [row(i), col(i)].every((l) => {
      const v = l.map((j) => cells[j]);
      return [1, 2].every((x) => v.filter((y) => y === x).length <= 3) && ![0, 1, 2, 3].some((k) => v[k] && v[k] === v[k + 1] && v[k] === v[k + 2]);
    }) && board.signs.every(([a, b, same]) => !cells[a] || !cells[b] || (cells[a] === cells[b]) === !!same);
    const all = countGrids([...board.given], [1, 2], ok);
    assert.equal(all.length, 1, id);
    assert.deepEqual(all[0], board.solution, id);
  }
});

test("the shapes of the boards are what the rules say", () => {
  for (const { board: b } of boards.crowns) {
    assert.equal(new Set(b.regions).size, b.n);
    assert.equal(new Set(b.colours).size, b.n);
    assert.ok(b.colours.every((c) => STONES[c]));
  }
  for (const { board: b } of boards.line) {
    assert.equal(new Set(b.path).size, b.n * b.n);
    assert.equal(b.stops[0], b.path[0]);
    assert.equal(b.stops.at(-1), b.path.at(-1));
    const at = b.stops.map((i) => b.path.indexOf(i));
    assert.ok(at.every((x, k) => !k || x > at[k - 1]), "numbers in order along the line");
  }
  for (const { board: b } of boards.sudoku) assert.ok(b.given.every((x, i) => !x || x === b.solution[i]));
  assert.equal(new Set(Array.from({ length: 36 }, (_, i) => boxOf(i))).size, 6);
});

test("harder levels give less", () => {
  const mean = (l) => l.reduce((a, x) => a + x, 0) / l.length;
  const given = (t, l) => mean(boards[t].filter((x) => x.level === l).map((x) => x.board.given.filter(Boolean).length));
  assert.ok(given("sudoku", 1) > given("sudoku", 3) + 3 && given("sudoku", 3) > given("sudoku", 5) + 1);
  assert.ok(given("suns", 1) > given("suns", 5) + 2);
  assert.equal(boards.crowns[0].board.n, 6);
  assert.equal(boards.crowns.at(-1).board.n, 7);
  assert.equal(boards.line[0].board.n, 5);
});

test("the same seed gives the same board; making one is quick", () => {
  for (const t of HERE) {
    assert.deepEqual(newGame(t, 3, 12345), newGame(t, 3, 12345));
    const times = Array.from({ length: 60 }, (_, s) => { const a = performance.now(); newGame(t, 5, s * 7 + 1); return performance.now() - a; }).sort((a, b) => a - b);
    assert.ok(times[30] < 25, `${t}: ${times[30].toFixed(1)} ms`); // a few ms here; a phone is some 4 times slower
  }
});

// ---------------- "show me a step" ----------------

const clean = (why) => { assert.ok(why && why.length < 130 && !/undefined|null|NaN/.test(why) && /[.]$/.test(why), why); };

test("steps alone lead to the end, each with its reason", () => {
  for (const t of HERE) for (const { id, board } of boards[t].filter((_, i) => i % 3 === 0)) {
    const g = GAMES[t];
    let cells = g.start(board);
    let k = 0;
    while (!g.done(board, cells)) {
      const h = g.hint(board, cells);
      assert.ok(h, `${id}: no step`);
      clean(h.why);
      assert.notDeepEqual(h.cells, cells, `${id}: a step that changes nothing`);
      assert.ok(!g.clash(board, h.cells), id);
      cells = h.cells;
      assert.ok(++k < 120, id);
    }
  }
});

test("from any muddle, steps lead back to the answer", () => {
  const rng = makeRng(9);
  for (const t of HERE) for (const { id, board } of boards[t].filter((_, i) => i % 6 === 0)) {
    const g = GAMES[t];
    let cells = g.start(board);
    if (t === "line") {
      const near = openSides(board);
      for (let k = 0; k < 14; k++) cells = drawTo(board, cells, near[cells.at(-1)][Math.floor(rng() * near[cells.at(-1)].length)], near).drawn;
    } else {
      const top = { crowns: 2, sudoku: 6, suns: 2 }[t];
      cells = cells.map((x) => (x || rng() < 0.7 ? x : 1 + Math.floor(rng() * top)));
    }
    let k = 0;
    while (!g.done(board, cells)) {
      const h = g.hint(board, cells);
      assert.ok(h, id);
      clean(h.why);
      cells = h.cells;
      assert.ok(++k < 160, id);
    }
  }
});

// ---------------- playing ----------------

test("crowns: a tap rules out, then crowns; what a crown rules out goes straight to a crown", () => {
  const { board } = newGame("crowns", 1, 5);
  let cells = GAMES.crowns.start(board);
  cells = crownTap(board, cells, 0);
  assert.equal(cells[0], DOT);
  cells = crownTap(board, cells, 0);
  assert.equal(cells[0], CROWN);
  assert.ok(ruledOut(board, cells).has(1) && ruledOut(board, cells).has(6) && ruledOut(board, cells).has(7));
  const two = crownTap(board, cells, 1);
  assert.equal(two[1], CROWN);
  assert.equal(crownClash(board, two).why, "Two crowns in one row.");
  assert.equal(crownTap(board, two, 1)[1], 0);
});

test("one line: goes on, goes back, stops at walls and at a number whose turn it isn't", () => {
  const b = { n: 3, path: [0, 1, 2, 5, 4, 3, 6, 7, 8], stops: [0, 5, 8], walls: [[1, 4]] };
  assert.deepEqual(drawTo(b, [0], 2).drawn, [0, 1, 2], "two squares along a row at once");
  assert.deepEqual(drawTo(b, [0, 1, 2], 1).drawn, [0, 1], "back over the line");
  const wall = drawTo(b, [0, 1], 4);
  assert.deepEqual(wall.drawn, [0, 1]);
  assert.match(wall.no, /wall/);
  assert.match(drawTo(b, [0, 3, 6, 7], 8).no, /2 comes before 3/);
  assert.match(drawTo(b, [0, 1, 2, 5], 8).no, /end/);
  assert.deepEqual(drawTo(b, [0], 8).drawn, [0], "a far square does nothing");
});

test("suns and sudoku: broken rules are named", () => {
  const p = { given: Array(36).fill(0), signs: [[0, 6, 1]] };
  const c = Array(36).fill(0);
  c[1] = c[2] = c[3] = 1;
  assert.match(sunClash(p, c).why, /Three suns/);
  c[2] = 0; c[0] = 1; c[6] = 2;
  assert.match(sunClash(p, c).why, /match/);
  assert.equal(sunTap(p, c, 6)[6], 0);
  const s = Array(36).fill(0);
  s[0] = s[4] = 3;
  assert.deepEqual(sudokuClash(p, s).bad, [0, 4]);
  assert.equal(sudokuPut({ given: s }, s, 0, 5), s, "given numbers stay");
  assert.equal(sudokuPut(p, s, 0, 3)[0], 0, "the same number again takes it away");
});

test("a random way through visits every square once, step by step", () => {
  for (let s = 0; s < 50; s++) {
    const path = randomPath(makeRng(s), 6);
    assert.equal(new Set(path).size, 36);
    for (let i = 1; i < 36; i++) assert.equal(Math.abs(Math.floor(path[i] / 6) - Math.floor(path[i - 1] / 6)) + Math.abs((path[i] % 6) - (path[i - 1] % 6)), 1);
  }
});

test("outlines: one loop around a shape, another for a hole", () => {
  const at = (rows) => (r, c) => rows[r]?.[c] === "#";
  assert.equal(outline(3, at(["#", ""]))[0].length, 4);
  assert.equal(outline(3, at(["##", "#."])).length, 1);
  assert.equal(outline(3, at(["##", "#."]))[0].length, 6);
  assert.equal(outline(3, at(["###", "#.#", "###"])).length, 2);
  assert.equal((stonePath(3, at(["##", "#."])).match(/M/g) || []).length, 1);
  assert.ok(!/NaN|undefined/.test(stonePath(3, at(["##", "#."])) + threadPath(3, [0, 1, 4])));
});

// ---------------- the feed and the state ----------------

test("the level follows how it goes, gently, between 1 and 5", () => {
  assert.equal(levelOf(initialState().game, "crowns"), 1);
  assert.ok(nextLevel(START_LEVEL, 0) > START_LEVEL && nextLevel(3, 1) > 3 && nextLevel(3, 5) < 3);
  let l = START_LEVEL;
  for (let i = 0; i < 30; i++) l = nextLevel(l, 0);
  assert.equal(levelOf({ level: { crowns: l } }, "crowns"), 5);
  for (let i = 0; i < 60; i++) l = nextLevel(l, 9);
  assert.equal(levelOf({ level: { crowns: l } }, "crowns"), 1);
});

test("a board is kept as you left it, and counts once when it is finished", () => {
  let s = initialState();
  const item = newGame("suns", 1, 77);
  s = keepBoard(s, item, [1, 2, 3], 1, 1000);
  assert.deepEqual(boardOf(s, item.id).cells, [1, 2, 3]);
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))).game, s.game, "also after a restart");
  assert.equal(leftBoards(s.game, new Set(), 2000).length, 1);
  assert.equal(leftBoards(s.game, new Set([item.id]), 2000).length, 0, "not while it is in the feed");
  assert.equal(leftBoards(s.game, new Set(), 1000 + 4 * 86400000).length, 0, "not for ever");
  s = finishBoard(s, item, item.board.solution, 0);
  assert.equal(s.game.level.suns, START_LEVEL + 0.5);
  s = finishBoard(s, item, item.board.solution, 0);
  assert.equal(s.game.level.suns, START_LEVEL + 0.5);
  assert.equal(leftBoards(s.game, new Set()).length, 0);
  for (let i = 0; i < 30; i++) s = keepBoard(s, newGame("suns", 1, i), [i], 0);
  assert.ok(s.game.boards.length <= 12);
});

test("state from before the games gets the default, and nonsense is repaired", () => {
  assert.deepEqual(migrate({ settings: {} }).game, { level: {}, boards: [], nagari: false });
  assert.deepEqual(migrate({ game: { boards: "x" } }).game.boards, []);
});

test("cards: every kind comes, never the same twice running, and an unfinished board returns", () => {
  const rng = makeRng(3);
  const recent = new Set();
  const seen = [];
  for (let i = 0; i < 40; i++) {
    const d = makeGame(rng, { games: initialState().game, recent });
    recent.add(d.item.id);
    seen.push(d.item.type);
    assert.equal(d.label, GAMES[d.item.type].label);
  }
  assert.deepEqual(new Set(seen), new Set(TYPES));
  assert.ok(seen.every((t, i) => !i || t !== seen[i - 1]));
  assert.equal(makeGame(rng, {}, "line-4").item.level, 4);
  const item = newGame("line", 2, 4);
  const s = keepBoard(initialState(), item, [1, 2], 0);
  const back = Array.from({ length: 20 }, () => makeGame(rng, { games: s.game, recent: new Set() })).filter((d) => d.item.id === item.id);
  assert.ok(back.length > 3 && back.every((d) => d.back));
});

test("credits say how a board is made", () => {
  for (const t of TYPES) {
    const c = creditsFor({ kind: "game", data: { item: { type: t } } });
    assert.equal(c.length, 2);
    assert.ok(!c.some((x) => /undefined/.test(x.text)));
  }
});
