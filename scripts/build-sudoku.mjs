// Finds the 9 by 9 sudoku boards for src/modules/game/sudoku-boards.js: node scripts/build-sudoku.mjs [seconds] [boards per level] [seed]
// No source but chance: a full board, then numbers taken away while it can still be solved by thinking alone. How hard a board is, is
// what the hardest step in it needs (sudoku.js), not how few numbers it shows. makeSudoku9 turns each of these into millions of others.
// The four levels are searched at the same time, until there are enough or the time is up.
import { writeFileSync } from "node:fs";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { makeRng, shuffle } from "../src/lib/rng.js";
import { fill, geo, sudokuSolve } from "../src/modules/game/sudoku.js";

// [steps up to, needs a step of, how many such steps at least, fewest and most numbers given]
const LEVELS = [[2, 1, 1, 36, 40], [3, 3, 2, 29, 33], [5, 4, 2, 24, 29], [6, 6, 1, 23, 29]];

function find([most, least, times, few, many], want, until, rng) {
  const found = [];
  while (found.length < want && Date.now() < until) {
    const given = fill(rng, 9);
    for (const i of shuffle(rng, geo(9).all)) {
      if (given.filter(Boolean).length <= few) break;
      if (!given[i]) continue;
      const j = 80 - i, was = [given[i], given[j]];
      given[i] = 0; given[j] = 0;
      if (!((most > 3 && sudokuSolve(given, 3).done) || sudokuSolve(given, most).done)) [given[i], given[j]] = was;
    }
    if (given.filter(Boolean).length > many) continue;
    const s = sudokuSolve(given, most);
    if (s.done && s.hardest >= least && s.count.slice(least).reduce((a, b) => a + b, 0) >= times) found.push(given.join(""));
  }
  return found;
}

if (isMainThread) {
  const [seconds, want, seed] = [Number(process.argv[2]) || 50, Number(process.argv[3]) || 40, Number(process.argv[4]) || 1226];
  const found = await Promise.all(LEVELS.map((_, l) => new Promise((done, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { l, want, until: Date.now() + seconds * 1000, seed: seed + l } }).once("message", done).once("error", fail);
  })));
  const expert = found.flatMap(([own, help], l) => (l === 3 ? own : help)).slice(0, want);
  const boards = [...found.slice(0, 3).map(([own]) => own), expert];
  writeFileSync(new URL("../src/modules/game/sudoku-boards.js", import.meta.url), `// Made by scripts/build-sudoku.mjs. Easy, medium, hard, expert; 0 is an empty square.\nexport const BOARDS = ${JSON.stringify(boards, null, 1)};\n`);
  const n = (b) => b.replace(/0/g, "").length;
  boards.forEach((f, l) => console.log(l + 1, `${f.length} boards, ${Math.min(...f.map(n))} to ${Math.max(...f.map(n))} numbers given`));
} else {
  const { l, want, until, seed } = workerData;
  const own = find(LEVELS[l], want, until, makeRng(seed));
  // expert boards are rare: whoever is done early looks for those too
  const help = l < 3 ? find(LEVELS[3], Math.ceil(want / 4), until, makeRng(seed + 100)) : [];
  parentPort.postMessage([own, help]);
}
