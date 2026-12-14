// App state and its changes (pure). Stored on the device only (localStorage), see src/store.js.
//
// A card is plain data: { id, kind, data, again? }. A save keeps the WHOLE card, because generated
// cards (a quiz with random options) never come back by themselves.

import { emptyStats, recordAnswer, queueMissed, dropMissed, countSeen, nextChessRating, CHESS_START } from "./mastery.js";
import { DEFAULT_SA, SA_CHOICES } from "./music.js";
import { MOODS } from "./feed.js";

export const VERSION = 1;

export const initialState = () => ({
  v: VERSION,
  settings: { sa: DEFAULT_SA, mood: "mix", muted: true },
  likes: {}, // cardId → { kind, at }
  kindLikes: {}, // kind → count (tilts the feed)
  kindSeen: {}, // kind → count
  saves: [], // [{ card, at }], newest first
  stats: emptyStats(),
  chess: { rating: CHESS_START, solved: 0 },
  keyboard: { scale: "bilawal", voice: "pluck" },
});

/** Bring stored state up to date and drop anything malformed. */
export function migrate(raw) {
  const base = initialState();
  if (!raw || typeof raw !== "object") return base;
  const s = {
    ...base, ...raw,
    settings: { ...base.settings, ...(raw.settings || {}) },
    stats: { ...base.stats, ...(raw.stats || {}) },
    chess: { ...base.chess, ...(raw.chess || {}) },
    keyboard: { ...base.keyboard, ...(raw.keyboard || {}) },
  };
  if (!SA_CHOICES.includes(s.settings.sa)) s.settings.sa = DEFAULT_SA;
  if (!MOODS.includes(s.settings.mood)) s.settings.mood = "mix";
  if (!Array.isArray(s.saves)) s.saves = [];
  s.v = VERSION;
  return s;
}

export function setSetting(state, key, value) {
  return { ...state, settings: { ...state.settings, [key]: value } };
}

export const isLiked = (state, card) => !!state.likes[card.id];
export const isSaved = (state, card) => state.saves.some((s) => s.card.id === card.id);

export function toggleLike(state, card, now = Date.now()) {
  const likes = { ...state.likes };
  const kindLikes = { ...state.kindLikes };
  if (likes[card.id]) {
    delete likes[card.id];
    kindLikes[card.kind] = Math.max(0, (kindLikes[card.kind] || 0) - 1);
  } else {
    likes[card.id] = { kind: card.kind, at: now };
    kindLikes[card.kind] = (kindLikes[card.kind] || 0) + 1;
  }
  return { ...state, likes, kindLikes };
}

/** Double-tap only ever likes (never un-likes), like Reels. */
export const likeOnce = (state, card, now) => (isLiked(state, card) ? state : toggleLike(state, card, now));

export function toggleSave(state, card, now = Date.now()) {
  if (isSaved(state, card)) return { ...state, saves: state.saves.filter((s) => s.card.id !== card.id) };
  return { ...state, saves: [{ card, at: now }, ...state.saves].slice(0, 500) };
}

/** A saved card changed (e.g. a beat you made): keep the saved copy up to date. No-op if not saved. */
export function updateSaved(state, cardId, patch) {
  if (!state.saves.some((s) => s.card.id === cardId)) return state;
  return { ...state, saves: state.saves.map((s) => (s.card.id === cardId ? { ...s, card: { ...s.card, data: { ...s.card.data, ...patch } } } : s)) };
}

/** A card came on screen. */
export function seeCard(state, card, rng = Math.random) {
  let stats = countSeen(state.stats);
  // a teach card: its quick check comes back a few cards later (only the first time it's seen)
  const f = card.data?.followUp;
  if (f?.qkey && !card.check && !stats.missed.some((m) => m.card.data?.qkey === f.qkey)) {
    stats = queueMissed(stats, { kind: card.kind, data: f, check: true }, rng);
  }
  return {
    ...state,
    kindSeen: { ...state.kindSeen, [card.kind]: (state.kindSeen[card.kind] || 0) + 1 },
    stats,
  };
}

/** A learn/puzzle answer: update mastery; wrong answers come back later, right ones on a repeat are cleared. */
export function answer(state, card, correct, rng = Math.random) {
  let stats = recordAnswer(state.stats, card.data?.topics || [], correct);
  if (card.data?.qkey) {
    if (!correct) stats = queueMissed(stats, { ...card, again: true }, rng);
    else if (card.again || card.check) stats = dropMissed(stats, card.data.qkey);
  }
  return { ...state, stats };
}

/** A chess puzzle ended: "clean" | "slip" | "gave-up". */
export function puzzleDone(state, outcome) {
  const chess = state.chess || { rating: CHESS_START, solved: 0 };
  return { ...state, chess: { rating: nextChessRating(chess.rating, outcome), solved: chess.solved + (outcome === "gave-up" ? 0 : 1) } };
}
