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
