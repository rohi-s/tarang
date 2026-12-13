import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Chess } from "chess.js";
import { puzzleFromRow, startPuzzle, tryMove, targets, hint, goalOf, boardRows } from "../src/modules/puzzle/chess.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/chess.json", import.meta.url)));

test("pack has a spread of ratings and valid puzzles", () => {
  assert.ok(pack.puzzles.length >= 3000);
  assert.match(pack.source, /CC0/);
  const r = pack.puzzles.map((x) => x[3]);
  assert.ok(Math.min(...r) < 900 && Math.max(...r) > 1800);
});

test("every puzzle solves by playing its own moves (a sample of 600)", () => {
  for (const row of pack.puzzles.filter((_, i) => i % 6 === 0)) {
    const p = puzzleFromRow(row);
    const s = startPuzzle(p);
    let res;
    while (!s.done) {
      const h = hint(s);
      const promo = p.moves[s.step][4];
      res = tryMove(s, h.from, h.to, promo || "q");
      assert.ok(res.result === "good" || res.result === "solved", `${p.id}: ${res.result}`);
    }
    assert.equal(res.result, "solved");
  }
});

test("a wrong move is undone and marked", () => {
  const p = puzzleFromRow(pack.puzzles[10]);
  const s = startPuzzle(p);
  const h = hint(s);
  const fenBefore = s.game.fen();
  // find a legal move that isn't the solution and doesn't mate
  const alt = s.game.moves({ verbose: true }).find((m) => m.from + m.to !== h.from + h.to && !m.san.endsWith("#"));
  const res = tryMove(s, alt.from, alt.to, "q");
  assert.equal(res.result, "wrong");
  assert.equal(s.game.fen(), fenBefore);
  assert.ok(s.failed);
});

test("any checkmate solves, like Lichess", () => {
  // Black's first move is harmless (a7-a6); the back rank stays shut, so both Qd8# and Re8# mate.
  const fen = "6k1/p4ppp/8/8/8/8/5PPP/3QR1K1 b - - 0 1";
  const p = { id: "x", fen, moves: ["a7a6", "d1d8"], rating: 600, themes: ["mateIn1"] };
  const s = startPuzzle(p);
  assert.equal(tryMove(s, "e1", "e8").result, "solved"); // not the listed move, still mate
  const s2 = startPuzzle(p);
  assert.equal(tryMove(s2, "d1", "d8").result, "solved");
});

test("targets, goal and board", () => {
  const p = puzzleFromRow(pack.puzzles[0]);
  const s = startPuzzle(p);
  const h = hint(s);
  assert.ok(targets(s, h.from).includes(h.to));
  assert.ok(goalOf(p).length > 3);
  const rows = boardRows(s);
  assert.equal(rows.length, 8);
  assert.equal(rows[0][0].square, "a8");
});
