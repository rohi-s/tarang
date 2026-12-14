// 🌱 "What you've learned": when to show the card and what goes on it. Pure (data tables only).
// Growth, never guilt: no streaks, no "you missed a day". Shown at most once a day, a few cards into
// a session, and only when there's something to say.
import { weekSummary } from "../../lib/memory.js";
import { RAAGS } from "../../data/raags.js";
import { TAALS } from "../../data/taals.js";
import { thaatById, pretty, RELATIVE_MINOR } from "../../lib/music.js";

const DAY = 86400000;
export const YOU_EVERY = 20 * 3600000;

export const GROUPS = {
  sign: "Signs", letter: "Letters", spelling: "Fingerspelling", key: "Major keys", keym: "Minor keys",
  sa: "Swaras in a key", scale: "Scales", thaat: "Thaats", raag: "Raags", taal: "Taals",
  read: "Reading the staff", move: "Moving Sa", ear: "Ear",
};

/** A topic key in words: "sign:thank-you" → "thank you (sign)", "keym:D" → "B minor". */
export function topicLabel(topic, asl) {
  const [g, v = ""] = topic.split(":");
  switch (g) {
    case "sign": { const s = asl?.signs?.find((x) => x.id === v); return `${s ? s.en.split(",")[0] : v.replace(/-/g, " ")} (sign)`; }
    case "letter": return `the letter ${v}`;
    case "key": return `${pretty(v)} major`;
    case "keym": return RELATIVE_MINOR[v] ? `${pretty(RELATIVE_MINOR[v])} minor` : `minor key of ${pretty(v)}`;
    case "sa": return `swaras with Sa = ${pretty(v)}`;
    case "scale": return `scales on ${pretty(v)}`;
    case "thaat": return `${thaatById(v)?.name || v} thaat`;
    case "raag": return `Raag ${RAAGS.find((r) => r.id === v)?.name || v}`;
    case "taal": return TAALS[v]?.name || v;
    case "spelling": return "fingerspelling";
    default: return topic;
  }
}

/** Is the 🌱 card due now? */
export function youDue(state, sofar, now = Date.now()) {
  if (sofar.length < 6 || sofar.some((c) => c.kind === "you")) return false;
  const last = sofar[sofar.length - 1]?.kind;
  if (last === "break") return false;
  if (now - (state.stats?.youAt || 0) < YOU_EVERY) return false;
  const w = weekSummary(state.stats, now);
  return w.met >= 3 || w.learned >= 1 || w.once >= 2;
}

/** The card's data (computed once, so a saved copy keeps that day's numbers). */
export function makeYou(state, now = Date.now(), asl = null) {
  const w = weekSummary(state.stats, now);
  const groups = Object.entries(w.groups)
    .map(([g, v]) => ({ id: g, label: GROUPS[g] || g, ...v }))
    .filter((g) => g.met || g.learned || g.once)
    .sort((a, b) => b.learned - a.learned || b.met - a.met);
  const hist = state.chess?.history || [];
  const weekAgo = now - 7 * DAY;
  const inWeek = hist.filter((h) => h.t >= weekAgo);
  const start = [...hist].reverse().find((h) => h.t < weekAgo)?.r ?? 1000;
  return {
    label: "Your week",
    date: now,
    met: w.met, learned: w.learned, once: w.once, review: w.review, slipped: w.slipped,
    groups,
    learnedList: w.learnedTopics.slice(0, 6).map((t) => topicLabel(t, asl)),
    tricky: w.tricky.map((t) => topicLabel(t, asl)),
    chess: inWeek.length ? { from: start, to: state.chess.rating, puzzles: inWeek.length } : null,
  };
}
