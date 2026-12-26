// The sums of the rapid fire: seven skills, eight levels each, and the quick way to do a sum when there is one. Pure.
//
// A sum is { skill, level, q, a }: q is shown ("47 + 38", "37_1/2% = ?/8"), a is the whole number to type.
import { between, pick, until, inr, show, fr, times, over, gcd } from "./num.js";

const R = between;
const even = (rng, lo, hi) => 2 * R(rng, Math.ceil(lo / 2), Math.floor(hi / 2));
const S = (q, a) => ({ q, a });
const add = (...n) => S(n.map(inr).join(" + "), n.reduce((x, y) => x + y, 0));
const sub = (a, b) => S(`${inr(a)} − ${inr(b)}`, a - b);
const mul = (a, b) => S(`${inr(a)} × ${inr(b)}`, a * b);
const div = (q, b) => S(`${inr(q * b)} ÷ ${b}`, q);
const sq = (n) => S(`${n}²`, n * n);
const root = (n) => S(`√${inr(n * n)}`, n);
const cube = (n) => S(`${n}³`, n ** 3);
const croot = (n) => S(`∛${inr(n ** 3)}`, n);
const swap = (rng, [a, b]) => (rng() < 0.5 ? [a, b] : [b, a]);
/** p% of a number that makes it come out whole; p may be a fraction. */
function pct(rng, ps, lo, hi, step = 1) {
  const p = pick(rng, ps);
  const n = until(() => step * R(rng, Math.ceil(lo / step), Math.floor(hi / step)), (x) => times(p, x).n % (100 * times(p, x).d) === 0);
  return S(`${show(p)}% of ${inr(n)}`, over(times(p, n), 100).n);
}
/** A fraction as percent (when that is whole), or the percent as a fraction. */
const toPct = (n, d) => S(`${n}/${d} = ?%`, (100 * n) / d);
const toPart = (n, d) => S(`${show(fr(100 * n, d))}% = ?/${d}`, n);
const toUnit = (d) => S(`${show(fr(100, d))}% = 1/?`, d);
const partOf = (rng, d) => until(() => R(rng, 1, d - 1), (n) => gcd(n, d) === 1);

export const SUMS = {
  add: [
    (r) => add(R(r, 12, 60), R(r, 3, 9)),
    (r) => add(...until(() => [R(r, 12, 60), R(r, 11, 39)], ([a, b]) => (a % 10) + (b % 10) < 10)),
    (r) => add(R(r, 15, 69), R(r, 14, 69)),
    (r) => add(R(r, 45, 99), R(r, 35, 99)),
    (r) => add(R(r, 120, 480), R(r, 25, 99)),
    (r) => add(10 * R(r, 16, 69), 10 * R(r, 15, 69)),
    (r) => add(R(r, 125, 580), R(r, 115, 399)),
    (r) => { const a = R(r, 13, 48), b = 10 * R(r, 5, 9) - a; const l = [a, R(r, 21, 67), b]; return add(...l); },
  ],
  sub: [
    (r) => sub(R(r, 21, 70), R(r, 3, 9)),
    (r) => sub(...until(() => [R(r, 35, 99), R(r, 11, 60)], ([a, b]) => a - b > 5 && a % 10 >= b % 10)),
    (r) => sub(...until(() => [R(r, 41, 99), R(r, 14, 69)], ([a, b]) => a - b > 5)),
    (r) => sub(100, R(r, 13, 88)),
    (r) => sub(R(r, 110, 190), R(r, 25, 89)),
    (r) => sub(1000, R(r, 105, 890)),
    (r) => sub(...until(() => [R(r, 300, 950), R(r, 115, 599)], ([a, b]) => a - b > 40)),
    (r) => sub(100 * R(r, 11, 49), R(r, 125, 899)),
  ],
  mul: [
    (r) => mul(R(r, 3, 9), R(r, 3, 9)),
    (r) => mul(...swap(r, [R(r, 6, 9), R(r, 6, 12)])),
    (r) => mul(R(r, 12, 34), R(r, 3, 6)),
    (r) => mul(R(r, 23, 89), R(r, 4, 9)),
    (r) => { const b = pick(r, [5, 11, 25]); return b === 25 ? mul(4 * R(r, 3, 19), 25) : b === 11 ? mul(R(r, 13, 79), 11) : mul(even(r, 24, 98), 5); },
    (r) => mul(...pick(r, [[R(r, 12, 19), R(r, 12, 19)], [R(r, 13, 48), pick(r, [19, 21, 29, 99])]])),
    (r) => { const m = 10 * R(r, 3, 9), k = R(r, 1, 4); return pick(r, [mul(m - k, m + k), mul(100 - R(r, 2, 9), 100 - R(r, 2, 9)), mul(even(r, 12, 28), pick(r, [15, 35, 45]))]); },
    (r) => mul(R(r, 21, 59), pick(r, [12, 13, 14, 15, 22, 24, 32, 41])),
  ],
  div: [
    (r) => div(R(r, 3, 9), R(r, 3, 9)),
    (r) => div(R(r, 6, 12), R(r, 6, 12)),
    (r) => div(R(r, 12, 34), R(r, 3, 6)),
    (r) => div(R(r, 23, 89), R(r, 4, 9)),
    (r) => { const b = pick(r, [5, 25]); return div(b === 5 ? R(r, 23, 97) : R(r, 5, 36), b); },
    (r) => div(R(r, 6, 25), pick(r, [12, 14, 15, 16, 18])),
    (r) => div(R(r, 12, 45), pick(r, [11, 12, 15, 21])),
    (r) => { const b = pick(r, [125, 24, 35, 45]); return div(b === 125 ? R(r, 3, 24) : R(r, 6, 22), b); },
  ],
  sq: [
    (r) => sq(R(r, 4, 12)),
    (r) => root(R(r, 4, 13)),
    (r) => (r() < 0.5 ? sq(R(r, 11, 19)) : cube(R(r, 2, 6))),
    (r) => (r() < 0.6 ? sq(10 * R(r, 2, 9) + 5) : root(R(r, 13, 20))),
    (r) => (r() < 0.6 ? sq(R(r, 21, 32)) : cube(R(r, 5, 10))),
    (r) => (r() < 0.6 ? sq(R(r, 41, 59)) : croot(R(r, 3, 12))),
    (r) => (r() < 0.5 ? sq(R(r, 91, 99)) : root(R(r, 21, 59))),
    (r) => (r() < 0.5 ? root(R(r, 51, 99)) : croot(R(r, 13, 45))),
  ],
  pct: [
    (r) => pct(r, [10, 50], 20, 400, 10),
    (r) => pct(r, [25, 20, 5], 20, 400, 20),
    (r) => pct(r, [15, 30, 40, 75], 40, 400, 20),
    (r) => { const n = pick(r, [25, 50, 20]), k = R(r, 2, 12); return S(`${(100 / n) * k}% of ${n}`, k); }, // easier turned round
    (r) => pct(r, [fr(25, 2), fr(100, 3), 35, 60], 24, 480, 24),
    (r) => { const [n, d] = pick(r, [[1, 4], [1, 5], [3, 4], [2, 5], [3, 5]]); const b = d * R(r, 3, 24); return S(`${inr((n * b) / d)} is ?% of ${inr(b)}`, (100 * n) / d); },
    (r) => pct(r, [12, 18, 24, 45], 50, 500, 50),
    (r) => { const p = pick(r, [10, 20, 25, 40]); const b = 20 * R(r, 3, 30); return S(`${inr((b * (100 + p)) / 100)} is ${100 + p}% of ?`, b); },
  ],
  frac: [
    (r) => toPct(...pick(r, [[1, 2], [1, 4], [1, 5], [1, 10], [3, 10], [7, 10]])),
    (r) => toPct(...pick(r, [[3, 4], [2, 5], [3, 5], [4, 5], [1, 20], [1, 25], [9, 10]])),
    (r) => toUnit(pick(r, [3, 6, 8])),
    (r) => toPart(partOf(r, 8), 8),
    (r) => toUnit(pick(r, [7, 9, 11, 12])),
    (r) => { const d = pick(r, [7, 9]); return toPart(partOf(r, d), d); },
    (r) => toPct(...pick(r, [[3, 20], [7, 20], [9, 20], [11, 20], [13, 20], [6, 25], [7, 25], [9, 25], [12, 25], [17, 25]])),
    (r) => (r() < 0.4 ? toUnit(pick(r, [15, 16])) : r() < 0.5 ? toPart(partOf(r, 11), 11) : toPart(pick(r, [5, 7, 11]), 12)),
  ],
};
export const SKILLS = Object.keys(SUMS);
export const TOP = 8;
// about how long a sum takes someone at home with it, in seconds: the first level, and what each further level adds
const PAR = { add: [2.2, 0.75], sub: [2.4, 0.8], mul: [2.2, 1.05], div: [2.4, 0.95], sq: [2.4, 0.9], pct: [2.8, 0.85], frac: [2.6, 0.5] };
export const parOf = (skill, level) => 1000 * (PAR[skill][0] + PAR[skill][1] * (level - 1));

export function makeSum(rng, skill, level) {
  const lv = Math.max(1, Math.min(TOP, Math.floor(level)));
  return { skill, level: lv, ...SUMS[skill][lv - 1](rng) };
}

// ---------------------------------------------------------------- the quick way
const nums = (q) => (q.match(/\d[\d,]*(_\d+\/\d+)?/g) || []).map((s) => Number(s.replace(/,/g, "")));
const up10 = (n) => Math.ceil(n / 10) * 10;

function wayAdd(n) {
  const [a, b, c] = n;
  if (c != null) return `(${inr(a)} + ${inr(c)}) + ${inr(b)} = ${inr(a + c)} + ${inr(b)} = ${inr(a + b + c)}`;
  if (b < 10) return (a % 10) + b > 10 ? `${inr(a)} + ${10 - (a % 10)} + ${b - 10 + (a % 10)} = ${inr(up10(a))} + ${b - 10 + (a % 10)} = ${inr(a + b)}` : null;
  if (b % 10 >= 7) return `${inr(a)} + ${inr(up10(b))} − ${up10(b) - b} = ${inr(a + up10(b))} − ${up10(b) - b} = ${inr(a + b)}`;
  if (a % 10 >= 7) return `${inr(up10(a))} + ${inr(b)} − ${up10(a) - a} = ${inr(up10(a) + b)} − ${up10(a) - a} = ${inr(a + b)}`;
  const p = 10 ** (String(b).length - 1), h = b - (b % p);
  return b % p ? `${inr(a)} + ${inr(h)} = ${inr(a + h)}, and ${inr(a + h)} + ${inr(b - h)} = ${inr(a + b)}` : null;
}
function waySub([a, b]) {
  if (b < 10) return b > a % 10 && a % 10 ? `${inr(a)} − ${a % 10} − ${b - (a % 10)} = ${inr(a - (a % 10))} − ${b - (a % 10)} = ${inr(a - b)}` : null;
  if (a % 100 === 0 && b % 10) { const t = 100 * Math.ceil(b / 100); return t > b && t < a ? `${inr(b)} up to ${inr(t)} is ${t - b}, up to ${inr(a)} is ${inr(a - t)} more: ${t - b} + ${inr(a - t)} = ${inr(a - b)}` : `${inr(b)} + ${10 - (b % 10)} = ${inr(up10(b))}, and ${inr(up10(b))} + ${inr(a - up10(b))} = ${inr(a)}, so ${10 - (b % 10)} + ${inr(a - up10(b))} = ${inr(a - b)}`; }
  if (b % 10 >= 6 || b % 10 > a % 10) return b % 10 ? `${inr(a)} − ${inr(up10(b))} + ${up10(b) - b} = ${inr(a - up10(b))} + ${up10(b) - b} = ${inr(a - b)}`.replace(/= −(\d+) \+/, "= −$1 +") : null;
  const h = b - (b % 10);
  return b % 10 ? `${inr(a)} − ${inr(h)} = ${inr(a - h)}, and ${inr(a - h)} − ${b % 10} = ${inr(a - b)}` : null;
}
function wayMul([x, y]) {
  const [a, b] = x >= y ? [x, y] : [y, x], z = inr(x * y);
  if (a < 10 || (a <= 12 && b < 10)) return b === 9 || a === 9 ? `${a === 9 ? b : a} × 10 − ${a === 9 ? b : a} = ${10 * (a === 9 ? b : a)} − ${a === 9 ? b : a} = ${z}` : null;
  const is = (k) => (x === k ? y : y === k ? x : 0);
  if (is(11) > 9) return `${is(11)} × 10 + ${is(11)} = ${is(11)}0 + ${is(11)} = ${z}`;
  if (is(125) && is(125) % 8 === 0) return `${is(125)} ÷ 8 × 1,000 = ${z}`;
  if (is(25) && is(25) % 4 === 0) return `${is(25)} ÷ 4 × 100 = ${is(25) / 4} × 100 = ${z}`;
  if (is(5) > 10) return `${is(5)} × 10 ÷ 2 = ${is(5)}0 ÷ 2 = ${z}`;
  if (a > 90 && b > 90 && a < 100) return `(${a} − ${100 - b}) × 100 + ${100 - a} × ${100 - b} = ${inr((a + b - 100) * 100)} + ${(100 - a) * (100 - b)} = ${z}`;
  const m = (a + b) / 2;
  if (m % 10 === 0 && b > 12 && a > b && a - m <= 6) return `${m}² − ${a - m}² = ${inr(m * m)} − ${(a - m) ** 2} = ${z}`;
  if (a % 10 === 9 && b > 9) return `${b} × ${a + 1} − ${b} = ${inr(b * (a + 1))} − ${b} = ${z}`;
  if (b % 10 === 9 && b > 9) return `${a} × ${b + 1} − ${a} = ${inr(a * (b + 1))} − ${a} = ${z}`;
  if (a < 20 && b > 10) return `(${a} + ${b - 10}) × 10 + ${a - 10} × ${b - 10} = ${(a + b - 10) * 10} + ${(a - 10) * (b - 10)} = ${z}`;
  const five = [x, y].find((k) => k % 10 === 5), other = five === x ? y : x;
  if (five && other % 2 === 0) return `${other / 2} × ${five * 2} = ${z}`;
  if (b < 10) return `${a - (a % 10)} × ${b} + ${a % 10} × ${b} = ${inr((a - (a % 10)) * b)} + ${(a % 10) * b} = ${z}`;
  const [p, k] = a % 10 < b % 10 ? [b, a] : [a, b]; // the one with the smaller last digit is taken apart
  if (k % 10 === 1) return `${p} × ${k - 1} + ${p} = ${inr(p * (k - 1))} + ${p} = ${z}`;
  return k % 10 ? `${p} × ${k - (k % 10)} + ${p} × ${k % 10} = ${inr(p * (k - (k % 10)))} + ${inr(p * (k % 10))} = ${z}` : null;
}
function wayDiv([a, b]) {
  const q = a / b;
  if (b === 125) return `${inr(a)} × 8 ÷ 1,000 = ${inr(a * 8)} ÷ 1,000 = ${q}`;
  if (b === 25) return `${inr(a)} × 4 ÷ 100 = ${inr(a * 4)} ÷ 100 = ${q}`;
  if (b === 5 && q > 12) return `${inr(a)} × 2 ÷ 10 = ${inr(a * 2)} ÷ 10 = ${q}`;
  if (q <= 12 && b <= 12) return null;
  const two = { 12: 2, 14: 2, 15: 3, 16: 2, 18: 2, 24: 2, 35: 5, 45: 5, 21: 3 }[b];
  if (two) return `${inr(a)} ÷ ${two} ÷ ${b / two} = ${inr(a / two)} ÷ ${b / two} = ${q}`;
  const t = q - (q % 10);
  return q % 10 && t ? `${inr(t * b)} ÷ ${b} + ${inr(a - t * b)} ÷ ${b} = ${t} + ${q % 10} = ${q}` : null;
}
function waySq(q, a) {
  const [n] = nums(q);
  if (q.startsWith("√")) {
    if (a <= 12) return null;
    const t = a - (a % 10);
    if (a % 10 === 0) return null;
    if (a % 10 === 5) return `${t}² = ${inr(t * t)} is less and ${t + 10}² = ${inr((t + 10) ** 2)} is more; the 5 at the end says ${a}`;
    const more = a % 10 > 5;
    return `${t}² = ${inr(t * t)}, and the ${n % 10} at the end leaves ${t + Math.min(a % 10, 10 - (a % 10))} or ${t + Math.max(a % 10, 10 - (a % 10))}; ${t + 5}² = ${inr((t + 5) ** 2)} is ${more ? "less" : "more"}, so ${a}`;
  }
  if (q.startsWith("∛")) return a > 10 && a % 10 ? `The end shows ${a % 10}: ${a % 10}³ = ${(a % 10) ** 3}. The thousands show ${(a - (a % 10)) / 10}: ${(a - (a % 10)) / 10}³ = ${((a - (a % 10)) / 10) ** 3}` : null;
  if (q.endsWith("³")) return n > 5 && n < 10 ? `${n * n} × ${n} = ${inr(a)}` : null;
  if (n <= 12) return null;
  const k = n % 10 <= 5 ? n % 10 : 10 - (n % 10);
  return `${n - k} × ${n + k} + ${k}² = ${inr((n - k) * (n + k))} + ${k * k} = ${inr(a)}`;
}
function wayPct(q, a) {
  let m = q.match(/^([\d,]+) is \?% of ([\d,]+)$/);
  if (m) { const [x, y] = nums(q), g = gcd(x, y); return `${inr(x)}/${inr(y)} = ${x / g}/${y / g} = ${a}%`; }
  m = q.match(/^([\d,]+) is (\d+)% of \?$/);
  if (m) { const [x, p] = nums(q), g = gcd(p, 100); return `${p}% = ${p / g}/${100 / g}, so ${inr(x)} ÷ ${p / g} × ${100 / g} = ${inr(x / (p / g))} × ${100 / g} = ${inr(a)}`; }
  m = q.match(/^(\d+)(?:_(\d+)\/(\d+))?% of ([\d,]+)$/);
  const p = m[2] ? fr(m[1] * m[3] + Number(m[2]), Number(m[3])) : fr(Number(m[1])), n = Number(m[4].replace(/,/g, ""));
  if (p.d > 1) { const part = over(p, 100); return `${show(p)}% = ${show(part)}, and ${inr(n)} ÷ ${part.d} = ${inr(a)}`; }
  const k = p.n;
  if ([10, 20, 25, 50].includes(k)) return `${inr(n)} ÷ ${100 / k} = ${inr(a)}`;
  if ([20, 25, 50].includes(n)) return `${n}% of ${k} = ${k} ÷ ${100 / n} = ${a}`;
  if (k === 5) return `10% is ${show(fr(n, 10))}, and half of it: ${show(fr(n, 10))} ÷ 2 = ${inr(a)}`;
  if (k === 75) return `${inr(n)} − ${inr(n / 4)} = ${inr(a)}`;
  if (k % 10 === 0) return `${k / 10} × ${show(fr(n, 10))} = ${inr(a)}`;
  if (k % 10 === 5) return `${k - 5}% + 5%: ${show(fr(n * (k - 5), 100))} + ${show(fr(n, 20))} = ${inr(a)}`;
  if (n % 50 === 0) return `${k / 2} × ${show(fr(n, 50))} = ${inr(a)}`;
  return `${k} × ${show(fr(n, 100))} = ${inr(a)}`;
}
function wayFrac(q, a) {
  let m = q.match(/^(\d+)\/(\d+) = \?%$/);
  if (m) { const [, n, d] = m.map(Number); return n === 1 && d >= 20 ? `100 ÷ ${d} = ${a}` : d >= 20 ? `1/${d} = ${100 / d}%, and ${n} × ${100 / d} = ${a}` : n > 1 && d < 10 ? `1/${d} = ${100 / d}%, and ${n} × ${100 / d} = ${a}` : null; }
  m = q.match(/= 1\/\?$/);
  if (m) return `100 ÷ ${a} = ${show(fr(100, a))}`;
  const d = Number(q.match(/\/(\d+)$/)[1]);
  return a === 1 ? `100 ÷ ${d} = ${show(fr(100, d))}` : `1/${d} = ${show(fr(100, d))}%, and ${a} × ${show(fr(100, d))} = ${show(fr(100 * a, d))}`;
}
/** The quick way to a sum, with its own numbers, or null when it is simply known or done head on. */
export function wayOf({ skill, q, a }) {
  switch (skill) {
    case "add": return wayAdd(nums(q));
    case "sub": return waySub(nums(q));
    case "mul": return wayMul(nums(q));
    case "div": return wayDiv(nums(q));
    case "sq": return waySq(q, a);
    case "pct": return wayPct(q, a);
    default: return wayFrac(q, a);
  }
}
