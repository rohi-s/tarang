// Cages: 1 to n once in every row and column, and each outlined cage makes its number with its sign. Pure.
//
// A board is { n, cages: [{ cells, op: "+" | "−" | "×" | "÷" | "", target }], solution: [n*n numbers] }.
// Cells hold 0 (nothing), 1 to n (a number) or less than 0: small pencil marks, minus the sum of 2^(d-1) for each number d.
import { shuffle, randInt, pick } from "../../lib/rng.js";

const bit = (d) => 1 << (d - 1);
const digits = (mask) => { const out = []; for (let d = 1; mask >> (d - 1); d++) if (mask & bit(d)) out.push(d); return out; };
export const marksOf = (x) => (x < 0 ? digits(-x) : []);
const count = (m) => { let k = 0; for (let x = m; x; x &= x - 1) k++; return k; };
export const labelOf = (c) => `${c.target}${c.op}`;

const boards = new WeakMap();
/** { cageOf: [index per square], peers: [squares in the same row or column], lines } */
function partsOf(p) {
  if (!boards.has(p)) {
    const { n } = p;
    const cageOf = Array(n * n).fill(-1);
    p.cages.forEach((c, k) => c.cells.forEach((i) => { cageOf[i] = k; }));
    const lines = Array.from({ length: 2 * n }, (_, k) => ({ kind: k < n ? "row" : "column", cells: Array.from({ length: n }, (__, j) => (k < n ? k * n + j : j * n + k - n)) }));
    const peers = Array.from({ length: n * n }, (_, i) => lines.filter((l) => l.cells.includes(i)).flatMap((l) => l.cells.filter((j) => j !== i)));
    boards.set(p, { cageOf, lines, peers });
  }
  return boards.get(p);
}

/** Does this list of numbers make the cage's number? */
export function makes(c, list) {
  const [a, b] = [Math.max(...list), Math.min(...list)];
  if (c.op === "+") return list.reduce((x, y) => x + y, 0) === c.target;
  if (c.op === "×") return list.reduce((x, y) => x * y, 1) === c.target;
  if (c.op === "−") return a - b === c.target;
  if (c.op === "÷") return a === b * c.target;
  return list[0] === c.target;
}
const result = (c, list) => {
  const [a, b] = [Math.max(...list), Math.min(...list)];
  return { "+": list.reduce((x, y) => x + y, 0), "×": list.reduce((x, y) => x * y, 1), "−": a - b, "÷": a % b ? null : a / b, "": list[0] }[c.op];
};

/** Every way to fill a cage with what its squares can still be. */
function fillings(p, c, can) {
  const { n } = p;
  const out = [];
  const now = [];
  const go = (k, sum, product) => {
    if (k === c.cells.length) { if (makes(c, now)) out.push([...now]); return; }
    const i = c.cells[k];
    for (let d = 1; d <= n; d++) {
      if (!(can[i] & bit(d))) continue;
      if (c.op === "+" && sum + d + (c.cells.length - k - 1) > c.target) break;
      if (c.op === "×" && c.target % (product * d)) continue;
      let clash = false;
      for (let j = 0; j < k && !clash; j++) clash = now[j] === d && (c.cells[j] % n === i % n || Math.floor(c.cells[j] / n) === Math.floor(i / n));
      if (clash) continue;
      now.push(d);
      go(k + 1, sum + d, product * d);
      now.pop();
    }
  };
  go(0, 0, 1);
  return out;
}

// ---------------- the way a person solves it ----------------

const say = (l) => (l.length < 2 ? String(l[0]) : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);

/**
 * The next thing that follows. can[i]: what a square can still be, as bits; val[i]: its number or 0.
 * → { level, i, value } or { level, marks: Map(square → bits) }, with look: [squares] and why; or null
 * memo: while a board is worked out from the start, what a cage can hold only shrinks, so it is kept from step to step.
 */
function step(p, val, can, maxLevel, memo) {
  const { n } = p;
  const { lines, peers } = partsOf(p);
  const open = (i) => !val[i];
  for (let i = 0; i < n * n; i++) {
    if (!open(i) || count(can[i]) !== 1) continue;
    const d = digits(can[i])[0];
    const near = new Set(peers[i].map((j) => val[j]).filter(Boolean));
    return { level: 1, i, value: d, look: [i], why: near.size === n - 1 ? `Its row and column have every other number, so this is ${d}.` : `Nothing but ${d} is left for this square.` };
  }
  const list = [...p.cages].filter((c) => c.cells.some(open)).sort((a, b) => a.cells.filter(open).length - b.cells.filter(open).length);
  let narrow = null;
  const seen = new Map();
  for (const c of list) {
    let kept = memo?.get(c);
    if (!kept || kept.can2.some((m, j) => m & ~can[c.cells[j]])) {
      const ways = kept ? kept.ways.filter((w) => w.every((d, j) => can[c.cells[j]] & bit(d))) : fillings(p, c, can);
      kept = { ways, can2: c.cells.map((_, k) => ways.reduce((m, w) => m | bit(w[k]), 0)) };
      memo?.set(c, kept);
    }
    const { ways, can2 } = kept;
    seen.set(c, ways);
    const left = c.cells.filter(open).length;
    const k = can2.findIndex((m, j) => open(c.cells[j]) && count(m) === 1);
    if (k >= 0) {
      const d = digits(can2[k])[0];
      const level = left < 3 ? 1 : 2;
      if (level <= maxLevel) return { level, i: c.cells[k], value: d, look: c.cells, why: c.cells.length === 1 ? `A square on its own: it is its number, ${d}.` : left === 1 ? `To make ${labelOf(c)}, this square must be ${d}.` : `However you make ${labelOf(c)} here, this square is ${d}.` };
    }
    if (can2.some((m, j) => open(c.cells[j]) && m !== can[c.cells[j]])) {
      const sets = [...new Set(ways.map((w) => w.filter((_, j) => open(c.cells[j])).sort().join()))];
      const level = left > 2 ? 3 : sets.length === 1 ? 1 : 2;
      if (level > maxLevel || (narrow && (narrow.level < level || (narrow.level === level && narrow.sets <= sets.length)))) continue;
      const parts = sets.map((s) => s.split(","));
      narrow = { level, sets: sets.length, marks: new Map(c.cells.flatMap((i, j) => (open(i) && can2[j] !== can[i] ? [[i, can2[j]]] : []))), look: c.cells, why: sets.length === 1
        ? `${labelOf(c)} can only be made with ${say(parts[0])} here.`
        : sets.length < 4 && left === 2 ? `${labelOf(c)} is ${parts.map((s) => s.join(" and ")).join(", or ")} here.`
          : `Only these numbers can make ${labelOf(c)} here.` };
    }
  }
  if (maxLevel >= 2) for (const l of lines) for (let d = 1; d <= n; d++) {
    if (l.cells.some((i) => val[i] === d)) continue;
    const at = l.cells.filter((i) => open(i) && can[i] & bit(d));
    if (at.length === 1) return { level: 2, i: at[0], value: d, look: l.cells, why: `The ${d} of this ${l.kind} fits only here.` };
  }
  if (narrow) return narrow;
  if (maxLevel < 3) return null;
  // a number that a cage always puts into one row is nowhere else in that row
  for (const [c, ways] of seen) for (const l of lines) {
    const inside = c.cells.flatMap((i, k) => (l.cells.includes(i) ? [k] : []));
    if (!inside.length || inside.length === l.cells.length) continue;
    for (let d = 1; d <= n; d++) {
      const rest = l.cells.filter((i) => !c.cells.includes(i) && open(i) && can[i] & bit(d));
      if (rest.length && ways.every((w) => inside.some((k) => w[k] === d))) {
        return { level: 3, marks: new Map(rest.map((i) => [i, can[i] & ~bit(d)])), look: c.cells, why: `${labelOf(c)} always needs the ${d} of this ${l.kind}, so it is in no other square of it.` };
      }
    }
  }
  // two squares with the same two numbers, or three with the same three
  for (const size of [2, 3]) for (const l of lines) {
    const free = l.cells.filter(open);
    for (const i of free) {
      const own = can[i];
      if (count(own) !== size) continue;
      const group = free.filter((j) => (can[j] & ~own) === 0);
      if (group.length !== size) continue;
      const rest = free.filter((j) => !group.includes(j) && can[j] & own);
      if (rest.length) return { level: size + 1, marks: new Map(rest.map((j) => [j, can[j] & ~own])), look: group, why: `These ${size === 2 ? "two" : "three"} squares take ${say(digits(own))} between them, so the rest of the ${l.kind} has none of those.` };
    }
  }
  return null;
}

/** Put a number down and strike it from the marks of its row and column. */
function put(p, val, can, i, d) {
  val[i] = d;
  can[i] = bit(d);
  for (const j of partsOf(p).peers[i]) can[j] &= ~bit(d);
}

/** Work it out from an empty page. → { done, count: steps of each level } */
export function cageSolve(p, maxLevel = 9) {
  const val = Array(p.n * p.n).fill(0);
  const can = val.map(() => (1 << p.n) - 1);
  const steps = [0, 0, 0, 0, 0];
  const memo = new Map();
  for (let s = step(p, val, can, maxLevel, memo); s; s = step(p, val, can, maxLevel, memo)) {
    steps[s.level]++;
    if (s.value) put(p, val, can, s.i, s.value);
    else s.marks.forEach((m, i) => { can[i] = m; });
    if (can.includes(0)) break;
  }
  return { done: val.every((x, i) => x === p.solution[i]), count: steps };
}

// ---------------- making one ----------------

function square(rng, n) {
  const [r, c, s] = [0, 0, 0].map(() => shuffle(rng, Array.from({ length: n }, (_, i) => i)));
  return Array.from({ length: n * n }, (_, i) => s[(r[Math.floor(i / n)] + c[i % n]) % n] + 1);
}

/** Cages of the wanted sizes, grown square by square. */
function cut(rng, n, sizes) {
  const of = Array(n * n).fill(-1);
  const cages = [];
  const beside = (i) => [i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < n * n);
  for (const i of shuffle(rng, [...of.keys()])) {
    if (of[i] >= 0) continue;
    const want = pick(rng, sizes);
    const cells = [i];
    of[i] = cages.length;
    while (cells.length < want) {
      const free = cells.flatMap(beside).filter((j) => of[j] < 0);
      if (!free.length) break;
      const j = pick(rng, free);
      of[j] = cages.length;
      cells.push(j);
    }
    cages.push(cells.sort((a, b) => a - b));
  }
  return cages;
}

function sign(rng, list, ops) {
  if (list.length === 1) return { op: "", target: list[0] };
  const [a, b] = [Math.max(...list), Math.min(...list)];
  const can = list.length === 2
    ? [ops.includes("÷") && a % b === 0 && a !== b && "÷", ops.includes("÷") && a % b === 0 && a !== b && "÷", ops.includes("−") && a !== b && "−", ops.includes("×") && "×", ops.includes("+") && "+"].filter(Boolean)
    : [ops.includes("×") && "×", ops.includes("×") && list.reduce((x, y) => x * y, 1) < 100 && "×", "+"].filter(Boolean);
  const op = pick(rng, can);
  return { op, target: result({ op }, list) };
}

// [n, signs, sizes of the cages (one is drawn for each), hardest step allowed, how many harder steps at least, squares on their own at most]
const LEVELS = [
  [4, "+−", [2, 2, 2, 3], 2, 0, 3],
  [4, "+−×÷", [2, 2, 3, 3], 3, 1, 2],
  [5, "+−×÷", [2, 2, 2, 3, 3], 3, 3, 2],
  [6, "+−×÷", [2, 2, 2, 3, 3], 4, 5, 2],
  [6, "+−×÷", [2, 2, 3, 3, 4], 4, 9, 1],
];

export function makeCages(rng, level = 1) {
  const [n, ops, sizes, most, least, alone] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  let spare = null;
  for (let tries = 0, solved = 0; tries < 2000; tries++) {
    const solution = square(rng, n);
    const cages = cut(rng, n, sizes).map((cells) => ({ cells, ...sign(rng, cells.map((i) => solution[i]), ops) }));
    if (cages.filter((c) => c.cells.length === 1).length > alone) continue;
    const p = { n, cages, solution };
    const { done, count: k } = cageSolve(p, most);
    if (!done) continue;
    const hard = k[3] + 2 * k[4];
    if (hard >= least) return p;
    if (!spare || hard > spare.hard) spare = { p, hard };
    if (++solved > 8) break;
  }
  return spare?.p;
}

// ---------------- playing ----------------

export const cagesStart = (p) => Array(p.n * p.n).fill(0);
export const cagesDone = (p, cells) => p.solution.every((x, i) => cells[i] === x);
export const cagesProgress = (p, cells) => cells.filter((x, i) => x === p.solution[i]).length / cells.length;

/** The same number twice in a line, or a full cage that makes something else. → { bad, why } or null */
export function cageClash(p, cells) {
  for (const { kind, cells: l } of partsOf(p).lines) for (const i of l) for (const j of l) {
    if (i < j && cells[i] > 0 && cells[i] === cells[j]) return { bad: [i, j], why: `This ${kind} has the ${cells[i]} twice.` };
  }
  for (const c of p.cages) {
    const list = c.cells.map((i) => cells[i]);
    if (list.some((x) => x <= 0) || makes(c, list)) continue;
    const r = result(c, list);
    return { bad: c.cells, why: c.op === "" ? `This square must be ${c.target}.` : r === null ? `${say(list)} don't divide evenly.` : `This cage makes ${r}, not ${c.target}.` };
  }
  return null;
}

/** A number into a square (the same again takes it out), or a small pencil mark. */
export function cagePut(p, cells, i, d, small = false) {
  if (i == null) return cells;
  const next = [...cells];
  if (small) { const m = (cells[i] < 0 ? -cells[i] : 0) ^ bit(d); next[i] = m ? -m : 0; return next; }
  next[i] = cells[i] === d ? 0 : d;
  if (next[i]) strike(p, next, i, d);
  return next;
}
function strike(p, cells, i, d) {
  for (const j of partsOf(p).peers[i]) if (cells[j] < 0) { const m = -cells[j] & ~bit(d); cells[j] = m ? -m : 0; }
}

/** One step, with its reason: a number, or the small numbers that are left for some squares. → { cells, look, at, why } */
export function cagesHint(p, cells) {
  const next = [...cells];
  const wrong = cells.findIndex((x, i) => x > 0 && x !== p.solution[i]);
  if (wrong >= 0) {
    next[wrong] = 0;
    const c = p.cages[partsOf(p).cageOf[wrong]];
    const twice = partsOf(p).peers[wrong].some((j) => cells[j] === cells[wrong]);
    const can = p.solution.map((_, i) => (i === wrong ? bit(cells[i]) : (1 << p.n) - 1));
    return { cells: next, look: [wrong], at: wrong, why: twice ? `The ${cells[wrong]} is already in this row or column.` : !fillings(p, c, can).length ? `With a ${cells[wrong]} here, ${labelOf(c)} can't be made.` : `The ${cells[wrong]} can't stay here: the rest of the page doesn't come out with it.` };
  }
  const lost = cells.findIndex((x, i) => x < 0 && !(-x & bit(p.solution[i])));
  if (lost >= 0) {
    next[lost] = 0;
    return { cells: next, look: [lost], at: lost, why: "These small numbers leave out one that is still possible, so they are rubbed out." };
  }
  const val = cells.map((x) => Math.max(0, x));
  const can = cells.map((x, i) => (x > 0 ? bit(x) : partsOf(p).peers[i].reduce((m, j) => (val[j] ? m & ~bit(val[j]) : m), x < 0 ? -x : (1 << p.n) - 1)));
  const s = step(p, val, can, 9);
  if (!s) return null;
  if (s.value) { next[s.i] = s.value; strike(p, next, s.i, s.value); }
  else s.marks.forEach((m, i) => { next[i] = -m; });
  return { cells: next, look: s.look, at: s.i ?? s.look[0], why: s.why };
}
