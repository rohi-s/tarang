// Exact numbers for the maths cards: whole numbers and fractions { n, d }, never rounded decimals. Pure.
//
// How numbers are written in a text (Num.jsx draws it): 1,25,000 grouped the Indian way, 14_2/7 for fourteen and two
// sevenths, 3/8 for a fraction, √2,209 and ∛17,576 with a proper root sign.
import { randInt, pick, shuffle } from "../../lib/rng.js";

export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export const lcm = (a, b) => (a / gcd(a, b)) * b;

/** A fraction in lowest terms, the sign on top. */
export function fr(n, d = 1) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || !d) throw new Error(`not a fraction: ${n}/${d}`);
  const g = gcd(n, d) * Math.sign(d) || 1;
  return { n: n / g, d: d / g };
}
export const of = (x) => (typeof x === "number" ? fr(x) : x);
export const plus = (a, b) => { a = of(a); b = of(b); return fr(a.n * b.d + b.n * a.d, a.d * b.d); };
export const times = (a, b) => { a = of(a); b = of(b); return fr(a.n * b.n, a.d * b.d); };
export const minus = (a, b) => plus(a, times(b, -1));
export const over = (a, b) => { b = of(b); return times(a, fr(b.d, b.n)); };
export const same = (a, b) => { a = of(a); b = of(b); return a.n === b.n && a.d === b.d; };
export const size = (a) => { a = of(a); return a.n / a.d; };
export const whole = (a) => of(a).d === 1;

/** 125000 → "1,25,000": the last three digits, then pairs. */
export function inr(n) {
  const s = String(Math.abs(n));
  const head = s.slice(0, -3);
  return `${n < 0 ? "−" : ""}${head ? `${head.replace(/\B(?=(\d\d)+$)/g, ",")},` : ""}${s.slice(-3)}`;
}

/** Any exact number as text: 24, 1,25,000, 14_2/7, 3/8. */
export function show(x) {
  const { n, d } = of(x);
  if (d === 1) return inr(n);
  const a = Math.abs(n), w = Math.floor(a / d), sign = n < 0 ? "−" : "";
  return `${sign}${w ? `${inr(w)}_` : ""}${a % d}/${d}`;
}

const UNITS = { "₹": (s) => `₹${s}`, "%": (s) => `${s}%`, "": (s) => s };
/** A number with its unit: ₹840, 12_1/2%, 48 km/h. */
export const measure = (x, unit = "") => (UNITS[unit] || ((s) => `${s} ${s === "1" ? unit.replace(/s$/, "") : unit}`))(show(x));

export const between = (rng, lo, hi) => lo + randInt(rng, hi - lo + 1);
/** Draws until it fits; the caller's rule must be one that comes up often. */
export function until(draw, ok) {
  for (let i = 0; i < 4000; i++) { const x = draw(); if (ok(x)) return x; }
  throw new Error("no numbers fit");
}

/**
 * Four options with exactly one right: the answer and three typical slips, the smallest first. What is missing (a slip
 * that came to the same number, or to an ugly one) is filled with near misses.
 */
export function optionsOf(rng, answer, slips, { unit = "", step = null, min = 1 } = {}) {
  const right = of(answer);
  const list = [right];
  const nice = (x) => x.d <= Math.max(4, right.d);
  const take = (s) => { const x = of(s); if (list.length < 4 && size(x) >= Math.min(min, size(right)) && nice(x) && !list.some((y) => same(x, y))) list.push(x); };
  slips.filter((s) => s != null).forEach(take);
  const by = step || (size(right) >= 1000 ? 100 : size(right) >= 40 ? 10 : size(right) >= 12 ? 2 : 1);
  for (const k of shuffle(rng, [-1, 1, 2, -2])) take(plus(right, by * k));
  for (let k = 3; list.length < 4; k++) take(plus(right, by * k));
  list.sort((a, b) => size(a) - size(b));
  return { options: list.map((x) => measure(x, unit)), values: list, answer: list.findIndex((x) => same(x, right)) };
}

export { pick, shuffle };
