// Suns and moons: three of each in every row and column of a 6 by 6 board, never three alike side by side.
// Some neighbours carry a sign: they match (=) or they differ (×). Pure.
//
// A board is { n: 6, given: [36 × 0|1|2], signs: [[a, b, same]], solution: [36 × 1|2] }. 1 = sun, 2 = moon.
import { shuffle } from "../../lib/rng.js";

export const SUN = 1;
export const MOON = 2;
const N = 6;
const HALF = N / 2;
const other = (x) => 3 - x;
const NAME = { 1: "sun", 2: "moon" };

const ROWS = Array.from({ length: N }, (_, r) => ({ kind: "row", cells: Array.from({ length: N }, (__, c) => r * N + c) }));
const COLS = Array.from({ length: N }, (_, c) => ({ kind: "column", cells: Array.from({ length: N }, (__, r) => r * N + c) }));
const LINES = [...ROWS, ...COLS];

/** The 14 fillings of a line: three of each, never three alike in a row. */
export const FILLINGS = Array.from({ length: 1 << N }, (_, m) => Array.from({ length: N }, (__, i) => ((m >> i) & 1 ? SUN : MOON)))
  .filter((l) => l.filter((x) => x === SUN).length === HALF && !l.some((x, i) => i > 1 && x === l[i - 1] && x === l[i - 2]));

function randomGrid(rng) {
  const cells = [];
  const go = (r) => {
    if (r === N) return true;
    for (const f of shuffle(rng, FILLINGS)) {
      let ok = true;
      for (let c = 0; c < N && ok; c++) {
        const col = [...Array(r).keys()].map((x) => cells[x * N + c]).concat(f[c]);
        ok = col.filter((x) => x === f[c]).length <= HALF && !(r > 1 && col[r] === col[r - 1] && col[r] === col[r - 2]);
      }
      if (!ok) continue;
      cells.splice(r * N, N, ...f);
      if (go(r + 1)) return true;
      cells.length = r * N;
    }
    return false;
  };
  go(0);
  return cells;
}

// ---------------- the way a person solves it ----------------

/** The next square that follows. → { level, i, value, look, why } or null */
export function sunStep(p, cells, maxLevel = 9) {
  const is = (i, value, level, look, why) => ({ level, i, value, look, why });
  // a neighbour across a sign
  for (const [a, b, same] of p.signs) for (const [x, y] of [[a, b], [b, a]]) {
    if (cells[x] && !cells[y]) {
      const v = same ? cells[x] : other(cells[x]);
      return is(y, v, 1, [x, y], same ? `The = says these two match, so this is a ${NAME[v]}.` : `The × says these two differ, so this is a ${NAME[v]}.`);
    }
  }
  for (const { cells: l } of LINES) for (let k = 0; k < N - 1; k++) {
    const [a, b] = [l[k], l[k + 1]];
    if (cells[a] && cells[a] === cells[b]) for (const e of [l[k - 1], l[k + 2]]) {
      if (e !== undefined && !cells[e]) return is(e, other(cells[a]), 1, [a, b, e], `Two ${NAME[cells[a]]}s side by side, so a ${NAME[other(cells[a])]} comes next.`);
    }
    const c = l[k + 2];
    if (c !== undefined && cells[a] && cells[a] === cells[c] && !cells[b]) return is(b, other(cells[a]), 1, [a, b, c], `Between two ${NAME[cells[a]]}s there must be a ${NAME[other(cells[a])]}.`);
  }
  for (const { kind, cells: l } of LINES) for (const v of [SUN, MOON]) {
    if (l.filter((i) => cells[i] === v).length === HALF) {
      const e = l.find((i) => !cells[i]);
      if (e !== undefined) return is(e, other(v), 1, l, `This ${kind} has its three ${NAME[v]}s, so the rest are ${NAME[other(v)]}s.`);
    }
  }
  if (maxLevel < 2) return null;
  // a pair joined by = beside a known square, and × pairs count as one of each: all the ways to fill the line agree
  let best = null;
  for (const { kind, cells: l } of LINES) {
    const open = l.filter((i) => !cells[i]);
    if (!open.length || open.length === N) continue;
    const signs = p.signs.filter(([a, b]) => l.includes(a) && l.includes(b)).map(([a, b, s]) => [l.indexOf(a), l.indexOf(b), s]);
    const fits = FILLINGS.filter((f) => l.every((i, k) => !cells[i] || cells[i] === f[k]) && signs.every(([a, b, s]) => (f[a] === f[b]) === !!s));
    if (!fits.length) return { level: 0, dead: true, look: l, why: `this ${kind} can't be finished` };
    const k = l.findIndex((i, x) => !cells[i] && fits.every((f) => f[x] === fits[0][x]));
    const level = open.length <= 3 ? 2 : 3;
    if (k >= 0 && level <= maxLevel && (!best || level < best.level)) {
      const v = fits[0][k];
      best = is(l[k], v, level, l, `A ${NAME[other(v)]} here would leave this ${kind} no way to finish, so it is a ${NAME[v]}.`);
    }
  }
  return best;
}

/** Fill what follows. → { cells, grade, steps by level } */
export function sunSolve(p, maxLevel = 9, from = p.given) {
  const cells = [...from];
  let grade = 0;
  const count = [0, 0, 0, 0];
  for (;;) {
    const s = sunStep(p, cells, maxLevel);
    if (!s || s.dead) return { cells, grade, count, done: !s?.dead && cells.every(Boolean) };
    cells[s.i] = s.value;
    count[s.level]++;
    grade = Math.max(grade, s.level);
  }
}

// [hardest step allowed, least hard steps needed, given squares, signs at the start]
const LEVELS = [[1, 0, 9, 8], [2, 1, 7, 8], [2, 3, 6, 7], [3, 2, 5, 7], [3, 4, 3, 7]];

export function makeSuns(rng, level = 1) {
  const [most, least, wantGiven, wantSigns] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  let spare = null;
  for (let tries = 0; tries < 12; tries++) {
    const solution = randomGrid(rng);
    const edges = shuffle(rng, [...solution.keys()].flatMap((i) => [i % N < N - 1 ? [i, i + 1] : null, i < N * (N - 1) ? [i, i + N] : null].filter(Boolean)));
    const signs = edges.slice(0, wantSigns).map(([a, b]) => [a, b, solution[a] === solution[b] ? 1 : 0]);
    const given = Array(N * N).fill(0);
    shuffle(rng, [...given.keys()]).slice(0, wantGiven).forEach((i) => { given[i] = solution[i]; });
    const p = { n: N, given, signs, solution };
    // what a person couldn't work out is given
    for (let s = sunSolve(p, most); !s.done; s = sunSolve(p, most)) {
      const stuck = shuffle(rng, s.cells.flatMap((x, i) => (x ? [] : [i])));
      given[stuck[0]] = solution[stuck[0]];
    }
    // and what isn't needed goes, down to the number this level wants
    for (const i of shuffle(rng, given.flatMap((x, i2) => (x ? [i2] : [])))) {
      if (given.filter(Boolean).length <= wantGiven) break;
      given[i] = 0;
      if (!sunSolve(p, most).done) given[i] = solution[i];
    }
    const { count } = sunSolve(p, most);
    if (count[2] + count[3] >= least) return p;
    spare = spare || p;
  }
  return spare;
}

// ---------------- playing ----------------

export const sunsStart = (p) => [...p.given];
export const sunsDone = (p, cells) => p.solution.every((x, i) => cells[i] === x);

/** A broken rule. → { bad, why } or null */
export function sunClash(p, cells) {
  for (const { cells: l } of LINES) for (let k = 0; k < N - 2; k++) {
    const t = l.slice(k, k + 3);
    if (cells[t[0]] && cells[t[0]] === cells[t[1]] && cells[t[0]] === cells[t[2]]) return { bad: t, why: `Three ${NAME[cells[t[0]]]}s side by side.`, end: `three ${NAME[cells[t[0]]]}s side by side` };
  }
  for (const [a, b, same] of p.signs) if (cells[a] && cells[b] && (cells[a] === cells[b]) !== !!same) return { bad: [a, b], why: same ? "The = says these two match." : "The × says these two differ.", end: `two squares that break the ${same ? "=" : "×"} between them` };
  for (const { kind, cells: l } of LINES) for (const v of [SUN, MOON]) {
    const has = l.filter((i) => cells[i] === v);
    if (has.length > HALF) return { bad: has, why: `Four ${NAME[v]}s in one ${kind}: there are only three.`, end: `four ${NAME[v]}s in one ${kind}` };
  }
  return null;
}

/** What a tap does: sun, moon, nothing. */
export function sunTap(p, cells, i) {
  if (p.given[i]) return cells;
  const next = [...cells];
  next[i] = (cells[i] + 1) % 3;
  return next;
}

export function sunsHint(p, cells) {
  const next = [...cells];
  const wrong = cells.findIndex((x, i) => x && x !== p.solution[i]);
  if (wrong >= 0) {
    // the reason: with this one and what is given, follow the rules until something breaks
    const far = sunSolve(p, 9, p.given.map((x, i) => x || (i === wrong ? cells[i] : 0))).cells;
    const end = sunClash(p, far)?.end || (sunStep(p, far)?.dead && "a line that can't be finished");
    next[wrong] = 0;
    const it = NAME[cells[wrong]];
    return { cells: next, look: [wrong], at: wrong, why: end ? `This ${it} can't stay: follow it further and you get ${end}.` : `This ${it} can't stay: the board has no answer with it.` };
  }
  const s = sunStep(p, cells);
  if (!s || s.dead) return null;
  next[s.i] = s.value;
  return { cells: next, look: s.look, at: s.i, why: s.why };
}
