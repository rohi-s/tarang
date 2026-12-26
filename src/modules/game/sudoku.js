// Sudoku, 6 by 6 (boxes of two rows by three) and 9 by 9. Pure.
//
// A board is { n: 6 | 9, given: [0…n], solution: [1…n] }. What you pencil in is a mask for each square: bit d stands for the number d.
import { shuffle } from "../../lib/rng.js";
import { BOARDS } from "./sudoku-boards.js";

const geos = {};
/** The rows, columns and boxes of a board n wide, and who shares one with whom. */
export function geo(n) {
  if (geos[n]) return geos[n];
  const h = n === 9 ? 3 : 2, all = Array.from({ length: n * n }, (_, i) => i);
  const boxOf = (i) => Math.floor(Math.floor(i / n) / h) * h + Math.floor((i % n) / 3);
  const line = (of) => Array.from({ length: n }, (_, k) => all.filter((i) => of(i) === k));
  const units = [...line(boxOf).map((cells) => ({ kind: "box", cells })), ...line((i) => Math.floor(i / n)).map((cells) => ({ kind: "row", cells })), ...line((i) => i % n).map((cells) => ({ kind: "column", cells }))];
  const peers = all.map((i) => [...new Set(units.filter((u) => u.cells.includes(i)).flatMap((u) => u.cells))].filter((j) => j !== i));
  return (geos[n] = { n, h, w: 3, all, boxOf, units, peers, full: (1 << (n + 1)) - 2, digits: Array.from({ length: n }, (_, k) => k + 1) });
}
const sizeOf = (cells) => Math.sqrt(cells.length);
export const boxOf = (i, n = 6) => geo(n).boxOf(i);
export const bits = (m) => { const out = []; for (let d = 1; m >> d; d++) if ((m >> d) & 1) out.push(d); return out; };
const count = (m) => { let k = 0; for (; m; m &= m - 1) k++; return k; };

/** What could still stand in each square, from the numbers alone; `out` holds what was already ruled out by thinking. */
export function candidates(cells, out) {
  const g = geo(sizeOf(cells));
  return cells.map((x, i) => (x ? 0 : g.peers[i].reduce((m, j) => (cells[j] ? m & ~(1 << cells[j]) : m), g.full) & ~(out?.[i] || 0)));
}

// ---------------- the way a person solves it ----------------
// How hard a step is: 1 the only place in a box, 2 in a row or column, 3 the only number for a square, 4 a number kept to one line of a
// box, 5 pairs, 6 triples and crossed lines.
export const HARDEST = 6;

/** The next number that follows. → { level, i, value, look, why } or null */
function place(cells, can, g, max) {
  for (const { kind, cells: l } of g.units) {
    if (max < 2 && kind !== "box") break;
    let once = 0, more = 0;
    for (const i of l) { more |= once & can[i]; once |= can[i]; }
    const only = once & ~more;
    if (!only) continue;
    const d = 31 - Math.clz32(only & -only);
    return { level: kind === "box" ? 1 : 2, i: l.find((i) => (can[i] >> d) & 1), value: d, look: l, why: `In this ${kind}, the # fits only here.` };
  }
  if (max < 3) return null;
  for (const i of g.all) {
    if (can[i] && !(can[i] & (can[i] - 1))) {
      return { level: 3, i, value: 31 - Math.clz32(can[i]), look: [i, ...g.peers[i].filter((j) => cells[j])], why: "Every other number is already ruled out for this tile, so it is #." };
    }
  }
  return null;
}

const list = (m) => { const b = bits(m); return b.length === 2 ? `${b[0]} and ${b[1]}` : `${b.slice(0, -1).join(", ")} and ${b.at(-1)}`; };
const choose = (l, k, from = 0) => (k ? l.slice(from).flatMap((x, i) => choose(l, k - 1, from + i + 1).map((rest) => [x, ...rest])) : [[]]);

/** No number yet, but something ruled out. → { level, off: [[square, mask]…], look, why } or null */
function ruleOut(cells, can, g, max) {
  const cut = (l, m, but) => l.filter((i) => !but.includes(i) && can[i] & m).map((i) => [i, can[i] & m]);
  if (max < 4) return null;
  for (const a of g.units) for (const d of g.digits) {
    const at = a.cells.filter((i) => (can[i] >> d) & 1);
    if (at.length < 2 || at.length > 3) continue;
    for (const b of g.units) {
      if (b === a || (a.kind === "box") === (b.kind === "box") || !at.every((i) => b.cells.includes(i))) continue;
      const off = cut(b.cells, 1 << d, at);
      if (off.length) return { level: 4, off, look: at, value: d, why: `In this ${a.kind}, the # can only be on these tiles. They share a ${b.kind}, so it is nowhere else in that ${b.kind}.` };
    }
  }
  if (max < 5) return null;
  const sets = (k) => {
    for (const { kind, cells: l } of g.units) {
      const open = l.filter((i) => can[i]);
      if (open.length <= k) continue;
      for (const some of choose(open.filter((i) => count(can[i]) <= k), k)) {
        const m = some.reduce((x, i) => x | can[i], 0);
        if (count(m) !== k) continue;
        const off = cut(open, m, some);
        if (off.length) return { level: k + 3, off, look: some, why: `These ${k === 2 ? "two" : "three"} tiles hold ${list(m)} between them, so no other tile of this ${kind} does.` };
      }
      for (const ds of choose(g.digits.filter((d) => { const c = open.filter((i) => (can[i] >> d) & 1).length; return c > 0 && c <= k; }), k)) {
        const m = ds.reduce((x, d) => x | (1 << d), 0), at = open.filter((i) => can[i] & m);
        if (at.length !== k) continue;
        const off = at.filter((i) => can[i] & ~m).map((i) => [i, can[i] & ~m]);
        if (off.length) return { level: k + 3, off, look: at, why: `In this ${kind}, ${list(m)} fit only on these ${k === 2 ? "two" : "three"} tiles, so nothing else stands there.` };
      }
    }
    return null;
  };
  const pair = sets(2);
  if (pair || max < 6) return pair;
  const three = sets(3);
  if (three) return three;
  for (const [kind, other] of [["row", "column"], ["column", "row"]]) {
    const lines = g.units.filter((u) => u.kind === kind), cross = g.units.filter((u) => u.kind === other);
    for (const d of g.digits) {
      const two = lines.map((u) => u.cells.map((i, k) => ((can[i] >> d) & 1 ? k : -1)).filter((k) => k >= 0)).map((ks, r) => ({ r, ks })).filter((x) => x.ks.length === 2);
      for (const [a, b] of choose(two, 2)) {
        if (a.ks.join() !== b.ks.join()) continue;
        const corners = [a, b].flatMap((x) => x.ks.map((k) => lines[x.r].cells[k]));
        const off = a.ks.flatMap((k) => cut(cross[k].cells, 1 << d, corners));
        if (off.length) return { level: 6, off, look: corners, value: d, why: `In these two ${kind}s, the # stands at two opposite corners of this rectangle. So it is nowhere else in the two ${other}s.` };
      }
    }
  }
  return null;
}

/** The next step of either sort, from what is on the board. */
export function sudokuStep(cells, max = HARDEST, out) {
  const g = geo(sizeOf(cells)), can = candidates(cells, out);
  return place(cells, can, g, max) || ruleOut(cells, can, g, max);
}

/** Solved by such steps alone, never by trying. count[k]: how many steps of level k it took. */
export function sudokuSolve(given, max = HARDEST) {
  const cells = [...given], g = geo(sizeOf(given)), took = Array(HARDEST + 1).fill(0);
  const can = candidates(cells);
  for (;;) {
    const s = place(cells, can, g, max) || ruleOut(cells, can, g, max);
    if (!s) break;
    took[s.level]++;
    if (s.off) { for (const [i, m] of s.off) can[i] &= ~m; continue; }
    cells[s.i] = s.value;
    can[s.i] = 0;
    for (const j of g.peers[s.i]) can[j] &= ~(1 << s.value);
  }
  return { cells, count: took, done: cells.every(Boolean), hardest: took.reduce((h, k, i) => (k ? i : h), 0) };
}

// ---------------- making boards ----------------

/** A full board, by trying numbers in a random order (used by scripts/build-sudoku.mjs too). */
export function fill(rng, n) {
  const g = geo(n), cells = Array(n * n).fill(0);
  const go = () => {
    let at = -1, best = 0, least = 99;
    const can = candidates(cells);
    for (const i of g.all) if (!cells[i] && count(can[i]) < least) { least = count(can[i]); at = i; best = can[i]; }
    if (at < 0) return true;
    for (const d of shuffle(rng, bits(best))) { cells[at] = d; if (go()) return true; }
    cells[at] = 0;
    return false;
  };
  go();
  return cells;
}

// 6 by 6: [hardest step allowed, numbers given]
const SMALL = [[1, 20], [2, 18], [3, 15], [3, 12], [3, 9]];

/** 6 by 6. Numbers leave in pairs, opposite each other, while the rest can still be worked out one by one. */
export function makeSudoku(rng, level = 1) {
  const [most, want] = SMALL[Math.max(1, Math.min(5, level)) - 1];
  const solution = fill(rng, 6), given = [...solution];
  for (const i of shuffle(rng, geo(6).all.slice(0, 18))) {
    if (given.filter(Boolean).length <= want) break;
    const j = 35 - i;
    [given[i], given[j]] = [0, 0];
    if (!sudokuSolve(given, most).done) { given[i] = solution[i]; given[j] = solution[j]; }
  }
  return { n: 6, given, solution };
}

export const LEVELS = ["Easy", "Medium", "Hard", "Expert"];

/**
 * 9 by 9, level 1 to 4. A board that needs one certain kind of thinking is found by searching, too slow for a phone: it comes from
 * sudoku-boards.js, with its numbers renamed and its rows and columns moved about, which keeps it exactly as hard. So there is always another one.
 */
export function makeSudoku9(rng, level = 1) {
  const some = BOARDS[Math.max(1, Math.min(4, level)) - 1];
  const from = some[Math.floor(rng() * some.length)];
  const names = [0, ...shuffle(rng, geo(9).digits)];
  const order = () => shuffle(rng, [0, 1, 2]).flatMap((b) => shuffle(rng, [0, 1, 2]).map((k) => b * 3 + k));
  const rows = order(), cols = order(), turn = rng() < 0.5;
  const given = geo(9).all.map((i) => {
    const r = rows[Math.floor(i / 9)], c = cols[i % 9];
    return names[Number(from[turn ? c * 9 + r : r * 9 + c])];
  });
  return { n: 9, given, solution: sudokuSolve(given).cells };
}

// ---------------- playing ----------------

export const sudokuStart = (p) => [...p.given];
export const sudokuDone = (p, cells) => p.solution.every((x, i) => cells[i] === x);
export const sudokuProgress = (p, cells) => {
  const open = p.given.filter((x) => !x).length;
  return open ? cells.filter((x, i) => x && !p.given[i]).length / open : 1;
};

/** The same number twice where it may be only once. */
export function sudokuClash(p, cells) {
  for (const { kind, cells: l } of geo(p.n).units) for (const i of l) for (const j of l) {
    if (i < j && cells[i] && cells[i] === cells[j]) return { bad: [i, j], value: cells[i], why: `This ${kind} has the # twice.` };
  }
  return null;
}

/** The squares whose number isn't the one that belongs there. */
export const wrongAt = (p, cells) => cells.flatMap((x, i) => (x && x !== p.solution[i] ? [i] : []));

export function sudokuPut(p, cells, i, d) {
  if (i == null || p.given[i]) return cells;
  const next = [...cells];
  next[i] = cells[i] === d ? 0 : d;
  return next;
}

/** A pencilled number on or off. */
export function pencil(notes, i, d) {
  const next = [...notes];
  next[i] ^= 1 << d;
  return next;
}

/** After the number d was put on square i: it leaves the pencil marks of everything that sees it. */
export function tidy(n, notes, i, d) {
  const see = geo(n).peers[i];
  return notes.map((m, j) => (j === i ? 0 : see.includes(j) ? m & ~(1 << d) : m));
}

/**
 * "Show me a step". `#` in `why` stands for the number, so the card can write it in the chosen numerals.
 * → { cells, look, at, value, why } or, when something is only ruled out, { cells, off, look, why }.
 */
export function sudokuHint(p, cells, out) {
  const next = [...cells];
  const wrong = wrongAt(p, cells)[0];
  if (wrong != null) {
    next[wrong] = 0;
    const clash = geo(p.n).peers[wrong].some((j) => cells[j] === cells[wrong]);
    return { cells: next, look: [wrong], at: wrong, value: cells[wrong], why: clash ? "The # is already in this row, column or box." : "The # can't stay here: the rest of the board has no answer with it." };
  }
  const s = sudokuStep(cells, HARDEST, out);
  if (!s) return null;
  if (s.off) return { cells, off: s.off, look: s.look, value: s.value, why: s.why };
  next[s.i] = s.value;
  return { cells: next, look: s.look, at: s.i, value: s.value, why: s.why };
}
