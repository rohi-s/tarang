// One line: a single line through every square of a small board, past the numbers in their order. Pure.
//
// A board is { n, path: [the squares in order], stops: [squares carrying 1, 2, 3…], walls: [[a, b]] }. The line starts
// at 1 and ends at the last number. What you drew is a list of squares, starting at 1.
import { randInt, shuffle } from "../../lib/rng.js";

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const DIR_NAME = { "-1,0": "up", "1,0": "down", "0,-1": "left", "0,1": "right" };

export function neighbours(n) {
  return Array.from({ length: n * n }, (_, i) => DIRS.map(([dr, dc]) => [Math.floor(i / n) + dr, (i % n) + dc])
    .filter(([r, c]) => r >= 0 && c >= 0 && r < n && c < n).map(([r, c]) => r * n + c));
}
const wallKey = (a, b) => (a < b ? a * 100 + b : b * 100 + a);
export const openSides = (p) => {
  const w = new Set(p.walls.map(([a, b]) => wallKey(a, b)));
  return neighbours(p.n).map((l, i) => l.filter((j) => !w.has(wallKey(i, j))));
};

/** A random way through every square: a snake whose ends are re-tied over and over ("backbite"). */
export function randomPath(rng, n) {
  let path = Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n); return r * n + (r % 2 ? n - 1 - (i % n) : i % n); });
  const near = neighbours(n);
  for (let k = 0; k < n * n * 12; k++) {
    if (rng() < 0.5) path.reverse();
    const head = path[0];
    const to = near[head][randInt(rng, near[head].length)];
    const at = path.indexOf(to);
    if (at > 1) path = [...path.slice(0, at).reverse(), ...path.slice(at)];
  }
  return path;
}

/**
 * Lines that keep every rule, other than `not` (a path): stops after `max`. Null when it takes more than `limit` steps.
 * Two things end a branch early: squares that can't be reached any more, and two dead ends.
 */
export function lineSolutions(p, { max = 2, not = null, limit = 60000 } = {}) {
  const total = p.n * p.n;
  const near = openSides(p);
  const number = new Int8Array(total);
  p.stops.forEach((i, k) => { number[i] = k + 1; });
  const last = p.stops.at(-1);
  const been = new Uint8Array(total);
  const mark = new Int32Array(total);
  const stack = new Int32Array(total);
  let stamp = 0;
  let steps = 0;
  const out = [];
  const path = [p.stops[0]];
  been[p.stops[0]] = 1;

  /** From `head`: can everything left still be visited? */
  const alive = (head, left) => {
    stamp++;
    let top = 0;
    let found = 0;
    for (const j of near[head]) if (!been[j]) { stack[top++] = j; mark[j] = stamp; break; }
    while (top) {
      const i = stack[--top];
      found++;
      let ways = 0;
      for (const j of near[i]) {
        if (j === head) ways++;
        else if (!been[j]) { ways++; if (mark[j] !== stamp) { mark[j] = stamp; stack[top++] = j; } }
      }
      if (ways < 2 && i !== last) return false;
    }
    return found === left;
  };
  const go = (head, next, left) => {
    if (++steps > limit) return false;
    if (!left) {
      if (head === last && !(not && path.every((x, k) => x === not[k]))) out.push([...path]);
      return out.length < max;
    }
    if (head === last || !alive(head, left)) return true;
    for (const j of near[head]) {
      if (been[j] || (number[j] && number[j] !== next)) continue;
      been[j] = 1;
      path.push(j);
      const on = go(j, number[j] ? next + 1 : next, left - 1);
      path.pop();
      been[j] = 0;
      if (!on) return false;
    }
    return true;
  };
  go(p.stops[0], 2, total - 1);
  return steps > limit ? null : out;
}

// [size, numbers, most walls]
const LEVELS = [[5, 8, 2], [5, 6, 4], [6, 9, 4], [6, 7, 6], [6, 5, 9]];

export function makeLine(rng, level = 1) {
  const [n, count, most] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  for (let tries = 0; ; tries++) {
    const path = randomPath(rng, n);
    const total = n * n;
    const at = Array.from({ length: count }, (_, k) => {
      if (!k) return 0;
      if (k === count - 1) return total - 1;
      const step = (total - 1) / (count - 1);
      return Math.round(k * step + (rng() - 0.5) * step * 0.7);
    });
    const p = { n, path, stops: at.map((k) => path[k]), walls: [] };
    const used = new Set(path.slice(1).map((x, k) => wallKey(path[k], x)));
    // another line is possible: a wall where only that one goes. When there are many already, a number instead
    let ok = false;
    for (let k = 0; k < 40; k++) {
      const other = lineSolutions(p, { max: 1, not: path, limit: 6000 });
      if (!other) break;
      if (!other.length) { ok = true; break; }
      const cross = other[0].slice(1).map((x, i) => [other[0][i], x]).filter(([a, b]) => !used.has(wallKey(a, b)));
      if (p.walls.length < most + tries) p.walls.push(cross[randInt(rng, cross.length)]);
      else break;
    }
    if (!ok) continue;
    // a wall that turned out not to be needed goes
    for (const w of shuffle(rng, p.walls)) {
      const without = { ...p, walls: p.walls.filter((x) => x !== w) };
      if (lineSolutions(without, { max: 1, not: path, limit: 6000 })?.length === 0) p.walls = without.walls;
    }
    return p;
  }
}

// ---------------- playing ----------------

export const lineStart = (p) => [p.stops[0]];
export const lineDone = (p, drawn) => drawn.length === p.n * p.n && drawn.at(-1) === p.stops.at(-1);

/** The number the line has to pass next (2, 3…). */
export const nextStop = (p, drawn) => p.stops.filter((i) => drawn.includes(i)).length + 1;

/**
 * The finger reached square `to`. Back over the line takes it back; a free neighbour goes on; a square
 * further along the same row or column is walked to. → { drawn, no?: why it stopped }
 */
export function drawTo(p, drawn, to, near = openSides(p)) {
  const at = drawn.indexOf(to);
  if (at >= 0) return { drawn: at === drawn.length - 1 ? drawn : drawn.slice(0, at + 1) };
  let line = drawn;
  for (let guard = 0; guard < p.n && line.at(-1) !== to; guard++) {
    const head = line.at(-1);
    const [dr, dc] = [Math.floor(to / p.n) - Math.floor(head / p.n), (to % p.n) - (head % p.n)];
    if (dr && dc) return { drawn: line };
    const step = head + (dr ? Math.sign(dr) * p.n : Math.sign(dc));
    if (!near[head].includes(step)) return { drawn: line, no: "There is a wall." };
    if (line.includes(step)) return { drawn: line };
    const number = p.stops.indexOf(step) + 1;
    const next = nextStop(p, line);
    if (number && number !== next) return { drawn: line, no: `${next} comes before ${number}.` };
    if (number === p.stops.length && line.length < p.n * p.n - 1) return { drawn: line, no: `${number} is the end, and some squares are still empty.` };
    line = [...line, step];
  }
  return { drawn: line };
}

/** What is wrong with going to `to`? → { squares left behind, how } or null */
function trap(p, near, drawn, to) {
  const been = new Set([...drawn, to]);
  const rest = [...Array(p.n * p.n).keys()].filter((i) => !been.has(i));
  const end = p.stops.at(-1);
  const stuck = rest.filter((i) => i !== end && near[i].filter((j) => !been.has(j) || j === to).length < 2);
  // squares the line can't get to any more
  const seen = new Set();
  const queue = [to];
  while (queue.length) for (const j of near[queue.pop()]) if (!been.has(j) && !seen.has(j)) { seen.add(j); queue.push(j); }
  const lost = rest.filter((i) => !seen.has(i));
  if (lost.length) return { cells: lost, how: "cut" };
  if (stuck.length) return { cells: stuck.slice(0, 1), how: "end" };
  return null;
}

/** One step, with its reason. → { cells: the line, look, why } */
export function lineHint(p, drawn) {
  let good = 0;
  while (good < drawn.length && drawn[good] === p.path[good]) good++;
  if (good < drawn.length) return { cells: drawn.slice(0, good), look: [drawn[good - 1]], why: "Past this square the line can't reach every square, so go back to here." };
  const near = openSides(p);
  let line = [...drawn];
  let first = null;
  // on until there is a real choice again
  for (let k = 0; k < 4 && line.length < p.path.length; k++) {
    const head = line.at(-1);
    const next = p.path[line.length];
    const ways = near[head].filter((j) => !line.includes(j) && !(p.stops.includes(j) && p.stops.indexOf(j) + 1 !== nextStop(p, line)) && (j !== p.stops.at(-1) || line.length === p.path.length - 1));
    const others = ways.filter((j) => j !== next);
    if (first && others.length) break;
    if (!first) {
      const traps = others.map((j) => trap(p, near, line, j));
      const way = DIR_NAME[`${Math.floor(next / p.n) - Math.floor(head / p.n)},${(next % p.n) - (head % p.n)}`];
      if (!others.length) first = { look: [next], why: `Only one way on from here: ${way}.` };
      else if (traps.every(Boolean)) {
        const t = traps[0];
        first = { look: t.cells, why: t.how === "cut"
          ? `Go ${way}. Any other way cuts off ${t.cells.length > 1 ? "these squares" : "this square"}.`
          : `Go ${way}. Otherwise this square would have a way in and no way out.` };
      } else first = { look: [next], why: `Go ${way}. The other way looks fine, but further on it leaves a square behind.` };
    }
    line = [...line, next];
  }
  return { cells: line, ...first };
}
