// Rapid fire: which sum comes next, how a round moves the levels, and what is said at the end. Pure; kept in state.maths:
// { level: { add: 2.5… }, best: { n, hard, at } | null, rounds }.
import { pickWeighted } from "../../lib/rng.js";
import { SKILLS, TOP, makeSum, parOf, wayOf } from "./skills.js";

export const START_LEVEL = 1.5;
export const ROUND_MS = 60000;
// how long an answer is shown before the next sum: a right one, and one that was left out. The clock stands still meanwhile
export const SHOW_MS = { right: 700, skipped: 1900 };
const SHARE = { add: 1.2, sub: 1.1, mul: 1.6, div: 1.1, sq: 0.9, pct: 1.1, frac: 0.8 };

const levelIn = (level, skill) => level?.[skill] ?? START_LEVEL;

/** Where a skill's level goes after one sum: up when it came quickly, down when it was slow, mistyped or left out. */
export function moveLevel(level, { ms, slips = 0, skipped = false }, par) {
  const d = skipped ? -0.7 : slips > 1 ? -0.4 : slips ? -0.1 : ms < par * 0.75 ? 0.5 : ms < par * 1.25 ? 0.2 : ms < par * 2 ? 0 : -0.4;
  return Math.max(1, Math.min(TOP + 0.9, Math.round((level + d) * 10) / 10));
}

export const newRound = (maths) => ({ level: { ...(maths?.level || {}) }, log: [], sum: null });

/** The next sum: never the same skill twice running, and what has not come yet sooner. */
export function nextSum(rng, round) {
  const last = round.log.at(-1);
  const had = (s) => round.log.filter((x) => x.skill === s).length;
  const skill = pickWeighted(rng, SKILLS.filter((s) => s !== last?.skill), (s) => SHARE[s] / (1 + had(s)) ** 1.5);
  // the first sums of a round are a little below what you can do
  const level = levelIn(round.level, skill) - (had(skill) ? 0 : 0.5);
  for (let i = 0; i < 20; i++) {
    const sum = makeSum(rng, skill, level);
    if (!round.log.some((x) => x.q === sum.q)) return sum;
  }
  return makeSum(rng, skill, level);
}

/** A sum was solved (or left out): it goes into the log, and its skill's level moves at once. */
export function tally(round, sum, how) {
  const level = moveLevel(levelIn(round.level, sum.skill), how, parOf(sum.skill, sum.level));
  return { ...round, level: { ...round.level, [sum.skill]: level }, log: [...round.log, { ...sum, ...how }] };
}

/**
 * One key of the number pad. The number is judged as soon as it has as many digits as the answer, or with "=": a number
 * with too few digits would otherwise never be judged at all. A wrong one stays to be seen (wrong: it is standing there
 * crossed out), and the next digit begins again.
 */
export function press(typed, key, answer, wrong = false) {
  const want = String(answer);
  if (key === "=") return { typed, right: typed === want, wrong: typed !== "" && typed !== want };
  if (key === "del") return { typed: typed.slice(0, -1), right: false, wrong: false };
  const now = wrong || typed.length >= want.length ? key : typed + key;
  return { typed: now, right: now === want, wrong: now.length === want.length && now !== want };
}

const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

/** The end of a round: how many, how hard they were on average, and the two or three that took longest. */
export function outcome(round) {
  const right = round.log.filter((x) => !x.skipped);
  const slow = [...round.log].filter((x) => x.skipped || x.ms >= 2500).sort((a, b) => b.ms - a.ms).slice(0, 3)
    .map(({ skill, q, a, ms, skipped }) => ({ q, a, ms, skipped: !!skipped, way: wayOf({ skill, q, a }) }));
  return { n: right.length, hard: Math.round(mean(right.map((x) => x.level)) * 10) / 10, slow };
}

/** How a round compares with your own best before it. */
export function compare({ n, hard }, best) {
  if (!n) return "Nothing this time. The next round starts gently again.";
  if (!best) return "Your first round, so this is the one to compare with.";
  if (n > best.n) return `Your best so far. Before, it was ${best.n}.`;
  const harder = hard > best.hard + 0.4 ? " The sums were harder this time." : "";
  return n === best.n ? `As many as in your best round.${harder}` : `Your best is ${best.n}.${harder}`;
}

/** Keep what a finished round changed. */
export function finishRound(state, round, now = Date.now()) {
  const m = state.maths, { n, hard } = outcome(round);
  const best = n && (!m.best || n > m.best.n || (n === m.best.n && hard > m.best.hard)) ? { n, hard, at: now } : m.best;
  return { ...state, maths: { ...m, level: round.level, best, rounds: (m.rounds || 0) + 1 } };
}
