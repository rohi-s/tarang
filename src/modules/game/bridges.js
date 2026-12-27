// Bridges: leaves on a pond, each with the number of bridges that end on it. Bridges run straight to the next leaf, one or two side
// by side, never cross, and in the end every leaf can be reached from every other. Pure.
//
// A board is { w, h, leaves: [[x, y, number]], ways: [[a, b]], solution: [bridges on each way] }.
// Cells hold, for every way between two neighbours, 0, 1 or 2 bridges, or -1: ruled out.
import { shuffle, randInt, pick } from "../../lib/rng.js";

const boards = new WeakMap();
/** { at: [ways of each leaf], cross: [ways that cross each way] } */
export function partsOf(p) {
  if (!boards.has(p)) {
    const at = p.leaves.map((_, k) => p.ways.flatMap(([a, b], e) => (a === k || b === k ? [e] : [])));
    const flat = p.ways.map(([a, b]) => p.leaves[a][1] === p.leaves[b][1]);
    const cross = p.ways.map(([a, b], e) => p.ways.flatMap(([c, d], f) => {
      if (flat[e] === flat[f]) return [];
      const [[l, r], [t, u]] = flat[e] ? [[a, b], [c, d]] : [[c, d], [a, b]];
      const [y, x] = [p.leaves[l][1], p.leaves[t][0]];
      return p.leaves[l][0] < x && x < p.leaves[r][0] && p.leaves[t][1] < y && y < p.leaves[u][1] ? [f] : [];
    }));
    boards.set(p, { at, cross });
  }
  return boards.get(p);
}
const other = (p, e, k) => (p.ways[e][0] === k ? p.ways[e][1] : p.ways[e][0]);

/** The leaves that can be walked to from leaf k over ways where go(e) is true. */
function reach(p, k, go) {
  const { at } = partsOf(p);
  const seen = new Set([k]);
  for (const x of seen) for (const e of at[x]) if (go(e)) seen.add(other(p, e, x));
  return seen;
}

/** From leaf to leaf: to the right and down. */
function waysOf(leaves) {
  const out = [];
  leaves.forEach(([x, y], a) => {
    const right = leaves.map((l, b) => [l[0] - x, b]).filter(([d, b]) => d > 0 && leaves[b][1] === y).sort((u, v) => u[0] - v[0])[0];
    const down = leaves.map((l, b) => [l[1] - y, b]).filter(([d, b]) => d > 0 && leaves[b][0] === x).sort((u, v) => u[0] - v[0])[0];
    if (right) out.push([a, right[1]]);
    if (down) out.push([a, down[1]]);
  });
  return out;
}

// ---------------- the way a person solves it ----------------

const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];

/**
 * The next thing that follows. low[e], high[e]: at least and at most so many bridges; `note` keeps ways that can take only one
 * because two would cut a group off (nothing on the board shows that, so the reason names it).
 * → { level, add: Map(way → bridges) } or { level, none: way }, with look: [leaves] and why; or null
 */
function step(p, low, high, note, maxLevel) {
  const { at, cross } = partsOf(p);
  const need = p.leaves.map(([, , n], k) => n - at[k].reduce((s, e) => s + low[e], 0));
  // what anyone sees: no more than a number still needs, and nothing across a bridge
  for (let e = 0; e < high.length; e++) {
    const [a, b] = p.ways[e];
    high[e] = cross[e].some((f) => low[f]) ? 0 : Math.min(high[e], low[e] + Math.min(need[a], need[b]));
  }
  let best = null;
  for (let k = 0; k < p.leaves.length; k++) {
    if (!need[k]) continue;
    const n = p.leaves[k][2];
    const open = at[k].filter((e) => high[e] > low[e]);
    const room = open.reduce((s, e) => s + high[e] - low[e], 0);
    const add = new Map(open.flatMap((e) => { const m = need[k] - (room - high[e] + low[e]); return m > 0 ? [[e, low[e] + m]] : []; }));
    if (!add.size) continue;
    const told = open.some((e) => note[e]);
    const level = told ? 3 : room === need[k] ? 1 : 2;
    if (level > maxLevel || (best && best.level <= level)) continue;
    const some = at[k].some((e) => low[e]);
    const ways = `${NUM[open.length]} ${open.length === 1 ? "way" : "ways"}`;
    const why = told ? `Joined twice, ${note[open.find((e) => note[e])] > 2 ? "that group" : "those two"} would be cut off from the rest. So this ${n} needs ${add.size === 1 ? "a bridge" : "bridges"} here.`
      : open.length === 1 ? `This ${n} has only one way left to go.`
        : room === need[k] ? (some ? `This ${n} still needs ${NUM[need[k]]}, and that is just what its last ${ways} can take.` : `This ${n} has ${ways} to go, and needs all they can take.`)
          : add.size === open.length ? `Leave out any one of its ${ways}, and the others can't make ${some ? "up what this" : "this"} ${n}${some ? " still needs" : ""}: at least one bridge each.`
            : `The other ways can't take all that this ${n} ${some ? "still " : ""}needs, so there is a bridge here.`;
    best = { level, add, look: [k], why };
    if (level === 1) return best;
  }
  if (best && best.level === 2) return best;
  if (maxLevel < 3) return best;
  // a bridge that would finish a group while others are still outside
  for (let e = 0; e < high.length; e++) {
    if (high[e] <= low[e]) continue;
    const v = high[e];
    const [a, b] = p.ways[e];
    if (need[a] !== v - low[e] || need[b] !== v - low[e]) continue;
    const group = reach(p, a, (f) => f === e || low[f] > 0);
    if (group.size === p.leaves.length || [...group].some((k) => k !== a && k !== b && need[k])) continue;
    if (v === 1) return { level: 3, none: e, look: [a, b], why: group.size === 2 ? "A bridge here would leave these two alone, cut off from the rest." : "A bridge here would close this group off from the rest." };
    high[e] = v - 1;
    if (!low[e]) note[e] = group.size;
    else return { level: 3, none: e, look: [a, b], why: "" }; // a second bridge ruled out: nothing to draw, so look again
  }
  if (best) return best;
  if (maxLevel < 4) return null;
  // the only way to a part of the pond
  for (let e = 0; e < high.length; e++) {
    if (low[e] || !high[e]) continue;
    const [a] = p.ways[e];
    const part = reach(p, a, (f) => f !== e && high[f] > 0);
    if (part.size < p.leaves.length) return { level: 4, add: new Map([[e, 1]]), look: p.ways[e], why: "This is the only way that joins these leaves to all the others." };
  }
  return null;
}

/** `step`, going on past what changes nothing on the board. */
function nextStep(p, low, high, note, maxLevel) {
  for (let k = 0; k < 60; k++) {
    const before = high.join();
    const s = step(p, low, high, note, maxLevel);
    if (s && s.why) return s;
    if (high.join() === before) return null;
  }
  return null;
}

/** Work it out from the empty pond. → { done, count: steps of each level } */
export function bridgeSolve(p, maxLevel = 9) {
  const low = p.ways.map(() => 0);
  const high = p.ways.map(() => 2);
  const note = [];
  const count = [0, 0, 0, 0, 0];
  for (let s = nextStep(p, low, high, note, maxLevel); s; s = nextStep(p, low, high, note, maxLevel)) {
    count[s.level]++;
    if (s.add) s.add.forEach((v, e) => { low[e] = v; });
    else high[s.none] = 0;
  }
  return { done: low.every((v, e) => v === p.solution[e]), count };
}

// ---------------- making one ----------------

/** Leaves that grow from each other: every new one lies straight ahead of an old one, joined to it. */
function grow(rng, w, h, want, twice) {
  const leaf = new Map(); // place → index
  const taken = new Map(); // places under a bridge
  const leaves = [];
  const links = [];
  const add = (x, y) => { leaf.set(y * w + x, leaves.length); leaves.push([x, y, 0]); return leaves.length - 1; };
  const beside = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx >= 0 && x + dx < w && leaf.has((y + dy) * w + x + dx));
  add(randInt(rng, w), randInt(rng, h));
  for (let tries = 0; tries < 400 && leaves.length < want; tries++) {
    const a = randInt(rng, leaves.length);
    const [x, y] = leaves[a];
    const [dx, dy] = pick(rng, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const spots = [];
    for (let d = 1; ; d++) {
      const [u, v] = [x + dx * d, y + dy * d];
      if (u < 0 || v < 0 || u >= w || v >= h || leaf.has(v * w + u) || taken.has(v * w + u)) break;
      if (d > 1 && !beside(u, v)) spots.push(d);
    }
    if (!spots.length) continue;
    const d = pick(rng, spots.filter((s) => s < 5).length ? spots.filter((s) => s < 5) : spots);
    for (let k = 1; k < d; k++) taken.set((y + dy * k) * w + x + dx * k, true);
    links.push([a, add(x + dx * d, y + dy * d), rng() < twice ? 2 : 1]);
  }
  return leaves.length === want ? { leaves, links } : null;
}

// [wide, high, leaves, hardest step allowed, how many of the harder steps at least, how often two bridges, how often another link]
const LEVELS = [[6, 7, 9, 2, 0, 0.5, 0.4], [7, 8, 13, 2, 3, 0.45, 0.4], [7, 9, 16, 3, 2, 0.4, 0.45], [8, 10, 21, 4, 4, 0.35, 0.5], [8, 10, 25, 4, 7, 0.32, 0.5]];

export function makeBridges(rng, level = 1) {
  const [w, h, want, most, least, twice, more] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  let spare = null;
  for (let tries = 0, solved = 0; tries < 3000; tries++) {
    const g = grow(rng, w, h, want, twice);
    if (!g) continue;
    // the pond should be used up to its edges
    const [xs, ys] = [0, 1].map((k) => g.leaves.map((l) => l[k]));
    if (Math.min(...xs) > 0 || Math.min(...ys) > 0 || Math.max(...xs) < w - 1 || Math.max(...ys) < h - 1) continue;
    const order = [...g.leaves.keys()].sort((a, b) => ys[a] - ys[b] || xs[a] - xs[b]);
    const place = new Map(order.map((a, k) => [a, k]));
    const leaves = order.map((a) => [...g.leaves[a]]);
    const ways = waysOf(leaves);
    const p = { w, h, leaves, ways, solution: ways.map(() => 0) };
    const { cross } = partsOf(p);
    for (const [a, b, v] of g.links) {
      const [c, d] = [place.get(a), place.get(b)];
      p.solution[ways.findIndex(([s, t]) => (s === c && t === d) || (s === d && t === c))] = v;
    }
    for (const e of shuffle(rng, [...ways.keys()])) if (!p.solution[e] && rng() < more && !cross[e].some((f) => p.solution[f])) p.solution[e] = rng() < twice ? 2 : 1;
    ways.forEach(([a, b], e) => { leaves[a][2] += p.solution[e]; leaves[b][2] += p.solution[e]; });
    const { done, count } = bridgeSolve(p, most);
    if (!done) continue;
    const hard = level < 3 ? count[2] : count[3] * 2 + count[4] * 2;
    if (hard >= least) return p;
    if (!spare || hard > spare.hard) spare = { p, hard };
    if (++solved > 14) break;
  }
  return spare?.p;
}

// ---------------- playing ----------------

export const bridgesStart = (p) => p.ways.map(() => 0);
export const bridgesDone = (p, cells) => p.solution.every((v, e) => Math.max(0, cells[e]) === v);
export function bridgesProgress(p, cells) {
  const sum = (l) => l.reduce((a, x) => a + x, 0);
  const off = sum(p.solution.map((v, e) => Math.max(0, Math.max(0, cells[e]) - v)));
  return Math.max(0, sum(p.solution.map((v, e) => Math.min(v, Math.max(0, cells[e])))) - off) / sum(p.solution);
}
/** Bridges that end on each leaf now. */
export const bridgesAt = (p, cells) => partsOf(p).at.map((l) => l.reduce((s, e) => s + Math.max(0, cells[e]), 0));

/** One more bridge on a way: one, two, none again. → { cells, no: why it can't be } */
export function bridgeTap(p, cells, e) {
  const { cross } = partsOf(p);
  const [a, b] = p.ways[e];
  const most = Math.min(2, p.leaves[a][2], p.leaves[b][2]);
  if (!(cells[e] > 0) && cross[e].some((f) => cells[f] > 0)) return { cells, no: "Another bridge is in the way, and bridges never cross." };
  const next = [...cells];
  next[e] = cells[e] >= most ? 0 : Math.max(0, cells[e]) + 1;
  return { cells: next };
}

/** A number with too many bridges, or a group that is finished and cut off. → { bad: [leaves], why } or null */
export function bridgeClash(p, cells) {
  const has = bridgesAt(p, cells);
  const over = p.leaves.findIndex(([, , n], k) => has[k] > n);
  if (over >= 0) return { bad: [over], why: `${NUM[has[over]][0].toUpperCase()}${NUM[has[over]].slice(1)} bridges end on this ${p.leaves[over][2]}.` };
  for (let k = 0; k < p.leaves.length; k++) {
    if (!has[k]) continue;
    const group = [...reach(p, k, (e) => cells[e] > 0)];
    if (group.length < p.leaves.length && Math.min(...group) === k && group.every((x) => has[x] === p.leaves[x][2])) return { bad: group, why: `${group.length === 2 ? "These two leaves are" : "This group is"} finished, but cut off from the rest.` };
  }
  return null;
}

/** One step, with its reason. → { cells, look: [leaves], at: way, why } */
export function bridgesHint(p, cells) {
  const next = [...cells];
  const over = cells.findIndex((x, e) => x > p.solution[e]);
  if (over >= 0) {
    next[over] = p.solution[over];
    const clash = bridgeClash(p, cells);
    const mine = clash?.bad.some((k) => p.ways[over].includes(k));
    const what = p.solution[over] ? "One of these two bridges" : cells[over] === 2 ? "These two bridges" : "This bridge";
    return { cells: next, look: p.ways[over], at: over, why: mine && clash.bad.length > 1 ? `${what} can't stay: it closes a group off from the rest.` : mine ? `${what} can't stay: there are too many on this ${p.leaves[clash.bad[0]][2]}.` : `${what} can't stay: with ${p.solution[over] || cells[over] === 1 ? "it" : "them"} the other numbers don't come out.` };
  }
  const lost = cells.findIndex((x, e) => x < 0 && p.solution[e]);
  if (lost >= 0) { next[lost] = 0; return { cells: next, look: p.ways[lost], at: lost, why: "This way isn't ruled out: keep it open." }; }
  const s = nextStep(p, cells.map((x) => Math.max(0, x)), cells.map((x) => (x < 0 ? 0 : 2)), [], 9);
  if (!s) return null;
  if (s.add) s.add.forEach((v, e) => { next[e] = v; });
  else next[s.none] = -1;
  return { cells: next, look: s.look, at: s.none ?? s.add.keys().next().value, why: s.why };
}
