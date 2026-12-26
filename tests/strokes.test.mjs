import test from "node:test";
import assert from "node:assert/strict";
import { ZONES, handOf } from "../src/modules/play/strokes.js";
import { GRID_STROKES, GRID_TAALS } from "../src/modules/make/patterns.js";
import { TAALS } from "../src/data/taals.js";

test("every stroke of the grid and of every theka it shows has a place on the drums", () => {
  const used = new Set([...GRID_STROKES.map((s) => s.id), ...GRID_TAALS.flatMap((id) => TAALS[id].bols.flatMap((b) => b.strokes))]);
  const zones = new Set(["na", "tin", "tun", "ge", "ka"]);
  for (const s of used) assert.ok(ZONES[s]?.length && ZONES[s].every((z) => zones.has(z)), s);
});

test("Dha and Dhin take both hands, Ge and Ka the left, Na and Tin the right", () => {
  assert.deepEqual(["dha", "dhin", "ge", "ka", "na", "tin"].map(handOf), ["both", "both", "left", "left", "right", "right"]);
});
