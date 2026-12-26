// App state and its changes (pure). Stored on the device only (localStorage), see src/store.js.
//
// A card is plain data: { id, kind, data, again? }. A save keeps the WHOLE card, because generated
// cards (a quiz with random options) never come back by themselves.

import { emptyStats, recordAnswer, queueMissed, dropMissed, countSeen, nextChessRating, CHESS_START } from "./mastery.js";
import { DEFAULT_SA, SA_CHOICES } from "./music.js";
import { meet, recall, rerate, SURE_MS } from "./memory.js";
import { MOODS } from "./feed.js";
import { itemIds, meetItems } from "./deck.js";

export const VERSION = 1;

export const initialState = () => ({
  v: VERSION,
  settings: { sa: DEFAULT_SA, mood: "mix", muted: true, jokes: "clean", hinglish: false, tuning: "western", only: null },
  likes: {}, // cardId → { kind, at }
  kindLikes: {}, // kind → count (tilts the feed)
  kindSeen: {}, // kind → count
  met: {}, // deck → ids of the items you've had (lib/deck.js)
  saves: [], // [{ card, at }], newest first
  pins: [], // the same, for what you are in the middle of: at the left edge (components/Shelf.jsx)
  stats: emptyStats(),
  chess: { rating: CHESS_START, solved: 0 },
  keyboard: { scale: "bilawal", voice: "pluck" },
  ear: { ex: "swara", swaras: null, drone: true }, // 👂 the ear training screen: exercise, chosen swaras (null: as learned)
  jokes: { rated: {}, kinds: {} }, // 😂 your reactions (modules/joke/pick.js)
  game: { level: {}, boards: [], nagari: false, sudoku: { level: 1, check: true, best: {}, done: {} } }, // ✏️ logic puzzles (modules/game/progress.js)
  maths: { level: {}, best: null, rounds: 0 }, // 🧮 rapid fire: a level for each skill, your best round (modules/maths/progress.js)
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
    ear: { ...base.ear, ...(raw.ear || {}) },
    game: { ...base.game, ...(raw.game || {}), sudoku: { ...base.game.sudoku, ...(raw.game?.sudoku || {}) } },
    maths: { ...base.maths, ...(raw.maths || {}) },
  };
  if (!SA_CHOICES.includes(s.settings.sa)) s.settings.sa = DEFAULT_SA;
  if (!MOODS.includes(s.settings.mood)) s.settings.mood = "mix";
  if (!["clean", "naughty"].includes(s.settings.jokes)) s.settings.jokes = "clean";
  if (!["western", "indian"].includes(s.settings.tuning)) s.settings.tuning = "western";
  if (!Array.isArray(s.saves)) s.saves = [];
  if (!Array.isArray(s.pins)) s.pins = [];
  if (!Array.isArray(s.game.boards)) s.game.boards = [];
  if (raw.stats && !raw.stats.onlyRead) s.stats = forgetUnread(s.stats);
  s.v = VERSION;
  return s;
}

/**
 * Once, for progress from before readCard: until then every card that touched the screen counted as met, also
 * at full swiping speed. What was never answered is forgotten, so it is shown again and not asked about.
 */
export function forgetUnread(stats) {
  const answered = (t) => !!stats.topics?.[t];
  return {
    ...stats,
    onlyRead: true,
    memory: Object.fromEntries(Object.entries(stats.memory || {}).filter(([t, e]) => answered(t) || e.level > 0 || e.days?.length || e.lapses)),
    missed: (stats.missed || []).filter((m) => !m.card?.check || (m.card.data?.topics || []).some(answered)),
  };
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

export const PINS = 24;
export const isPinned = (state, card) => state.pins.some((s) => s.card.id === card.id);

/** Pinned: within reach at the left edge, whatever else goes past, until you take it off. */
export function togglePin(state, card, now = Date.now()) {
  if (isPinned(state, card)) return { ...state, pins: state.pins.filter((s) => s.card.id !== card.id) };
  return { ...state, pins: [{ card, at: now }, ...state.pins].slice(0, PINS) };
}

/** A saved or pinned card changed (a beat you made, another board): keep the copy up to date. No-op for any other card. */
export function updateSaved(state, cardId, patch) {
  const has = (l) => l.some((s) => s.card.id === cardId);
  const change = (l) => (has(l) ? l.map((s) => (s.card.id === cardId ? { ...s, card: { ...s.card, data: { ...s.card.data, ...patch } } } : s)) : l);
  if (!has(state.saves) && !has(state.pins)) return state;
  return { ...state, saves: change(state.saves), pins: change(state.pins) };
}

/** A card came on screen. That says nothing about whether it was read: see readCard. */
export function seeCard(state, card, now = Date.now()) {
  let stats = countSeen(state.stats);
  if (card.kind === "you") stats = { ...stats, youAt: now };
  return {
    ...state,
    kindSeen: { ...state.kindSeen, [card.kind]: (state.kindSeen[card.kind] || 0) + 1 },
    stats,
  };
}

/** Does it matter whether this card was read? It teaches something asked about later, or shows an item of a deck. */
export const teaches = (card) => !!(card?.data?.followUp || card?.data?.meets?.length || (card?.data?.deck && itemIds(card).length));

/**
 * A teach card was read: it stayed on screen long enough (readMs), or something on it was tapped. Only
 * then are its topics met and its quick check queued. A card you swiped past is as if it never came: it
 * can come again, and nothing is asked about it.
 */
export function readCard(before, card, rng = Math.random, now = Date.now()) {
  const state = meetItems(before, card);
  let stats = state.stats;
  // its topics are met (not learned), and its quick check comes back a few cards later (only the first time)
  const f = card.data?.followUp;
  if (f?.topics) stats = meet(stats, f.topics, now);
  // a teach card that shows several things at once (the spots on a violin string) meets them all
  if (card.data?.meets?.length) stats = meet(stats, card.data.meets, now);
  if (f?.qkey && !card.check && !stats.missed.some((m) => m.card.data?.qkey === f.qkey)) {
    stats = queueMissed(stats, { kind: card.kind, data: f, check: true }, rng);
  }
  return stats === state.stats ? state : { ...state, stats };
}

/** How long a teach card must stay on screen to count as read: a quick look at each word, 3 to 9 s. */
export function readMs(card) {
  const d = card?.data || {};
  const words = [d.title].concat(d.body || []).filter((s) => typeof s === "string").join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(3000, Math.min(9000, 1500 + words * 120));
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

/** An answer on a practice screen: what you know changes, but nothing is queued for the feed. */
export function practised(state, topics, correct, { ms = 0, now = Date.now() } = {}) {
  if (!topics?.length) return state;
  const stats = recordAnswer(state.stats, topics, correct, now);
  return { ...state, stats: recall(stats, topics, { correct, sure: correct && ms < SURE_MS }, now) };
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

/** "Got it" / "Not sure yet" on a teach card: it was read, and its quick check comes later or sooner. */
export function rateTeach(before, card, sure) {
  const key = card.data?.followUp?.qkey;
  if (!key) return before;
  const state = readCard(before, card);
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
