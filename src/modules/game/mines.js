// Mines: every number counts the mines in the (up to eight) squares around it. Nobody ever has to guess. Pure.
//
// A board is { w, h, mines: [squares], first: the square that is open at the start }.
// Cells hold 0 (covered), 1 (open; on a mine: it went off) or 2 (marked by you).
import { randInt } from "../../lib/rng.js";

export const OPEN = 1;
export const MARK = 2;

const around = new Map();
/** The squares around each square, for a board w wide and h high. */
export function near(w, h) {
  const k = w * 100 + h;
  if (!around.has(k)) {
    around.set(k, Array.from({ length: w * h }, (_, i) => {
      const [r, c, out] = [Math.floor(i / w), i % w, []];
      for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if ((y !== r || x !== c) && y >= 0 && x >= 0 && y < h && x < w) out.push(y * w + x);
      return out;
    }));
  }
  return around.get(k);
}

const fields = new WeakMap();
/** { mine: [bool], num: [mines around] } of a board. */
export function fieldOf(p) {
  if (!fields.has(p)) {
    const mine = Array(p.w * p.h).fill(false);
    p.mines.forEach((i) => { mine[i] = true; });
    fields.set(p, { mine, num: near(p.w, p.h).map((l) => l.reduce((a, j) => a + (mine[j] ? 1 : 0), 0)) });
  }
  return fields.get(p);
}

/** Open a square in `cells` (changed in place); a square with nothing around it opens its neighbours too. */
function open(p, cells, i) {
  const { mine, num } = fieldOf(p);
  const all = near(p.w, p.h);
  const queue = [i];
  cells[i] = OPEN;
  while (queue.length) {
    const k = queue.pop();
    if (mine[k] || num[k]) continue;
    for (const j of all[k]) if (cells[j] !== OPEN) { cells[j] = OPEN; queue.push(j); }
  }
}

// ---------------- the way a person solves it ----------------

const WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const word = (k) => WORD[k] ?? String(k);
const many = (k) => `${word(k)} ${k === 1 ? "mine" : "mines"}`;

/** Numbers that still have covered squares around them: { i, n: what it says, need, un: [covered] } */
function openNumbers(p, cells, known) {
  const { mine, num } = fieldOf(p);
  const all = near(p.w, p.h);
  const out = [];
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== OPEN || mine[i] || !num[i]) continue;
    const un = [];
    let need = num[i];
    for (const j of all[i]) if (known[j]) need--; else if (cells[j] !== OPEN) un.push(j);
    if (un.length) out.push({ i, n: num[i], need, un });
  }
  return out;
}

/** Numbers that share no square with each other and need all the mines that are left (or leave just enough room for the others). */
function countUp(list, covered, left) {
  const used = new Set();
  const set = [];
  let budget = 4000;
  const go = (from, sum, room) => {
    if (--budget < 0) return null;
    if (room && set.length && sum === left) return { set: [...set], safe: covered.filter((i) => !used.has(i)), mines: [] };
    if (room && set.length && left - sum === room) return { set: [...set], safe: [], mines: covered.filter((i) => !used.has(i)) };
    for (let k = from; k < list.length; k++) {
      const a = list[k];
      if (a.need + sum > left || a.un.some((i) => used.has(i))) continue;
      a.un.forEach((i) => used.add(i));
      set.push(a);
      const found = go(k + 1, sum + a.need, room - a.un.length);
      if (found) return found;
      set.pop();
      a.un.forEach((i) => used.delete(i));
    }
    return null;
  };
  return go(0, 0, covered.length);
}

/**
 * The next thing the open numbers say. `known[i]`: this square is known to be a mine.
 * → { level, safe: [squares], mines: [squares], look: [numbers], why } or null
 * Levels: 1 one number, 2 a number inside another, 3 two that overlap, 4 the mines that are left.
 */
export function mineStep(p, cells, known, maxLevel = 9) {
  const list = openNumbers(p, cells, known);
  const it = (level, safe, mines, look, why) => ({ level, safe, mines, look, why });
  for (const a of list) if (!a.need) return it(1, a.un, [], [a.i], a.n === 1 ? "This 1 has its mine already, so the rest around it is safe." : `This ${a.n} has all its mines already, so the rest around it is safe.`);
  for (const a of list) if (a.need === a.un.length) {
    const k = a.un.length;
    const end = k === 1 ? "that is a mine" : k === 2 ? "both are mines" : "all of them are mines";
    return it(1, [], a.un, [a.i], a.need === a.n ? `This ${a.n} touches only ${word(k)} covered ${k === 1 ? "square" : "squares"}, so ${end}.` : `This ${a.n} still needs ${many(k)} and has only ${word(k)} covered ${k === 1 ? "square" : "squares"} left, so ${end}.`);
  }
  if (maxLevel < 2) return null;
  let best = null;
  const at = new Map();
  list.forEach((a) => a.un.forEach((i) => at.set(i, [...(at.get(i) || []), a])));
  for (const x of list) {
    const others = new Set(x.un.flatMap((i) => at.get(i)));
    for (const y of others) {
      if (y === x) continue;
      const onlyX = x.un.filter((i) => !y.un.includes(i));
      if (x.need - y.need !== onlyX.length) continue;
      const onlyY = y.un.filter((i) => !x.un.includes(i));
      if (!onlyX.length && !onlyY.length) continue;
      const level = onlyX.length && onlyY.length ? 3 : 2;
      if (level > maxLevel || (best && best.level <= level)) continue;
      const k = onlyX.length;
      best = it(level, onlyY, onlyX, [x.i, y.i], !k
        ? `Wherever the ${x.n} has its ${x.need === 1 ? "mine" : "mines"}, the ${y.n} touches ${x.need === 1 ? "it" : "them"} too. That is all it needs: its other ${onlyY.length === 1 ? "square is" : "squares are"} safe.`
        : `The ${x.n} needs ${many(k)} more than the ${y.n}, and has just ${word(k)} ${k === 1 ? "square" : "squares"} to itself: ${k === 1 ? "a mine" : "mines"}.${onlyY.length ? " The other side is safe." : ""}`);
      if (level === 2) return best;
    }
  }
  if (best || maxLevel < 4) return best;
  const covered = [];
  let left = p.mines.length;
  for (let i = 0; i < cells.length; i++) if (known[i]) left--; else if (cells[i] !== OPEN) covered.push(i);
  if (!covered.length) return null;
  if (!left) return it(4, covered, [], [], "All the mines are found, so every other square is safe.");
  if (left === covered.length) return it(4, [], covered, [], `${left === 1 ? "One mine is" : `${left} mines are`} left, and just as many covered squares.`);
  if (list.length > 16) return null;
  const c = countUp(list, covered, left);
  if (!c) return null;
  return it(4, c.safe, c.mines, c.set.map((a) => a.i), c.safe.length
    ? `${left === 1 ? "Only one mine is left, and it is" : `Only ${left} mines are left, and all are`} beside ${c.set.length === 1 ? "this number" : "these numbers"}: every other square is safe.`
    : `${left} mines are left. ${c.set.length === 1 ? "This number takes" : "These numbers take"} ${word(left - c.mines.length)}, and the other squares are just enough for the rest.`);
}

/** Work it out from the start. → { done, count: steps of each level } */
export function mineSolve(p, maxLevel = 9) {
  const cells = minesStart(p);
  const known = Array(cells.length).fill(false);
  const count = [0, 0, 0, 0, 0];
  for (;;) {
    const s = mineStep(p, cells, known, maxLevel);
    if (!s) break;
    count[s.level]++;
    s.mines.forEach((i) => { known[i] = true; });
    s.safe.forEach((i) => { if (cells[i] !== OPEN) open(p, cells, i); });
  }
  return { done: minesDone(p, cells), count };
}

// [wide, high, mines, hardest step allowed, how much of the harder steps it needs at least]
const LEVELS = [[7, 8, 8, 1, 0], [7, 9, 10, 2, 2], [8, 10, 14, 3, 5], [9, 11, 19, 4, 8], [9, 12, 22, 4, 12]];

export function makeMines(rng, level = 1) {
  const [w, h, k, most, least] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  const all = near(w, h);
  let spare = null;
  for (let tries = 0, solved = 0; tries < 4000; tries++) {
    // the first open square lies inside, with nothing around it
    const first = (1 + randInt(rng, h - 2)) * w + 1 + randInt(rng, w - 2);
    const free = [];
    for (let i = 0; i < w * h; i++) if (i !== first && !all[first].includes(i)) free.push(i);
    for (let i = 0; i < k; i++) { const j = i + randInt(rng, free.length - i); [free[i], free[j]] = [free[j], free[i]]; }
    const p = { w, h, mines: free.slice(0, k).sort((a, b) => a - b), first };
    // an open start, but not half the board; and no block of mines without a number
    const start = minesStart(p).filter(Boolean).length;
    if (start > w * h * 0.42) continue;
    const { done, count } = mineSolve(p, most);
    if (!done) continue;
    const hard = count[2] + 3 * count[3] + 3 * count[4];
    if (hard >= least) return p;
    if (!spare || hard > spare.hard) spare = { p, hard };
    if (++solved > 20) break;
  }
  return spare?.p;
}

// ---------------- playing ----------------

export function minesStart(p) {
  const cells = Array(p.w * p.h).fill(0);
  open(p, cells, p.first);
  return cells;
}
export const minesDone = (p, cells) => { const { mine } = fieldOf(p); return cells.every((x, i) => mine[i] || x === OPEN); };
/** The mines that went off. */
export const minesHit = (p, cells) => p.mines.filter((i) => cells[i] === OPEN);
export const minesLeft = (p, cells) => p.mines.length - cells.reduce((a, x) => a + (x === MARK ? 1 : 0), 0) - minesHit(p, cells).length;
export function minesProgress(p, cells) {
  const { mine } = fieldOf(p);
  const [begun, now] = [minesStart(p), cells].map((l) => l.reduce((a, x, i) => a + (x === OPEN && !mine[i] ? 1 : 0), 0));
  const all = cells.length - p.mines.length;
  return now === all ? 1 : Math.max(0, (now - begun) / (all - begun));
}

/** Marks and mines that went off, around a square. */
const marksAround = (p, cells, i) => near(p.w, p.h)[i].filter((j) => cells[j] === MARK || (cells[j] === OPEN && fieldOf(p).mine[j]));

/**
 * What a finger does. `mark`: set or take away a mark instead of opening.
 * A number that has all its marks opens the rest around it. → { cells, hit: [mines that went off now], no: why nothing happened }
 */
export function minesTap(p, cells, i, mark = false) {
  const { mine, num } = fieldOf(p);
  const next = [...cells];
  if (cells[i] !== OPEN) {
    if (mark) { next[i] = cells[i] === MARK ? 0 : MARK; return { cells: next, hit: [] }; }
    if (cells[i] === MARK) return { cells, hit: [], no: "Marked as a mine, so it stays closed. Hold it to take the mark away." };
    open(p, next, i);
    return { cells: next, hit: mine[i] ? [i] : [] };
  }
  if (mine[i] || !num[i]) return { cells, hit: [] };
  const rest = near(p.w, p.h)[i].filter((j) => !cells[j]);
  if (!rest.length) return { cells, hit: [] };
  const has = marksAround(p, cells, i).length;
  if (has !== num[i]) return { cells, hit: [], no: has < num[i] ? `Once ${num[i] === 1 ? "its mine is" : "all its mines are"} marked, tapping this ${num[i]} opens the rest around it.` : null };
  rest.forEach((j) => { if (next[j] !== OPEN) open(p, next, j); });
  return { cells: next, hit: rest.filter((j) => mine[j]) };
}

/** A number with more marks around it than it says. → { bad, why } or null */
export function mineClash(p, cells) {
  const { mine, num } = fieldOf(p);
  if (!cells.includes(MARK)) return null;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== OPEN || mine[i]) continue;
    const has = marksAround(p, cells, i);
    if (has.length > num[i]) return { bad: [i, ...has.filter((j) => cells[j] === MARK)], why: `${has.length === 2 ? "Two" : has.length} mines around this ${num[i]}: one mark too many.` };
  }
  return null;
}

/** One step, with its reason. → { cells, look, at, why } */
export function minesHint(p, cells) {
  const { mine } = fieldOf(p);
  const next = [...cells];
  const wrong = cells.findIndex((x, i) => x === MARK && !mine[i]);
  if (wrong >= 0) {
    next[wrong] = 0;
    const full = mineClash(p, cells)?.bad;
    return { cells: next, look: full?.includes(wrong) ? [full[0]] : [wrong], at: wrong, why: full?.includes(wrong) ? `Too many marks around this ${fieldOf(p).num[full[0]]}, and this one is wrong.` : "This mark is wrong: the numbers around it have their mines elsewhere." };
  }
  const known = cells.map((x, i) => x === MARK || (x === OPEN && mine[i]));
  const s = mineStep(p, cells, known);
  if (!s) return null;
  s.mines.forEach((i) => { next[i] = MARK; });
  s.safe.forEach((i) => { if (next[i] !== OPEN) open(p, next, i); });
  return { cells: next, look: s.look.length ? s.look : [...s.mines, ...s.safe], at: s.safe[0] ?? s.mines[0], why: s.why };
}
