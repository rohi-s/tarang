// One question against the clock: the kinds that timed tests ask, told in everyday things. Pure.
//
// A question is made backwards from numbers that come out well. gen(rng, lv) → { text, a, unit, slips, way, given }: slips are
// the answers of the usual mistakes (the plain average of two speeds, the percentage of the wrong whole), way is the fast
// way with these numbers, and given holds the raw numbers, from which the tests work the answer out on their own.
import { between as R, until, pick, shuffle, inr, show, fr, lcm, gcd, optionsOf, of, same, plus, minus } from "./num.js";
import { pickWeighted } from "../../lib/rng.js";
import { entryOf } from "../../lib/memory.js";

const NAMES = ["Asha", "Ravi", "Meera", "Arjun", "Kavita", "Imran", "Leela", "Farhan", "Sunita", "Joseph", "Gurpreet", "Nandini"];
const two = (r) => shuffle(r, NAMES).slice(0, 2);
const pc = (n, d = 1) => `${show(fr(n, d))}%`;
const at = (lv, ...sets) => sets[Math.min(lv, sets.length) - 1];

export const QUICK = {
  percent: {
    label: "Percentages",
    asks: [
      { id: "discount", gen: (r, lv) => {
        const p = pick(r, at(lv, [10, 20, 25], [15, 30, 40, 5], [12, 18, 35, 45])), m = until(() => at(lv, 100, 40, 50) * R(r, 4, at(lv, 12, 30, 24)), (x) => (x * p) % 100 === 0), off = (m * p) / 100;
        const what = pick(r, ["A kurta", "A pair of sandals", "A lamp", "A school bag", "A set of books"]);
        return { given: { m, p }, text: `${what} is marked ₹${inr(m)}. With ${p}% off, what do you pay?`, unit: "₹", a: m - off, slips: [m + off, m - p, off, m - off + 10, m - off - 10],
          way: [`${p}% off means ${100 - p}% stays.`, `${p}% of ${inr(m)} = ${inr(off)}`, `${inr(m)} − ${inr(off)} = ${inr(m - off)}`] };
      } },
      { id: "before", gen: (r, lv) => {
        const p = pick(r, at(lv, [10, 20, 25], [30, 40, 15], [12, 35, 45])), m = until(() => at(lv, 100, 40, 50) * R(r, 3, at(lv, 10, 30, 24)), (x) => (x * p) % 100 === 0), paid = m - (m * p) / 100, g = gcd(100 - p, 100), s = (100 - p) / g, w = 100 / g;
        return { given: { paid, p }, text: `After ${p}% off, a bag costs ₹${inr(paid)}. What was the price before?`, unit: "₹", a: m, slips: [(paid * p) % 100 ? null : paid + (paid * p) / 100, paid + p, m + at(lv, 100, 40, 50), m - at(lv, 100, 40, 50)],
          way: [`${inr(paid)} is ${100 - p}% of the price, and ${100 - p}% = ${s}/${w}.`, `${inr(paid)} ÷ ${s} = ${inr(paid / s)}, and ${inr(paid / s)} × ${w} = ${inr(m)}`] };
      } },
      { id: "rise", gen: (r, lv) => {
        const p = pick(r, at(lv, [10, 20, 25, 50], [15, 30, 40, 5], [12, 35, 45, 8])), b = until(() => at(lv, 100, 200, 50) * R(r, at(lv, 4, 4, 9), at(lv, 20, 40, 60)), (x) => (x * p) % 100 === 0), n = b + (b * p) / 100;
        return { given: { b, n }, text: `A village grew from ${inr(b)} people to ${inr(n)}. By how many percent?`, unit: "%", a: p, slips: [100 - p === p ? null : 100 - p, p + 5, p - (p > 9 ? 5 : 3), p * 2, p + 10],
          way: [`It grew by ${inr(n)} − ${inr(b)} = ${inr(n - b)}.`, `Measured on the ${inr(b)} before: ${inr(n - b)} ÷ ${inr(b)} = ${p}%`] };
      } },
      { id: "twice", gen: (r, lv) => {
        const [a, b] = pick(r, at(lv, [[10, 10], [20, 10], [20, 20], [50, 20]], [[20, -10], [30, 10], [40, 10], [50, -20], [30, -10]], [[60, -25], [30, -20], [25, 12], [50, -30], [25, 40]])), t = a + b + (a * b) / 100, B = Math.abs(b);
        return { given: { a, b }, text: b > 0 ? `Rent goes up by ${a}% one year and by ${b}% the next. How much is that in all?` : `A price goes up by ${a}% and then down by ${B}%. How much higher is it at the end?`, unit: "%", a: t, slips: [a + b, a + b - (a * b) / 100, a, t + 5, t + 2],
          way: b > 0 ? [`${a} + ${b} = ${a + b}`, `The second ${b}% counts on the first ${a} too: ${a} × ${b} ÷ 100 = ${(a * b) / 100}`, `${a + b} + ${(a * b) / 100} = ${t}`] : [`${a} − ${B} = ${a + b}`, `The ${B}% goes off the new ${a} too: ${a} × ${B} ÷ 100 = ${(a * B) / 100}`, `${a + b} − ${(a * B) / 100} = ${t}`] };
      } },
    ],
  },
  ratio: {
    label: "Ratios",
    asks: [
      { id: "share", gen: (r, lv) => {
        const [p, q] = pick(r, at(lv, [[1, 2], [2, 3], [1, 3]], [[3, 4], [2, 5], [4, 5], [3, 5]], [[5, 7], [4, 7], [7, 8], [5, 8]])), u = at(lv, 50, 20, 15) * R(r, 2, at(lv, 8, 15, 12)), all = (p + q) * u, [x, y] = two(r);
        return { given: { p, q, all }, text: `${x} and ${y} share ₹${inr(all)} as ${p} to ${q}. How much does ${y} get?`, unit: "₹", a: q * u, slips: [p * u, all % q ? null : all / q, all % 2 ? null : all / 2, q * u + u],
          way: [`${p} + ${q} = ${p + q} parts, and ${inr(all)} ÷ ${p + q} = ${inr(u)}`, `${q} × ${inr(u)} = ${inr(q * u)}`] };
      } },
      { id: "more", gen: (r, lv) => {
        const [p, q] = pick(r, at(lv, [[1, 3], [2, 3], [2, 5]], [[3, 5], [4, 7], [3, 7]], [[5, 8], [4, 9], [7, 11]])), u = at(lv, 10, 8, 14) * R(r, 2, 9), d = (q - p) * u, [x, y] = two(r);
        return { given: { p, q, d }, text: `${x} and ${y} have saved as ${p} to ${q}. ${y} has ₹${inr(d)} more. How much do they have together?`, unit: "₹", a: (p + q) * u, slips: [q * u, p * u, (p + q) * d, (p + q) * u + u],
          way: [`₹${inr(d)} is ${q} − ${p} = ${q - p} ${q - p > 1 ? "parts" : "part"}, ${q - p > 1 ? `so one part is ${inr(d)} ÷ ${q - p} = ${inr(u)}` : "which is what we need."}`, `${p} + ${q} = ${p + q} parts: ${p + q} × ${inr(u)} = ${inr((p + q) * u)}`] };
      } },
      { id: "chain", gen: (r, lv) => {
        const [a, b, c, d] = until(() => [R(r, 1, at(lv, 3, 5, 7)), R(r, 2, at(lv, 4, 6, 8)), R(r, 1, at(lv, 3, 5, 7)), R(r, 2, at(lv, 5, 7, 9))], ([w, x, y, z]) => w !== x && y !== z && x !== y && gcd(w, x) === 1 && gcd(y, z) === 1 && !(w === y && x === z) && w * y !== x * z), l = lcm(b, c), g = fr(a * c, b * d);
        const as = (n, m) => { const h = gcd(n, m); return `${n / h} to ${m / h}`; };
        return { given: { a, b, c, d }, ratio: true, text: `Tea to milk is ${a} to ${b}, and milk to water is ${c} to ${d}. What is tea to water?`, a: g, slips: [fr(a, d), fr(a * d, b * c), fr(a + c, b + d), fr(b * d, a * c), fr(b, c)],
          way: [`Milk has to be the same in both: ${l} parts.`, `Tea ${(a * l) / b}, milk ${l}, water ${(d * l) / c}`, `${(a * l) / b} to ${(d * l) / c}${gcd((a * l) / b, (d * l) / c) > 1 ? ` is ${as((a * l) / b, (d * l) / c)}` : ""}`] };
      } },
    ],
  },
  average: {
    label: "Averages",
    asks: [
      { id: "joins", gen: (r, lv) => {
        const n = at(lv, pick(r, [4, 5, 9]), R(r, 5, 9), R(r, 9, 14)), m = at(lv, 10 * R(r, 2, 6), R(r, 21, 58), R(r, 32, 74)), d = pick(r, at(lv, [1, 2], [2, 3, -1], [2, -2, 3])), x = m + d * (n + 1);
        return { given: { n, m, m2: m + d }, text: `The average of ${n} numbers is ${m}. One more joins them, and the average becomes ${m + d}. Which number joined?`, a: x, slips: [m + d, m + 2 * d, m + d * n, x + 2 * d, x - 2 * d], step: 2,
          way: [`The new one brings ${m + d} for itself, and ${Math.abs(d)} ${d > 0 ? "more" : "less"} for each of the ${n}.`, `${m + d} ${d > 0 ? "+" : "−"} ${n} × ${Math.abs(d)} = ${x}`] };
      } },
      { id: "groups", gen: (r, lv) => {
        const [p, q] = pick(r, at(lv, [[1, 2], [2, 1], [1, 3]], [[2, 3], [3, 2], [1, 4]], [[3, 5], [5, 3], [3, 4]])), u = 5 * R(r, 2, at(lv, 6, 6, 5)), lo = at(lv, 10 * R(r, 4, 6), R(r, 42, 64), R(r, 42, 64)), hi = lo + (p + q) * R(r, 2, at(lv, 5, 4, 3)), a = lo + ((hi - lo) * q) / (p + q);
        return { given: { n1: p * u, m1: lo, n2: q * u, m2: hi }, text: `The ${p * u} students of one class average ${lo} marks, the ${q * u} of another ${hi}. What is the average of all of them?`, a, slips: [fr(lo + hi, 2), lo + ((hi - lo) * p) / (p + q), a + 1, a - 1, a + 2], step: 1,
          way: [`The classes are as ${p} to ${q}, so the average lies ${q}/${p + q} of the way from ${lo} to ${hi}.`, `${lo} + ${q}/${p + q} × ${hi - lo} = ${lo} + ${((hi - lo) * q) / (p + q)} = ${a}`] };
      } },
      { id: "swap", gen: (r, lv) => {
        const d = pick(r, at(lv, [1, 2], [2, 3], [fr(3, 2), fr(1, 2), 2])), D = of(d), n = until(() => R(r, at(lv, 5, 6, 10), at(lv, 10, 9, 15)), (x) => x % D.d === 0), up = (D.n * n) / D.d, old = R(r, 42, 68), x = old + up;
        return { given: { n, old, d: D }, text: `A player of ${old} kg leaves a team of ${n}, someone new comes, and the average weight goes up by ${show(D)} kg. How heavy is the new one?`, unit: "kg", a: x, slips: [plus(old, D), old + n, minus(x, D), x + D.n, x + 5, x - 5], step: 2,
          way: [`All ${n} together weigh ${n} × ${show(D)} = ${up} kg more.`, `The new player brings that on top: ${old} + ${up} = ${x}`] };
      } },
    ],
  },
  speed: {
    label: "Speed and time",
    asks: [
      { id: "return", gen: (r, lv) => {
        const [u, v] = pick(r, at(lv, [[40, 60], [30, 60], [20, 30], [60, 120]], [[60, 90], [30, 70], [45, 90], [24, 48]], [[36, 45], [35, 14], [36, 60], [48, 80]])), a = (2 * u * v) / (u + v), d = lcm(u, v);
        return { given: { u, v }, text: `A scooter goes to the market at ${u} km/h and comes back the same way at ${v} km/h. What is its average speed?`, unit: "km/h", a, slips: [fr(u + v, 2), fr(a, 2), a + 5, a - 5, a + 2],
          way: [`Say ${d} km each way: ${d} ÷ ${u} = ${d / u} h, and ${d} ÷ ${v} = ${d / v} h`, `${2 * d} km in ${d / u + d / v} h: ${2 * d} ÷ ${d / u + d / v} = ${a}`] };
      } },
      { id: "train", gen: (r, lv) => {
        const s = pick(r, at(lv, [36, 72], [54, 72, 90], [45, 63, 81, 108])), ms = fr(s * 5, 18), t = until(() => R(r, at(lv, 8, 12, 12), at(lv, 25, 28, 32)), (x) => (ms.n * x) % (10 * ms.d) === 0 && (ms.n * x) / ms.d >= 180), all = (ms.n * t) / ms.d, len = until(() => 10 * R(r, 9, Math.floor(all / 10) - 6), (x) => x < all - 50 && x <= 300), pf = all - len;
        return { given: { len, pf, s }, text: `A train ${len} m long passes a platform of ${pf} m at ${s} km/h. How many seconds does that take?`, unit: "s", a: t, slips: [fr(len * ms.d, ms.n), fr(pf * ms.d, ms.n), t + 4, t - 4, t + 6], step: 3,
          way: [`${s} × 5/18 = ${show(ms)}, so it covers ${show(ms)} m a second.`, `The train has to pass with its own length too: ${len} + ${pf} = ${all}`, `${all} ÷ ${show(ms)} = ${t}`] };
      } },
      { id: "meet", gen: (r, lv) => {
        const [u, v] = pick(r, at(lv, [[40, 60], [30, 50], [50, 70]], [[45, 55], [35, 45], [48, 72]], [[42, 58], [54, 66], [38, 52]])), t = R(r, 2, at(lv, 5, 6, 8)), d = (u + v) * t;
        return { given: { u, v, d }, text: `Two buses start towards each other, ${inr(d)} km apart, at ${u} and ${v} km/h. After how many hours do they meet?`, unit: "hours", a: t, slips: [fr(d, Math.abs(v - u)), fr(2 * d, u + v), t + 1, t - 1, t + 2, fr(2 * t + 1, 2)], step: 1,
          way: [`Together they close ${u} + ${v} = ${u + v} km every hour.`, `${inr(d)} ÷ ${u + v} = ${t}`] };
      } },
    ],
  },
  work: {
    label: "Work and time",
    asks: [
      { id: "together", gen: (r, lv) => {
        const [a, b] = pick(r, at(lv, [[12, 6], [6, 3], [12, 4], [20, 5]], [[10, 15], [18, 9], [30, 15], [24, 8]], [[20, 30], [28, 21], [36, 45], [24, 40]])), x = (a * b) / (a + b), l = lcm(a, b), [p, q] = two(r);
        return { given: { a, b }, text: `${p} paints a wall in ${a} hours, ${q} in ${b}. How long do they need together?`, unit: "hours", a: x, slips: [fr(a + b, 2), Math.abs(a - b), a + b, x + 1, x + 2], step: 1,
          way: [`Cut the wall into ${l} pieces: ${l / a} and ${l / b} an hour.`, `${l / a} + ${l / b} = ${l / a + l / b}, and ${l} ÷ ${l / a + l / b} = ${show(x)}`] };
      } },
      { id: "leak", gen: (r, lv) => {
        const [a, b] = pick(r, at(lv, [[3, 6], [6, 12], [4, 6], [2, 3]], [[8, 12], [6, 10], [10, 15], [5, 20]], [[12, 20], [15, 24], [12, 21], [18, 30]])), x = fr(a * b, b - a), l = lcm(a, b);
        return { given: { a, b }, text: `A tap fills a tank in ${a} hours. A leak would empty it in ${b}. How long does it take to fill with both?`, unit: "hours", a: x, slips: [fr(a * b, a + b), b - a, fr(a + b, 2), a + b, x.n + 2], step: 2,
          way: [`Cut the tank into ${l} pieces: ${l / a} come in each hour, ${l / b} ${l / b > 1 ? "go" : "goes"} out.`, `${l / a} − ${l / b} = ${l / a - l / b}, and ${l} ÷ ${l / a - l / b} = ${show(x)}`] };
      } },
      { id: "crew", gen: (r, lv) => {
        const [m, d, n] = until(() => [R(r, at(lv, 4, 6, 12), at(lv, 12, 18, 30)), R(r, at(lv, 4, 6, 10), at(lv, 15, 20, 28)), R(r, at(lv, 3, 5, 10), at(lv, 15, 24, 40))], ([x, y, z]) => z !== x && (x * y) % z === 0 && (x * y) / z !== y && x * y <= at(lv, 120, 240, 480) && (x * y) / z > 2), a = (m * d) / n;
        return { given: { m, d, n }, text: `${m} workers finish a road in ${d} days. How many days do ${n} workers need?`, unit: "days", a, slips: [fr(d * n, m), a + 2, d + m - n > 0 ? d + m - n : null, a + 1, a - 1], step: 1,
          way: [`The whole road is ${m} × ${d} = ${inr(m * d)} days of one worker.`, `${inr(m * d)} ÷ ${n} = ${a}`] };
      } },
    ],
  },
  interest: {
    label: "Interest",
    asks: [
      { id: "gap", gen: (r, lv) => {
        const p = pick(r, at(lv, [10, 20, 5], [5, 4, 10, 8], [12, 15, 6])), P = until(() => at(lv, 1000, 2500, 2500) * R(r, 2, at(lv, 10, 10, 8)), (x) => (x * p * p) % 10000 === 0), i = (P * p) / 100, a = (i * p) / 100;
        return { given: { P, p }, text: `₹${inr(P)} lies in the bank for 2 years at ${p}%. How much more is compound interest than simple?`, unit: "₹", a, slips: [i, 2 * a, i % 10 ? null : i / 10, a + 10, fr(a, 2)],
          way: [`The only difference is interest on the first year’s interest.`, `${p}% of ${inr(P)} = ${inr(i)}, and ${p}% of ${inr(i)} = ${inr(a)}`] };
      } },
      { id: "compound", gen: (r, lv) => {
        const p = pick(r, at(lv, [10, 20], [5, 10, 20], [4, 8, 12, 15])), P = until(() => at(lv, 1000, 2000, 2500) * R(r, 1, at(lv, 10, 10, 8)), (x) => (x * p * p) % 10000 === 0), i = (P * p) / 100, a = 2 * i + (i * p) / 100;
        return { given: { P, p }, text: `How much compound interest do ₹${inr(P)} bring in 2 years at ${p}% a year?`, unit: "₹", a, slips: [2 * i, i, 2 * i + (2 * i * p) / 100, P + a],
          way: [`Two years at ${p}%: ${inr(i)} + ${inr(i)} = ${inr(2 * i)}`, `And interest on the first ${inr(i)}: ${inr(2 * i)} + ${inr((i * p) / 100)} = ${inr(a)}`] };
      } },
      { id: "double", gen: (r, lv) => {
        const [n, d, k] = pick(r, at(lv, [[10, 1, 2], [20, 1, 2], [5, 1, 2]], [[25, 2, 2], [8, 1, 3], [10, 1, 3], [4, 1, 2]], [[20, 3, 2], [25, 3, 2], [15, 2, 4], [40, 3, 3]])), a = fr((k - 1) * 100 * d, n);
        return { given: { rate: fr(n, d), k }, text: `At ${pc(n, d)} simple interest a year, after how many years has a sum become ${k === 2 ? "twice" : k === 3 ? "three times" : "four times"} as large?`, unit: "years", a, slips: [fr(k * 100 * d, n), fr(100 * d, n), fr(a.n * 3, a.d * 4), a.n + 5, a.n + 2], step: 2,
          way: [`${k === 2 ? "Twice as large means 100% on top." : `${k === 3 ? "Three" : "Four"} times as large means ${(k - 1) * 100}% on top.`}`, `${(k - 1) * 100} ÷ ${show(fr(n, d))} = ${show(a)}`] };
      } },
    ],
  },
  mixture: {
    label: "Mixtures",
    asks: [
      { id: "cross", gen: (r, lv) => {
        const [x, y] = pick(r, at(lv, [[1, 2], [2, 1], [2, 3], [3, 2]], [[3, 5], [1, 4], [5, 3], [4, 3]], [[5, 7], [4, 9], [7, 3], [5, 8]])), k = pick(r, at(lv, [5, 10], [4, 5, 2], [3, 4, 2])), lo = at(lv, 10 * R(r, 3, 8), 5 * R(r, 8, 18), 2 * R(r, 21, 48)), mid = lo + x * k, hi = mid + y * k, kg = (x + y) * R(r, 2, at(lv, 8, 6, 5)), a = (kg * y) / (x + y), what = pick(r, ["Tea leaves", "Lentils", "Rice"]);
        return { given: { lo, mid, hi, kg }, text: `${what} at ₹${lo} and at ₹${hi} a kilo ${what === "Rice" ? "is" : "are"} mixed to ${kg} kg worth ₹${mid} a kilo. How many kilos of the cheaper kind go in?`, unit: "kg", a, slips: [kg - a, fr(kg, 2), a + 2, a - 2, a + 3], step: 1,
          way: [`From ${mid} up it is ${hi} − ${mid} = ${hi - mid}, down it is ${mid} − ${lo} = ${mid - lo}.`, `Crossed: ${y} of the cheaper to ${x} of the dearer.`, `${kg} ÷ ${x + y} × ${y} = ${a}`] };
      } },
      { id: "water", gen: (r, lv) => {
        const { L, p, q, a } = until(() => { const v = 5 * R(r, at(lv, 4, 6, 6), at(lv, 16, 20, 24)), [s, t] = pick(r, at(lv, [[10, 20], [20, 50], [0, 20]], [[10, 25], [20, 40], [25, 40]], [[12, 20], [15, 32], [30, 44], [20, 36]])); return { L: v, p: s, q: t, a: fr(v * (t - s), 100 - t) }; }, (z) => z.a.d === 1 && (z.L * z.p) % 100 === 0);
        const milk = (L * (100 - p)) / 100;
        return { given: { L, p, q }, text: p ? `${L} litres of milk and water are ${p}% water. How much water makes that ${q}%?` : `How much water goes into ${L} litres of pure milk, so that ${q}% is water?`, unit: "litres", a, slips: [fr(L * (q - p), 100), fr(L * q, 100), a.n + 2, a.n - 1, a.n + 5], step: 1,
          way: [p ? `The milk stays the same: ${100 - p}% of ${L} = ${milk}` : `The ${L} litres of milk stay the same.`, `Then it is only ${100 - q}% of all: ${milk} ÷ ${100 - q} × 100 = ${L + a.n}`, `${L + a.n} − ${L} = ${a.n}`] };
      } },
    ],
  },
  number: {
    label: "Properties of numbers",
    asks: [
      { id: "divides", gen: (r, lv) => {
        const by = pick(r, at(lv, [3, 9, 4], [9, 8, 11], [11, 7, 8])), ok = until(() => R(r, at(lv, 120, 1200, 2200), at(lv, 990, 9800, 9900)), (x) => x % by === 0 && x % 10), others = [];
        while (others.length < 3) { const o = ok + pick(r, [-9, -6, -2, 2, 6, 10, 12, 16, -14, -11 + (by === 11 ? 1 : 0), 20, -20]); if (o % by && !others.includes(o) && o > 100) others.push(o); }
        const d = String(ok).split("").map(Number), s = d.reduce((a, b) => a + b, 0), last = by === 4 ? ok % 100 : ok % 1000, back = [...d].reverse();
        const alt = back.reduce((v, x, i) => v + (i % 2 ? -x : x), 0), h = Math.floor(ok / 100);
        const way = by === 3 || by === 9 ? [`Add the digits: ${d.join(" + ")} = ${s}`, `${s} = ${by} × ${s / by}. The other sums don’t divide by ${by}.`]
          : by === 11 ? ["Take the digits plus and minus in turn, from the right.", `${back.map((x, i) => (i ? `${i % 2 ? "− " : "+ "}${x}` : x)).join(" ")} = ${show(alt)}, and that divides by 11.`]
          : by === 7 ? ["Double the hundreds and add the rest.", `2 × ${h} + ${ok % 100} = ${2 * h + (ok % 100)}, and ${2 * h + (ok % 100)} = 7 × ${(2 * h + (ok % 100)) / 7}`]
          : [`Only the last ${by === 4 ? "two" : "three"} digits count, because ${by === 4 ? "4 × 25 = 100" : "8 × 125 = 1,000"}.`, `${last} = ${by} × ${last / by}`];
        return { given: { by, list: [ok, ...others] }, exact: [ok, ...others], text: `Which of these can be divided by ${by} with nothing left?`, a: ok, slips: others, way };
      } },
      { id: "bells", gen: (r, lv) => {
        const [a, b] = pick(r, at(lv, [[4, 6], [6, 9], [10, 15], [6, 8]], [[12, 18], [15, 20], [8, 12], [9, 12]], [[16, 24], [18, 24], [14, 21], [24, 36]])), l = lcm(a, b), g = gcd(a, b);
        return { given: { a, b }, text: `Two buses leave together. One goes every ${a} minutes, the other every ${b}. After how many minutes do they leave together again?`, unit: "minutes", a: l, slips: [a * b, a + b, g, 2 * l, l - g],
          way: [`Both ${a} and ${b} are made of ${g}: ${a} = ${g} × ${a / g}, ${b} = ${g} × ${b / g}`, `${g} × ${a / g} × ${b / g} = ${l}`] };
      } },
      { id: "power", gen: (r, lv) => {
        const b = pick(r, at(lv, [2, 3, 7], [3, 7, 8, 2], [13, 17, 12, 18])), e = until(() => R(r, at(lv, 9, 21, 31), at(lv, 25, 60, 99)), (x) => x % 4), c = [1, 2, 3, 4].map((k) => b ** k % 10), a = c[(e + 3) % 4];
        return { given: { b, e }, text: `What is the last digit of ${b}^${e}?`, a, slips: c.filter((x) => x !== a), step: 1, way: [`The last digits go round in fours: ${c.join(", ")}.`, `${e} = 4 × ${Math.floor(e / 4)} + ${e % 4}, so it is number ${e % 4} of them: ${a}.`] };
      } },
    ],
  },
  series: {
    label: "Series",
    asks: [
      { id: "row", gen: (r, lv) => {
        const n = pick(r, at(lv, [5, 7], [9, 11], [15, 21])), from = R(r, at(lv, 6, 12, 21), at(lv, 25, 40, 60)), to = from + n - 1, mid = from + (n - 1) / 2;
        return { given: { from, to }, text: `What is ${from} + ${from + 1} + ${from + 2} and so on up to ${to}?`, a: mid * n, slips: [mid * (n - 1), mid * n + n, mid * (n + 1), mid * n - n],
          way: [`Up to ${to} it is ${to} − ${from} + 1 = ${n} numbers, and ${mid} stands in the middle.`, `${n} × ${mid} = ${inr(n * mid)}`] };
      } },
      { id: "steps", gen: (r, lv) => {
        const first = R(r, 2, at(lv, 9, 15, 25)), d0 = R(r, 2, at(lv, 4, 6, 9)), dd = R(r, at(lv, 1, 2, 3), at(lv, 2, 4, 6)), l = [first];
        for (let i = 0; i < 5; i++) l.push(l.at(-1) + d0 + i * dd);
        const a = l.pop(), gaps = l.slice(1).map((x, i) => x - l[i]);
        return { given: { list: l }, text: `The steps grow evenly. What comes after ${l.join(", ")}?`, a, slips: [l.at(-1) + gaps.at(-1), a + dd, a + 1, a - 1, a + 2], step: 1,
          way: [`The steps are ${gaps.join(", ")}: each time ${dd} more.`, `So the next one is ${gaps.at(-1)} + ${dd} = ${gaps.at(-1) + dd}, and ${l.at(-1)} + ${gaps.at(-1) + dd} = ${a}`] };
      } },
    ],
  },
  estimate: {
    label: "Estimating",
    asks: [
      { id: "product", gen: (r, lv) => {
        const [a, b] = until(() => { const [p, q] = [10 ** at(lv, 1, 2, 2) * R(r, 2, 9), at(lv, 10, 10, 100) * R(r, 2, 9)]; return [p + pick(r, [-2, -1, 1, 2, 3, -3]) * at(lv, 1, 1, 3), q + pick(r, [-1, 1, -2, 2]) * at(lv, 1, 1, 4)]; }, ([x, y]) => x > 10 && y > 10);
        const p = 10 ** (String(a).length - 1), A = Math.round(a / p) * p, q = 10 ** (String(b).length - 1), B = Math.round(b / q) * q, x = A * B;
        return { given: { a, b }, near: true, text: `Which is closest to ${inr(a)} × ${inr(b)}?`, a: x, slips: [x * 10, x / 10, x % 2 ? null : (x * 3) / 2, x / 2],
          way: [`${inr(a)} is nearly ${inr(A)}, and ${inr(b)} is nearly ${inr(B)}.`, `${inr(A)} × ${inr(B)} = ${inr(x)}`] };
      } },
      { id: "part", gen: (r, lv) => {
        const [p, n, d] = pick(r, at(lv, [[25, 1, 4], [20, 1, 5], [10, 1, 10], [50, 1, 2]], [[75, 3, 4], [40, 2, 5], [33, 1, 3], [30, 3, 10]], [[67, 2, 3], [60, 3, 5], [80, 4, 5], [75, 3, 4]])), b = d * at(lv, 100, 50, 60) * R(r, 2, 9), o = b + pick(r, [-3, 2, -2, 3, 1]), tenth = pick(r, p === 33 || p === 67 ? [0] : [1, -1, 2, -2]), x = (b * n) / d, P = 10 * p + tenth, pt = tenth ? `${Math.floor(P / 10)}.${P % 10}` : `${p}`;
        return { given: { P, o }, near: true, text: `Which is closest to ${pt}% of ${inr(o)}?`, a: x, slips: [x / 2, x * 2, x % 10 ? null : x / 10, (x * 3) / 2 === Math.floor((x * 3) / 2) ? (x * 3) / 2 : null, x * 10],
          way: [`${pt}% is nearly ${n === 1 ? `one ${{ 2: "half", 3: "third", 4: "quarter", 5: "fifth", 10: "tenth" }[d]}` : `${n}/${d}`}, and ${inr(o)} is nearly ${inr(b)}.`, `${inr(b)} ÷ ${d}${n > 1 ? ` × ${n}` : ""} = ${inr(x)}`] };
      } },
      { id: "root", gen: (r, lv) => {
        const k = R(r, at(lv, 12, 23, 43), at(lv, 30, 60, 95)), n = k * k + pick(r, [-1, 1]) * R(r, 1, Math.floor(k / 3)), t = 10 * Math.round(k / 10), g = k * k === n ? 0 : 1;
        return { given: { n }, near: true, text: `Which is closest to √${inr(n)}?`, a: k, slips: [k + 4 * g, k - 4, k + 8, k - 8].map((x) => (x > 5 ? x : null)), step: 4,
          way: [t === k ? `${t}² = ${inr(t * t)}, and ${inr(n)} is right beside it.` : `${t}² = ${inr(t * t)} is ${t < k ? "too little" : "too much"}.`, ...(t === k ? [] : [`${k}² = ${inr(k * k)}, and ${inr(n)} is right beside it.`])] };
      } },
    ],
  },
};
export const KINDS = Object.keys(QUICK);

const WEIGHT = { percent: 1.5, ratio: 1, average: 1, speed: 1, work: 0.9, interest: 0.9, mixture: 0.8, number: 1, series: 0.7, estimate: 0.9 };
/** How hard: a kind you remember for longer gets larger numbers. */
export const hardness = (stats, kind) => 1 + Math.min(2, entryOf(stats, `maths:q-${kind}`)?.level || 0);

/** A question of one kind, with four options. */
export function quickCard(rng, kind, lv = 1, id = null) {
  const ask = id ? QUICK[kind].asks.find((x) => x.id === id) : pick(rng, QUICK[kind].asks);
  const q = ask.gen(rng, lv), topic = `maths:q-${kind}`;
  let opts;
  if (q.exact) {
    const list = [...q.exact].sort((a, b) => a - b);
    opts = { options: list.map(inr), values: list.map((x) => of(x)), answer: list.indexOf(q.a) };
  } else if (q.ratio) {
    const list = [of(q.a)];
    for (const s of [...q.slips, fr(q.a.n + 1, q.a.d), fr(q.a.n, q.a.d + 1), fr(q.a.n + 2, q.a.d + 1)]) if (list.length < 4 && !list.some((x) => same(x, s)) && !same(s, 1)) list.push(s);
    const mixed = shuffle(rng, list);
    opts = { options: mixed.map((x) => `${x.n} to ${x.d}`), values: mixed, answer: mixed.findIndex((x) => same(x, q.a)) };
  } else opts = optionsOf(rng, q.a, q.slips, { unit: q.unit, step: q.step });
  return { type: "maths-quick", label: QUICK[kind].label, item: { id: `quick-${kind}-${ask.id}` }, kind, ask: ask.id, level: lv, q: null, text: q.text, ...opts, way: q.way, given: q.given, topics: [topic], qkey: topic };
}

/** Which kind comes next: not one of the last few, and what slipped a little sooner. */
export function nextKind(rng, ctx = {}) {
  const free = KINDS.filter((k) => !QUICK[k].asks.some((a) => [...(ctx.recent || [])].slice(-24).includes(`quick-${k}-${a.id}`)));
  return pickWeighted(rng, free.length ? free : KINDS, (k) => WEIGHT[k] * (entryOf(ctx.stats, `maths:q-${k}`)?.slipped ? 1.6 : 1));
}
