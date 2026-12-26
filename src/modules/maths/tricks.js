// Thirty-nine shortcuts, each shown on real numbers so that one sees why it works. Pure.
//
// A shortcut is { id, name, rule, gen, ask, ways, steps }:
//   gen(rng, hard)  numbers it can be shown or asked with (hard: larger ones, or the case with a carry)
//   ask(n)          the question: { q: "43 × 11" } or { text: "…?" }, the exact answer a, its unit, and typical slips
//   ways(n)         how it goes with these numbers, one or two lines
//   steps(n)        [English, Hinglish, figure] for each tap, with numbers from gen(rng, false)
// Every "=" in them is worked out again by the tests, for hundreds of seeds.
import { of, optionsOf, whole, until } from "./num.js";
import { TIMES } from "./tricks/times.js";
import { ADDING, PERCENT } from "./tricks/parts.js";
import { NUMBERS, WORDS } from "./tricks/numbers.js";

export const TRICKS = [...TIMES, ...ADDING, ...PERCENT, ...NUMBERS, ...WORDS];
export const trickById = (id) => TRICKS.find((t) => t.id === id);

/** The quick check on a shortcut: other numbers, four options. */
export function askCard(rng, trick, hard = rng() < 0.4) {
  const n = trick.gen(rng, hard), { q, text, a, slips, unit, step, min } = trick.ask(n);
  return {
    type: "maths-ask", label: trick.name, item: { id: `ask-${trick.id}` }, trick: trick.id, q: text ? null : q, text: text || null,
    ...optionsOf(rng, a, slips, { unit, step, min }), way: trick.ways(n), rule: trick.rule,
    topics: [`maths:${trick.id}`], qkey: `maths:${trick.id}`,
  };
}

/** A shortcut shown in a few taps, two or three numbers to try, and the check that comes back later (`ask`). */
export function trickCard(rng, trick) {
  const n = trick.gen(rng, false), shown = trick.ask(n), steps = trick.steps(n);
  const tries = [];
  for (const hard of [false, true, true]) {
    // on the number pad only whole numbers can be typed, and not one of them twice
    const t = until(() => trick.gen(rng, hard), (x) => { const y = trick.ask(x), k = y.q || y.text; return whole(y.a) && k !== (shown.q || shown.text) && !tries.some((z) => (z.q || z.text) === k); });
    const { q, text, a, unit } = trick.ask(t);
    tries.push({ q: text ? null : q, text: text || null, a: of(a).n, unit: unit || "", way: trick.ways(t) });
  }
  return {
    type: "maths-trick", teach: true, label: "Shortcut", item: { id: trick.id }, title: trick.name, q: shown.text ? null : shown.q, text: shown.text || null,
    body: steps.map((s) => s[0]), hi: { body: steps.map((s) => s[1]) }, figs: steps.map((s) => s[2]), rule: trick.rule, tries,
    ask: askCard(rng, trick),
  };
}
