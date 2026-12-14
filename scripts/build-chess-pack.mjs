// Builds public/packs/chess.json: a curated slice of the Lichess puzzle database.
//
// Source: https://database.lichess.org/ — "Database exports are released under the Creative Commons
// CC0 license" (checked 2026-12-13). Columns: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,
// NbPlays,Themes,GameUrl,OpeningTags,DailyDate. FEN is the position BEFORE the opponent's move;
// Moves are UCI, the first one is the opponent's.
//
// The file is sorted by PuzzleId (random), so the first rows are a fair random sample: we stream and
// stop as soon as every rating band is full, instead of downloading all ~6 million puzzles.
//
//   npm run pack:chess        (needs the `zstd` command)

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { writeFileSync, mkdirSync } from "node:fs";
import { Readable } from "node:stream";

const URL_ = "https://database.lichess.org/lichess_db_puzzle.csv.zst";
const UA = "TarangPackBuilder/0.1 (https://github.com/rohi-s/tarang)";
const BANDS = [[600, 900], [900, 1200], [1200, 1500], [1500, 1800], [1800, 2100]];
const PER_BAND = 700;
const MAX_ROWS = 3_000_000;

const keep = BANDS.map(() => []);
const full = () => keep.every((b) => b.length >= PER_BAND);
const bandOf = (r) => BANDS.findIndex(([lo, hi]) => r >= lo && r < hi);
// short, clear tactics read best on a phone
const GOOD = /mateIn1|mateIn2|fork|pin|skewer|hangingPiece|discoveredAttack|doubleCheck|backRankMate|smotheredMate|promotion|sacrifice|trappedPiece|deflection|attraction|crushing|advantage/;

const res = await fetch(URL_, { headers: { "User-Agent": UA } });
if (!res.ok) throw new Error(`Download failed: ${res.status}`);
const zstd = spawn("zstd", ["-dc"], { stdio: ["pipe", "pipe", "inherit"] });
const body = Readable.fromWeb(res.body);
body.pipe(zstd.stdin);
zstd.stdin.on("error", () => {}); // EPIPE once we stop reading

let rows = 0;
const rl = createInterface({ input: zstd.stdout });
for await (const line of rl) {
  if (rows++ === 0 && line.startsWith("PuzzleId")) continue;
  const [id, fen, moves, rating, rd, pop, plays, themes] = line.split(",");
  const r = Number(rating);
  const b = bandOf(r);
  const nMoves = moves.split(" ").length;
  if (b < 0 || keep[b].length >= PER_BAND) continue;
  if (Number(pop) < 85 || Number(plays) < 1500 || Number(rd) > 85) continue;
  if (nMoves > 6) continue; // at most 3 moves for the player
  if (!GOOD.test(themes)) continue;
  keep[b].push([id, fen, moves, r, themes.split(" ").filter((t) => !/^(short|long|veryLong|oneMove|middlegame|endgame|opening|master|masterVsMaster|superGM)$/.test(t)).slice(0, 3).join(" ")]);
  if (full() || rows > MAX_ROWS) break;
  if (rows % 200000 === 0) console.log(rows, keep.map((k) => k.length).join("/"));
}
rl.close();
body.destroy();
zstd.kill();

const puzzles = keep.flat().sort((a, b) => a[3] - b[3]);
mkdirSync("public/packs", { recursive: true });
writeFileSync(
  "public/packs/chess.json",
  JSON.stringify({
    source: "Lichess puzzle database (https://database.lichess.org/), CC0",
    built: new Date().toISOString().slice(0, 10),
    fields: ["id", "fen", "moves", "rating", "themes"],
    puzzles,
  })
);
console.log(`rows read: ${rows}; kept ${puzzles.length} puzzles`, keep.map((k) => k.length));
