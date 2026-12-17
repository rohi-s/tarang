// App state and its changes (pure). Stored on the device only (localStorage), see src/store.js.
//
// A card is plain data: { id, kind, data, again? }. A save keeps the WHOLE card, because generated
// cards (a quiz with random options) never come back by themselves.

import { emptyStats, recordAnswer, queueMissed, dropMissed, countSeen, nextChessRating, CHESS_START } from "./mastery.js";
import { DEFAULT_SA, SA_CHOICES } from "./music.js";
import { meet, recall, rerate, SURE_MS } from "./memory.js";
import { MOODS } from "./feed.js";

export const VERSION = 1;

export const initialState = () => ({
  v: VERSION,
  settings: { sa: DEFAULT_SA, mood: "mix", muted: true, jokes: "clean", hinglish: false, tuning: "western" },
  likes: {}, // cardId → { kind, at }
  kindLikes: {}, // kind → count (tilts the feed)
  kindSeen: {}, // kind → count
  saves: [], // [{ card, at }], newest first
  stats: emptyStats(),
  chess: { rating: CHESS_START, solved: 0 },
  keyboard: { scale: "bilawal", voice: "pluck" },
  jokes: { rated: {}, kinds: {} }, // 😂 your reactions (modules/joke/pick.js)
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
    jokes: { ...base.jokes, ...(raw.jokes || {}) },
  };
  if (!SA_CHOICES.includes(s.settings.sa)) s.settings.sa = DEFAULT_SA;
  if (!MOODS.includes(s.settings.mood)) s.settings.mood = "mix";
  if (!["clean", "naughty"].includes(s.settings.jokes)) s.settings.jokes = "clean";
  if (!["western", "indian"].includes(s.settings.tuning)) s.settings.tuning = "western";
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
export function seeCard(state, card, rng = Math.random, now = Date.now()) {
  let stats = countSeen(state.stats);
  // a teach card: its topics are met (not learned), and its quick check comes back a few cards later
  // (only the first time it's seen)
  const f = card.data?.followUp;
  if (f?.topics) stats = meet(stats, f.topics, now);
  // a teach card that shows several things at once (the spots on a violin string) meets them all
  if (card.data?.meets?.length) stats = meet(stats, card.data.meets, now);
  if (f?.qkey && !card.check && !stats.missed.some((m) => m.card.data?.qkey === f.qkey)) {
    stats = queueMissed(stats, { kind: card.kind, data: f, check: true }, rng);
  }
  if (card.kind === "you") stats = { ...stats, youAt: now };
  return {
    ...state,
    kindSeen: { ...state.kindSeen, [card.kind]: (state.kindSeen[card.kind] || 0) + 1 },
    stats,
  };
}

/**
 * An answer: update mastery and memory. Wrong answers come back in a few cards; a right answer you
 * weren't sure of (slow, unless rated later) also comes back once; a sure right answer on a repeat
 * clears it. opts.ms: how long the answer took.
 */
export function answer(state, card, correct, rng = Math.random, { ms = 0, now = Date.now() } = {}) {
  const topics = card.data?.topics || [];
  const sure = correct && ms < SURE_MS;
  let stats = recordAnswer(state.stats, topics, correct, now);
  stats = recall(stats, topics, { correct, sure }, now);
  if (card.data?.qkey) {
    if (!correct) stats = queueMissed(stats, { ...card, again: true, check: false }, rng);
    else if (!sure) stats = queueMissed(stats, { kind: card.kind, data: card.data, check: true }, rng);
    else if (card.again || card.check) stats = dropMissed(stats, card.data.qkey);
  }
  return { ...state, stats };
}

/** "Knew it" / "Was a guess" after a right answer: re-rate it (and queue or clear its re-check). */
export function rateRecall(state, card, sure, rng = Math.random, now = Date.now()) {
  let stats = rerate(state.stats, card.data?.topics || [], sure, now);
  const key = card.data?.qkey;
  if (key) {
    const queued = stats.missed.some((m) => m.card.data?.qkey === key);
    if (!sure && !queued) stats = queueMissed(stats, { kind: card.kind, data: card.data, check: true }, rng);
    if (sure && queued) stats = dropMissed(stats, key);
  }
  return { ...state, stats };
}

/** "Got it" / "Not sure yet" on a teach card: its quick check comes later or sooner. */
export function rateTeach(state, card, sure) {
  const key = card.data?.followUp?.qkey;
  if (!key) return state;
  const s = state.stats;
  return { ...state, stats: { ...s, missed: s.missed.map((m) => (m.card.data?.qkey === key ? { ...m, due: s.seen + (sure ? 9 : 4) } : m)) } };
}

/** A chess puzzle ended: "clean" | "slip" | "gave-up". */
export function puzzleDone(state, outcome) {
  const chess = state.chess || { rating: CHESS_START, solved: 0 };
  const rating = nextChessRating(chess.rating, outcome);
  // a little history, for "your puzzle level went 1040 → 1110 this week"
  const history = [...(chess.history || []), { t: Date.now(), r: rating }].slice(-200);
  return { ...state, chess: { ...chess, rating, solved: chess.solved + (outcome === "gave-up" ? 0 : 1), history } };
}
