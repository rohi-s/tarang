// Pictures: the numbers beside a row or above a column are the runs of stitches in it, in order. At the end there is a picture. Pure.
//
// A board is { name, cloth, w, h, art: [a string for each row], rows: [runs], cols: [runs] }: letters are stitches (the threads in
// pictures-list.js), dots bare cloth. Cells hold 0 (nothing), 1 (a stitch) or 2 (ruled out by you).
import { pick } from "../../lib/rng.js";
import { DRAWN } from "./pictures-list.js";

export const STITCH = 1;
export const KNOT = 2;

/** The runs of stitches in a line of true and false. */
export function runsOf(line) {
  const out = [];
  let k = 0;
  for (const x of line) if (x) k++; else if (k) { out.push(k); k = 0; }
  if (k) out.push(k);
  return out;
}

export function boardOfPicture([, name, cloth, text]) {
  const art = text.split("|");
  const [w, h] = [art[0].length, art.length];
  const full = art.map((r) => [...r].map((c) => c !== "."));
  return { name, cloth, w, h, art, rows: full.map(runsOf), cols: Array.from({ length: w }, (_, c) => runsOf(full.map((r) => r[c]))) };
}

/** A picture of this level (each is drawn by hand and has its level in the list). */
export const makePicture = (rng, level = 1) => boardOfPicture(pick(rng, DRAWN.filter(([l]) => l === Math.max(1, Math.min(5, level)))));

const parts = new WeakMap();
/** { full: [bool per square], lines: [{ kind, at, runs, cells }] } */
export function partsOf(p) {
  if (!parts.has(p)) {
    const full = p.art.flatMap((r) => [...r].map((c) => c !== "."));
    parts.set(p, { full, lines: [
      ...p.rows.map((runs, r) => ({ kind: "row", at: r, runs, cells: Array.from({ length: p.w }, (_, c) => r * p.w + c) })),
      ...p.cols.map((runs, c) => ({ kind: "column", at: c, runs, cells: Array.from({ length: p.h }, (_, r) => r * p.w + c) })),
    ] });
  }
  return parts.get(p);
}

// ---------------- one line ----------------

const layouts = new Map();
/** Every way to lay the runs in n squares, as bits. */
function layoutsOf(n, runs) {
  const key = `${n}:${runs}`;
  if (!layouts.has(key)) {
    const out = [];
    const go = (k, at, bits) => {
      if (k === runs.length) { out.push(bits); return; }
      const rest = runs.slice(k + 1).reduce((a, x) => a + x + 1, 0);
      for (let s = at; s + runs[k] + rest <= n; s++) go(k + 1, s + runs[k] + 1, bits | (((1 << runs[k]) - 1) << s));
    };
    go(0, 0, 0);
    layouts.set(key, out);
  }
  return layouts.get(key);
}

/** The ways that agree with what is known. → { n, on, off: bits that are the same in all of them } */
function agree(line, cells) {
  let [yes, no, n] = [0, 0, 0];
  line.cells.forEach((i, k) => { if (cells[i] === STITCH) yes |= 1 << k; else if (cells[i] === KNOT) no |= 1 << k; });
  let [on, any] = [-1, 0];
  for (const m of layoutsOf(line.cells.length, line.runs)) if ((m & yes) === yes && !(m & no)) { n++; on &= m; any |= m; }
  return { n, on: n ? on : 0, off: n ? ~any : 0 };
}

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** A line whose stitches are exactly its numbers. */
export const lineFull = (line, cells) => same(runsOf(line.cells.map((i) => cells[i] === STITCH)), line.runs);

/** Squares that need no knot of yours: their row or column has all its stitches. */
export function bare(p, cells) {
  const out = new Set();
  for (const l of partsOf(p).lines) if (lineFull(l, cells)) l.cells.forEach((i) => { if (!cells[i]) out.add(i); });
  return out;
}

/** Which of a line's numbers are settled, counted from both of its ends. */
export function settledRuns(line, cells) {
  const { runs } = line;
  if (lineFull(line, cells)) return runs.map(() => true);
  const from = (list, want) => {
    const ok = want.map(() => false);
    let k = 0;
    for (let i = 0; i < list.length && k < want.length;) {
      if (cells[list[i]] === KNOT) { i++; continue; }
      let j = i;
      while (j < list.length && cells[list[j]] === STITCH) j++;
      if (j - i !== want[k] || (j < list.length && cells[list[j]] !== KNOT)) break;
      ok[k++] = true;
      i = j;
    }
    return ok;
  };
  const a = from(line.cells, runs);
  const b = from([...line.cells].reverse(), [...runs].reverse()).reverse();
  return runs.map((_, i) => a[i] || b[i]);
}

// ---------------- the way a person solves it ----------------

const say = (runs) => (runs.length < 2 ? String(runs[0]) : `${runs.slice(0, -1).join(", ")} and ${runs.at(-1)}`);

/** The most telling line now. → { level, line, on: [squares], off: [squares], why } or null */
export function pictureStep(p, cells) {
  const known = [...cells];
  bare(p, cells).forEach((i) => { known[i] = KNOT; });
  let best = null;
  for (const line of partsOf(p).lines) {
    if (line.cells.every((i) => known[i])) continue;
    const a = agree(line, known);
    if (!a.n) continue;
    const on = line.cells.filter((i, k) => !known[i] && (a.on >> k) & 1);
    const off = line.cells.filter((i, k) => !known[i] && (a.off >> k) & 1);
    if (!on.length && !off.length) continue;
    const n = line.cells.length;
    const need = line.runs.reduce((x, y) => x + y + 1, -1);
    const empty = !line.cells.some((i) => known[i]);
    const level = !line.runs.length || need === n ? 1 : empty ? 2 : a.n === 1 ? 2 : line.runs.length === 1 ? 2 : 3;
    // stitches tell more than bare squares
    const worth = on.length * 2 + off.length - level * 3;
    if (best && best.worth >= worth) continue;
    const it = `this ${line.kind}`;
    const why = !line.runs.length ? `A 0: ${it} has no stitches at all.`
      : need === n ? (line.runs.length === 1 ? `The ${n} is as long as ${it}, so it fills it.` : `${say(line.runs)}, with one square between, fill ${it} from end to end.`)
        : a.n === 1 ? `${line.runs.length === 1 ? `The ${line.runs[0]} fits` : `${say(line.runs)} fit`} into ${it} in only one way now.`
          : !on.length ? `However you lay ${say(line.runs)} in ${it}, ${off.length === 1 ? "this square stays" : "these squares stay"} bare.`
            : line.runs.length === 1 ? `Wherever the ${line.runs[0]} begins in ${it}, it covers ${on.length === 1 ? "this square" : "these squares"}.`
              : `However you lay ${say(line.runs)} in ${it}, ${on.length === 1 ? "this square is" : "these squares are"} always stitched.`;
    best = { level, line, on, off, why, worth };
  }
  return best;
}

/** Work it out from an empty cloth. → { done, steps, hard: steps that weigh several runs } */
export function pictureSolve(p) {
  const cells = picturesStart(p);
  let [steps, hard] = [0, 0];
  for (let s = pictureStep(p, cells); s; s = pictureStep(p, cells)) {
    s.on.forEach((i) => { cells[i] = STITCH; });
    s.off.forEach((i) => { cells[i] = KNOT; });
    steps++;
    if (s.level > 2) hard++;
  }
  return { done: picturesDone(p, cells), steps, hard };
}

// ---------------- playing ----------------

export const picturesStart = (p) => Array(p.w * p.h).fill(0);
export const picturesDone = (p, cells) => partsOf(p).full.every((x, i) => (cells[i] === STITCH) === x);
export function picturesProgress(p, cells) {
  const { full } = partsOf(p);
  const all = full.filter(Boolean).length;
  const [right, wrong] = [true, false].map((v) => cells.filter((x, i) => x === STITCH && full[i] === v).length);
  return Math.max(0, right - wrong) / all;
}

/** A line whose numbers don't fit any more. → { bad: [squares], why } or null */
export function pictureClash(p, cells) {
  for (const line of partsOf(p).lines) {
    if (agree(line, cells).n) continue;
    const it = `this ${line.kind}`;
    const has = runsOf(line.cells.map((i) => cells[i] === STITCH));
    const sum = (l) => l.reduce((a, x) => a + x, 0);
    return { bad: line.cells, why: !line.runs.length ? `A 0: ${it} has no stitches.`
      : sum(has) > sum(line.runs) ? `More stitches in ${it} than its numbers say.`
        : Math.max(0, ...has) > Math.max(...line.runs) ? `A run of ${Math.max(...has)} is too long for ${it}.`
          : `${line.runs.length === 1 ? `The ${line.runs[0]} no longer fits` : `${say(line.runs)} no longer fit`} into ${it}.` };
  }
  return null;
}

/** Draw from one square to another in its row or column: `value` for every square on the way that may take it. */
export function drawRun(p, cells, from, to, value) {
  const next = [...cells];
  const step = Math.floor(from / p.w) === Math.floor(to / p.w) ? 1 : p.w;
  for (let i = Math.min(from, to); i <= Math.max(from, to); i += step) {
    // a run of stitches leaves your knots alone, and the other way round; taking away takes only its own kind
    if (value ? !cells[i] || i === from : cells[i] === cells[from]) next[i] = value;
  }
  return next.some((x, i) => x !== cells[i]) ? next : cells;
}

/** One line, with the reason. → { cells, look, at, why } */
export function picturesHint(p, cells) {
  const { full, lines } = partsOf(p);
  const next = [...cells];
  const wrong = cells.findIndex((x, i) => (x === STITCH && !full[i]) || (x === KNOT && full[i]));
  if (wrong >= 0) {
    next[wrong] = 0;
    const line = lines.find((l) => l.cells.includes(wrong) && !agree(l, cells).n);
    const what = cells[wrong] === STITCH ? "a stitch" : "a bare square";
    return { cells: next, look: [wrong], at: wrong, why: line ? `With ${what} here, ${line.runs.length === 1 ? "the " : ""}${say(line.runs)} can't fit into this ${line.kind}.` : `${what[0].toUpperCase()}${what.slice(1)} here leads to a row or column that can't be finished.` };
  }
  const s = pictureStep(p, cells);
  if (!s) return null;
  s.on.forEach((i) => { next[i] = STITCH; });
  s.off.forEach((i) => { next[i] = KNOT; });
  return { cells: next, look: s.line.cells, at: s.on[0] ?? s.off[0], why: s.why };
}
