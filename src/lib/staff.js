// Staff layout helpers (pure): where a note sits on the treble staff and which accidental to print.
// Positions follow Violin Sheet's staffText.js: 0 = bottom line (E4), +1 per line or space.

import { parsePitch, LETTERS, keySigList } from "./music.js";

/** Staff position of a spelled pitch with octave: "E4" → 0, "F5" → 8, "C4" → −2. */
export function staffPos(name) {
  const p = parsePitch(name);
  if (!p || p.oct == null) throw new Error(`Bad pitch "${name}"`);
  return LETTERS.indexOf(p.letter) + 7 * p.oct - 30;
}

/** Ledger-line positions a note needs (even positions outside 0–8). */
export function ledgerLines(pos) {
  const out = [];
  for (let p = -2; p >= pos; p -= 2) out.push(p);
  for (let p = 10; p <= pos; p += 2) out.push(p);
  return out;
}

/**
 * Accidentals to print for notes in one bar under a key signature: "#", "b", "x", "bb", "n" (natural)
 * or "" (none). An accidental lasts for the rest of the bar on that line/space (same letter+octave).
 */
export function printedAccidentals(names, keySig = "C") {
  const sig = Object.fromEntries(keySigList(keySig).map((k) => [k.letter, k.acc === "#" ? 1 : -1]));
  const current = {}; // letter+oct → alter in force
  return names.map((name) => {
    const p = parsePitch(name);
    const slot = p.letter + p.oct;
    const inForce = slot in current ? current[slot] : sig[p.letter] || 0;
    if (p.alter === inForce) return "";
    current[slot] = p.alter;
    return p.alter === 0 ? "n" : p.acc;
  });
}
