// 💡 Teach cards: small bits of theory shown as a card (no question), each followed a few cards later
// by a quick check on the same thing. Like the quiz generators, every line is COMPUTED from the tables
// (lib/music.js, data/raags.js, data/taals.js): nothing here is a typed-in "fact".
//
// teach card data = { type: "teach-…", teach: true, label, title, body: [lines], staff?, sargam?,
//                     sargamRows?, theka?, sound?, followUp?: quiz card data, hi?: { body } }
// `hi.body` is the same lines in Hinglish (Roman script), from the same computed values.

import {
  SA_CHOICES, SWARA_NAMES, SWARA_LONG, swaraToWestern, pretty as p, spellAbove, saMidi,
  MAJOR_KEY_NAMES, keyCount, keySigList, keyLabel, RELATIVE_MINOR, SCALES, scaleNotes,
  THAATS, sargamSemis, alteredWords, parseSwara, accidentals,
} from "../../lib/music.js";
import { pick, sample } from "../../lib/rng.js";
import { RAAGS } from "../../data/raags.js";
import { TAALS } from "../../data/taals.js";
import { chooseKey, withAnswer, scaleSeq, scalePitches, genKeySig, genSwaraWestern, genScaleType, genThaat } from "./gen.js";
import { hiJoin, hiAltered, hiSig, keyTip, SCALE_NOTE_HI } from "../../lib/hinglish.js";

const SHUDDHA = [0, 2, 4, 5, 7, 9, 11];
const KOMAL_TIVRA = [1, 3, 6, 8, 10];

function sigWords(major) {
  const n = keyCount(major);
  if (n === 0) return "no sharps or flats";
  const list = keySigList(major).map((k) => p(k.letter + k.acc));
  return `${Math.abs(n)} ${n > 0 ? "sharp" : "flat"}${Math.abs(n) > 1 ? "s" : ""}: ${list.join(" ")}`;
}
const scaleWords = (tonic, semis) => scaleNotes(tonic, semis).concat(scaleNotes(tonic, semis)[0]).map(p).join(" ");

// ---------------------------------------------------------------- a major key
export function teachKey(rng, ctx) {
  const major = chooseKey(rng, ctx, MAJOR_KEY_NAMES, "key:");
  const minor = RELATIVE_MINOR[major];
  const { oct, pitches } = scalePitches(major, SCALES[0].semis);
  const tip = keyTip(major) || null;
  return {
    type: "teach-key", teach: true, label: "Key signatures",
    title: `${keyLabel(major)}: ${sigWords(major).replace(/:.*/, "")}`,
    staff: { keySig: major, notes: pitches.map((n) => ({ name: n, label: p(n.replace(/-?\d$/, "")) })) },
    body: [
      `Key signature: ${sigWords(major)}.`,
      `Scale: ${scaleWords(major, SCALES[0].semis)} = S R G m P D N S'.`,
      `The same signature is also ${keyLabel(minor + "m")}, its relative minor (it starts 3 half steps lower).`,
      ...(tip ? [tip] : []),
    ],
    hi: {
      body: [
        `Key signature: ${hiSig(major)}.`,
        `Scale: ${scaleWords(major, SCALES[0].semis)} = S R G m P D N S'. Yahi is key ke shuddha swar hain.`,
        `Yahi signature ${keyLabel(minor + "m")} ka bhi hai: uska relative minor (3 half step neeche se shuru hota hai).`,
        ...(tip ? [keyTip(major, "hi")] : []),
      ],
    },
    sound: { seq: scaleSeq(major + oct, SCALES[0].semis), bpm: 140 },
    followUp: genKeySig(rng, { ...ctx, force: { major, minor: false } }),
  };
}

// ---------------------------------------------------------------- the swaras with a Sa
export function teachSwaras(rng, ctx) {
  const sa = chooseKey(rng, ctx, SA_CHOICES, "sa:", ctx.sa);
  const row = (idxs) => idxs.map((i) => ({ s: SWARA_NAMES[i], w: p(swaraToWestern(i, sa)) }));
  const [a, b] = sample(rng, [2, 4, 5, 7, 9, 11], 2).sort((x, y) => x - y);
  return {
    type: "teach-swaras", teach: true, label: "Swaras in any key",
    title: `Sa = ${p(sa)}: the swaras`,
    sargamRows: [{ title: "Shuddha", cells: row(SHUDDHA) }, { title: "Komal and tivra", cells: row(KOMAL_TIVRA) }],
    body: [
      `With Sa = ${p(sa)}, ${SWARA_LONG[a]} is ${p(swaraToWestern(a, sa))} and ${SWARA_LONG[b]} is ${p(swaraToWestern(b, sa))}.`,
      `The shuddha swaras make the ${keyLabel(sa)} scale (${sigWords(sa)}).`,
      "Each swara keeps its own letter: count letters up from Sa, so Ga is always the 3rd letter, even when it needs a sharp or flat.",
    ],
    hi: {
      body: [
        `Sa = ${p(sa)} ho to ${SWARA_LONG[a]} = ${p(swaraToWestern(a, sa))} aur ${SWARA_LONG[b]} = ${p(swaraToWestern(b, sa))}.`,
        `Shuddha swar milke ${keyLabel(sa)} scale banate hain (${hiSig(sa)}).`,
        "Har swar ka apna letter hota hai: Sa se letters gino, to Ga hamesha 3rd letter hoga, chahe use sharp ya flat lagana pade.",
      ],
    },
    sound: { seq: [...SHUDDHA, 12].map((s, i, l) => [saMidi(sa) + s, i === l.length - 1 ? 2 : 1]), bpm: 140 },
    followUp: genSwaraWestern(rng, { ...ctx, force: { sa } }),
  };
}

// ---------------------------------------------------------------- a scale type
export function teachScale(rng, ctx) {
  const tonic = chooseKey(rng, ctx, MAJOR_KEY_NAMES, "scale:");
  const usable = SCALES.filter((s) => scaleNotes(tonic, s.semis).every((n) => n && accidentals(n) <= 1));
  if (usable.length < 3) return null; // same rule as the quiz, so the follow-up always exists
  const scale = pick(rng, usable);
  const { oct, pitches } = scalePitches(tonic, scale.semis);
  return {
    type: "teach-scale", teach: true, label: "Scales",
    title: `${scale.name} on ${p(tonic)}`,
    staff: { keySig: "C", notes: pitches.map((n) => ({ name: n, label: p(n.replace(/-?\d$/, "")) })) },
    body: [`${scaleWords(tonic, scale.semis)} = ${scale.sargam}.`, `The ${scale.name.toLowerCase()}: ${scale.note}.`],
    hi: { body: [`${scaleWords(tonic, scale.semis)} = ${scale.sargam}.`, `${scale.name}: ${SCALE_NOTE_HI[scale.id]}.`] },
    sound: { seq: scaleSeq(tonic + oct, scale.semis), bpm: 140 },
    followUp: genScaleType(rng, { ...ctx, force: { tonic, scale: scale.id } }),
  };
}

// ---------------------------------------------------------------- a thaat
export function teachThaat(rng, ctx) {
  const thaat = pick(rng, THAATS);
  const semis = sargamSemis(thaat.sargam);
  return {
    type: "teach-thaat", teach: true, label: "Thaats",
    title: `${thaat.name} thaat`,
    sargam: semis.map((s, i) => ({ s: SWARA_NAMES[s], w: p(spellAbove(ctx.sa, s, i)) })),
    body: [
      `${thaat.sargam}: ${alteredWords(semis)}.`,
      thaat.mode ? `Closest Western mode: ${thaat.mode}.` : `No church-mode twin; Wikipedia lists its Western equivalent as ${thaat.western}.`,
      `With your Sa (${p(ctx.sa)}) the notes are shown under each swara.`,
    ],
    hi: {
      body: [
        `${thaat.sargam}: ${hiAltered(semis)}.`,
        thaat.mode ? `Sabse milta-julta Western mode: ${thaat.mode}.` : `Iska koi church-mode jodidaar nahi; Wikipedia iska Western equivalent ${thaat.western} batata hai.`,
        `Aapke Sa (${p(ctx.sa)}) ke hisaab se har swar ke neeche uska note likha hai.`,
      ],
    },
    sound: { seq: [...semis, 12].map((s, i, a) => [saMidi(ctx.sa) + s, i === a.length - 1 ? 2 : 1]), bpm: 140 },
    followUp: genThaat(rng, { ...ctx, force: { thaat: thaat.id, form: pick(rng, ["altered", "sargam"]) } }),
  };
}

// ---------------------------------------------------------------- a raag
const tokens = (s) => s.split(/\s+/).filter((t) => parseSwara(t));
export function teachRaag(rng, ctx) {
  const r = pick(rng, RAAGS);
  const cells = (str) => tokens(str).map((t) => ({ s: t, w: p(swaraToWestern(parseSwara(t).idx, ctx.sa)) }));
  const midis = (str) => tokens(str).map((t) => { const n = parseSwara(t); return saMidi(ctx.sa) + n.idx + 12 * n.oct; });
  const seq = [...midis(r.aroh), ...midis(r.avroh)].map((m, i, a) => [m, i === a.length - 1 ? 2 : 1]);
  return {
    type: "teach-raag", teach: true, label: "Raags",
    title: `Raag ${r.name}`,
    sargamRows: [{ title: "Aroh (going up)", cells: cells(r.aroh) }, { title: "Avroh (coming down)", cells: cells(r.avroh) }],
    body: [
      `${r.thaat} thaat · ${r.time}.`,
      `Mood: ${r.mood}.`,
      ...(r.vadi ? [`Vadi (most important swara): ${r.vadi}; samvadi: ${r.samvadi}.`] : []),
      ...(r.notes ? [r.notes] : []),
    ],
    // time, mood and notes are sourced English text (Violin Sheet's raag notes), kept as they are
    hi: {
      body: [
        `${r.thaat} thaat · samay: ${r.time}.`,
        `Bhaav (mood): ${r.mood}.`,
        ...(r.vadi ? [`Vadi (sabse zaroori swar): ${r.vadi}; samvadi (doosra sabse zaroori): ${r.samvadi}.`] : []),
        ...(r.notes ? [r.notes] : []),
      ],
    },
    sound: { seq, bpm: 110 },
    followUp: raagCheck(rng, r),
  };
}

/** A quick check about one raag: its thaat, or which aroh is its own. */
export function raagCheck(rng, r) {
  const others = RAAGS.filter((x) => x !== r);
  if (rng() < 0.5) {
    const wrong = sample(rng, [...new Set(others.map((x) => x.thaat))].filter((t) => t !== r.thaat), 3);
    return {
      type: "raag-thaat", qkey: `rt:${r.id}`, topics: [`raag:${r.id}`], label: "Raags",
      prompt: `Raag ${r.name} comes from which thaat?`,
      ...withAnswer(rng, r.thaat, wrong),
      explain: `${r.name} belongs to ${r.thaat} thaat. Aroh: ${r.aroh} · Avroh: ${r.avroh}.`,
      hi: { explain: `${r.name} ${r.thaat} thaat ka raag hai. Aroh: ${r.aroh} · Avroh: ${r.avroh}.` },
    };
  }
  const wrong = sample(rng, [...new Set(others.map((x) => x.aroh))].filter((a) => a !== r.aroh), 3);
  return {
    type: "raag-aroh", qkey: `ra:${r.id}`, topics: [`raag:${r.id}`], label: "Raags",
    prompt: `Which is the aroh of Raag ${r.name}?`,
    ...withAnswer(rng, r.aroh, wrong),
    explain: `${r.name}: aroh ${r.aroh}, avroh ${r.avroh}. ${r.notes || ""}`.trim(),
    hi: { explain: `${r.name}: aroh ${r.aroh}, avroh ${r.avroh}. ${r.notes || ""}`.trim() },
  };
}

// ---------------------------------------------------------------- taals
const CLAP = (m) => m !== "0";
function taalFacts(t) {
  const starts = t.vibhags.map((_, v) => t.vibhags.slice(0, v).reduce((a, b) => a + b, 0) + 1);
  const claps = starts.filter((_, v) => CLAP(t.marks[v]));
  const waves = starts.filter((_, v) => !CLAP(t.marks[v]));
  return { starts, claps, waves };
}
const list = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
export const thekaRows = (t) => t.vibhags.map((len, v) => {
  const from = t.vibhags.slice(0, v).reduce((a, b) => a + b, 0);
  return { mark: t.marks[v], bols: t.bols.slice(from, from + len).map((b) => b.label) };
});

export function teachTaal(rng) {
  const id = pick(rng, Object.keys(TAALS));
  const t = TAALS[id];
  const { claps, waves } = taalFacts(t);
  return {
    type: "teach-taal", teach: true, label: "Taals",
    title: `${t.name}: ${t.matras} matras`,
    theka: id,
    body: [
      `${t.vibhags.length} vibhags (sections) of ${t.vibhags.join(" + ")} matras.`,
      `Clap (taali) on matra ${list(claps)}${waves.length ? `; wave (khali) on ${list(waves)}` : ""}.`,
      t.marks[0] === "0" ? "Its first matra is marked khali (0): you wave on matra 1 instead of clapping." : "Matra 1 is sam (×), where the cycle starts and lands.",
      "Below is its theka, the basic pattern the tabla plays.",
    ],
    hi: {
      body: [
        `${t.vibhags.length} vibhag (hisse): ${t.vibhags.join(" + ")} matras.`,
        `Taali (clap) matra ${hiJoin(claps)} pe${waves.length ? `; khali (haath hilana) ${hiJoin(waves)} pe` : ""}.`,
        t.marks[0] === "0" ? "Iski pehli matra khali (0) hai: matra 1 pe taali ki jagah haath hilate hain." : "Matra 1 sam (×) hai: yahin se chakra shuru hota hai aur yahin wapas aake rukta hai.",
        "Neeche iska theka hai: tabla jo basic pattern bajata hai.",
      ],
    },
    followUp: genTaal(rng, { force: { taal: id } }),
  };
}

/** Taal questions: how many matras, which taal has this theka, where's the khali. */
export function genTaal(rng, ctx = {}) {
  const id = ctx.force?.taal ?? pick(rng, Object.keys(TAALS));
  const t = TAALS[id];
  const { claps, waves } = taalFacts(t);
  const forms = ["matras", "theka", ...(waves.length === 1 ? ["khali"] : [])];
  const form = pick(rng, forms);
  const others = Object.keys(TAALS).filter((k) => k !== id);
  const base = { qkey: `tl:${form}:${id}`, topics: [`taal:${id}`], label: "Taals", theka: form === "theka" ? id : undefined };
  const explain = `${t.name}: ${t.matras} matras (${t.vibhags.join(" + ")}). Clap on ${list(claps)}${waves.length ? `, wave on ${list(waves)}` : ""}.`;
  base.hi = { explain: `${t.name}: ${t.matras} matras (${t.vibhags.join(" + ")}). Taali ${hiJoin(claps)} pe${waves.length ? `, khali ${hiJoin(waves)} pe` : ""}.` };
  if (form === "matras") {
    const counts = [...new Set([6, 7, 8, 10, 12, 14, 16].filter((n) => n !== t.matras))];
    return { ...base, type: "taal-matras", prompt: `How many matras does ${t.name} have?`, ...withAnswer(rng, String(t.matras), sample(rng, counts, 3).map(String)), explain };
  }
  if (form === "theka") {
    return { ...base, type: "taal-theka", prompt: "Which taal has this theka?", ...withAnswer(rng, t.name, sample(rng, others, 3).map((k) => TAALS[k].name)), explain };
  }
  const nums = [...new Set([...taalFacts(t).starts, 2, 3, 4, 6, 7].filter((n) => n !== waves[0] && n <= t.matras))];
  return {
    ...base, type: "taal-khali", prompt: `In ${t.name}, on which matra is the khali (the wave)?`,
    ...withAnswer(rng, String(waves[0]), sample(rng, nums, 3).map(String)), explain,
  };
}

export const TEACHERS = [
  { id: "teach-key", gen: teachKey, weight: 2 },
  { id: "teach-swaras", gen: teachSwaras, weight: 2.5 },
  { id: "teach-scale", gen: teachScale, weight: 1.5 },
  { id: "teach-thaat", gen: teachThaat, weight: 1.5 },
  { id: "teach-raag", gen: teachRaag, weight: 2 },
  { id: "teach-taal", gen: teachTaal, weight: 1.5 },
];

/** How often a learn card teaches instead of asking: more at the start. */
export const teachShare = (stats) => ((stats?.seen || 0) < 40 ? 0.45 : 0.3);
