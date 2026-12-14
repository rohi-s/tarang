// Scales for the sargam keyboard: the ten thaats (Wikipedia "Thaat") plus the Western major and the
// three minor scales (Violin Sheet's minor-keys chapter). Pure.
import { THAATS, SCALES, sargamSemis } from "../../lib/music.js";

export const KEYBOARD_SCALES = [
  ...THAATS.map((t) => ({ id: t.id, name: `${t.name}${t.mode ? ` (${t.mode.replace(/ \(.*\)/, "")})` : ""}`, semis: sargamSemis(t.sargam) })),
  ...SCALES.filter((s) => s.id !== "major" && s.id !== "natural").map((s) => ({ id: s.id, name: s.name, semis: s.semis })),
  { id: "all", name: "All 12 swaras", semis: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];

export const scaleSet = (id) => new Set((KEYBOARD_SCALES.find((s) => s.id === id) || KEYBOARD_SCALES[0]).semis);

// Harmonium-style layout relative to Sa: shuddha swaras on the lower row, komal/tivra between them above.
// col = start column on a 14-column grid (each key spans 2).
// [semitone above Sa, first grid line]: each key spans 2 of the 14 columns; komal/tivra keys sit between
export const LOWER = [[0, 1], [2, 3], [4, 5], [5, 7], [7, 9], [9, 11], [11, 13]];
export const UPPER = [[1, 2], [3, 4], [6, 8], [8, 10], [10, 12]];

// ---------------- kalimba and glide pad (pure) ----------------
/** The first n notes of a scale going up from Sa, as semitones above Sa (crossing octaves). */
export function scaleRun(semis, n) {
  const s = [...semis].sort((a, b) => a - b);
  return Array.from({ length: n }, (_, i) => s[i % s.length] + 12 * Math.floor(i / s.length));
}

/**
 * Kalimba order, left to right: the lowest tine in the middle, then alternating right, left, right…
 * going up (how a real kalimba is laid out). Returns indexes into a low → high list.
 */
export function kalimbaOrder(n) {
  const out = new Array(n);
  const mid = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const k = Math.ceil(i / 2);
    out[i % 2 ? mid + k : mid - k] = i;
  }
  return out;
}

/**
 * Glide pad: finger position x (0..1, left to right) → semitones above Sa. The scale's notes are
 * spaced evenly across the pad; `snap` lands on the nearest note, otherwise it glides between them.
 */
export function glidePitch(x, notes, snap = true) {
  const pos = Math.max(0, Math.min(1, x)) * (notes.length - 1);
  if (snap) return notes[Math.round(pos)];
  const i = Math.min(notes.length - 2, Math.floor(pos));
  return notes[i] + (notes[i + 1] - notes[i]) * (pos - i);
}
