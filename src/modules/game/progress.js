// Boards you are in the middle of, and how hard the next ones should be. Pure; kept in state.game:
// { level: { crowns: 1.5… }, boards: [{ item, cells, hints, at, done?, notes?, out?, wrong? }] newest first, nagari,
//   sudoku: { level: "mini" | 1…4 (the last one chosen), check, best: { [level]: points }, done: { [level]: how many } } }.
// notes, out, wrong: sudoku only (pencil marks, what the steps shown ruled out, wrong numbers put down).

export const START_LEVEL = 1.5;
const TOP_LEVEL = 5;
const KEEP_BOARDS = 12;
const COMES_BACK_FOR = 3 * 86400000;

/** The level (1 to 5) of the next board of this type. */
export const levelOf = (game, type) => Math.floor(game?.level?.[type] || START_LEVEL);

/** Finished without help: half a level up. One or two steps shown: about the same. More: easier next time. */
export function nextLevel(level = START_LEVEL, hints = 0) {
  const d = !hints ? 0.5 : hints <= 2 ? 0.1 : -0.4;
  return Math.max(1, Math.min(TOP_LEVEL + 0.9, Math.round((level + d) * 10) / 10));
}

export const boardOf = (state, id) => state.game?.boards.find((b) => b.item.id === id) || null;

/** Boards on a pinned or saved card are kept however many others come after them. */
const keptFor = (state) => new Set([...(state.pins || []), ...(state.saves || [])].map((s) => s.card.kind === "game" && s.card.data?.item?.id).filter(Boolean));

/** Keep what is on a board, so it is still there when you come back to it. more: notes, out, wrong. */
export function keepBoard(state, item, cells, hints = 0, now = Date.now(), more = {}) {
  const { notes, out, wrong } = { ...boardOf(state, item.id), ...more };
  const extra = Object.fromEntries(Object.entries({ notes, out, wrong }).filter(([, v]) => v));
  const others = state.game.boards.filter((b) => b.item.id !== item.id), kept = keptFor(state);
  let room = KEEP_BOARDS - 1;
  const boards = [{ item, cells, hints, at: now, ...extra }, ...others.filter((b) => kept.has(b.item.id) || room-- > 0)];
  return { ...state, game: { ...state.game, boards } };
}

const WORTH = { mini: 50, 1: 100, 2: 200, 3: 300, 4: 500 };
export const sudokuLevel = (item) => (item.type === "sudoku9" ? item.level : "mini");
/** What a sudoku is worth: more for a harder one, a tenth less for each wrong number, a twentieth for each step shown. */
export function points(item, { hints = 0, wrong = {} } = {}) {
  const full = WORTH[sudokuLevel(item)];
  return Math.max(0, Math.round(full - (Object.keys(wrong).length * full) / 10 - (hints * full) / 20));
}

/** The last move: the level follows how it went (once per board). */
export function finishBoard(state, item, cells, hints = 0, now = Date.now(), more = {}) {
  const again = boardOf(state, item.id)?.done;
  const s = keepBoard(state, item, cells, hints, now, more);
  s.game.boards[0].done = true;
  if (item.board?.name) s.game.seen = [...(s.game.seen || []).filter((n) => n !== item.board.name), item.board.name]; // pictures: not the same one soon
  if (again) return s;
  const game = { ...s.game };
  if (item.type !== "sudoku9") game.level = { ...game.level, [item.type]: nextLevel(game.level[item.type], hints) };
  if (item.type.startsWith("sudoku")) {
    const l = sudokuLevel(item), su = game.sudoku;
    game.sudoku = { ...su, best: { ...su.best, [l]: Math.max(su.best[l] || 0, points(item, s.game.boards[0])) }, done: { ...su.done, [l]: (su.done[l] || 0) + 1 } };
  }
  return { ...s, game };
}

/** Boards begun and not finished in the last few days, apart from those in the feed just now. */
export const leftBoards = (game, recent, now = Date.now()) =>
  (game?.boards || []).filter((b) => !b.done && now - b.at < COMES_BACK_FOR && !recent?.has(b.item.id));
