// ✏️ Small logic puzzles, made on the phone from a seed, each with exactly one answer. Pure.
//
// An item is { id: "crowns-2-k3f9", type, level, board }: the same type, level and seed always give the same board.
import { makeRng, randInt, pick } from "../../lib/rng.js";
import { makeCrowns, crownsStart, crownsDone, crownsHint, crownClash } from "./crowns.js";
import { makeLine, lineStart, lineDone, lineHint } from "./line.js";
import { makeSudoku, makeSudoku9, sudokuStart, sudokuDone, sudokuHint, sudokuClash, sudokuProgress } from "./sudoku.js";
import { makeSuns, sunsStart, sunsDone, sunsHint, sunClash } from "./suns.js";
import { makeMines, minesStart, minesDone, minesHint, mineClash, minesProgress } from "./mines.js";
import { makePicture, picturesStart, picturesDone, picturesHint, pictureClash, picturesProgress } from "./pictures.js";
import { makeCages, cagesStart, cagesDone, cagesHint, cageClash, cagesProgress } from "./cages.js";
import { makeBridges, bridgesStart, bridgesDone, bridgesHint, bridgeClash, bridgesProgress } from "./bridges.js";
import { makeBowls, bowlsStart, bowlsDone, bowlsHint, bowlsProgress } from "./bowls.js";
import { levelOf, leftBoards } from "./progress.js";

const none = () => null;
// sign, progress: for the shelf of pinned cards (components/cardFace.jsx)
export const GAMES = {
  crowns: { label: "Crowns", sign: "👑", make: makeCrowns, start: crownsStart, done: crownsDone, hint: crownsHint, clash: crownClash },
  line: { label: "One line", sign: "〰️", make: makeLine, start: lineStart, done: lineDone, hint: lineHint, clash: none },
  sudoku: { label: "Sudoku", make: makeSudoku, start: sudokuStart, done: sudokuDone, hint: sudokuHint, clash: sudokuClash, progress: sudokuProgress }, // 6 by 6
  sudoku9: { label: "Sudoku", make: makeSudoku9, start: sudokuStart, done: sudokuDone, hint: sudokuHint, clash: sudokuClash, progress: sudokuProgress }, // 9 by 9
  suns: { label: "Suns and moons", sign: "🌗", make: makeSuns, start: sunsStart, done: sunsDone, hint: sunsHint, clash: sunClash },
  mines: { label: "Mines", sign: "💣", make: makeMines, start: minesStart, done: minesDone, hint: minesHint, clash: mineClash, progress: minesProgress },
  pictures: { label: "Pictures", sign: "🧵", make: makePicture, start: picturesStart, done: picturesDone, hint: picturesHint, clash: pictureClash, progress: picturesProgress },
  cages: { label: "Cages", sign: "🧮", make: makeCages, start: cagesStart, done: cagesDone, hint: cagesHint, clash: cageClash, progress: cagesProgress },
  bridges: { label: "Bridges", sign: "🪷", make: makeBridges, start: bridgesStart, done: bridgesDone, hint: bridgesHint, clash: bridgeClash, progress: bridgesProgress },
  bowls: { label: "Jal tarang", sign: "🥣", make: makeBowls, start: bowlsStart, done: bowlsDone, hint: bowlsHint, clash: none, progress: bowlsProgress },
};
/** The kinds the feed takes turns with; sudoku9 is one size of "sudoku". */
export const TYPES = Object.keys(GAMES).filter((t) => t !== "sudoku9");

export function newGame(type, level, seed) {
  return { id: `${type}-${level}-${seed.toString(36)}`, type, level, board: GAMES[type].make(makeRng(seed), level) };
}
const seedOf = (rng) => randInt(rng, 2 ** 31);

export const SUDOKU_LEVELS = ["mini", 1, 2, 3, 4];
/** level: "mini" (6 by 6, as hard as you're used to) or 1 to 4 (9 by 9). */
export const newSudoku = (rng, level, game) => (level === "mini" ? newGame("sudoku", levelOf(game, "sudoku"), seedOf(rng)) : newGame("sudoku9", level, seedOf(rng)));

/** Another board of one type, at the level you're at. A picture you have had comes back only when you have had them all. */
export function anotherGame(rng, type, game, recent = []) {
  // a sudoku in the feed is mostly a small one, to do in passing
  if (type === "sudoku") return newSudoku(rng, rng() < 0.6 ? "mini" : game?.sudoku?.level || 1, game);
  const level = levelOf(game, type);
  let item = newGame(type, level, seedOf(rng));
  if (!item.board.name) return item;
  const had = new Set([...(game?.seen || []), ...(game?.boards || []).map((b) => b.item.board?.name), ...[...recent].map((id) => String(id).split("-")).filter(([t]) => t === type).map(([, l, s]) => newGame(type, Number(l), parseInt(s, 36)).board.name)]);
  for (let k = 0; k < 540 && had.has(item.board.name); k++) item = newGame(type, Math.max(1, Math.min(5, level + [0, -1, 1, -2, 2, -3, 3, -4, 4][Math.floor(k / 60)])), seedOf(rng));
  return item;
}

/**
 * The next card. ctx: { games: state.game, recent: ids of the cards just before }.
 * variant: "crowns", or "crowns-4" for one level. "sudoku" alone is the level you chose last; "sudoku9-3" a hard one, "sudoku-2" a small one.
 */
export function makeGame(rng, ctx = {}, variant, now = Date.now()) {
  const [want, lv] = String(variant || "").split("-");
  const pinned = new Set((ctx.pins || []).map((p) => p.card.data?.item?.id));
  const wrap = (item, more) => ({ item, label: GAMES[item.type].label, ...more });
  if (want === "sudoku" && !lv) return wrap(newSudoku(rng, ctx.games?.sudoku?.level || 1, ctx.games));
  if (GAMES[want]) return wrap(lv ? newGame(want, Number(lv), seedOf(rng)) : anotherGame(rng, want, ctx.games, ctx.recent));
  // a board you left half done comes back, sometimes, for a few days (a pinned one is at the edge anyway)
  const left = leftBoards(ctx.games, ctx.recent, now).filter((b) => !pinned.has(b.item.id));
  if (left.length && rng() < 0.5) return wrap(pick(rng, left).item, { back: true });
  // not one of the two kinds you had last
  const last = [...(ctx.recent || [])].map((id) => String(id).split("-")[0].replace("sudoku9", "sudoku")).filter((t) => GAMES[t]).slice(-2);
  const type = pick(rng, TYPES.filter((t) => !last.includes(t)));
  return wrap(anotherGame(rng, type, ctx.games, ctx.recent));
}
