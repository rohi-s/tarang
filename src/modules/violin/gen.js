// 🎻 Violin fingerboard cards: where does a swara sit in first position, in many keys (Sa changes per
// question, so you learn each scale's shape on the fingerboard). Computed from the theory tables and
// Violin Sheet's fingering (fingering.js), never typed in. Pure (tested in Node).
//
// Types: vn-find (tap where a swara is), vn-hear (Sa, then a note: find it), vn-name (a spot lights
// up: which swara?), teach-vn-string (the swaras on one string, in your Sa), teach-vn-key (a new
// key's whole scale on the fingerboard). Keys open as for Learn (C G D A F first, then harder ones);
// komal and tivra swaras open once 12 spots are mastered. Every note is a memory topic
// "vn:<tuning>:<midi>" (reviews on later days); "vnkey:<Sa>" tracks the keys.
import { pick, pickWeighted, shuffle } from "../../lib/rng.js";
import { isMastered } from "../../lib/mastery.js";
import { entryOf } from "../../lib/memory.js";
import { SWARA_LONG, SA_CHOICES, saMidi, swaraToWestern, pretty, keyLabel } from "../../lib/music.js";
import { chooseKey } from "../learn/gen.js";
import { openStrings, stringNames, spotsFor, mainSpot, fingerAt, range, TAPES, FIRST_POS_SEMIS } from "./fingering.js";

export const SHUDDHA = [0, 2, 4, 5, 7, 9, 11];
export const ALTERED = [1, 3, 6, 8, 10];
const KOMAL_AFTER = 12; // mastered spots before komal/tivra swaras join

const OCT_WORD = { "-1": "lower", 0: "", 1: "upper", 2: "high" };
const OCT_HI = { "-1": "mandra", 0: "", 1: "taar", 2: "ati-taar" };
const withOct = (name, oct, words = OCT_WORD) => (words[oct] ? `${words[oct]} ${name}` : name);
const short = (idx, oct) => SWARA_LONG[idx].replace(/^komal (\w+)/, "$1 (k)").replace(/^tivra Ma/, "Ma (t)") + (oct > 0 ? "'".repeat(oct) : ",".repeat(-oct));
const tuningOf = (ctx) => (ctx.tuning === "indian" ? "indian" : "western");

/** The memory topic of a note: the same pitch is the same place on the fingerboard, whatever the key. */
export const noteTopic = (ctx, midi) => `vn:${tuningOf(ctx) === "indian" ? "i" + ctx.sa : "w"}:${midi}`;
const keyTopic = (key) => `vnkey:${key}`;

/** Everything the card draws: the strings, and every first-position spot named for this key. */
export function boardFor(ctx, key) {
  const tuning = tuningOf(ctx);
  const opens = openStrings(tuning, saMidi(ctx.sa));
  const names = stringNames(tuning, saMidi(ctx.sa));
  const sa = saMidi(key);
  const board = opens.map((open) => Array.from({ length: FIRST_POS_SEMIS + 1 }, (_, semis) => {
    const midi = open + semis;
    const rel = midi - sa;
    const idx = ((rel % 12) + 12) % 12;
    const oct = Math.floor(rel / 12);
    const f = fingerAt(semis);
    return { midi, western: pretty(swaraToWestern(idx, key)), swara: SWARA_LONG[idx], idx, oct, finger: f.finger, fingerText: f.text };
  }));
  return {
    tuning, strings: opens.map((midi, i) => ({ midi, name: names[i] })), board, tapes: TAPES,
    keySa: key, keyText: `Sa = ${pretty(key)} (${keyLabel(key)})`,
  };
}

/** Komal and tivra swaras join once enough spots are mastered. */
export function allowedSwaras(stats) {
  const mastered = Object.keys(stats?.topics || {}).filter((t) => t.startsWith("vn:") && isMastered(stats, t)).length;
  return mastered >= KOMAL_AFTER ? [...SHUDDHA, ...ALTERED].sort((a, b) => a - b) : SHUDDHA;
}

/** Notes in first position that belong to this key's swara set: [{ midi, idx, oct }]. */
export function notesIn(ctx, key, swaras = allowedSwaras(ctx.stats)) {
  const [lo, hi] = range(tuningOf(ctx), saMidi(ctx.sa));
  const sa = saMidi(key);
  const out = [];
  for (let m = lo; m <= hi; m++) {
    const rel = m - sa;
    const idx = ((rel % 12) + 12) % 12;
    if (swaras.includes(idx)) out.push({ midi: m, idx, oct: Math.floor(rel / 12) });
  }
  return out;
}

/** Practise what isn't mastered yet, and what's due, a bit more (as ear training does). */
function need(stats, topic, now = Date.now()) {
  const e = entryOf(stats, topic);
  let w = isMastered(stats, topic) ? 0.5 : 1.2;
  if (e?.due && e.due <= now) w *= 1.6;
  if (e?.lapses) w *= 1 + Math.min(1, e.lapses * 0.3);
  return w;
}

const pickKey = (rng, ctx) => ctx.force?.key || chooseKey(rng, ctx, SA_CHOICES, "vnkey:", ctx.sa);
const spotWords = (b, s) => `${s.semis === 0 ? `the open ${b.strings[s.string].name} string` : `the ${b.strings[s.string].name} string, ${b.board[s.string][s.semis].fingerText}`}`;
const spotWordsHi = (b, s) => `${s.semis === 0 ? `khuli ${b.strings[s.string].name} string` : `${b.strings[s.string].name} string par ${b.board[s.string][s.semis].fingerText}`}`;

/** "on the A string, 2nd finger (high), or the open E string" for every spot of a note. */
function where(b, spots, hi = false) {
  const w = hi ? spotWordsHi : spotWords;
  const main = spots.find((s) => s.semis === 0) || spots.at(-1);
  const rest = spots.filter((s) => s !== main);
  return w(b, main) + (rest.length ? (hi ? ` (ya ${rest.map((s) => w(b, s)).join(", ")})` : ` (or ${rest.map((s) => w(b, s)).join(", ")})`) : "");
}

function noteFacts(ctx, key, n) {
  const b = boardFor(ctx, key);
  const spots = spotsFor(n.midi, b.tuning, saMidi(ctx.sa));
  const western = pretty(swaraToWestern(n.idx, key));
  return { b, spots, western, name: withOct(SWARA_LONG[n.idx], n.oct), nameHi: withOct(SWARA_LONG[n.idx], n.oct, OCT_HI) };
}

const choose = (rng, ctx, notes) => {
  const forced = ctx.force?.midi != null ? notes.find((n) => n.midi === ctx.force.midi) : null;
  if (ctx.force?.midi != null) return forced || null;
  return pickWeighted(rng, notes, (n) => need(ctx.stats, noteTopic(ctx, n.midi)));
};

// ---------------- where is it? ----------------
export function genFind(rng, ctx) {
  const key = pickKey(rng, ctx);
  const n = choose(rng, ctx, notesIn(ctx, key, ctx.force?.midi != null ? [...SHUDDHA, ...ALTERED] : undefined));
  if (!n) return null;
  const { b, spots, western, name, nameHi } = noteFacts(ctx, key, n);
  // the Western name is a hint until this key is known; then it's the swara alone
  const showWestern = !isMastered(ctx.stats, keyTopic(key));
  return {
    type: "vn-find", label: "Find the swara", ...b, qkey: `vf:${key}:${n.midi}`, topics: [noteTopic(ctx, n.midi), keyTopic(key)],
    prompt: `Where is ${name}?`,
    note: { swara: SWARA_LONG[n.idx], oct: n.oct, octWord: OCT_WORD[n.oct], western, midi: n.midi },
    showWestern,
    answers: spots,
    explain: `With Sa = ${pretty(key)}, ${name} is ${western}: ${where(b, spots)}.`,
    hi: { explain: `Sa = ${pretty(key)} ho to ${nameHi} hai ${western}: ${where(b, spots, true)}.` },
  };
}

// ---------------- hear it, then find it ----------------
export function genHear(rng, ctx) {
  const key = pickKey(rng, ctx);
  const sa = saMidi(key);
  // the middle octave (up to upper Sa), so "which octave?" isn't the hard part
  const notes = notesIn(ctx, key).filter((n) => n.midi > sa && n.midi <= sa + 12);
  const n = choose(rng, ctx, notes);
  if (!n) return null;
  const { b, spots, western, name, nameHi } = noteFacts(ctx, key, n);
  return {
    type: "vn-hear", label: "Hear it, find it", ...b, qkey: `vh:${key}:${n.midi}`, topics: [noteTopic(ctx, n.midi), keyTopic(key)],
    prompt: "Sa, then a note. Find it on the fingerboard.",
    note: { swara: SWARA_LONG[n.idx], oct: n.oct, octWord: OCT_WORD[n.oct], western, midi: n.midi },
    answers: spots,
    play: { seq: [[sa, 2], [null, 0.5], [n.midi, 2.5]], bpm: 72 },
    explain: `It was ${name} (${western} with Sa = ${pretty(key)}): ${where(b, spots)}.`,
    hi: { explain: `Yeh ${nameHi} tha (Sa = ${pretty(key)} ho to ${western}): ${where(b, spots, true)}.` },
  };
}

// ---------------- which swara is this spot? ----------------
export function genName(rng, ctx) {
  const key = pickKey(rng, ctx);
  const swaras = allowedSwaras(ctx.stats);
  const n = choose(rng, ctx, notesIn(ctx, key, ctx.force?.midi != null ? [...SHUDDHA, ...ALTERED] : swaras));
  if (!n) return null;
  const { b, spots, western, name, nameHi } = noteFacts(ctx, key, n);
  const spot = pick(rng, spots);
  const pool = [...new Set([...swaras, n.idx])].filter((i) => i !== n.idx);
  // wrong options close to the answer are the useful ones (Ga vs komal Ga vs Ma)
  const near = shuffle(rng, pool).sort((a, b2) => Math.abs(a - n.idx) - Math.abs(b2 - n.idx)).slice(0, 5);
  const options = shuffle(rng, [n.idx, ...shuffle(rng, near).slice(0, 3)]);
  return {
    type: "vn-name", label: "Name the spot", ...b, qkey: `vn:${key}:${n.midi}:${spot.string}`, topics: [noteTopic(ctx, n.midi), keyTopic(key)],
    prompt: "Which swara is this?",
    spot,
    options: options.map((i) => SWARA_LONG[i]), answer: options.indexOf(n.idx),
    explain: `That's ${western} (${spotWords(b, spot)}): ${name} with Sa = ${pretty(key)}.`,
    hi: { explain: `Yeh ${western} hai (${spotWordsHi(b, spot)}): Sa = ${pretty(key)} ho to ${nameHi}.` },
  };
}

// ---------------- teach: one string in your Sa ----------------
const STRING_ORDER = [1, 2, 0, 3]; // D, A, G, E (the middle strings first)

function teachString(rng, ctx) {
  const key = ctx.sa;
  const b = boardFor(ctx, key);
  const s = ctx.force?.string ?? STRING_ORDER.find((i) => b.board[i].some((c, semis) => SHUDDHA.includes(c.idx) && !entryOf(ctx.stats, noteTopic(ctx, c.midi)) && semis <= FIRST_POS_SEMIS));
  if (s == null) return null;
  const cells = b.board[s].map((c, semis) => ({ ...c, semis })).filter((c) => SHUDDHA.includes(c.idx));
  const str = b.strings[s].name;
  const list = cells.map((c) => `${withOct(c.swara, c.oct)} (${c.western}, ${c.semis ? `${c.finger}${["", "st", "nd", "rd", "th"][c.finger]} finger` : "open"})`);
  const listHi = cells.map((c) => `${withOct(c.swara, c.oct, OCT_HI)} (${c.western}, ${c.semis ? `${c.finger}${["", "st", "nd", "rd", "th"][c.finger]} finger` : "khuli"})`);
  const first = cells[0];
  const follow = pick(rng, cells.filter((c) => c.semis > 0)) || first;
  return {
    type: "teach-vn-string", teach: true, label: "One string", ...b, string: s, qkey: `tvs:${key}:${b.tuning}:${s}`,
    title: `The ${str} string, with Sa = ${pretty(key)}`,
    body: [
      `Open ${str} is ${withOct(first.swara, first.oct)} when Sa = ${pretty(key)}.`,
      `Going up the string in first position: ${list.join(", ")}.`,
      "Say each swara as you picture the finger going down.",
    ],
    hi: {
      body: [
        `Sa = ${pretty(key)} ho to khuli ${str} string ${withOct(first.swara, first.oct, OCT_HI)} hai.`,
        `First position mein string par upar jaate hue: ${listHi.join(", ")}.`,
        "Har swar bolo aur socho ki ungli kahan padti hai.",
      ],
    },
    show: cells.map((c) => ({ string: s, semis: c.semis, label: short(c.idx, c.oct) })),
    meets: cells.map((c) => noteTopic(ctx, c.midi)),
    play: { seq: cells.map((c) => [c.midi, 1]), bpm: 84 },
    followUp: genFind(rng, { ...ctx, force: { key, midi: follow.midi } }),
  };
}

// ---------------- teach: a new key's scale on the fingerboard ----------------
function teachKey(rng, ctx) {
  const key = ctx.force?.key || pickKey(rng, ctx);
  if (!ctx.force?.key && entryOf(ctx.stats, keyTopic(key))) return null;
  const b = boardFor(ctx, key);
  const notes = notesIn(ctx, key, SHUDDHA);
  const spots = notes.map((n) => ({ ...mainSpot(n.midi, b.tuning, saMidi(ctx.sa)), n }));
  const scale = SHUDDHA.map((i) => pretty(swaraToWestern(i, key)));
  const saSpot = spots.find((x) => x.n.idx === 0 && x.n.oct === 0) || spots.find((x) => x.n.idx === 0);
  const follow = pick(rng, notes.filter((n) => n.idx !== 0)) || notes[0];
  return {
    type: "teach-vn-key", teach: true, label: "Scale shape", ...b, string: null, qkey: `tvk:${key}:${b.tuning}`,
    title: `${keyLabel(key)} on the fingerboard`,
    body: [
      `With Sa = ${pretty(key)}, the seven swaras are ${scale.join(" ")}.`,
      `Sa is ${spotWords(b, saSpot)}. The lit spots are the whole scale in first position ("Pa," = lower Pa, "Sa'" = upper Sa).`,
      "Find Sa first, then walk up: Re, Ga, Ma, Pa, Dha, Ni, upper Sa.",
    ],
    hi: {
      body: [
        `Sa = ${pretty(key)} ho to saat swar hain ${scale.join(" ")}.`,
        `Sa hai ${spotWordsHi(b, saSpot)}. Jo spots jal rahe hain, woh first position mein poora scale hai ("Pa," = mandra Pa, "Sa'" = taar Sa).`,
        "Pehle Sa dhoondho, phir upar chalo: Re, Ga, Ma, Pa, Dha, Ni, taar Sa.",
      ],
    },
    show: spots.map((x) => ({ string: x.string, semis: x.semis, label: short(x.n.idx, x.n.oct) })),
    meets: [keyTopic(key)],
    play: { seq: notes.filter((n) => n.midi >= saMidi(key) && n.midi <= saMidi(key) + 12).map((n) => [n.midi, 1]), bpm: 92 },
    followUp: genFind(rng, { ...ctx, force: { key, midi: follow.midi } }),
  };
}

export const GENERATORS = [
  { id: "vn-find", gen: genFind, weight: 3 },
  { id: "vn-name", gen: genName, weight: 1.5 },
  { id: "vn-hear", gen: genHear, weight: 1.5, sound: true },
];
export const TEACHERS = [
  { id: "teach-vn-string", gen: teachString },
  { id: "teach-vn-key", gen: teachKey },
];

export const REVIEW_PREFIXES = ["vn:"];
/** A quiz on exactly one due note (in your own Sa), if it belongs to the tuning you use now. */
export function reviewViolin(rng, ctx, topic) {
  const [, t, m] = topic.split(":");
  if (t !== (tuningOf(ctx) === "indian" ? "i" + ctx.sa : "w")) return null;
  const midi = +m;
  const gen = rng() < 0.7 ? genFind : genName;
  return gen(rng, { ...ctx, force: { key: ctx.sa, midi } });
}

/** One violin card: a teach card when a string or key is new, otherwise a quiz. */
export function makeViolin(rng, ctx, only) {
  if (only) {
    const g = [...GENERATORS, ...TEACHERS].find((x) => x.id === only);
    return g ? g.gen(rng, ctx) : null;
  }
  // your own Sa's strings first, then a new key now and then
  const s = teachString(rng, ctx);
  if (s && rng() < 0.6) return s;
  if (rng() < 0.3) { const k = teachKey(rng, ctx); if (k) return k; }
  const gens = GENERATORS.filter((g) => !(g.sound && ctx.muted));
  for (let i = 0; i < 4; i++) {
    const d = pickWeighted(rng, gens, (g) => g.weight).gen(rng, ctx);
    if (d) return d;
  }
  return null;
}
