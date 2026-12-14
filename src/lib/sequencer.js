// Step sequencer logic, kept pure so it can be tested without sound.
//
// Timing uses the usual Web Audio "lookahead" pattern (as in Violin Sheet's TaalScheduler): a coarse
// JS timer wakes up every ~25 ms and schedules, on the precise audio clock, every step that falls
// inside the next ~120 ms. `stepsDue` is that one decision.
//
// Patterns are "one choice per step": cols[i] is the row chosen at step i, or null for a rest. That
// fits both a theka (one bol per matra) and a simple melody (one note per step).

export const LOOKAHEAD = 0.12; // seconds scheduled ahead
export const TICK_MS = 25;

/**
 * Which steps to schedule now.
 * @param {{ nextTime: number, step: number, now: number, period: number, steps: number, lookahead?: number }} s
 * @returns {{ due: { step: number, time: number }[], nextTime: number, step: number }}
 */
export function stepsDue({ nextTime, step, now, period, steps, lookahead = LOOKAHEAD }) {
  const due = [];
  // fell far behind (a background tab, a long pause): skip ahead instead of a burst of old steps
  if (nextTime < now - period) {
    const missed = Math.ceil((now - nextTime) / period);
    nextTime += missed * period;
    step = (step + missed) % steps;
  }
  while (nextTime < now + lookahead && due.length < steps * 4) {
    due.push({ step, time: nextTime });
    nextTime += period;
    step = (step + 1) % steps;
  }
  return { due, nextTime, step };
}

/** Seconds per step at a tempo, with `perBeat` steps in a beat. */
export const stepPeriod = (bpm, perBeat = 1) => 60 / bpm / perBeat;

export const emptyCols = (n) => Array.from({ length: n }, () => null);

/** Tap a cell: choose that row for the step, or clear it if it was already chosen. */
export function tapCell(cols, step, row) {
  const out = cols.slice();
  out[step] = out[step] === row ? null : row;
  return out;
}

/** Splits steps into lines of at most `max` for a narrow screen, breaking at group (vibhag) edges when possible. */
export function lines(steps, groups, max = 8) {
  if (steps <= max) return [Array.from({ length: steps }, (_, i) => i)];
  const target = Math.ceil(steps / Math.ceil(steps / max)); // even lines: 10 → 5 + 5, not 7 + 3
  const out = [];
  let line = [];
  let i = 0;
  for (const g of groups) {
    if (line.length && line.length + g > target) { out.push(line); line = []; }
    for (let k = 0; k < g; k++) line.push(i++);
  }
  if (line.length) out.push(line);
  // a group longer than max: fall back to plain chunks
  return out.every((l) => l.length <= max) ? out : chunk(steps, max);
}
const chunk = (n, size) => Array.from({ length: Math.ceil(n / size) }, (_, k) => Array.from({ length: Math.min(size, n - k * size) }, (_, i) => k * size + i));
