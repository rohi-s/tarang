// Learn-card generators: scales, keys, thaats, swaras for any Sa, reading, raags, ear.
// Pure: each generator takes (rng, ctx) and returns plain card data (or null if it can't make one
// right now, e.g. an ear question while muted). Every answer and explanation is COMPUTED from the
// music tables in lib/music.js and data/raags.js — nothing is typed in by hand.
//
// ctx = { sa, stats, muted }
// card data = { type, qkey, topics, label, prompt, staff?, sargam?, tones?, options, answer, explain,
//               sound?: { seq: [[midi, beats], …], bpm }, needsSound?, hi?: { explain } }
// `hi` is the same explanation in Hinglish (Roman script), shown when the learner asks for it.

import {
  SA_CHOICES, SWARA_LONG, SWARA_NAMES, swaraToWestern, swaraPitch, swaraMidi, pretty, accidentals, spellAbove,
  MAJOR_KEY_NAMES, MINOR_KEY_NAMES, keyCount, keySigList, majorOf, keyLabel, RELATIVE_MINOR, SCALES, scaleNotes,
  THAATS, sargamSemis, alteredWords, parseSwara, pitchClass, nameToMidi, parsePitch, saMidi, LETTERS,
} from "../../lib/music.js";
import { openTier, keyWeight } from "../../lib/mastery.js";
import { pick, pickWeighted, shuffle, sample, randInt } from "../../lib/rng.js";
import { RAAGS } from "../../data/raags.js";
import { TEACHERS, teachShare, genTaal, raagCheck } from "./teach.js";
import { hiAltered, keyTip, SCALE_NOTE_HI, READ_TIP_HI } from "../../lib/hinglish.js";

const p = pretty;
const cap = (t) => t[0].toUpperCase() + t.slice(1);

/** Shuffle options; returns { options, answer } with the correct one tracked. */
export function withAnswer(rng, correct, wrong) {
  const opts = shuffle(rng, [correct, ...wrong.slice(0, 3)]);
  return { options: opts, answer: opts.indexOf(correct) };
}

/** Pick a key/Sa by mastery: easy ones (C G D A F) until they're known, then harder ones. */
export function chooseKey(rng, ctx, keys, prefix, favour) {
  const open = openTier(ctx.stats, keys, prefix);
  return pickWeighted(rng, keys, (k) => keyWeight(ctx.stats, k, prefix, open) * (favour && k === favour ? 2.5 : 1));
}

const saPhrase = (sa) => `Sa = ${p(sa)}`;

// ---------------------------------------------------------------- swara ↔ Western, any Sa
export function genSwaraWestern(rng, ctx) {
  // ctx.force (from a teach card): ask about this Sa
  const sa = ctx.force?.sa ?? chooseKey(rng, ctx, SA_CHOICES, "sa:", ctx.sa);
  const idxs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((i) => accidentals(swaraToWestern(i, sa)) <= 1);
  const idx = pick(rng, idxs);
  const correct = swaraToWestern(idx, sa);
  const reverse = ctx.force ? false : rng() < 0.35;
  const sound = { seq: [[saMidi(sa), 1], [saMidi(sa) + idx, 1.5]], bpm: 72 };
  const letterNote = `Count letters from Sa (Sa = 1st): ${SWARA_LONG[idx]} is always the ${ordinal(degreeOf(idx) + 1)}, so it's written with ${correct[0]}${correct.length > 1 ? `, never as ${p(respell(correct) || correct)}` : ""}.`;
  const letterNoteHi = `Sa se letters gino (Sa = 1st): ${SWARA_LONG[idx]} hamesha ${ordinal(degreeOf(idx) + 1)} letter hota hai, isliye ise ${correct[0]} se likhte hain${correct.length > 1 ? `, ${p(respell(correct) || correct)} nahi` : ""}.`;
  if (!reverse) {
    const wrong = new Set();
    const enh = respell(correct);
    if (enh) wrong.add(enh);
    for (const d of [-1, 1]) {
      const n = spellAbove(sa, idx + d, degreeOf(idx));
      if (n && accidentals(n) <= 1 && n !== correct) wrong.add(n);
    }
    for (const j of shuffle(rng, idxs)) if (j !== idx && wrong.size < 3) wrong.add(swaraToWestern(j, sa));
    const { options, answer } = withAnswer(rng, correct, [...wrong].filter((w) => w !== correct));
    return {
      type: "swara-western", qkey: `sw:${sa}:${idx}`, topics: [`sa:${sa}`], label: "Swaras in any key",
      prompt: `${saPhrase(sa)}. What Western note is ${SWARA_LONG[idx]}?`,
      sargam: [{ s: SWARA_NAMES[0], w: p(sa) }, { s: SWARA_NAMES[idx], w: "?" }],
      options: options.map(p), answer,
      explain: `${cap(SWARA_LONG[idx])} is ${idx} half step${idx > 1 ? "s" : ""} above Sa: ${p(sa)} → ${p(correct)}. ${letterNote}`,
      hi: { explain: `${cap(SWARA_LONG[idx])} Sa se ${idx} half step upar hai: ${p(sa)} → ${p(correct)}. ${letterNoteHi}` },
      sound,
    };
  }
  const near = [idx - 1, idx + 1, idx + 2, idx - 2].filter((j) => j > 0 && j < 12 && j !== idx);
  const { options, answer } = withAnswer(rng, SWARA_LONG[idx], shuffle(rng, near).map((j) => SWARA_LONG[j]));
  return {
    type: "western-swara", qkey: `ws:${sa}:${idx}`, topics: [`sa:${sa}`], label: "Swaras in any key",
    prompt: `${saPhrase(sa)}. Which swara is ${p(correct)}?`,
    options, answer,
    explain: `${p(sa)} → ${p(correct)} is ${idx} half step${idx > 1 ? "s" : ""}: that's ${SWARA_LONG[idx]} (${SWARA_NAMES[idx]}). ${letterNote}`,
    hi: { explain: `${p(sa)} → ${p(correct)} = ${idx} half step: yeh ${SWARA_LONG[idx]} (${SWARA_NAMES[idx]}) hai. ${letterNoteHi}` },
    sound,
  };
}

const degreeOf = (idx) => [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6][idx];
const ordinal = (n) => ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][n];

/** Same pitch on the neighbouring letter, with one accidental: F# → Gb, B → Cb, C → B#. */
function respell(name) {
  const pc = pitchClass(name);
  const li = LETTERS.indexOf(name[0]);
  for (const d of [1, -1]) {
    const letter = LETTERS[(li + d + 7) % 7];
    let diff = pc - pitchClass(letter);
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (Math.abs(diff) === 1) return letter + (diff === 1 ? "#" : "b");
  }
  return null;
}

// ---------------------------------------------------------------- key signatures
export function genKeySig(rng, ctx) {
  const minor = ctx.force ? !!ctx.force.minor : rng() < 0.4;
  const major = ctx.force?.major ?? chooseKey(rng, ctx, MAJOR_KEY_NAMES, minor ? "keym:" : "key:");
  const key = minor ? RELATIVE_MINOR[major] + "m" : major;
  const n = keyCount(major);
  const pool = minor ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES;
  const byCount = (c) => pool.find((k) => keyCount(k) === c);
  const wrong = [n + 1, n - 1, -n, n + 2, n - 2].filter((c) => c !== n && Math.abs(c) <= 7).map(byCount).filter(Boolean);
  const { options, answer } = withAnswer(rng, key, [...new Set(wrong)]);
  const list = keySigList(major);
  const sigWords = n === 0 ? "No sharps or flats" : `${Math.abs(n)} ${n > 0 ? "sharp" : "flat"}${Math.abs(n) > 1 ? "s" : ""} (${list.map((k) => p(k.letter + k.acc)).join(" ")})`;
  const tip = n ? ` Tip: ${keyTip(major)}` : "";
  const tipHi = n ? ` Tip: ${keyTip(major, "hi")}` : "";
  const minorWords = minor ? ` Its relative minor starts 3 half steps lower: ${keyLabel(key)}.` : ` Same signature, minor key: ${keyLabel(RELATIVE_MINOR[major] + "m")}.`;
  const minorWordsHi = minor ? ` Iska relative minor 3 half step neeche se shuru hota hai: ${keyLabel(key)}.` : ` Yahi signature minor key mein: ${keyLabel(RELATIVE_MINOR[major] + "m")}.`;
  const tonic = minor ? RELATIVE_MINOR[major] : major;
  const tonicPitch = tonic + (["A", "B"].includes(tonic[0]) ? "3" : "4");
  return {
    type: minor ? "keysig-minor" : "keysig-major", qkey: `ks:${key}`, topics: [`${minor ? "keym" : "key"}:${major}`],
    label: "Key signatures",
    prompt: minor ? "Which minor key has this signature?" : "Which major key has this signature?",
    staff: { keySig: major, notes: [] },
    options: options.map(keyLabel), answer,
    explain: `${sigWords} = ${keyLabel(major)}.${minorWords}${tip}`,
    hi: { explain: `${n === 0 ? "Koi sharp ya flat nahi" : sigWords} = ${keyLabel(major)}.${minorWordsHi}${tipHi}` },
    sound: { seq: scaleSeq(tonicPitch, minor ? SCALES[1].semis : SCALES[0].semis), bpm: 150 },
  };
}

/** Ascending scale as [midi, beats] from a starting pitch name. */
export function scaleSeq(startPitch, semis) {
  const m = nameToMidi(startPitch);
  return [...semis, 12].map((s, i, a) => [m + s, i === a.length - 1 ? 2 : 1]);
}

// ---------------------------------------------------------------- which scale?
/** A scale on a tonic as staff pitches with octaves (tonic in the 4th octave, A and B in the 3rd), up to the octave. */
export function scalePitches(tonic, semis) {
  const notes = scaleNotes(tonic, semis);
  const oct = tonic[0] === "A" || tonic[0] === "B" ? 3 : 4;
  const startMidi = nameToMidi(tonic + oct);
  const pitches = [...semis, 12].map((s, i) => {
    const name = i < 7 ? notes[i] : notes[0];
    const midi = startMidi + s;
    const pp = parsePitch(name);
    const o = Math.floor((midi - [0, 2, 4, 5, 7, 9, 11][LETTERS.indexOf(pp.letter)] - pp.alter) / 12) - 1;
    return name + o;
  });
  return { oct, pitches };
}
export function genScaleType(rng, ctx) {
  const tonic = ctx.force?.tonic ?? chooseKey(rng, ctx, MAJOR_KEY_NAMES, "scale:");
  const usable = SCALES.filter((s) => scaleNotes(tonic, s.semis).every((n) => n && accidentals(n) <= 1));
  if (usable.length < 3) return null;
  const scale = usable.find((s) => s.id === ctx.force?.scale) || pick(rng, usable);
  const { oct, pitches } = scalePitches(tonic, scale.semis);
  const others = SCALES.filter((s) => s !== scale).map((s) => s.name);
  const { options, answer } = withAnswer(rng, scale.name, others);
  return {
    type: "scale-type", qkey: `sc:${tonic}:${scale.id}`, topics: [`scale:${tonic}`], label: "Scales",
    prompt: `Which scale is this, starting on ${p(tonic)}?`,
    staff: { keySig: "C", notes: pitches.map((n) => ({ name: n, label: p(n.replace(/-?\d$/, "")) })) },
    options, answer,
    explain: `${pitches.map((n) => p(n.replace(/-?\d$/, ""))).join(" ")} = ${scale.sargam}. That's the ${scale.name.toLowerCase()}: ${scale.note}.`,
    hi: { explain: `${pitches.map((n) => p(n.replace(/-?\d$/, ""))).join(" ")} = ${scale.sargam}. Yeh ${scale.name.toLowerCase()} hai: ${SCALE_NOTE_HI[scale.id]}.` },
    sound: { seq: scaleSeq(tonic + oct, scale.semis), bpm: 140 },
  };
}

// ---------------------------------------------------------------- thaats and modes
export function genThaat(rng, ctx) {
  const withMode = THAATS.filter((t) => t.mode);
  const forced = THAATS.find((t) => t.id === ctx.force?.thaat);
  const form = ctx.force?.form ?? pick(rng, ["altered", "sargam", "mode"]);
  const thaat = forced || (form === "mode" ? pick(rng, withMode) : pick(rng, THAATS));
  const semis = sargamSemis(thaat.sargam);
  const western = semis.map((s, i) => p(spellAbove(ctx.sa, s, i)));
  const yourSa = `With your Sa (${p(ctx.sa)}): ${western.join(" ")}.`;
  const twin = thaat.mode
    ? `Closest Western mode: ${thaat.mode}.`
    : `No church-mode twin; Wikipedia lists its Western equivalent as ${thaat.western}.`;
  const twinHi = thaat.mode
    ? `Sabse milta-julta Western mode: ${thaat.mode}.`
    : `Iska koi church-mode jodidaar nahi; Wikipedia iska Western equivalent ${thaat.western} batata hai.`;
  const base = {
    qkey: `th:${form}:${thaat.id}`, topics: [`thaat:${thaat.id}`], label: "Thaats",
    explain: `${thaat.name}: ${thaat.sargam} (${alteredWords(semis)}). ${twin} ${yourSa}`,
    hi: { explain: `${thaat.name}: ${thaat.sargam} (${hiAltered(semis)}). ${twinHi} Aapke Sa (${p(ctx.sa)}) ke saath: ${western.join(" ")}.` },
    sound: { seq: [...semis, 12].map((s, i, a) => [saMidi(ctx.sa) + s, i === a.length - 1 ? 2 : 1]), bpm: 140 },
  };
  if (form === "mode") {
    const wrong = sample(rng, withMode.filter((t) => t !== thaat), 3).map((t) => t.mode);
    return { ...base, type: "thaat-mode", ...withAnswer(rng, thaat.mode, wrong), prompt: `${thaat.name} thaat is closest to which Western mode?` };
  }
  const wrong = sample(rng, THAATS.filter((t) => t !== thaat), 3).map((t) => t.name);
  const { options, answer } = withAnswer(rng, thaat.name, wrong);
  if (form === "sargam") {
    return {
      ...base, type: "thaat-sargam", options, answer, prompt: "Which thaat is this?",
      sargam: semis.map((s, i) => ({ s: SWARA_NAMES[s], w: western[i] })),
    };
  }
  return { ...base, type: "thaat-altered", options, answer, prompt: `Which thaat has ${alteredWords(semis)}?` };
}

// ---------------------------------------------------------------- ear: where is Sa?
// The phrase leans on Sa but ends somewhere else; then three tones: which one is Sa?
// [scale degree from Sa, beats]: generic step patterns, not tunes
const PHRASE_SHAPES = [
  [[0, 1.5], [1, 0.5], [2, 1], [1, 1], [0, 2], [-1, 1], [0, 1.5]],
  [[0, 1.5], [-1, 0.5], [0, 1], [1, 1], [2, 1], [1, 1], [0, 2]],
  [[0, 2], [2, 1], [1, 1], [0, 1.5], [-1, 0.5], [-2, 1], [-1, 1], [0, 2]],
  [[0, 1], [1, 1], [0, 1], [-1, 1], [0, 2], [2, 1], [1, 1], [0, 1.5]],
];
const EAR_THAATS = ["bilawal", "khamaj", "kafi", "asavari", "bhairavi", "kalyan"];
export function genPhraseSa(rng, ctx) {
  if (ctx.muted) return null;
  const sa = pick(rng, SA_CHOICES);
  const thaatId = pick(rng, EAR_THAATS);
  const thaat = THAATS.find((t) => t.id === thaatId);
  const semis = sargamSemis(thaat.sargam);
  const scale = [...semis.map((s) => s - 12), ...semis, 12]; // a little below Sa up to Sa'
  const at = (deg) => scale[deg + 7];
  // stepwise shapes that lean on Sa (long notes, repeated), then stop on Pa, Ga or Re
  const shape = pick(rng, PHRASE_SHAPES);
  const end = pick(rng, [4, 2, 1]);
  const degs = [...shape.map(([d]) => d), end];
  const beats = [...shape.map(([, b]) => b), 2];
  const base = saMidi(sa);
  const seq = degs.map((d, i) => [base + at(d), beats[i]]);
  const toneDegs = shuffle(rng, [0, end, pick(rng, [2, 4, 5].filter((d) => d !== end))]);
  const tones = toneDegs.map((d) => base + at(d));
  const answer = toneDegs.indexOf(0);
  const names = degs.map((d) => swaraNameAt(at(d)));
  return {
    type: "phrase-sa", qkey: null, topics: ["ear:sa"], label: "Ear: find Sa", needsSound: true,
    prompt: "Hear the phrase. Then which of these tones is its Sa?",
    tones, options: ["Tone 1", "Tone 2", "Tone 3"], answer,
    explain: `Tone ${answer + 1} was Sa (${p(sa)}). The phrase was ${names.join(" ")} in ${thaat.name}: it kept coming back to Sa, then stopped on ${SWARA_LONG[at(end) % 12]}.`,
    hi: { explain: `Tone ${answer + 1} Sa tha (${p(sa)}). Phrase tha ${names.join(" ")} (${thaat.name} mein): baar baar Sa pe lautta raha, phir ${SWARA_LONG[at(end) % 12]} pe ruk gaya.` },
    sound: { seq, bpm: 84 },
  };
}

function swaraNameAt(semi) {
  const oct = Math.floor(semi / 12);
  return SWARA_NAMES[((semi % 12) + 12) % 12] + (oct > 0 ? "'" : oct < 0 ? "," : "");
}

// ---------------------------------------------------------------- same tune, new Sa: spot the wrong note
const TUNES = [
  "S R G m P", "S R G P D", "P D N S'", "G m P D P", "S G P S'", "R G m P m G", "S R G R S", "P m G R S",
  "S g m P n", "S R g m P", "D P m G R",
];
export function genTransposeSpot(rng, ctx) {
  const from = ctx.sa;
  const to = chooseKey(rng, ctx, SA_CHOICES.filter((s) => s !== from), "move:");
  const tune = pick(rng, TUNES).split(" ").map(parseSwara);
  const spell = (sa) => tune.map((t) => swaraPitch(t.idx, t.oct, sa));
  const a = spell(from);
  const b = spell(to);
  if ([...a, ...b].some((n) => accidentals(n) > 1)) return null;
  const k = randInt(rng, b.length);
  const right = b[k];
  const rp = parsePitch(right);
  const wrongAlter = pick(rng, [rp.alter - 1, rp.alter + 1].filter((x) => Math.abs(x) <= 1));
  const wrongName = rp.letter + ({ 1: "#", [-1]: "b", 0: "" }[wrongAlter]) + rp.oct;
  const shown = b.map((n, i) => (i === k ? wrongName : n));
  const strip = (n) => p(n.replace(/-?\d$/, ""));
  const sargam = tune.map((t) => SWARA_NAMES[t.idx] + (t.oct > 0 ? "'" : "")).join(" ");
  return {
    type: "transpose-spot", qkey: null, topics: [`move:${to}`], label: "Moving Sa",
    prompt: `Your tune with ${saPhrase(from)}, moved to ${saPhrase(to)}. One note is wrong: tap it.`,
    staffRows: [
      { title: saPhrase(from), keySig: "C", notes: a.map((n) => ({ name: n, label: strip(n) })) },
      { title: saPhrase(to), keySig: "C", notes: shown.map((n) => ({ name: n, label: strip(n) })), tap: true },
    ],
    options: shown.map(strip), answer: k, tapOnly: true,
    explain: `The sargam stays the same: ${sargam}. With ${saPhrase(to)} it's ${b.map(strip).join(" ")}, so ${strip(wrongName)} should be ${strip(right)}.`,
    hi: { explain: `Sargam wahi rehti hai: ${sargam}. ${saPhrase(to)} ke saath yeh ${b.map(strip).join(" ")} banta hai, isliye ${strip(wrongName)} ki jagah ${strip(right)} hona chahiye.` },
    sound: { seq: b.map((n) => [nameToMidi(n), 1]), bpm: 100 },
  };
}

// ---------------------------------------------------------------- reading: a note on the staff
const READ_NOTES = ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5", "D4", "C4", "G5", "A5"];
export function genStaffNote(rng, ctx) {
  if (rng() < 0.5) {
    // Western: name the note (no key signature)
    const name = pick(rng, READ_NOTES);
    const letter = name[0];
    const wrong = sample(rng, LETTERS.filter((l) => l !== letter), 3);
    return {
      type: "staff-letter", qkey: `rl:${name}`, topics: [`read:${name}`], label: "Reading the staff",
      prompt: "Name this note.", staff: { keySig: "C", notes: [{ name }] },
      ...withAnswer(rng, letter, wrong),
      explain: `It's ${name[0]} (${name}). ${readTip(name)}`,
      hi: { explain: `Yeh ${name[0]} hai (${name}). ${READ_TIP_HI[name] || ""}`.trim() },
      sound: { seq: [[nameToMidi(name), 2]], bpm: 80 },
    };
  }
  // sargam: your Sa's major key signature, which swara is it?
  const sa = ctx.sa;
  const idx = pick(rng, [0, 2, 4, 5, 7, 9, 11]);
  const oct = idx === 0 && rng() < 0.4 ? 1 : 0;
  const name = swaraPitch(idx, oct, sa);
  const near = [0, 2, 4, 5, 7, 9, 11].filter((j) => j !== idx);
  return {
    type: "staff-swara", qkey: `rs:${sa}:${idx}:${oct}`, topics: [`sa:${sa}`], label: "Reading in sargam",
    prompt: `${saPhrase(sa)}. Which swara is this?`,
    staff: { keySig: sa, notes: [{ name }] },
    ...withAnswer(rng, SWARA_LONG[idx] + (oct ? " (upper)" : ""), shuffle(rng, near).map((j) => SWARA_LONG[j])),
    explain: `The note is ${p(name.replace(/-?\d$/, ""))}${parsePitch(name).alter ? ` (the ${keyLabel(sa)} signature makes it ${p(name.replace(/-?\d$/, ""))})` : ""}. With ${saPhrase(sa)} that's ${SWARA_LONG[idx]}.`,
    hi: { explain: `Note ${p(name.replace(/-?\d$/, ""))} hai${parsePitch(name).alter ? ` (${keyLabel(sa)} ka signature ise ${p(name.replace(/-?\d$/, ""))} bana deta hai)` : ""}. ${saPhrase(sa)} ke saath yeh ${SWARA_LONG[idx]} hai.` },
    sound: { seq: [[saMidi(sa), 1], [nameToMidi(name), 2]], bpm: 80 },
  };
}

function readTip(name) {
  const tips = {
    E4: "Bottom line. Lines from the bottom: E G B D F.", G4: "2nd line: the treble clef curls round it.",
    B4: "Middle line.", D5: "4th line.", F5: "Top line.", F4: "1st space. Spaces spell F A C E.",
    A4: "2nd space (F A C E).", C5: "3rd space (F A C E).", E5: "Top space (F A C E).",
    D4: "Just under the staff.", C4: "Middle C: one ledger line below.", G5: "Just above the staff.", A5: "One ledger line above.",
  };
  return tips[name] || "";
}

// ---------------------------------------------------------------- raags (Violin Sheet data)
function raagSet(r) {
  const s = new Set();
  for (const tok of `${r.aroh} ${r.avroh}`.split(/\s+/)) {
    const n = parseSwara(tok);
    if (n) s.add(n.idx);
  }
  return s;
}
const SHUDDHA = [[0, "Sa"], [2, "Re"], [4, "Ga"], [5, "Ma"], [7, "Pa"], [9, "Dha"], [11, "Ni"]];
const FAMILY = { 2: [1, 2], 4: [3, 4], 5: [5, 6], 9: [8, 9], 11: [10, 11] };
function omitted(set) {
  return SHUDDHA.filter(([i]) => !(FAMILY[i] || [i]).some((j) => set.has(j))).map(([, n]) => n);
}
function specials(set) {
  return [1, 3, 6, 8, 10].filter((i) => set.has(i)).map((i) => SWARA_LONG[i]);
}

export function genRaag(rng) {
  const info = RAAGS.map((r) => ({ r, set: raagSet(r) })).map((x) => ({ ...x, omit: omitted(x.set), spec: specials(x.set) }));
  const form = rng() < 0.5 ? "omit" : "special";
  if (form === "omit") {
    // Only raags whose own notes say which swaras they leave out ("Pentatonic: no Ma, no Ni"):
    // aroh/avroh alone can miss a swara that is used sparingly (Bageshri's Pa).
    const stated = info.filter((x) => pentatonicNo(x.r));
    const x = pick(rng, stated);
    const no = pentatonicNo(x.r);
    const wrong = sample(rng, info.filter((y) => y !== x && !no.every((n) => y.omit.includes(n))), 3).map((y) => y.r.name);
    return {
      type: "raag-omit", qkey: `ro:${x.r.id}`, topics: [`raag:${x.r.id}`], label: "Raags",
      prompt: `Which raag has no ${no.join(" and no ")}?`,
      ...withAnswer(rng, x.r.name, wrong),
      explain: raagExplain(x.r), hi: { explain: raagExplainHi(x.r) },
    };
  }
  const key = (x) => x.spec.join("+");
  const x = pick(rng, info.filter((y) => y.spec.length));
  const words = (y) => (y.spec.length ? joinAnd(y.spec) : "only shuddha swaras");
  const wrongSets = [...new Set(info.filter((y) => key(y) !== key(x)).map(words))];
  return {
    type: "raag-special", qkey: `rs:${x.r.id}`, topics: [`raag:${x.r.id}`], label: "Raags",
    prompt: `Raag ${x.r.name} uses which komal / tivra swaras?`,
    ...withAnswer(rng, words(x), sample(rng, wrongSets, 3)),
    explain: raagExplain(x.r), hi: { explain: raagExplainHi(x.r) },
  };
}
const joinAnd = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
/** ["Ma", "Ni"] from notes like "Pentatonic: no Ma, no Ni.", else null. */
export function pentatonicNo(r) {
  const m = /Pentatonic: no (\w+), no (\w+)/.exec(r.notes || "");
  return m ? [m[1], m[2]] : null;
}
const raagExplain = (r) => `${r.name} (${r.thaat} thaat). Aroh: ${r.aroh} · Avroh: ${r.avroh}. ${r.notes} Time: ${r.time}.`;
// the raag's notes and time are sourced English text (Violin Sheet's raag notes), kept as they are
const raagExplainHi = (r) => `${r.name} (${r.thaat} thaat ka raag). Aroh: ${r.aroh} · Avroh: ${r.avroh}. ${r.notes} Samay: ${r.time}.`;

// ---------------------------------------------------------------- the mix
export const GENERATORS = [
  { id: "swara-western", gen: genSwaraWestern, weight: 3 },
  { id: "keysig", gen: genKeySig, weight: 2.5 },
  { id: "scale", gen: genScaleType, weight: 2 },
  { id: "thaat", gen: genThaat, weight: 2 },
  { id: "phrase-sa", gen: genPhraseSa, weight: 1.2 },
  { id: "transpose", gen: genTransposeSpot, weight: 1.5 },
  { id: "staff-note", gen: genStaffNote, weight: 2 },
  { id: "raag", gen: genRaag, weight: 1.5 },
  { id: "taal", gen: genTaal, weight: 1.2 },
];

export const REVIEW_PREFIXES = ["sa:", "key:", "keym:", "scale:", "thaat:", "raag:", "taal:"];
/** A quiz on one due topic ("key:D", "raag:yaman", …), or null if it can't be asked directly. */
export function reviewLearn(rng, ctx, topic) {
  const [p, v] = topic.split(":");
  const forced = (gen, force) => gen(rng, { ...ctx, force });
  switch (p) {
    case "sa": return forced(genSwaraWestern, { sa: v });
    case "key": return forced(genKeySig, { major: v, minor: false });
    case "keym": return forced(genKeySig, { major: v, minor: true });
    case "scale": return forced(genScaleType, { tonic: v });
    case "thaat": return forced(genThaat, { thaat: v });
    case "taal": return forced(genTaal, { taal: v });
    case "raag": { const r = RAAGS.find((x) => x.id === v); return r ? raagCheck(rng, r) : null; }
    default: return null;
  }
}

/** One learn card's data: sometimes a teach card, otherwise a question; tries again if one can't be made. */
export function makeLearn(rng, ctx, only) {
  const teachOnly = only && TEACHERS.some((t) => t.id === only);
  const teach = teachOnly || (!only && rng() < teachShare(ctx.stats));
  const all = teach ? TEACHERS : GENERATORS;
  const chosen = only ? all.filter((g) => g.id === only) : all;
  const pool = chosen.length ? chosen : all; // a type nobody knows: any question
  for (let tries = 0; tries < 12; tries++) {
    const g = pickWeighted(rng, pool, (x) => x.weight);
    const data = g.gen(rng, ctx);
    if (data) return data;
  }
  return null;
}
