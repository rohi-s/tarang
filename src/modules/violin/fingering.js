// First-position violin fingering for Western (G D A E) or Indian (Pa Sa Pa Sa': A3 D4 A4 D5 for
// Sa = D) tuning. Copied and trimmed from Violin Sheet (src/sheet/lib/fingering.js), plus the
// "every spot where this note sits" helpers the fingerboard cards need. Pure (tested in Node).
// Third position comes later: FIRST_POS_SEMIS is the only place that limits the board.

export const TUNINGS = {
  western: { name: "Western · G D A E", short: "G D A E" },
  indian: { name: "Indian · Pa Sa Pa Sa", short: "P̣ S P Ṡ" },
};

/** Half-steps above each open string reachable in first position (open … 4th finger). */
export const FIRST_POS_SEMIS = 7;

/** Where beginners put finger tapes: 1st finger, 2nd (high), 3rd. */
export const TAPES = [2, 4, 5];

/** Open-string MIDI numbers, lowest string first. Indian tuning follows your Sa. */
export function openStrings(tuning, saMidi) {
  if (tuning === "indian") return [saMidi - 5, saMidi, saMidi + 7, saMidi + 12];
  return [55, 62, 69, 76]; // G3 D4 A4 E5
}

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
/** A plain name with octave for a MIDI number: 66 → "F#4" (for labels where the key doesn't matter). */
export const midiName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

export function stringNames(tuning, saMidi) {
  return openStrings(tuning, saMidi).map((m) => midiName(m).replace(/-?\d+$/, ""));
}

const FINGER = [
  { finger: 0, text: "open string" },
  { finger: 1, text: "1st finger (low)" },
  { finger: 1, text: "1st finger" },
  { finger: 2, text: "2nd finger (low)" },
  { finger: 2, text: "2nd finger (high)" },
  { finger: 3, text: "3rd finger" },
  { finger: 3, text: "3rd finger (high) / 4th low" },
  { finger: 4, text: "4th finger" },
];

/** The finger for a spot `semis` half-steps above an open string, in first position. */
export const fingerAt = (semis) => FINGER[semis] || null;

/** Every first-position spot where `midi` can be played: [{ string, semis }], lowest string first. */
export function spotsFor(midi, tuning, saMidi) {
  return openStrings(tuning, saMidi)
    .map((open, string) => ({ string, semis: midi - open }))
    .filter((s) => s.semis >= 0 && s.semis <= FIRST_POS_SEMIS);
}

/** The usual spot: the open string when there is one, otherwise the lowest string (VS's rule). */
export function mainSpot(midi, tuning, saMidi) {
  const spots = spotsFor(midi, tuning, saMidi);
  return spots.find((s) => s.semis === 0) || spots.at(-1) || null;
}

/** First-position range: the lowest open string up to the 4th finger on the top string. */
export function range(tuning, saMidi) {
  const o = openStrings(tuning, saMidi);
  return [o[0], o.at(-1) + FIRST_POS_SEMIS];
}
