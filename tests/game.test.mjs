import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, TYPES, newGame, makeGame } from "../src/modules/game/make.js";
import { levelOf, nextLevel, keepBoard, finishBoard, boardOf, leftBoards, points, START_LEVEL } from "../src/modules/game/progress.js";
import { crownTap, crownClash, ruledOut, CROWN, DOT, STONES } from "../src/modules/game/crowns.js";
import { drawTo, openSides, randomPath } from "../src/modules/game/line.js";
import { sunClash, sunTap } from "../src/modules/game/suns.js";
import { sudokuClash, sudokuPut, boxOf, sudokuSolve, sudokuStep, candidates, pencil, tidy, geo, bits, wrongAt } from "../src/modules/game/sudoku.js";
import { BOARDS } from "../src/modules/game/sudoku-boards.js";
import { outline, stonePath, threadPath } from "../src/modules/game/shapes.js";
import { initialState, migrate, togglePin } from "../src/lib/state.js";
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
  const p = { n: 6, given: Array(36).fill(0), signs: [[0, 6, 1]] };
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
  assert.deepEqual(migrate({ settings: {} }).game, { level: {}, boards: [], nagari: false, sudoku: { level: 1, check: true, best: {}, done: {} } });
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
  assert.deepEqual(new Set(seen), new Set([...TYPES, "sudoku9"]), "sudoku in both sizes");
  assert.ok(seen.map((t) => t.replace("9", "")).every((t, i, l) => !i || t !== l[i - 1]));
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

// ---------------- sudoku, nine by nine ----------------

/** Every answer of a 9 by 9 board, at most two: plain search with masks, nothing from sudoku.js. */
function nines(given) {
  const rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0), cells = [...given], found = [];
  const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
  const flip = (i, d) => { const m = 1 << d; rows[Math.floor(i / 9)] ^= m; cols[i % 9] ^= m; boxes[box(i)] ^= m; };
  given.forEach((d, i) => { if (d) flip(i, d); });
  const go = () => {
    let at = -1, free = null;
    for (let i = 0; i < 81; i++) if (!cells[i]) {
      const used = rows[Math.floor(i / 9)] | cols[i % 9] | boxes[box(i)], can = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !((used >> d) & 1));
      if (!free || can.length < free.length) { at = i; free = can; if (can.length < 2) break; }
    }
    if (at < 0) { found.push([...cells]); return; }
    for (const d of free) { cells[at] = d; flip(at, d); go(); flip(at, d); cells[at] = 0; if (found.length > 1) return; }
  };
  go();
  return found;
}
const nine = [1, 2, 3, 4].flatMap((l) => Array.from({ length: 25 }, (_, s) => newGame("sudoku9", l, s * 104729 + l * 31)));

test("full sudoku: exactly one answer, on every board in the list and on boards made from them", () => {
  assert.ok(BOARDS.length === 4 && BOARDS.every((l) => l.length >= 30 && new Set(l).size === l.length));
  for (const b of BOARDS.flat()) assert.equal(nines([...b].map(Number)).length, 1, b);
  for (const { id, board } of nine) assert.deepEqual(nines(board.given), [board.solution], id);
});

test("full sudoku: as hard as it says, by the hardest step it needs", () => {
  for (const { level, board: { given } } of nine) {
    const { hardest, done } = sudokuSolve(given);
    assert.ok(done && { 1: hardest <= 2, 2: hardest === 3, 3: hardest === 4 || hardest === 5, 4: hardest === 6 }[level], `level ${level}: ${hardest}`);
    if (level > 1) assert.ok(!sudokuSolve(given, { 2: 2, 3: 3, 4: 5 }[level]).done, "and not without it");
  }
});

test("full sudoku: \"Step\" alone finishes every board, and never says anything untrue", () => {
  for (const { id, board } of nine) {
    let cells = [...board.given], out = Array(81).fill(0), told = 0;
    for (let n = 0; n < 200 && !cells.every(Boolean); n++) {
      const h = GAMES.sudoku9.hint(board, cells, out);
      assert.ok(h, `${id}: stuck`);
      assert.ok(h.why && h.look.length);
      if (h.off) { told++; for (const [i, m] of h.off) { assert.ok(!((m >> board.solution[i]) & 1), `${id}: rules out the right number`); assert.ok(m & ~out[i]); out[i] |= m; } }
      else assert.equal(h.value, board.solution[h.at]);
      cells = h.cells;
    }
    assert.deepEqual(cells, board.solution);
    assert.ok(told > 0 || !id.startsWith("sudoku9-4"));
  }
});

test("a wrong number: the step takes it away first", () => {
  const { board } = nine[30], i = board.given.indexOf(0), bad = board.solution[i] % 9 + 1;
  const cells = sudokuPut(board, board.given, i, bad);
  assert.deepEqual(wrongAt(board, cells), [i]);
  const h = GAMES.sudoku9.hint(board, cells);
  assert.ok(h.cells[i] === 0 && h.at === i && h.value === bad);
});

test("pencil marks: on, off, and gone where a number makes them impossible", () => {
  let notes = Array(81).fill(0);
  for (const d of [2, 5, 9]) notes = pencil(notes, 10, d);
  notes = pencil(pencil(notes, 13, 5), 80, 5);
  assert.deepEqual(bits(notes[10]), [2, 5, 9]);
  assert.deepEqual(bits(pencil(notes, 10, 5)[10]), [2, 9]);
  const after = tidy(9, notes, 16, 5); // row 2, column 8
  assert.deepEqual([bits(after[10]), bits(after[13]), bits(after[80])], [[2, 9], [], [5]]);
  assert.equal(geo(9).peers[0].length, 20);
  assert.equal(candidates(Array(81).fill(0))[0], 1022);
  assert.equal(sudokuStep(Array(81).fill(0)), null);
});

test("points: less for a wrong number and for a step shown, kept as the best of its level, once for a board", () => {
  const item = nine[60]; // hard
  assert.deepEqual([points(item), points(item, { wrong: { "3:4": 1 } }), points(item, { hints: 2 }), points(item, { hints: 90 })], [300, 270, 270, 0]);
  let s = finishBoard(initialState(), item, item.board.solution, 0, 5, { wrong: { "3:4": 1, "3:5": 1 } });
  assert.deepEqual([s.game.sudoku.best, s.game.sudoku.done, s.game.level], [{ 3: 240 }, { 3: 1 }, {}]);
  s = finishBoard(s, item, item.board.solution, 0, 6);
  assert.deepEqual([s.game.sudoku.best[3], s.game.sudoku.done[3]], [240, 1]);
  assert.equal(finishBoard(s, nine[61], nine[61].board.solution).game.sudoku.best[3], 300);
});

test("a pinned board stays as it was left, however many come after it, and is not dealt again by chance", () => {
  const item = nine[80], card = { id: "c1", kind: "game", data: { item } }, notes = pencil(Array(81).fill(0), 4, 7);
  let s = togglePin(initialState(), card);
  s = keepBoard(s, item, item.board.given, 1, 10, { notes, wrong: { "1:2": 1 } });
  for (let k = 0; k < 40; k++) s = keepBoard(s, newGame("suns", 1, k), [k]);
  assert.equal(s.game.boards.length, 13, "twelve, and the pinned one");
  const b = boardOf(s, item.id);
  assert.deepEqual([b.notes[4], b.wrong, b.hints], [1 << 7, { "1:2": 1 }, 1]);
  assert.deepEqual(boardOf(keepBoard(s, item, item.board.given, 2), item.id).notes, notes, "a move without pencil marks leaves them alone");
  const rng = makeRng(8);
  for (let k = 0; k < 60; k++) assert.notEqual(makeGame(rng, { games: { ...s.game, boards: [b] }, pins: s.pins }, null, 20).item.id, item.id);
});
