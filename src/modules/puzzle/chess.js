// Chess puzzle logic (pure, on chess.js — BSD-2-Clause, Jeff Hlywa).
// Lichess puzzles: the FEN is the position BEFORE the opponent's move; moves are UCI and the first
// one is the opponent's. The player must find each following move of their side; like Lichess, any
// move that gives checkmate also solves it.

import { Chess } from "chess.js";

export const THEME_NAMES = {
  mateIn1: "Mate in 1", mateIn2: "Mate in 2", fork: "Fork", pin: "Pin", skewer: "Skewer",
  hangingPiece: "Free piece", discoveredAttack: "Discovered attack", doubleCheck: "Double check",
  backRankMate: "Back-rank mate", smotheredMate: "Smothered mate", promotion: "Promotion",
  sacrifice: "Sacrifice", trappedPiece: "Trapped piece", deflection: "Deflection", attraction: "Attraction",
  crushing: "Win big", advantage: "Win material", mate: "Checkmate", kingsideAttack: "Kingside attack",
  queensideAttack: "Queenside attack", defensiveMove: "Defend", quietMove: "Quiet move", endgame: "Endgame",
  exposedKing: "Exposed king", capturingDefender: "Remove the defender", intermezzo: "In-between move",
  xRayAttack: "X-ray", zugzwang: "Zugzwang", interference: "Interference", clearance: "Clearance",
};

/** Card data from a pack row [id, fen, moves, rating, themes]. */
export const puzzleFromRow = ([id, fen, moves, rating, themes]) => ({ id, fen, moves: moves.split(" "), rating, themes: themes ? themes.split(" ") : [] });

/** A friendly goal line: "Mate in 2" / "Find the fork" / "Find the best move". */
export function goalOf(p) {
  const mate = p.themes.find((t) => /^mateIn\d$/.test(t));
  if (mate) return THEME_NAMES[mate];
  const t = p.themes.find((x) => THEME_NAMES[x] && !["crushing", "advantage", "endgame", "kingsideAttack", "queensideAttack"].includes(x));
  return t ? `Find the ${THEME_NAMES[t].toLowerCase()}` : "Find the best move";
}

const uciOf = (m) => m.from + m.to + (m.promotion || "");

/** Start a puzzle: play the opponent's first move. Returns a session object. */
export function startPuzzle(p) {
  const game = new Chess(p.fen);
  const first = game.move(toMove(p.moves[0]));
  return { p, game, step: 1, player: game.turn(), done: false, failed: false, last: { from: first.from, to: first.to } };
}

function toMove(uci) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

/** Legal target squares for a piece of the player's on `square`. */
export function targets(s, square) {
  if (s.done) return [];
  return s.game.moves({ square, verbose: true }).map((m) => m.to);
}

/** Does moving from→to need a promotion choice? */
export function isPromotion(s, from, to) {
  return s.game.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion);
}

/**
 * The player tries a move. Returns { result: "good" | "solved" | "wrong" | "illegal", reply? }.
 * On "good" the opponent's answer is played too (returned as `reply`).
 */
export function tryMove(s, from, to, promotion = "q") {
  if (s.done) return { result: "illegal" };
  const expected = s.p.moves[s.step];
  let move;
  try { move = s.game.move({ from, to, promotion }); } catch { return { result: "illegal" }; }
  if (!move) return { result: "illegal" };
  const uci = uciOf(move);
  const isLast = s.step === s.p.moves.length - 1;
  if (uci === expected || (move.san.endsWith("#") && s.game.isCheckmate())) {
    s.last = { from, to };
    if (isLast || s.game.isCheckmate()) {
      s.done = true;
      return { result: "solved" };
    }
    const reply = s.game.move(toMove(s.p.moves[s.step + 1]));
    s.step += 2;
    s.last = { from: reply.from, to: reply.to };
    return { result: "good", reply: { from: reply.from, to: reply.to } };
  }
  s.game.undo();
  s.failed = true;
  return { result: "wrong" };
}

/** The expected move (for "show me"). */
export function hint(s) {
  const m = s.p.moves[s.step];
  return m ? { from: m.slice(0, 2), to: m.slice(2, 4) } : null;
}

/** Board as 8×8 rows from White's side: [{ square, piece: "wK" | null }]. */
export function boardRows(s) {
  return s.game.board().map((row, r) => row.map((cell, f) => ({
    square: "abcdefgh"[f] + (8 - r),
    piece: cell ? (cell.color === "w" ? "w" : "b") + cell.type.toUpperCase() : null,
  })));
}
