// Crowns: one crown in every row, column and coloured region, and no two may touch. Pure.
//
// A board is { n, regions: [n*n region numbers], colours: [colour of region 0…], solution: [crown's column in row 0…] }.
// Cells hold 0 (nothing), 1 (ruled out by you) or 2 (a crown).
import { randInt, shuffle } from "../../lib/rng.js";

export const DOT = 1;
export const CROWN = 2;

/** The stones, darkest first: they differ in lightness, so they stay apart without colour vision. */
export const STONES = ["purple", "red", "blue", "green", "pink", "yellow", "white"];

/** Every way to put one crown in each row and column without two touching, as columns per row. */
const layouts = new Map();
export function crownLayouts(n) {
  if (layouts.has(n)) return layouts.get(n);
  const out = [];
  const go = (row) => {
    if (row.length === n) { out.push(row); return; }
    for (let c = 0; c < n; c++) if (!row.includes(c) && (!row.length || Math.abs(row.at(-1) - c) > 1)) go([...row, c]);
  };
  go([]);
  layouts.set(n, out);
  return out;
}

const sides = new Map();
const around4 = (n, i) => {
  if (!sides.has(n)) {
    sides.set(n, Array.from({ length: n * n }, (_, k) => {
      const [r, c] = [Math.floor(k / n), k % n];
      return [r > 0 && k - n, r < n - 1 && k + n, c > 0 && k - 1, c < n - 1 && k + 1].filter((x) => x !== false);
    }));
  }
  return sides.get(n)[i];
};

/** Is region g still one piece when `without` leaves it? */
function connected(n, regions, g, without) {
  const cells = regions.flatMap((x, i) => (x === g && i !== without ? [i] : []));
  if (!cells.length) return false;
  const seen = new Set([cells[0]]);
  const queue = [cells[0]];
  while (queue.length) for (const j of around4(n, queue.pop())) if (regions[j] === g && j !== without && !seen.has(j)) { seen.add(j); queue.push(j); }
  return seen.size === cells.length;
}

/** The layouts that also give every region one crown (stops after `max`; `not` = one to leave out). */
export function crownSolutions(n, regions, max = Infinity, not = null) {
  const out = [];
  for (const l of crownLayouts(n)) {
    let used = 0;
    let r = 0;
    for (; r < n; r++) {
      const bit = 1 << regions[r * n + l[r]];
      if (used & bit) break;
      used |= bit;
    }
    if (r === n && !(not && l.every((c, k) => c === not[k]))) { out.push(l); if (out.length >= max) break; }
  }
  return out;
}

/** Regions that grow from the crowns, each at its own speed, so that small ones give a way in. */
function growRegions(rng, n, solution) {
  const regions = Array(n * n).fill(-1);
  const edge = solution.map(() => []);
  const take = (i, g) => { regions[i] = g; for (const j of around4(n, i)) if (regions[j] < 0) edge[g].push(j); };
  solution.forEach((c, r) => { regions[r * n + c] = r; });
  solution.forEach((c, r) => take(r * n + c, r));
  const speed = solution.map(() => 0.15 + rng() ** 1.6);
  for (let left = n * n - n; left > 0;) {
    const can = speed.map((v, g) => (edge[g].length ? v : 0));
    let x = rng() * can.reduce((a, v) => a + v, 0);
    let g = can.findIndex((v) => (x -= v) < 0);
    if (g < 0) g = can.findIndex((v) => v > 0);
    const at = randInt(rng, edge[g].length);
    const i = edge[g][at];
    edge[g][at] = edge[g].at(-1);
    edge[g].pop();
    if (regions[i] < 0) { take(i, g); left--; }
  }
  return regions;
}

/** Change single squares until only `solution` is left. Null when it doesn't get there. */
function makeUnique(rng, n, regions, solution) {
  for (let tries = 0; tries < 40; tries++) {
    const other = crownSolutions(n, regions, 8, solution);
    if (!other.length) return regions;
    const q = other[randInt(rng, other.length)];
    // giving one of its squares to a neighbour leaves that region two crowns, so this other answer is gone
    let changed = false;
    for (const r of shuffle(rng, [...q.keys()].filter((x) => q[x] !== solution[x]))) {
      const i = r * n + q[r];
      const to = [...new Set(around4(n, i).map((j) => regions[j]))].filter((g) => g !== regions[i]);
      if (!to.length || !connected(n, regions, regions[i], i)) continue;
      regions[i] = to[randInt(rng, to.length)];
      changed = true;
      break;
    }
    if (!changed) return null;
  }
  return null;
}

// ---------------- the way a person solves it ----------------

const where = (n, u) => (u.kind === "row" ? "this row" : u.kind === "col" ? "this column" : null);
export const attacks = (n, regions, a, b) => {
  if (a === b) return false;
  const [ra, ca, rb, cb] = [Math.floor(a / n), a % n, Math.floor(b / n), b % n];
  return ra === rb || ca === cb || regions[a] === regions[b] || (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1);
};

function unitsOf(p) {
  if (p.units) return p.units;
  const { n, regions } = p;
  const all = [...regions.keys()];
  const units = [
    ...Array.from({ length: n }, (_, g) => ({ kind: "region", id: g, cells: all.filter((i) => regions[i] === g) })),
    ...Array.from({ length: n }, (_, r) => ({ kind: "row", id: r, cells: all.filter((i) => Math.floor(i / n) === r) })),
    ...Array.from({ length: n }, (_, c) => ({ kind: "col", id: c, cells: all.filter((i) => i % n === c) })),
  ];
  return units;
}

const stoneOf = (p, g) => STONES[p.colours?.[g] ?? g];
const list = (names) => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/**
 * The next thing that follows from the crowns set so far. `out` = squares known to be empty.
 * → { level, crown | dots: [cells], look: [cells], why } or null
 */
export function crownStep(p, crowns, out, maxLevel = 9) {
  const { n, regions } = p;
  const units = p.units || unitsOf(p);
  const free = new Set();
  for (let i = 0; i < n * n; i++) if (!out.has(i) && !crowns.some((k) => k === i || attacks(n, regions, k, i))) free.add(i);
  const open = units.map((u) => ({ ...u, has: u.cells.some((i) => crowns.includes(i)), left: u.cells.filter((i) => free.has(i)) })).filter((u) => !u.has);
  const name = (u) => where(n, u) || `the ${stoneOf(p, u.id)} region`;
  const Name = (u) => { const s = name(u); return s[0].toUpperCase() + s.slice(1); };

  const dead = open.find((u) => !u.left.length);
  if (dead) return { level: 0, dead: true, look: dead.cells, why: `${Name(dead)} has no square left` };
  const single = open.find((u) => u.left.length === 1);
  if (single) return { level: 1, crown: single.left[0], look: single.cells, why: `${Name(single)} has only this square left.` };

  // all of a unit's squares lie in another unit: the rest of that other one is out
  if (maxLevel >= 2) {
    const found = [];
    for (const a of open) for (const b of open) {
      if (a.kind === b.kind || (a.kind !== "region" && b.kind !== "region")) continue;
      if (!a.left.every((i) => b.cells.includes(i))) continue;
      const dots = b.left.filter((i) => !a.left.includes(i));
      if (dots.length) found.push({ level: 2, dots, look: a.left, why: a.kind === "region"
        ? `The ${stoneOf(p, a.id)} crown must be in ${name(b)}, so the rest of it is out.`
        : `${Name(a)} can only have its crown in the ${stoneOf(p, b.id)} region, so the rest of that is out.` });
    }
    if (found.length) return found.sort((x, y) => y.dots.length - x.dots.length)[0];
  }
  // a crown here would leave somebody with nothing
  if (maxLevel >= 3) {
    const by = new Map();
    for (const i of free) {
      const starved = open.find((u) => !u.cells.includes(i) && u.left.every((j) => attacks(n, regions, i, j)));
      if (starved) { const k = `${starved.kind}${starved.id}`; by.set(k, { u: starved, dots: [...(by.get(k)?.dots || []), i] }); }
    }
    const best = [...by.values()].sort((x, y) => x.u.left.length - y.u.left.length || y.dots.length - x.dots.length)[0];
    if (best) return { level: 3, dots: best.dots, look: best.u.left, why: `A crown ${best.dots.length > 1 ? "on any of these" : "here"} would leave ${name(best.u)} without a square.` };
  }
  // two (or three) regions that share as many rows: nobody else fits there
  if (maxLevel >= 4) {
    const line = { row: (i) => Math.floor(i / n), col: (i) => i % n };
    for (const size of [2, 3]) for (const way of ["row", "col"]) {
      const gs = open.filter((u) => u.kind === "region");
      const ls = open.filter((u) => u.kind === way);
      if (gs.length <= size) continue;
      const lines = way === "row" ? "rows" : "columns";
      const many = size === 2 ? "two" : "three";
      for (const set of choose(gs, size)) {
        const on = new Set(set.flatMap((u) => u.left.map(line[way])));
        if (on.size !== size) continue;
        const dots = [...free].filter((i) => on.has(line[way](i)) && !set.some((u) => u.id === regions[i]));
        if (dots.length) return { level: 2 + size, dots, look: set.flatMap((u) => u.left), why: `${list(set.map((u) => stoneOf(p, u.id))).replace(/^./, (x) => x.toUpperCase())} fill these ${many} ${lines} between them, so nobody else fits.` };
      }
      for (const set of choose(ls, size)) {
        const on = new Set(set.flatMap((u) => u.left.map((i) => regions[i])));
        if (on.size !== size) continue;
        const dots = [...free].filter((i) => on.has(regions[i]) && !set.some((u) => u.id === line[way](i)));
        if (dots.length) return { level: 2 + size, dots, look: set.flatMap((u) => u.left), why: `These ${many} ${lines} need the ${list([...on].map((g) => stoneOf(p, g)))} crowns, so those can't be anywhere else.` };
      }
      if (maxLevel < 5 && size === 2 && way === "col") return null;
    }
  }
  return null;
}

function choose(items, k, from = 0) {
  if (!k) return [[]];
  const out = [];
  for (let i = from; i <= items.length - k; i++) for (const rest of choose(items, k - 1, i + 1)) out.push([items[i], ...rest]);
  return out;
}

/** The hardest step this board needs, or 0 when it can't be done step by step. */
export function crownGrade(p, maxLevel = 5) {
  const q = { ...p, units: unitsOf(p) };
  const crowns = [];
  const out = new Set();
  let grade = 0;
  let work = 0;
  while (crowns.length < p.n) {
    const s = crownStep(q, crowns, out, maxLevel);
    if (!s || s.dead) return { grade: 0, work };
    if (s.crown !== undefined) crowns.push(s.crown);
    else { s.dots.forEach((i) => out.add(i)); work += s.level; }
    grade = Math.max(grade, s.level);
  }
  return { grade, work };
}

/** Colours for the regions: neighbours as far apart in lightness as a few tries can get them. */
function colour(rng, n, regions) {
  const touch = new Set();
  regions.forEach((g, i) => { for (const j of around4(n, i)) if (regions[j] > g) touch.add(g * 10 + regions[j]); });
  const pairs = [...touch].map((x) => [Math.floor(x / 10), x % 10]);
  let best = null;
  for (let t = 0; t < 24; t++) {
    const c = shuffle(rng, [...STONES.keys()]).slice(0, n);
    const score = pairs.reduce((a, [x, y]) => a + (Math.abs(c[x] - c[y]) === 1 ? 1 : 0), 0);
    if (!best || score < best.score) best = { c, score };
  }
  return best.c;
}

// [size, the hardest step allowed, the least it should need]
const LEVELS = [[6, 2, 1], [6, 3, 2], [7, 3, 2], [7, 4, 3], [7, 5, 4]];

export function makeCrowns(rng, level = 1) {
  const [n, most, least] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  let spare = null;
  for (let tries = 0; tries < 300; tries++) {
    const ls = crownLayouts(n);
    const solution = ls[randInt(rng, ls.length)];
    const regions = makeUnique(rng, n, growRegions(rng, n, solution), solution);
    if (!regions) continue;
    // a region of one square gives its crown away: at most one of them
    const sizes = Array(n).fill(0);
    regions.forEach((g) => { sizes[g]++; });
    if (sizes.filter((x) => x === 1).length > (level < 3 ? 1 : 0) || Math.max(...sizes) > n * 2.2) continue;
    const { grade } = crownGrade({ n, regions }, most);
    if (!grade) continue;
    const p = { n, regions, colours: null, solution };
    if (grade >= least || tries > 40) { p.colours = colour(rng, n, regions); return p; }
    spare = p;
  }
  if (spare) spare.colours = colour(rng, n, spare.regions);
  return spare;
}

// ---------------- playing ----------------

export const crownsStart = (p) => Array(p.n * p.n).fill(0);
const crownsIn = (cells) => cells.flatMap((x, i) => (x === CROWN ? [i] : []));
export const crownsDone = (p, cells) => crownsIn(cells).length === p.n && p.solution.every((c, r) => cells[r * p.n + c] === CROWN);

/** Squares a crown on the board already rules out. */
export function ruledOut(p, cells) {
  const ks = crownsIn(cells);
  return new Set(cells.flatMap((x, i) => (x !== CROWN && ks.some((k) => attacks(p.n, p.regions, k, i)) ? [i] : [])));
}

/** Crowns that break a rule with each other. → { bad: [cells], why } or null */
export function crownClash(p, cells) {
  const ks = crownsIn(cells);
  for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
    const [x, y] = [ks[a], ks[b]];
    if (!attacks(p.n, p.regions, x, y)) continue;
    const why = Math.floor(x / p.n) === Math.floor(y / p.n) ? "Two crowns in one row."
      : x % p.n === y % p.n ? "Two crowns in one column."
        : p.regions[x] === p.regions[y] ? `Two crowns in the ${stoneOf(p, p.regions[x])} region.` : "These two crowns touch at a corner.";
    return { bad: [x, y], why };
  }
  return null;
}

/** One step, with its reason. → { cells, look, why } */
export function crownsHint(p, cells) {
  const good = new Set(p.solution.map((c, r) => r * p.n + c));
  const ks = crownsIn(cells);
  const wrong = ks.find((i) => !good.has(i));
  if (wrong !== undefined) {
    const next = [...cells];
    next[wrong] = 0;
    const clash = crownClash(p, cells);
    if (clash?.bad.includes(wrong)) return { cells: next, look: [wrong], why: `This crown can't stay: ${clash.why[0].toLowerCase()}${clash.why.slice(1)}` };
    // does it starve somebody at once? then that is the reason to give
    const s = crownStep(p, ks.filter((i) => good.has(i)).concat(wrong), new Set());
    return { cells: next, look: [wrong], why: s?.dead ? `With a crown here, ${s.why[0].toLowerCase()}${s.why.slice(1)}.` : "This crown can't stay: it leaves no place for another one later." };
  }
  const lost = cells.findIndex((x, i) => x === DOT && good.has(i));
  if (lost >= 0) {
    const next = [...cells];
    next[lost] = 0;
    return { cells: next, look: [lost], why: "This square isn't ruled out by anything yet, so keep it open." };
  }
  const out = new Set(cells.flatMap((x, i) => (x === DOT ? [i] : [])));
  const s = crownStep(p, ks, out);
  const next = [...cells];
  if (!s) {
    const i = [...good].find((x) => cells[x] !== CROWN);
    next[i] = CROWN;
    return { cells: next, look: [i], why: "Try every other square of this row, and somebody ends up without a crown." };
  }
  if (s.crown !== undefined) next[s.crown] = CROWN;
  else s.dots.forEach((i) => { next[i] = DOT; });
  return { cells: next, look: s.crown !== undefined ? [s.crown] : s.look, why: s.why };
}

/** What a tap does: nothing, ruled out, crown, nothing. A square that is out already goes straight to a crown. */
export function crownTap(p, cells, i) {
  const next = [...cells];
  next[i] = cells[i] === CROWN ? 0 : cells[i] === DOT || ruledOut(p, cells).has(i) ? CROWN : DOT;
  return next;
}
