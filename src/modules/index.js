// Card-kind modules. Each declares its kind, whether it needs sound, when it's ready, and how to make
// a card's data. A new subject (sign language next) is a new entry here: the feed engine never changes.
//
// sound: "none" (silent) · "optional" (works muted) · "variant" (has a silent version) · "required"
import { lazy } from "react";
import { makeLearn } from "./learn/gen.js";
import { packs } from "../packs.js";
import { pick, pickWeighted } from "../lib/rng.js";

export const MODULES = [
  {
    id: "learn", emoji: "🎻", label: "Learn", sound: "optional",
    ready: () => true,
    make: (rng, ctx) => makeLearn(rng, ctx, ctx.only),
    Card: lazy(() => import("./learn/LearnCard.jsx")),
  },
  {
    id: "puzzle", emoji: "🧩", label: "Puzzle", sound: "none",
    ready: () => !!packs.chess?.puzzles?.length,
    make: (rng, ctx) => {
      const all = packs.chess.puzzles;
      const r = ctx.chessRating || 1000;
      const near = all.filter((p) => Math.abs(p[3] - r) <= 150 && !ctx.recent.has(p[0]));
      const row = pick(rng, near.length ? near : all);
      return { row };
    },
    Card: lazy(() => import("./puzzle/PuzzleCard.jsx")),
  },
  {
    id: "spark", emoji: "✨", label: "Spark", sound: "none",
    ready: () => !!packs.spark?.length,
    make: (rng, ctx) => {
      const fresh = packs.spark.filter((x) => !ctx.recent.has(x.id));
      const pool = fresh.length ? fresh : packs.spark;
      // music people a bit more often, the picture of the day once in a while
      return { item: pickWeighted(rng, pool, (x) => (x.music ? 2 : x.type === "potd" ? 0.6 : 1)) };
    },
    Card: lazy(() => import("./spark/SparkCard.jsx")),
  },
  {
    id: "listen", emoji: "🎧", label: "Listen", sound: "variant",
    ready: () => !!packs.listen?.tracks?.length,
    make: (rng, ctx) => {
      const { tracks, paintings } = packs.listen;
      const fresh = tracks.filter((t) => !ctx.recent.has(t.id));
      const track = pick(rng, fresh.length ? fresh : tracks);
      const pool = paintings.filter((p) => p.region === track.region && !ctx.recent.has(p.id));
      const painting = pick(rng, pool.length ? pool : paintings);
      return { track, painting };
    },
    Card: lazy(() => import("./listen/ListenCard.jsx")),
  },
  {
    id: "play", emoji: "🥁", label: "Play", sound: "required",
    ready: () => true,
    make: () => ({ instrument: "sargam-keyboard" }),
    Card: lazy(() => import("./play/PlayCard.jsx")),
  },
];

export const BREAK = { id: "break", emoji: "🌿", label: "Break", Card: lazy(() => import("./BreakCard.jsx")) };
export const moduleById = (id) => (id === "break" ? BREAK : MODULES.find((m) => m.id === id));
