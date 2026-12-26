// ✏️ Small logic puzzles, made on the phone from a seed, each with exactly one answer. Pure.
//
// An item is { id: "crowns-2-k3f9", type, level, board }: the same type, level and seed always give the same board.
import { makeRng, randInt, pick } from "../../lib/rng.js";
import { makeCrowns, crownsStart, crownsDone, crownsHint, crownClash } from "./crowns.js";
import { makeLine, lineStart, lineDone, lineHint } from "./line.js";
import { makeSudoku, sudokuStart, sudokuDone, sudokuHint, sudokuClash } from "./sudoku.js";
import { makeSuns, sunsStart, sunsDone, sunsHint, sunClash } from "./suns.js";
import { makeMines, minesStart, minesDone, minesHint, mineClash, minesProgress } from "./mines.js";
import { makePicture, picturesStart, picturesDone, picturesHint, pictureClash, picturesProgress } from "./pictures.js";
import { makeCages, cagesStart, cagesDone, cagesHint, cageClash, cagesProgress } from "./cages.js";
import { makeBridges, bridgesStart, bridgesDone, bridgesHint, bridgeClash, bridgesProgress } from "./bridges.js";
import { makeBowls, bowlsStart, bowlsDone, bowlsHint, bowlsProgress } from "./bowls.js";
import { levelOf, leftBoards } from "./progress.js";

const none = () => null;
export const GAMES = {
  crowns: { label: "Crowns", make: makeCrowns, start: crownsStart, done: crownsDone, hint: crownsHint, clash: crownClash },
  line: { label: "One line", make: makeLine, start: lineStart, done: lineDone, hint: lineHint, clash: none },
  sudoku: { label: "Sudoku", make: makeSudoku, start: sudokuStart, done: sudokuDone, hint: sudokuHint, clash: sudokuClash },
  suns: { label: "Suns and moons", make: makeSuns, start: sunsStart, done: sunsDone, hint: sunsHint, clash: sunClash },
  mines: { label: "Mines", make: makeMines, start: minesStart, done: minesDone, hint: minesHint, clash: mineClash, progress: minesProgress },
  pictures: { label: "Pictures", make: makePicture, start: picturesStart, done: picturesDone, hint: picturesHint, clash: pictureClash, progress: picturesProgress },
  cages: { label: "Cages", make: makeCages, start: cagesStart, done: cagesDone, hint: cagesHint, clash: cageClash, progress: cagesProgress },
  bridges: { label: "Bridges", make: makeBridges, start: bridgesStart, done: bridgesDone, hint: bridgesHint, clash: bridgeClash, progress: bridgesProgress },
  bowls: { label: "Jal tarang", make: makeBowls, start: bowlsStart, done: bowlsDone, hint: bowlsHint, clash: none, progress: bowlsProgress },
};
export const TYPES = Object.keys(GAMES);

export function newGame(type, level, seed) {
  return { id: `${type}-${level}-${seed.toString(36)}`, type, level, board: GAMES[type].make(makeRng(seed), level) };
}
const seedOf = (rng) => randInt(rng, 2 ** 31);

/** Another board of one type, at the level you're at. A picture you have had comes back only when you have had them all. */
export function anotherGame(rng, type, game, recent = []) {
  const level = levelOf(game, type);
  let item = newGame(type, level, seedOf(rng));
  if (!item.board.name) return item;
  const had = new Set([...(game?.seen || []), ...(game?.boards || []).map((b) => b.item.board?.name), ...[...recent].map((id) => String(id).split("-")).filter(([t]) => t === type).map(([, l, s]) => newGame(type, Number(l), parseInt(s, 36)).board.name)]);
  for (let k = 0; k < 540 && had.has(item.board.name); k++) item = newGame(type, Math.max(1, Math.min(5, level + [0, -1, 1, -2, 2, -3, 3, -4, 4][Math.floor(k / 60)])), seedOf(rng));
  return item;
}

/**
 * The next card. ctx: { games: state.game, recent: ids of the cards just before }.
 * variant: "crowns", or "crowns-4" for one level.
 */
export function makeGame(rng, ctx = {}, variant, now = Date.now()) {
  const [want, lv] = String(variant || "").split("-");
  const wrap = (item, more) => ({ item, label: GAMES[item.type].label, ...more });
  if (GAMES[want]) return wrap(lv ? newGame(want, Number(lv), seedOf(rng)) : anotherGame(rng, want, ctx.games, ctx.recent));
  // a board you left half done comes back, sometimes, for a few days
  const left = leftBoards(ctx.games, ctx.recent, now);
  if (left.length && rng() < 0.5) return wrap(pick(rng, left).item, { back: true });
  // not one of the two kinds you had last
  const last = [...(ctx.recent || [])].map((id) => String(id).split("-")[0]).filter((t) => GAMES[t]).slice(-2);
  const type = pick(rng, TYPES.filter((t) => !last.includes(t)));
  return wrap(anotherGame(rng, type, ctx.games, ctx.recent));
}
