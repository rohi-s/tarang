// Music theory core: swaras, Western spelling, keys, key signatures, scales, thaats.
// Pure JS (no DOM) so Node tests can import it.
//
// Sources (copied and trimmed, not written from memory):
// - Swara names, MIDI helpers and degree-based spelling: Violin Sheet src/sheet/lib/notation.js
//   (swaraToWestern) and lib/staffConvert.js (spellSwara).
// - Key tables and key-signature staff positions: Violin Sheet src/sheet/lib/staffText.js.
// - Scales: Violin Sheet Read-music chapter "Minor keys & the circle of fifths" (data/course/intermediate.js).
// - Thaats and their Western equivalents: Wikipedia "Thaat" (table, read 2026-12-13), which matches
//   Violin Sheet's "Thaats & Western modes" chapter for the six thaats it covers.
//
// Sa is ALWAYS a parameter: nothing here assumes Sa = D.

// ---------------- swaras ----------------
// Index = semitones above Sa. Lower case = komal, M = tivra Ma (Bhatkhande-style ASCII).
export const SWARA_NAMES = ["S", "r", "R", "g", "G", "m", "M", "P", "d", "D", "n", "N"];
export const SWARA_LONG = [
  "Sa", "komal Re", "Re", "komal Ga", "Ga", "Ma", "tivra Ma",
  "Pa", "komal Dha", "Dha", "komal Ni", "Ni",
];
// Letter step above Sa's letter for each swara (komal/tivra share the letter of their shuddha).
export const DEGREE = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const SWARA_IDX = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
const NOTE_RE = /^([SRGPDNrgdnmM])('+|,+)?$/;

/** "S" / "n," / "R'" → { idx, oct } or null. */
export function parseSwara(tok) {
  const m = NOTE_RE.exec(tok);
  if (!m) return null;
  const marks = m[2] || "";
  return { idx: SWARA_IDX[m[1]], oct: marks.startsWith("'") ? marks.length : -marks.length };
}

/** Swara label with ASCII octave marks: (10, -1) → "n,". */
export const swaraLabel = (idx, oct = 0) => SWARA_NAMES[idx] + (oct > 0 ? "'".repeat(oct) : ",".repeat(-oct));

// ---------------- letters and pitches ----------------
export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
export const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];
const ACC_ALTER = { "": 0, "#": 1, b: -1, x: 2, bb: -2 };
const ALTER_ACC = { 0: "", 1: "#", [-1]: "b", 2: "x", [-2]: "bb" };
const PITCH_RE = /^([A-G])(#|x|bb|b)?(-?\d)?$/;

/** "F#4" / "Bb" → { letter, acc, alter, oct|null }, or null. */
export function parsePitch(name) {
  const m = PITCH_RE.exec(name);
  if (!m) return null;
  const acc = m[2] || "";
  return { letter: m[1], acc, alter: ACC_ALTER[acc], oct: m[3] == null ? null : Number(m[3]) };
}

/** Pitch class (0–11) of a note name with or without octave. */
export function pitchClass(name) {
  const p = parsePitch(name);
  if (!p) throw new Error(`Bad note name "${name}"`);
  return (((LETTER_PC[LETTERS.indexOf(p.letter)] + p.alter) % 12) + 12) % 12;
}

/** "D4" / "F#3" / "Bb4" → MIDI number. */
export function nameToMidi(name) {
  const p = parsePitch(name);
  if (!p || p.oct == null) throw new Error(`Bad note name "${name}"`);
  return (p.oct + 1) * 12 + LETTER_PC[LETTERS.indexOf(p.letter)] + p.alter;
}

export const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** ASCII spelling → display glyphs: "F#" → "F♯", "Bbb" → "B𝄫". Octave digits are kept. */
export function pretty(name) {
  return String(name).replace(/bb/g, "𝄫").replace(/#/g, "♯").replace(/x/g, "𝄪").replace(/b/g, "♭");
}

/**
 * Spell the note `semis` semitones above `tonic`, on the letter `steps` letters above the tonic's.
 * This is how every note in this app is spelled: by scale degree, so D major gets F# (not Gb).
 * Returns an ASCII name without octave ("F#", "Ebb"), or null if it would need more than a double accidental.
 */
export function spellAbove(tonic, semis, steps) {
  const t = parsePitch(tonic);
  if (!t) throw new Error(`Bad tonic "${tonic}"`);
  const li = LETTERS.indexOf(t.letter);
  const target = (((LETTER_PC[li] + t.alter + semis) % 12) + 12) % 12;
  const letter = LETTERS[(li + steps) % 7];
  let diff = target - LETTER_PC[LETTERS.indexOf(letter)];
  if (diff > 6) diff -= 12;
  if (diff < -6) diff += 12;
  if (!(diff in ALTER_ACC)) return null;
  return letter + ALTER_ACC[diff];
}

/** Proper Western name (no octave) of a swara for a given Sa: (4, "G") → "B"; (1, "D") → "Eb". */
export const swaraToWestern = (idx, sa) => spellAbove(sa, idx, DEGREE[idx]);

/** Number of sharps/flats in a spelled name (double = 2). */
export const accidentals = (name) => Math.abs(parsePitch(name)?.alter ?? 0);

// ---------------- Sa ----------------
/** The 12 choices for Sa, spelled as the major key with the fewest accidentals. */
export const SA_CHOICES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const DEFAULT_SA = "D";

/** MIDI of Sa in the comfortable middle range G3–F#4 (violin and voice friendly). */
export function saMidi(sa) {
  const pc = pitchClass(sa);
  const g3 = 55;
  return g3 + ((pc - 7 + 12) % 12);
}

/** MIDI of a swara (idx, octave) for a given Sa. */
export const swaraMidi = (idx, oct, sa) => saMidi(sa) + idx + 12 * oct;

/** A spelled name with octave for a swara, for drawing on the staff: (4, 0, "D") → "F#4". */
export function swaraPitch(idx, oct, sa) {
  const name = swaraToWestern(idx, sa);
  const midi = swaraMidi(idx, oct, sa);
  const p = parsePitch(name);
  // octave number belongs to the letter: B#3 sounds like C4, Cb5 like B4
  const octave = Math.floor((midi - LETTER_PC[LETTERS.indexOf(p.letter)] - p.alter) / 12) - 1;
  return name + octave;
}

// ---------------- keys and key signatures (from Violin Sheet staffText.js) ----------------
// Staff position: 0 = bottom line of the treble staff (E4), each step a line or space.
const SHARP_ORDER = [["F", 8], ["C", 5], ["G", 9], ["D", 6], ["A", 3], ["E", 7], ["B", 4]];
const FLAT_ORDER = [["B", 4], ["E", 7], ["A", 3], ["D", 6], ["G", 2], ["C", 5], ["F", 1]];
export const MAJOR_KEYS = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7 };
export const RELATIVE_MINOR = { C: "A", G: "E", D: "B", A: "F#", E: "C#", B: "G#", "F#": "D#", "C#": "A#", F: "D", Bb: "G", Eb: "C", Ab: "F", Db: "Bb", Gb: "Eb", Cb: "Ab" };
const MINOR_TO_MAJOR = Object.fromEntries(Object.entries(RELATIVE_MINOR).map(([maj, min]) => [min, maj]));
export const MAJOR_KEY_NAMES = Object.keys(MAJOR_KEYS);
export const MINOR_KEY_NAMES = MAJOR_KEY_NAMES.map((k) => RELATIVE_MINOR[k] + "m");

/** Major key of a key name: "Bm" → "D", "G" → "G". */
export const majorOf = (key) => (key.endsWith("m") ? MINOR_TO_MAJOR[key.slice(0, -1)] : key);

/** Sharps (+n) or flats (−n) in a key: "D", "Bb", "Bm", "F#m". Unknown → 0. */
export function keyCount(key) {
  if (!key) return 0;
  return MAJOR_KEYS[majorOf(key)] ?? 0;
}

/** The key's accidentals in signature order: [{ letter, acc: "#"|"b", pos }]. */
export function keySigList(key) {
  const n = keyCount(key);
  return n >= 0
    ? SHARP_ORDER.slice(0, n).map(([letter, pos]) => ({ letter, acc: "#", pos }))
    : FLAT_ORDER.slice(0, -n).map(([letter, pos]) => ({ letter, acc: "b", pos }));
}

/** Display name: "F#m" → "F♯ minor", "Bb" → "B♭ major". */
export function keyLabel(key) {
  return key.endsWith("m") ? `${pretty(key.slice(0, -1))} minor` : `${pretty(key)} major`;
}

/** How hard a key is to read: tier 1 = C G D A F (the user's "easy" keys) … tier 4 = 6–7 accidentals. */
export function keyTier(key) {
  const n = keyCount(key);
  if (n >= 0 && n <= 3) return 1; // C G D A
  if (n === -1) return 1; // F
  if (n === 4 || n === -2 || n === -3) return 2; // E Bb Eb
  if (n === 5 || n === -4 || n === -5) return 3; // B Ab Db
  return 4; // F# C# Gb Cb
}

// ---------------- scales ----------------
/** Seven-note scales: semitones above the tonic, plus the sargam they make. */
export const SCALES = [
  { id: "major", name: "Major", semis: [0, 2, 4, 5, 7, 9, 11], sargam: "S R G m P D N", note: "the same swaras as Bilawal thaat" },
  { id: "natural", name: "Natural minor", semis: [0, 2, 3, 5, 7, 8, 10], sargam: "S R g m P d n", note: "the same swaras as Asavari thaat" },
  { id: "harmonic", name: "Harmonic minor", semis: [0, 2, 3, 5, 7, 8, 11], sargam: "S R g m P d N", note: "natural minor with a raised 7th, shuddh Ni" },
  { id: "melodic", name: "Melodic minor", semis: [0, 2, 3, 5, 7, 9, 11], sargam: "S R g m P D N", note: "shuddh Dha and Ni going up; it comes down as the natural minor" },
];
export const scaleById = (id) => SCALES.find((s) => s.id === id);

/** Spelled notes of a seven-note scale from a tonic: ("D", major) → ["D","E","F#","G","A","B","C#"]. */
export function scaleNotes(tonic, semis) {
  return semis.map((s, i) => spellAbove(tonic, s, i));
}

// ---------------- thaats (Wikipedia "Thaat") ----------------
// `mode` is the Western church mode Wikipedia gives; null where its "Western equivalent" is not a
// church mode (those names are kept in `western`).
export const THAATS = [
  { id: "bilawal", name: "Bilawal", sargam: "S R G m P D N", mode: "Ionian (major)", western: "Ionian" },
  { id: "kalyan", name: "Kalyan", sargam: "S R G M P D N", mode: "Lydian", western: "Lydian" },
  { id: "khamaj", name: "Khamaj", sargam: "S R G m P D n", mode: "Mixolydian", western: "Mixolydian" },
  { id: "kafi", name: "Kafi", sargam: "S R g m P D n", mode: "Dorian", western: "Dorian" },
  { id: "asavari", name: "Asavari", sargam: "S R g m P d n", mode: "Aeolian (natural minor)", western: "Aeolian" },
  { id: "bhairavi", name: "Bhairavi", sargam: "S r g m P d n", mode: "Phrygian", western: "Phrygian" },
  { id: "bhairav", name: "Bhairav", sargam: "S r G m P d N", mode: null, western: "Double harmonic" },
  { id: "poorvi", name: "Poorvi", sargam: "S r G M P d N", mode: null, western: "Double harmonic ♯4" },
  { id: "marwa", name: "Marwa", sargam: "S r G M P D N", mode: null, western: "Lydian ♭2" },
  { id: "todi", name: "Todi", sargam: "S r g M P d N", mode: null, western: "Phrygian ♯4 ♯7" },
];
export const thaatById = (id) => THAATS.find((t) => t.id === id);

/** Semitone offsets of a sargam string: "S R g m P d n" → [0,2,3,5,7,8,10]. */
export const sargamSemis = (sargam) => sargam.trim().split(/\s+/).map((t) => parseSwara(t).idx);

/** The komal/tivra swaras of a seven-swara set, in words: "komal Ga and komal Ni" / "all shuddha". */
export function alteredWords(semis) {
  const altered = semis.filter((s) => [1, 3, 6, 8, 10].includes(s)).map((s) => SWARA_LONG[s]);
  if (!altered.length) return "all shuddha swaras";
  return joinWords(altered);
}

export function joinWords(list) {
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** Semitones between two pitch classes going up (0–11). */
export const upFrom = (a, b) => (((pitchClass(b) - pitchClass(a)) % 12) + 12) % 12;
