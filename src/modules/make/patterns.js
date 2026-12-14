// 🎛️ Make cards: the taal grid and the melody maker (pure data and logic).
import { TAALS } from "../../data/taals.js";
import { RAAGS } from "../../data/raags.js";
import { parseSwara } from "../../lib/music.js";
import { pick } from "../../lib/rng.js";

// ---------------------------------------------------------------- taal grid
/** Grid rows: one stroke per matra. Strokes the grid doesn't have map onto the nearest one. */
export const GRID_STROKES = [
  { id: "dha", label: "Dha" },
  { id: "dhin", label: "Dhin" },
  { id: "na", label: "Na" },
  { id: "tin", label: "Tin" },
  { id: "ge", label: "Ge" },
  { id: "ka", label: "Ka" },
];
const STROKE_ROW = { dha: 0, dhin: 1, na: 2, ta: 2, tin: 3, ti: 3, tun: 3, ge: 4, ka: 5, kat: 5, ke: 5 };

/** Taals whose theka has one stroke in every matra (the grid shows one per step). */
export const GRID_TAALS = Object.keys(TAALS).filter((id) => TAALS[id].bols.every((b) => b.strokes.length === 1));

/** The theka as grid columns. */
export const thekaCols = (taalId) => TAALS[taalId].bols.map((b) => STROKE_ROW[b.strokes[0]] ?? null);

/** How many matras differ from the theka (0 = the traditional theka). */
export const changesFromTheka = (taalId, cols) => thekaCols(taalId).reduce((n, row, i) => n + (row !== cols[i] ? 1 : 0), 0);

// ---------------------------------------------------------------- melody maker
function swaraSet(r) {
  const s = new Set();
  for (const tok of `${r.aroh} ${r.avroh}`.split(/\s+/)) { const n = parseSwara(tok); if (n) s.add(n.idx); }
  return [...s].sort((a, b) => a - b);
}

/** Raags that say they're pentatonic and use exactly five swaras both ways: easy to make tunes in. */
export const PENTA_RAAGS = RAAGS
  .filter((r) => /Pentatonic/.test(r.notes || ""))
  .map((r) => ({ id: r.id, name: r.name, semis: swaraSet(r), time: r.time, mood: r.mood, first: swaraSet(r).includes(7) ? "P" : "m" }))
  .filter((r) => r.semis.length === 5 && r.semis[0] === 0);

/** Rows low → high: the five swaras, then taar Sa. */
export const melodyRows = (semis) => [...semis, 12];

/**
 * A tune idea in the raag: mostly stepwise, a rest now and then, ending on Sa (or taar Sa).
 * Rows index melodyRows(); returns cols (row or null per step).
 */
export function randomMelody(rng, steps = 8, nRows = 6) {
  const top = nRows - 1;
  const cols = [];
  let row = pick(rng, [0, 2, 3]);
  let lastNote = row;
  // a free walk for all but the last two steps
  for (let i = 0; i < steps - 2; i++) {
    if (i > 0 && rng() < 0.12) { cols.push(null); continue; }
    cols.push(row);
    lastNote = row;
    const r = rng();
    const move = r < 0.38 ? 1 : r < 0.76 ? -1 : r < 0.88 ? 2 : r < 0.96 ? -2 : 0;
    row = Math.max(0, Math.min(top, row + move));
  }
  // then a neighbour of the nearer Sa, and Sa
  const high = lastNote >= nRows / 2;
  cols.push(high ? top - 1 : 1, high ? top : 0);
  return cols.slice(-steps);
}

/** MIDI note for each step (null = rest). */
export const melodyMidis = (cols, semis, saMidi) => cols.map((row) => (row == null ? null : saMidi + melodyRows(semis)[row]));
