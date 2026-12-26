// 🌱 "What you've learned": when to show the card and what goes on it. Pure (data tables only).
// Growth, never guilt: no streaks, no "you missed a day". Shown at most once a day, a few cards into
// a session, and only when there's something to say.
import { weekSummary } from "../../lib/memory.js";
import { RAAGS } from "../../data/raags.js";
import { TAALS } from "../../data/taals.js";
import { thaatById, pretty, RELATIVE_MINOR, SWARA_NAMES, SWARA_LONG } from "../../lib/music.js";
import { INTERVALS } from "../ear/gen.js";
import { midiName } from "../violin/fingering.js";
import { trickById } from "../maths/tricks.js";
import { QUICK } from "../maths/quick.js";

const DAY = 86400000;
export const YOU_EVERY = 20 * 3600000;

export const GROUPS = {
  sign: "Signs", letter: "Letters", spelling: "Fingerspelling", key: "Major keys", keym: "Minor keys",
  sa: "Swaras in a key", scale: "Scales", thaat: "Thaats", raag: "Raags", taal: "Taals",
  read: "Reading the staff", move: "Moving Sa",
  "ear-sw": "Swaras by ear", "ear-ks": "Komal or shuddha by ear", "ear-taal": "Taals by ear", "ear-raag": "Raags by ear",
  inst: "Instruments", "ear-int": "Intervals by ear", "ear-mm": "Major or minor by ear", "ear-phrase": "Phrases by ear",
  vn: "Violin fingerboard", vnkey: "Keys on the violin", song: "Raags in film songs", maths: "Mental maths",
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
    case "vn": { const m = +topic.split(":")[2]; return Number.isFinite(m) ? `${pretty(midiName(m).replace(/-?\d+$/, ""))}${Math.floor(m / 12) - 1} on the violin` : "a violin note"; }
    case "song": return `the raag of ${v.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`;
    case "maths": return v.startsWith("q-") ? `${(QUICK[v.slice(2)]?.label || v.slice(2)).toLowerCase()} against the clock` : `the shortcut “${trickById(v)?.name || v}”`;
    case "vnkey": return `${pretty(v)} major on the violin`;
    case "inst": return v.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
    case "ear-sw": return `${SWARA_LONG[SWARA_NAMES.indexOf(v)] || v} by ear`;
    case "ear-ks": return `${v[0].toUpperCase()}${v.slice(1)}: komal or shuddha, by ear`;
    case "ear-taal": return `${TAALS[v]?.name || v} by ear`;
    case "ear-raag": return `Raag ${RAAGS.find((r) => r.id === v)?.name || v} by ear`;
    case "ear-int": return `the ${INTERVALS.find((x) => x.n === +v)?.name || v} by ear`;
    case "ear-mm": return `${v} chords by ear`;
    case "ear-phrase": return `${v}-note phrases by ear`;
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
