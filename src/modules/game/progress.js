// Boards you are in the middle of, and how hard the next ones should be. Pure; kept in state.game:
// { level: { crowns: 1.5… }, boards: [{ item, cells, hints, at, done? }] newest first, nagari }.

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

/** Keep what is on a board, so it is still there when you come back to it. */
export function keepBoard(state, item, cells, hints = 0, now = Date.now()) {
  const boards = [{ item, cells, hints, at: now }, ...state.game.boards.filter((b) => b.item.id !== item.id)].slice(0, KEEP_BOARDS);
  return { ...state, game: { ...state.game, boards } };
}

/** The last move: the level follows how it went (once per board). */
export function finishBoard(state, item, cells, hints = 0, now = Date.now()) {
  const again = boardOf(state, item.id)?.done;
  const s = keepBoard(state, item, cells, hints, now);
  s.game.boards[0].done = true;
  if (item.board?.name) s.game.seen = [...(s.game.seen || []).filter((n) => n !== item.board.name), item.board.name]; // pictures: not the same one soon
  if (again) return s;
  return { ...s, game: { ...s.game, level: { ...s.game.level, [item.type]: nextLevel(s.game.level[item.type], hints) } } };
}

/** Boards begun and not finished in the last few days, apart from those in the feed just now. */
export const leftBoards = (game, recent, now = Date.now()) =>
  (game?.boards || []).filter((b) => !b.done && now - b.at < COMES_BACK_FOR && !recent?.has(b.item.id));
