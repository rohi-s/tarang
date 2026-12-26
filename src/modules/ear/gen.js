// 👂 Ear training: generated from theory tables and synthesised in the browser (no recordings), so
// every answer is computed, never typed in. Pure (tested in Node).
//
// Types: ear-swara (Sa, then a swara: which?), ear-komal (shuddha or komal?), ear-taal (a theka:
// which taal?), ear-phrase (tap the swaras you heard), ear-raag (aroh and avroh: which raag?),
// ear-interval (two notes: which interval?), ear-majmin (major or minor chord?), and teach cards that
// let you hear a swara or a komal pair before you're asked about it.
//
// Harder sets open as easier ones are mastered (≥3 right and ≥75%, as for keys): swaras (Sa) R G P →
// + m D N → + the komal swaras and tivra Ma; intervals likewise. Every item is a memory topic
// (lib/memory.js), so it's checked again on later days and can become learned ✓.
import { pick, pickWeighted, sample, shuffle } from "../../lib/rng.js";
import { isMastered } from "../../lib/mastery.js";
import { entryOf } from "../../lib/memory.js";
import { SWARA_NAMES, SWARA_LONG, saMidi, swaraToWestern, pretty, parseSwara } from "../../lib/music.js";
import { TAALS } from "../../data/taals.js";
import { RAAGS } from "../../data/raags.js";

export const SWARA_TIERS = [[2, 4, 7], [5, 9, 11], [1, 3, 8, 10, 6]]; // (Sa always) R G P · m D N · r g d n M
export const KOMAL_PAIRS = [
  { id: "re", shuddha: 2, other: 1 }, { id: "ga", shuddha: 4, other: 3 }, { id: "dha", shuddha: 9, other: 8 },
  { id: "ni", shuddha: 11, other: 10 }, { id: "ma", shuddha: 5, other: 6 },
];
export const INTERVALS = [
  { n: 7, name: "perfect 5th", sargam: "Sa to Pa" }, { n: 12, name: "octave", sargam: "Sa to upper Sa" },
  { n: 4, name: "major 3rd", sargam: "Sa to Ga" }, { n: 5, name: "perfect 4th", sargam: "Sa to Ma" },
  { n: 2, name: "major 2nd", sargam: "Sa to Re" }, { n: 3, name: "minor 3rd", sargam: "Sa to komal Ga" },
  { n: 9, name: "major 6th", sargam: "Sa to Dha" },
  { n: 1, name: "minor 2nd", sargam: "Sa to komal Re" }, { n: 6, name: "tritone", sargam: "Sa to tivra Ma" },
  { n: 8, name: "minor 6th", sargam: "Sa to komal Dha" }, { n: 10, name: "minor 7th", sargam: "Sa to komal Ni" },
  { n: 11, name: "major 7th", sargam: "Sa to Ni" },
];
const INTERVAL_TIERS = [[7, 12, 4, 5], [2, 3, 9], [1, 6, 8, 10, 11]];
export const EAR_TAALS = ["keherwa", "dadra", "teentaal", "rupak", "jhaptaal"]; // single-stroke thekas the synth plays
export const TAAL_BPM = { keherwa: 92, dadra: 104, teentaal: 120, rupak: 92, jhaptaal: 104 };

const swTopic = (i) => `ear-sw:${SWARA_NAMES[i]}`;
const westernOf = (i, sa) => pretty(swaraToWestern(i, sa));

/** How many tiers are open: the next opens once everything in the ones before is mastered. */
export function openTiers(stats, tiers, topicOf) {
  let n = 1;
  while (n < tiers.length && tiers.slice(0, n).flat().every((x) => isMastered(stats, topicOf(x)))) n++;
  return n;
}
export const swaraPool = (stats) => [0, ...SWARA_TIERS.slice(0, openTiers(stats, SWARA_TIERS, swTopic)).flat()].sort((a, b) => a - b);
const intervalPool = (stats) => INTERVAL_TIERS.slice(0, openTiers(stats, INTERVAL_TIERS, (n) => `ear-int:${n}`)).flat();

/** Practise what isn't mastered yet, and what's due, a bit more. */
function need(stats, topic, now = Date.now()) {
  const e = entryOf(stats, topic);
  let w = isMastered(stats, topic) ? 0.5 : 1.2;
  if (e?.due && e.due <= now) w *= 1.6;
  if (e?.lapses) w *= 1 + Math.min(1, e.lapses * 0.3);
  return w;
}

const withAnswer = (rng, correct, wrong) => {
  const options = shuffle(rng, [correct, ...wrong]);
  return { options, answer: options.indexOf(correct) };
};

// ---------------- swaras ----------------
export function genEarSwara(rng, ctx) {
  const pool = swaraPool(ctx.stats);
  const forced = ctx.force?.swara != null ? SWARA_NAMES.indexOf(ctx.force.swara) : -1;
  const i = forced >= 0 ? forced : pickWeighted(rng, pool.filter((x) => x !== 0), (x) => need(ctx.stats, swTopic(x)));
  // Sa itself isn't an option: it's always the first note, the reference
  const options = [...new Set([...pool, i])].filter((x) => x !== 0).sort((a, b) => a - b);
  const sa = saMidi(ctx.sa);
  return {
    type: "ear-swara", label: "Swaras by ear", qkey: `es:${SWARA_NAMES[i]}`, topics: [swTopic(i)],
    prompt: "Sa, then a swara. Which one?",
    play: { seq: [[sa, 2], [null, 0.5], [sa + i, 2.5]], bpm: 72 }, saRef: true, drone: true,
    options: options.map((x) => SWARA_LONG[x]), answer: options.indexOf(i),
    compare: options.map((x) => sa + x),
    explain: `${SWARA_LONG[i]}: ${i} semitone${i === 1 ? "" : "s"} above Sa (${westernOf(i, ctx.sa)} with Sa = ${pretty(ctx.sa)}).`,
    hi: { explain: `${SWARA_LONG[i]}: Sa se ${i} semitone upar (Sa = ${pretty(ctx.sa)} ho to ${westernOf(i, ctx.sa)}).` },
  };
}

function teachEarSwara(rng, ctx) {
  const pool = swaraPool(ctx.stats).filter((x) => x !== 0);
  const fresh = pool.filter((x) => !entryOf(ctx.stats, swTopic(x)));
  if (!fresh.length) return null;
  const i = fresh[0];
  const sa = saMidi(ctx.sa);
  return {
    type: "teach-ear-swara", teach: true, label: "Swaras by ear",
    title: `Hear ${SWARA_LONG[i]} against Sa`,
    body: [
      `${SWARA_LONG[i]} is ${i} semitone${i === 1 ? "" : "s"} above Sa: ${westernOf(i, ctx.sa)} when Sa = ${pretty(ctx.sa)}.`,
      "Listen to Sa, then the swara, three times. Humming along helps it stick.",
    ],
    hi: {
      body: [
        `${SWARA_LONG[i]} Sa se ${i} semitone upar hai: Sa = ${pretty(ctx.sa)} ho to ${westernOf(i, ctx.sa)}.`,
        "Pehle Sa, phir yeh swar: teen baar suno. Saath mein gungunaoge to jaldi yaad hoga.",
      ],
    },
    play: { seq: [0, 1, 2].flatMap(() => [[sa, 1.5], [sa + i, 2], [null, 0.5]]), bpm: 76 }, drone: true,
    followUp: genEarSwara(rng, { ...ctx, force: { swara: SWARA_NAMES[i] } }),
  };
}

// ---------------- komal or shuddha ----------------
export function genEarKomal(rng, ctx) {
  const pair = KOMAL_PAIRS.find((p) => p.id === ctx.force?.pair) || pick(rng, KOMAL_PAIRS);
  const which = ctx.force?.which ?? (rng() < 0.5 ? "shuddha" : "other");
  const i = pair[which];
  const sa = saMidi(ctx.sa);
  const labelOf = (x) => (x === pair.shuddha ? `${SWARA_LONG[x]} (shuddha)` : SWARA_LONG[x]);
  const options = [pair.other, pair.shuddha].sort((a, b) => a - b);
  const low = Math.min(pair.shuddha, pair.other), high = Math.max(pair.shuddha, pair.other);
  return {
    type: "ear-komal", label: "Komal or shuddha", qkey: `ek:${pair.id}:${which}`, topics: [`ear-ks:${pair.id}`],
    prompt: `Sa, then ${pair.id === "ma" ? "a Ma" : `a ${SWARA_LONG[pair.shuddha]}`}. Which one?`,
    play: { seq: [[sa, 2], [null, 0.5], [sa + i, 2.5]], bpm: 72 }, saRef: true, drone: true,
    options: options.map(labelOf), answer: options.indexOf(i),
    compare: options.map((x) => sa + x),
    explain: `It was ${labelOf(i).replace(" (shuddha)", "")}. ${SWARA_LONG[high]} is a semitone above ${SWARA_LONG[low]} (${westernOf(high, ctx.sa)} and ${westernOf(low, ctx.sa)} with Sa = ${pretty(ctx.sa)}).`,
    hi: { explain: `Yeh ${labelOf(i).replace(" (shuddha)", "")} tha. ${SWARA_LONG[high]} ${SWARA_LONG[low]} se ek semitone upar hai (Sa = ${pretty(ctx.sa)} ho to ${westernOf(high, ctx.sa)} aur ${westernOf(low, ctx.sa)}).` },
  };
}

function teachEarKomal(rng, ctx) {
  const fresh = KOMAL_PAIRS.filter((p) => !entryOf(ctx.stats, `ear-ks:${p.id}`));
  if (!fresh.length) return null;
  const p = fresh[0];
  const sa = saMidi(ctx.sa);
  const lo = Math.min(p.shuddha, p.other), hi = Math.max(p.shuddha, p.other);
  return {
    type: "teach-ear-komal", teach: true, label: "Komal or shuddha",
    title: `${SWARA_LONG[p.shuddha]} or ${SWARA_LONG[p.other]}?`,
    body: [
      `${SWARA_LONG[hi]} is one semitone above ${SWARA_LONG[lo]}: ${westernOf(hi, ctx.sa)} and ${westernOf(lo, ctx.sa)} when Sa = ${pretty(ctx.sa)}.`,
      `You'll hear Sa then ${SWARA_LONG[p.shuddha]}, then Sa then ${SWARA_LONG[p.other]}, twice.`,
    ],
    hi: {
      body: [
        `${SWARA_LONG[hi]} ${SWARA_LONG[lo]} se ek semitone upar hai: Sa = ${pretty(ctx.sa)} ho to ${westernOf(hi, ctx.sa)} aur ${westernOf(lo, ctx.sa)}.`,
        `Pehle Sa phir ${SWARA_LONG[p.shuddha]}, phir Sa phir ${SWARA_LONG[p.other]}: do baar suno, farak pakdo.`,
      ],
    },
    play: { seq: [0, 1].flatMap(() => [[sa, 1.2], [sa + p.shuddha, 1.8], [null, 0.4], [sa, 1.2], [sa + p.other, 1.8], [null, 0.8]]), bpm: 76 }, drone: true,
    followUp: genEarKomal(rng, { ...ctx, force: { pair: p.id } }),
  };
}

// ---------------- taal ----------------
export function genEarTaal(rng, ctx) {
  const id = EAR_TAALS.includes(ctx.force?.taal) ? ctx.force.taal : pickWeighted(rng, EAR_TAALS, (t) => need(ctx.stats, `ear-taal:${t}`));
  const t = TAALS[id];
  const wrong = sample(rng, EAR_TAALS.filter((x) => x !== id), 3).map((x) => TAALS[x].name);
  return {
    type: "ear-taal", label: "Taal by ear", qkey: `et:${id}`, topics: [`ear-taal:${id}`],
    prompt: "Which taal is this theka?",
    play: { theka: id, bpm: TAAL_BPM[id] }, hint: "Count the matras from one strong Dha to the next.",
    ...withAnswer(rng, t.name, wrong),
    explain: `${t.name}: ${t.matras} matras, divided ${t.vibhags.join(" + ")}.`,
    hi: { explain: `${t.name}: ${t.matras} matras, hisse ${t.vibhags.join(" + ")}.` },
  };
}

// ---------------- phrase dictation ----------------
export function genEarPhrase(rng, ctx) {
  // the ear training screen gives its own swaras and length, or the phrase to ask again (practice.js)
  const pool = ctx.pool || swaraPool(ctx.stats);
  const len = ctx.len || (pool.length > 4 ? 4 : 3);
  const notes = ctx.force?.phrase ? [...ctx.force.phrase] : [0];
  let at = 0; // index into pool
  for (let k = notes.length; k < len; k++) {
    const step = pick(rng, [-2, -1, 1, 1, 2]);
    at = Math.max(0, Math.min(pool.length - 1, at + step));
    if (pool[at] === notes[notes.length - 1]) at = Math.min(pool.length - 1, at + 1);
    notes.push(pool[at]);
  }
  const sa = saMidi(ctx.sa);
  const names = notes.map((x) => SWARA_LONG[x]);
  return {
    type: "ear-phrase", label: "Phrase by ear", qkey: `ep:${notes.join("-")}`, topics: [`ear-phrase:${len}`],
    prompt: `A ${len}-note phrase starting on Sa. Tap what you hear.`,
    play: { seq: notes.map((x, k) => [sa + x, k === len - 1 ? 2 : 1.2]), bpm: 80 }, saRef: true, drone: true,
    phrase: notes, pool: pool.map((x) => ({ idx: x, name: SWARA_NAMES[x], long: SWARA_LONG[x] })),
    explain: `It was ${names.join(" – ")} (${notes.map((x) => westernOf(x, ctx.sa)).join(" ")}).`,
    hi: { explain: `Phrase tha ${names.join(" – ")} (${notes.map((x) => westernOf(x, ctx.sa)).join(" ")}).` },
  };
}

// ---------------- raag by its aroh and avroh ----------------
const tokens = (s) => s.split(/\s+/).filter((t) => parseSwara(t));
export function genEarRaag(rng, ctx) {
  const r = RAAGS.find((x) => x.id === ctx.force?.raag) || pickWeighted(rng, RAAGS, (x) => need(ctx.stats, `ear-raag:${x.id}`));
  const sa = saMidi(ctx.sa);
  const midi = (t) => { const n = parseSwara(t); return sa + n.idx + 12 * n.oct; };
  const seq = [...tokens(r.aroh).map((t) => [midi(t), 0.9]), [null, 0.6], ...tokens(r.avroh).map((t) => [midi(t), 0.9])];
  const others = RAAGS.filter((x) => x.id !== r.id && x.aroh !== r.aroh);
  const wrong = sample(rng, others, 3).map((x) => `Raag ${x.name}`);
  return {
    type: "ear-raag", label: "Raag by ear", qkey: `er:${r.id}`, topics: [`ear-raag:${r.id}`],
    prompt: "An aroh, then an avroh. Which raag?",
    play: { seq, bpm: 96 }, drone: true,
    ...withAnswer(rng, `Raag ${r.name}`, wrong),
    explain: `Raag ${r.name}, from ${r.thaat} thaat. Aroh: ${r.aroh} · Avroh: ${r.avroh}.`,
    hi: { explain: `Raag ${r.name}, ${r.thaat} thaat se. Aroh: ${r.aroh} · Avroh: ${r.avroh}.` },
  };
}

// ---------------- intervals and chords ----------------
export function genEarInterval(rng, ctx) {
  const forced = INTERVALS.some((x) => x.n === +ctx.force?.n) ? +ctx.force.n : null;
  const pool = [...new Set([...intervalPool(ctx.stats), ...(forced != null ? [forced] : [])])];
  const n = forced ?? pickWeighted(rng, pool, (x) => need(ctx.stats, `ear-int:${x}`));
  const iv = INTERVALS.find((x) => x.n === n);
  const base = saMidi(ctx.sa) + pick(rng, [-5, -3, -2, 0, 0, 2]);
  const options = INTERVALS.filter((x) => pool.includes(x.n)).sort((a, b) => a.n - b.n);
  return {
    type: "ear-interval", label: "Intervals", qkey: `ei:${n}`, topics: [`ear-int:${n}`],
    prompt: "Two notes, one after the other. Which interval?",
    play: { seq: [[base, 1.5], [base + n, 2]], bpm: 70 },
    options: options.map((x) => x.name), answer: options.findIndex((x) => x.n === n),
    compare: options.map((x) => [base, base + x.n]),
    explain: `${/^[aeiou]/.test(iv.name) ? "An" : "A"} ${iv.name}: ${n} semitone${n === 1 ? "" : "s"}, like ${iv.sargam}.`,
    hi: { explain: `Yeh ${iv.name} hai: ${n} semitone, jaise ${iv.sargam.replace(" to upper Sa", " se upar wala Sa").replace(" to ", " se ")}.` },
  };
}

export function genEarMajMin(rng, ctx) {
  const q = ctx.force?.q ?? (rng() < 0.5 ? "major" : "minor");
  const root = saMidi(ctx.sa) + pick(rng, [-5, -3, 0, 2, 5]);
  const third = root + (q === "major" ? 4 : 3);
  return {
    type: "ear-majmin", label: "Major or minor", qkey: `em:${q}`, topics: [`ear-mm:${q}`],
    prompt: "A chord, played note by note, then together. Major or minor?",
    play: { seq: [[root, 1], [third, 1], [root + 7, 1.2], [null, 0.3], [[root, third, root + 7], 2.5]], bpm: 84 },
    options: ["Major", "Minor"], answer: q === "major" ? 0 : 1,
    compare: [[root, root + 4, root + 7], [root, root + 3, root + 7]],
    explain: q === "major"
      ? "Major: the middle note is 4 semitones above the root (like Sa–Ga–Pa)."
      : "Minor: the middle note is 3 semitones above the root, one lower than in major (like Sa–komal Ga–Pa).",
    hi: {
      explain: q === "major"
        ? "Major: beech wala note root se 4 semitone upar hota hai (jaise Sa–Ga–Pa)."
        : "Minor: beech wala note root se 3 semitone upar, yaani major se ek neeche (jaise Sa–komal Ga–Pa).",
    },
  };
}

export const GENERATORS = [
  { id: "ear-swara", gen: genEarSwara, weight: 3 },
  { id: "ear-komal", gen: genEarKomal, weight: 1.6, open: (s) => openTiers(s, SWARA_TIERS, swTopic) >= 2 },
  { id: "ear-taal", gen: genEarTaal, weight: 1.3 },
  { id: "ear-phrase", gen: genEarPhrase, weight: 1.3 },
  { id: "ear-raag", gen: genEarRaag, weight: 1 },
  { id: "ear-interval", gen: genEarInterval, weight: 1.2 },
  { id: "ear-majmin", gen: genEarMajMin, weight: 1 },
];
export const TEACHERS = [
  { id: "teach-ear-swara", gen: teachEarSwara },
  { id: "teach-ear-komal", gen: teachEarKomal, open: (s) => openTiers(s, SWARA_TIERS, swTopic) >= 2 },
];

export const REVIEW_PREFIXES = ["ear-sw:", "ear-ks:", "ear-taal:", "ear-raag:", "ear-int:", "ear-mm:"];
/** A quiz on exactly one due topic. */
export function reviewEar(rng, ctx, topic) {
  const [p, v] = topic.split(":");
  const f = (gen, force) => gen(rng, { ...ctx, force });
  switch (p) {
    case "ear-sw": return SWARA_NAMES.includes(v) && v !== "S" ? f(genEarSwara, { swara: v }) : null;
    case "ear-ks": return KOMAL_PAIRS.some((x) => x.id === v) ? f(genEarKomal, { pair: v }) : null;
    case "ear-taal": return EAR_TAALS.includes(v) ? f(genEarTaal, { taal: v }) : null;
    case "ear-raag": return RAAGS.some((x) => x.id === v) ? f(genEarRaag, { raag: v }) : null;
    case "ear-int": return INTERVALS.some((x) => x.n === +v) ? f(genEarInterval, { n: +v }) : null;
    case "ear-mm": return v === "major" || v === "minor" ? f(genEarMajMin, { q: v }) : null;
    default: return null;
  }
}

/** One ear card: a teach card when a new swara (or komal pair) is waiting, otherwise a quiz. */
export function makeEar(rng, ctx, only) {
  const stats = ctx.stats;
  if (only) {
    const g = [...GENERATORS, ...TEACHERS].find((x) => x.id === only);
    return g ? g.gen(rng, ctx) : null;
  }
  const teachers = TEACHERS.filter((t) => !t.open || t.open(stats));
  if (rng() < 0.35) {
    for (const t of shuffle(rng, teachers)) { const d = t.gen(rng, ctx); if (d) return d; }
  }
  const gens = GENERATORS.filter((g) => !g.open || g.open(stats));
  return pickWeighted(rng, gens, (g) => g.weight).gen(rng, ctx);
}
