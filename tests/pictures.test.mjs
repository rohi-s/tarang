import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRng } from "../src/lib/rng.js";
import { GAMES, newGame, anotherGame, makeGame } from "../src/modules/game/make.js";
import { finishBoard } from "../src/modules/game/progress.js";
import { DRAWN, THREADS, CLOTHS } from "../src/modules/game/pictures-list.js";
import { STITCH, KNOT, boardOfPicture, runsOf, partsOf, bare, settledRuns, drawRun, pictureClash, pictureSolve } from "../src/modules/game/pictures.js";
import { initialState } from "../src/lib/state.js";

const g = GAMES.pictures;
const boards = DRAWN.map((d) => ({ level: d[0], board: boardOfPicture(d) }));

/** All pictures these numbers allow (at most two). Row after row, written only for this test: it knows nothing of the game's own solver. */
function answers({ w, h, rows, cols }) {
  const found = [];
  const all = Array.from({ length: 1 << w }, (_, m) => m);
  const read = (m) => { const out = []; let k = 0; for (let i = 0; i <= w; i++) if ((m >> i) & 1) k++; else if (k) { out.push(k); k = 0; } return out.join(); };
  const by = new Map();
  for (const m of all) { const k = read(m); by.set(k, [...(by.get(k) || []), m]); }
  // for every column: how many of its runs are complete, and how long the open one is
  const go = (r, state, grid) => {
    if (found.length > 1) return;
    if (r === h) { if (state.every(([k, n], c) => (n ? k + 1 === cols[c].length && n === cols[c][k] : k === cols[c].length))) found.push(grid); return; }
    for (const m of by.get(rows[r].join()) || []) {
      const next = [];
      for (let c = 0; c < w; c++) {
        let [k, n] = state[c];
        if ((m >> c) & 1) { n++; if (k >= cols[c].length || n > cols[c][k]) break; } else if (n) { if (n !== cols[c][k]) break; k++; n = 0; }
        const need = cols[c].slice(k).reduce((a, x) => a + x + 1, -1) - n;
        if (need > h - r - 1) break;
        next.push([k, n]);
      }
      if (next.length === w) go(r + 1, next, [...grid, m]);
    }
  };
  go(0, cols.map(() => [0, 0]), []);
  return found;
}

test("pictures: forty or more, each with a name, a cloth and threads of its own, 8 to 12 squares wide and high", () => {
  assert.ok(DRAWN.length >= 40, String(DRAWN.length));
  assert.equal(new Set(DRAWN.map(([, name]) => name)).size, DRAWN.length);
  assert.equal(new Set(DRAWN.map(([, , , art]) => art)).size, DRAWN.length);
  for (const [level, name, cloth, text] of DRAWN) {
    const art = text.split("|");
    assert.ok(level >= 1 && level <= 5 && CLOTHS[cloth] && /^[A-Z]/.test(name), name);
    assert.ok(art.length >= 8 && art.length <= 12 && art[0].length >= 8 && art[0].length <= 12 && art.every((r) => r.length === art[0].length), name);
    assert.ok([...text].every((c) => c === "." || c === "|" || THREADS[c]), name);
    assert.ok([...text].every((c) => c === "." || c === "|" || THREADS[c] !== CLOTHS[cloth]), `${name}: a thread like its cloth`);
  }
  for (let l = 1; l <= 5; l++) assert.ok(DRAWN.filter(([x]) => x === l).length >= 12, `level ${l}`);
});

test("pictures: exactly one answer, for every one", () => {
  for (const { board } of boards) {
    const all = answers(board);
    assert.equal(all.length, 1, board.name);
    assert.deepEqual(all[0], board.art.map((r) => [...r].reduce((a, c, i) => a | (c === "." ? 0 : 1 << i), 0)), board.name);
  }
});

const lists = new Map();
/** Every filling of n squares with these runs, by trying all of them. */
function fillings(n, runs) {
  if (!lists.has(n)) {
    const by = new Map();
    for (let m = 0; m < 1 << n; m++) { const f = Array.from({ length: n }, (_, b) => ((m >> b) & 1) === 1); const k = runsOf(f).join(); by.set(k, [...(by.get(k) || []), f]); }
    lists.set(n, by);
  }
  return lists.get(n).get(runs);
}

test("pictures: one row or column at a time is enough, each step with its reason", () => {
  for (const { board } of boards) {
    let cells = g.start(board);
    let k = 0;
    let before = 0;
    while (!g.done(board, cells)) {
      const h = g.hint(board, cells);
      assert.ok(h, `${board.name}: no step`);
      assert.ok(h.why.length < 130 && /[.]$/.test(h.why) && !/undefined|null|NaN/.test(h.why), h.why);
      // a step reads one line only: try every filling of it that agrees with what was there
      const { full } = partsOf(board);
      const known = [...cells];
      bare(board, cells).forEach((i) => { known[i] = KNOT; });
      const line = partsOf(board).lines.find((l) => l.cells.length === h.look.length && l.cells.every((x, i) => x === h.look[i]));
      const ways = fillings(line.cells.length, line.runs.join()).filter((f) => f.every((x, b) => !known[line.cells[b]] || (known[line.cells[b]] === STITCH) === x));
      h.cells.forEach((x, i) => {
        if (x === cells[i]) return;
        const b = line.cells.indexOf(i);
        assert.ok(b >= 0 && ways.every((f) => f[b] === (x === STITCH)), `${board.name}: ${h.why}`);
        assert.equal(x === STITCH, full[i]);
      });
      cells = h.cells;
      assert.ok(!g.clash(board, cells), board.name);
      const now = g.progress(board, cells);
      assert.ok(now >= before);
      before = now;
      assert.ok(++k < 60, board.name);
    }
    assert.equal(before, 1);
  }
});

test("pictures: harder levels take more steps", () => {
  const mean = (l) => { const s = boards.filter((b) => b.level === l).map((b) => { const x = pictureSolve(b.board); return x.steps + x.hard; }); return s.reduce((a, x) => a + x, 0) / s.length; };
  assert.ok(mean(1) + 2 < mean(3) && mean(3) + 4 < mean(5), [1, 2, 3, 4, 5].map((l) => mean(l).toFixed(1)).join(" "));
});

test("pictures: from any muddle, steps lead to the picture", () => {
  const rng = makeRng(4);
  for (const { board } of boards) {
    let cells = g.start(board).map(() => (rng() < 0.7 ? 0 : rng() < 0.5 ? STITCH : KNOT));
    let k = 0;
    while (!g.done(board, cells)) { cells = g.hint(board, cells).cells; assert.ok(++k < 130, board.name); }
  }
});

test("pictures: drawing, and what the numbers say about it", () => {
  const p = boardOfPicture([1, "T", "plain", "##.#.|.....|#####"]);
  assert.deepEqual([p.rows, p.cols], [[[2, 1], [], [5]], [[1, 1], [1, 1], [1], [1, 1], [1]]]);
  let c = drawRun(p, g.start(p), 10, 14, STITCH);
  assert.deepEqual(c.slice(10), [1, 1, 1, 1, 1]);
  assert.equal(drawRun(p, c, 10, 12, STITCH), c, "nothing new to stitch");
  assert.deepEqual(drawRun(p, c, 14, 12, 0).slice(10), [1, 1, 0, 0, 0], "and it can be taken out again");
  assert.deepEqual([...bare(p, c)].sort((a, b) => a - b), [2, 4, 5, 6, 7, 8, 9], "the middle row is empty; two columns have all they need");
  c = drawRun(p, c, 0, 1, STITCH);
  c[2] = KNOT;
  assert.deepEqual(settledRuns(partsOf(p).lines[0], c), [true, false]);
  assert.deepEqual(drawRun(p, c, 0, 4, STITCH).slice(0, 5), [1, 1, KNOT, 1, 1], "a knot stays");
  assert.match(pictureClash(p, drawRun(p, c, 0, 4, STITCH)).why, /More stitches in this row/);
  c[5] = STITCH;
  assert.match(pictureClash(p, c).why, /^A 0/);
});

test("pictures: none comes back before you have had them all", () => {
  const rng = makeRng(8);
  let s = initialState();
  const names = [];
  for (let i = 0; i < DRAWN.length; i++) {
    const item = anotherGame(rng, "pictures", s.game);
    names.push(item.board.name);
    s = finishBoard(s, item, [], 0);
  }
  assert.ok(new Set(names).size > DRAWN.length - 4, `${new Set(names).size} of ${DRAWN.length}`);
  assert.ok(anotherGame(rng, "pictures", s.game).board.name, "and then they begin again");
  // three cards made ahead of each other are three pictures
  const recent = new Set();
  const ahead = Array.from({ length: 12 }, () => { const d = makeGame(rng, { games: initialState().game, recent }, "pictures"); recent.add(d.item.id); return d.item.board.name; });
  assert.equal(new Set(ahead).size, 12);
  assert.deepEqual(newGame("pictures", 3, 77), newGame("pictures", 3, 77));
});
