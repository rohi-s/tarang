// Jal tarang: china bowls with water, each a note. Swipe, and all bowls slide; two alike become one, a step higher in the raag.
// The low Sa is the first, the high Sa the last. There is no losing: when nothing can move, the lowest bowls are taken away. Pure.
//
// A board is { raag, name, steps: [semitones above Sa, 0 … 12], second: how often a new bowl is already the second note, seed }.
// Cells hold 16 squares (0 empty, 1 the low Sa, 2 the next note …) and then the number of moves so far.
import { makeRng, randInt, pick } from "../../lib/rng.js";
import { RAAGS } from "../../data/raags.js";
import { SWARA_NAMES, parseSwara } from "../../lib/music.js";

export const N = 4;
const MOVES = N * N;
export const WAYS = { left: "to the left", right: "to the right", up: "up", down: "down" };

/** The raags whose way up goes straight from Sa to the high Sa, by how many notes there are before it. */
const LADDERS = { 5: ["bhoopali", "durga", "hamsadhwani", "malkauns", "desh", "bhimpalasi", "bihag", "brindavani-sarang", "asavari"], 6: ["khamaj", "todi"], 7: ["bilawal", "kafi", "bhairavi", "bhairav"] };
const stepsOf = (raag) => raag.aroh.split(/\s+/).map(parseSwara).filter((s) => s.oct >= 0).map((s) => s.idx + 12 * s.oct);

// [notes before the high Sa, how often a new bowl is already a step up]
const LEVELS = [[5, 0.3], [5, 0.12], [6, 0.15], [7, 0.3], [7, 0.1]];

export function makeBowls(rng, level = 1) {
  const [notes, second] = LEVELS[Math.max(1, Math.min(5, level)) - 1];
  const id = pick(rng, LADDERS[notes]);
  const raag = RAAGS.find((r) => r.id === id);
  return { raag: raag.id, name: raag.name.replace(/ \(.*\)/, ""), steps: stepsOf(raag), second, seed: randInt(rng, 2 ** 31) };
}

/** The note of a bowl, as Tarang writes it: S, r, R … and S' at the top. */
export const noteOf = (p, x) => SWARA_NAMES[p.steps[x - 1] % 12] + (p.steps[x - 1] > 11 ? "'" : "");
const LONG = { S: "Sa", r: "komal Re", R: "Re", g: "komal Ga", G: "Ga", m: "Ma", M: "tivra Ma", P: "Pa", d: "komal Dha", D: "Dha", n: "komal Ni", N: "Ni", "S'": "the high Sa" };
export const nameOf = (p, x) => LONG[noteOf(p, x)];

/** A new bowl in an empty square; which one follows from the board and the move, so a move can be told again. */
function fresh(p, cells) {
  const free = cells.flatMap((x, i) => (i < MOVES && !x ? [i] : []));
  if (!free.length) return -1;
  const rng = makeRng((p.seed + cells[MOVES] * 7919) >>> 0);
  rng();
  const at = pick(rng, free);
  cells[at] = rng() < p.second ? 2 : 1;
  return at;
}

export function bowlsStart(p) {
  const cells = Array(MOVES + 1).fill(0);
  for (const k of [-3, -2, -1]) { cells[MOVES] = k; fresh(p, cells); }
  cells[MOVES] = 0;
  return cells;
}

const LINES = {
  left: Array.from({ length: N }, (_, r) => Array.from({ length: N }, (__, c) => r * N + c)),
  up: Array.from({ length: N }, (_, c) => Array.from({ length: N }, (__, r) => r * N + c)),
};
LINES.right = LINES.left.map((l) => [...l].reverse());
LINES.down = LINES.up.map((l) => [...l].reverse());

/** Push everything one way. → { tiles: [16], moves: [{ from, to, x }], joins: [{ at, x }] } or null when nothing moves */
export function slide(p, cells, way) {
  const top = p.steps.length;
  const tiles = Array(MOVES).fill(0);
  const moves = [];
  const joins = [];
  for (const line of LINES[way]) {
    let k = 0;
    let open = false; // may the bowl at the front still join?
    for (const i of line) {
      const x = cells[i];
      if (!x) continue;
      if (open && tiles[line[k - 1]] === x && x < top) {
        tiles[line[k - 1]] = x + 1;
        joins.push({ at: line[k - 1], x: x + 1 });
        moves.push({ from: i, to: line[k - 1], x });
        open = false;
      } else {
        tiles[line[k]] = x;
        moves.push({ from: i, to: line[k], x });
        k++;
        open = true;
      }
    }
  }
  return moves.some((m) => m.from !== m.to) ? { tiles, moves, joins } : null;
}

const canMove = (p, cells) => Object.keys(WAYS).some((w) => slide(p, cells, w));

/** A whole move: slide, a new bowl, and room when there is none. → { cells, moves, joins, fresh: square, gone: [squares] } or null */
export function bowlsMove(p, cells, way) {
  const s = slide(p, cells, way);
  if (!s) return null;
  const next = [...s.tiles, cells[MOVES] + 1];
  const at = fresh(p, next);
  let gone = [];
  if (!canMove(p, next)) {
    const low = Math.min(...next.slice(0, MOVES));
    gone = next.flatMap((x, i) => (i < MOVES && x === low ? [i] : []));
    gone.forEach((i) => { next[i] = 0; });
  }
  return { cells: next, moves: s.moves, joins: s.joins, fresh: gone.includes(at) ? -1 : at, gone };
}

/** The move that led from one position to the next, to show it. */
export function moveBetween(p, a, b) {
  if (!a || b[MOVES] !== a[MOVES] + 1) return null;
  for (const way of Object.keys(WAYS)) {
    const m = bowlsMove(p, a, way);
    if (m && m.cells.every((x, i) => x === b[i])) return { ...m, way };
  }
  return null;
}

const best = (cells) => Math.max(...cells.slice(0, MOVES));
export const bowlsDone = (p, cells) => best(cells) === p.steps.length;
/** How much water there is of what the high Sa takes. */
export const bowlsProgress = (p, cells) => (bowlsDone(p, cells) ? 1 : Math.min(0.97, cells.slice(0, MOVES).reduce((a, x) => a + (x ? 2 ** (x - 1) : 0), 0) / 2 ** (p.steps.length - 1)));

// ---------------- "Show me a step" ----------------

/** How good a position is: room, alike bowls side by side, and the high notes together in a corner. */
function worth(cells) {
  const corner = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12]; // a snake from one corner
  let sum = 0;
  let snake = 0;
  corner.forEach((i, k) => { snake += 2 ** cells[i] * 0.62 ** k; });
  for (let i = 0; i < MOVES; i++) {
    if (!cells[i]) sum += 2.4;
    if (i % N < N - 1 && cells[i] && cells[i] === cells[i + 1]) sum += 1.2;
    if (i < MOVES - N && cells[i] && cells[i] === cells[i + N]) sum += 1.2;
  }
  return sum + snake * 0.5;
}

export function bowlsHint(p, cells) {
  let choice = null;
  for (const way of Object.keys(WAYS)) {
    const m = bowlsMove(p, cells, way);
    if (!m) continue;
    // one more move ahead is enough for a good hint
    const then = Math.max(...Object.keys(WAYS).map((w) => slide(p, m.cells, w)).filter(Boolean).map((s) => worth(s.tiles)), 0);
    const score = bowlsDone(p, m.cells) ? Infinity : worth(m.cells) + then - m.gone.length * 6;
    if (!choice || score > choice.score) choice = { m, way, score };
  }
  if (!choice) return null;
  const { m, way } = choice;
  const made = [...new Set(m.joins.map((j) => j.x))].sort((a, b) => b - a).slice(0, 2);
  const next = [...new Set(Object.keys(WAYS).flatMap((w) => slide(p, m.cells, w)?.joins.map((j) => j.x) || []))].sort((a, b) => b - a)[0];
  const end = made.length ? `${made.map((x) => `two ${nameOf(p, x - 1)} become ${nameOf(p, x)}`).join(", and ")}` : next ? `nothing joins yet, but two ${nameOf(p, next - 1)} come side by side` : "that makes room";
  return { cells: m.cells, look: m.joins.map((j) => j.at), at: m.joins[0]?.at ?? m.fresh, why: `Slide ${WAYS[way]}: ${end}.` };
}
