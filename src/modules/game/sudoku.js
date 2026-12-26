// Sudoku on 6 by 6: the numbers 1 to 6 once in every row, column and box of two rows by three. Pure.
//
// A board is { n: 6, given: [36 × 0…6], solution: [36 × 1…6] }.
import { shuffle } from "../../lib/rng.js";

const N = 6;
const all = Array.from({ length: N * N }, (_, i) => i);
export const boxOf = (i) => Math.floor(Math.floor(i / N) / 2) * 2 + Math.floor((i % N) / 3);
const UNITS = [
  ...Array.from({ length: N }, (_, b) => ({ kind: "box", cells: all.filter((i) => boxOf(i) === b) })),
  ...Array.from({ length: N }, (_, r) => ({ kind: "row", cells: all.filter((i) => Math.floor(i / N) === r) })),
  ...Array.from({ length: N }, (_, c) => ({ kind: "column", cells: all.filter((i) => i % N === c) })),
];
export const PEERS = all.map((i) => [...new Set(UNITS.filter((u) => u.cells.includes(i)).flatMap((u) => u.cells))].filter((j) => j !== i));
const canBe = (cells, i, d) => !PEERS[i].some((j) => cells[j] === d);

function fill(rng, cells = Array(N * N).fill(0), i = 0) {
  if (i === N * N) return cells;
  for (const d of shuffle(rng, [1, 2, 3, 4, 5, 6])) {
    if (!canBe(cells, i, d)) continue;
    cells[i] = d;
    if (fill(rng, cells, i + 1)) return cells;
  }
  cells[i] = 0;
  return null;
}

// ---------------- the way a person solves it ----------------

/** The next number that follows. → { level, i, value, look, why } or null */
export function sudokuStep(cells, maxLevel = 9) {
  for (const { kind, cells: l } of UNITS) {
    if (maxLevel < 2 && kind !== "box") break;
    for (let d = 1; d <= N; d++) {
      if (l.some((i) => cells[i] === d)) continue;
      const at = l.filter((i) => !cells[i] && canBe(cells, i, d));
      if (at.length === 1) return { level: kind === "box" ? 1 : 2, i: at[0], value: d, look: l, why: `In this ${kind}, the # fits only here.` };
    }
  }
  if (maxLevel < 3) return null;
  for (const i of all) {
    if (cells[i]) continue;
    const can = [1, 2, 3, 4, 5, 6].filter((d) => canBe(cells, i, d));
    if (can.length === 1) return { level: 3, i, value: can[0], look: [i, ...PEERS[i].filter((j) => cells[j])], why: "Its row, column and box already have every other number, so this is #." };
  }
  return null;
}

export function sudokuSolve(given, maxLevel = 9) {
  const cells = [...given];
  const count = [0, 0, 0, 0];
  for (let s = sudokuStep(cells, maxLevel); s; s = sudokuStep(cells, maxLevel)) { cells[s.i] = s.value; count[s.level]++; }
  return { cells, count, done: cells.every(Boolean) };
}

// [hardest step allowed, numbers given]
const LEVELS = [[1, 20], [2, 18], [3, 15], [3, 12], [3, 9]];

/** Numbers leave in pairs, opposite each other, while the rest can still be worked out one by one. */
export function makeSudoku(rng, level = 1) {
  const [most, want] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  const solution = fill(rng);
  const given = [...solution];
  for (const i of shuffle(rng, all.slice(0, 18))) {
    if (given.filter(Boolean).length <= want) break;
    const j = 35 - i;
    [given[i], given[j]] = [0, 0];
    if (!sudokuSolve(given, most).done) { given[i] = solution[i]; given[j] = solution[j]; }
  }
  return { n: N, given, solution };
}

// ---------------- playing ----------------

export const sudokuStart = (p) => [...p.given];
export const sudokuDone = (p, cells) => p.solution.every((x, i) => cells[i] === x);

/** The same number twice where it may be only once. */
export function sudokuClash(p, cells) {
  for (const { kind, cells: l } of UNITS) for (const i of l) for (const j of l) {
    if (i < j && cells[i] && cells[i] === cells[j]) return { bad: [i, j], value: cells[i], why: `This ${kind} has the # twice.` };
  }
  return null;
}

export function sudokuPut(p, cells, i, d) {
  if (i == null || p.given[i]) return cells;
  const next = [...cells];
  next[i] = cells[i] === d ? 0 : d;
  return next;
}

/** `#` in `why` stands for the number, so the card can write it in the chosen numerals. */
export function sudokuHint(p, cells) {
  const next = [...cells];
  const wrong = cells.findIndex((x, i) => x && x !== p.solution[i]);
  if (wrong >= 0) {
    next[wrong] = 0;
    const clash = PEERS[wrong].some((j) => cells[j] === cells[wrong]);
    return { cells: next, look: [wrong], at: wrong, value: cells[wrong], why: clash ? "The # is already in this row, column or box." : "The # can't stay here: the rest of the board has no answer with it." };
  }
  const s = sudokuStep(cells);
  if (!s) return null;
  next[s.i] = s.value;
  return { cells: next, look: s.look, at: s.i, value: s.value, why: s.why };
}
