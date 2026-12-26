// Shortcuts for multiplying and squaring. See ../tricks.js for what a shortcut is made of.
import { between as R, until, pick, inr } from "../num.js";
import { cloth, mark, fig, squareFig } from "../figure.js";

const two = (n) => String(n).padStart(2, "0");

/** The last picture of a shortcut whose answer falls into two halves: so many hundreds, and what stands behind. */
const halves = (a, b, under = []) => fig([
  cloth("hund", 26, 26, 58, 44, "blue", a, String(a).length > 2 ? 22 : 26), cloth("rest", 84, 26, 50, 44, "brick", b, 26),
  mark("u1", 55, 82, under[0] || "", 8.5), mark("u2", 109, 82, under[1] || "", 8.5),
]);

export const TIMES = [
  {
    id: "x11", name: "Times 11", rule: "First digit, the sum of the two, last digit.",
    gen: (r, hard) => { const n = until(() => R(r, 12, 98), (x) => { const s = Math.floor(x / 10) + (x % 10); return x % 10 && x % 11 && (hard ? s > 9 : s < 10); }); return { n, m: until(() => R(r, 47, 96), (x) => x % 10 > 2 && Math.floor(x / 10) + (x % 10) > 10) }; },
    ask: ({ n }) => { const [t, u] = [Math.floor(n / 10), n % 10]; return { q: `${n} × 11`, a: 11 * n, slips: [t + u > 9 ? 11 * n - 100 : 11 * n + 100, 100 * t + 10 * (t + u) + u + 10, 11 * n - 10, 110 * t + u] }; },
    ways: ({ n }) => { const [t, u] = [Math.floor(n / 10), n % 10]; return [`${n}0 + ${n} = ${inr(11 * n)}`, t + u > 9 ? `In the middle ${t} + ${u} = ${t + u}: the 1 is carried to the ${t}.` : `In the middle ${t} + ${u} = ${t + u}.`]; },
    steps: ({ n, m }) => {
      const [t, u] = [Math.floor(n / 10), n % 10], [a, b] = [Math.floor(m / 10), m % 10];
      return [
        [`11 times ${n} is 10 times ${n} and once more: ${n}0 + ${n} = ${inr(11 * n)}.`, `${n} ka 11 guna, yaani 10 guna aur ek baar aur: ${n}0 + ${n} = ${inr(11 * n)}.`,
          fig([mark("w1", 24, 32, "10 times", 8, "soft"), mark("w2", 24, 66, "once", 8, "soft"), mark("t1", 66, 32, t, 26), mark("u1", 90, 32, u, 26), mark("z", 114, 32, 0, 26), mark("t2", 90, 66, t, 26, "hot"), mark("u2", 114, 66, u, 26, "hot")])],
        [`The outer digits stay as they are. Between them stands their sum: ${t} + ${u} = ${t + u}.`, `Bahar ke digit wahi rehte hain. Beech mein dono ka jod aata hai: ${t} + ${u} = ${t + u}.`,
          fig([mark("t1", 52, 56, t, 34), mark("s", 82, 56, t + u, 34, "hot"), mark("u2", 112, 56, u, 34), mark("why", 82, 22, `${t} + ${u}`, 11, "hot")])],
        [`When the sum goes past 9, its 1 is carried to the left: ${a} + ${b} = ${a + b}, so ${m} × 11 = ${inr(11 * m)}.`, `Jod 9 se zyada ho to uska 1 baayin taraf judta hai: ${a} + ${b} = ${a + b}, isliye ${m} × 11 = ${inr(11 * m)}.`,
          fig([mark("a", 44, 30, a, 26), mark("ab", 82, 30, a + b, 26, "hot"), mark("b", 120, 30, b, 26), mark("res", 82, 74, inr(11 * m), 32)])],
      ];
    },
  },
  {
    id: "x5", name: "Times 5", rule: "Ten times, then half. To divide by 5, double and drop a zero.",
    gen: (r, hard) => ({ n: hard ? 2 * R(r, 40, 240) + 1 : 2 * R(r, 12, 49) }),
    ask: ({ n }) => ({ q: `${inr(n)} × 5`, a: 5 * n, slips: [10 * n, 5 * n + 50, 5 * n - 50, 5 * n + 10] }),
    ways: ({ n }) => [`${inr(10 * n)} ÷ 2 = ${inr(5 * n)}`],
    steps: ({ n }) => [
      [`Ten times ${n} is easy: ${inr(10 * n)}.`, `${n} ka 10 guna aasaan hai: ${inr(10 * n)}.`,
        fig([cloth("a", 34, 22, 100, 34, "blue"), cloth("b", 34, 56, 100, 34, "blue"), mark("top", 84, 13, n, 9), mark("left", 22, 56, 10, 9), mark("in", 84, 56, inr(10 * n), 18, "light")])],
      [`5 is half of 10, so cut it in half: ${inr(10 * n)} ÷ 2 = ${inr(5 * n)}.`, `5, 10 ka aadha hai, to aadha kar do: ${inr(10 * n)} ÷ 2 = ${inr(5 * n)}.`,
        fig([cloth("a", 34, 22, 100, 34, "blue"), cloth("b", 34, 56, 100, 34, "gone"), mark("top", 84, 13, n, 9), mark("left", 22, 39, 5, 9), mark("in", 84, 39, inr(5 * n), 18, "light")])],
      [`Dividing by 5 runs the other way, double and then a tenth: ${inr(5 * n)} ÷ 5 = ${inr(10 * n)} ÷ 10 = ${n}.`, `5 se bhaag ulta chalta hai, pehle double, phir 10 se bhaag: ${inr(5 * n)} ÷ 5 = ${inr(10 * n)} ÷ 10 = ${n}.`,
        fig([cloth("a", 34, 22, 100, 34, "blue"), cloth("b", 34, 56, 100, 34, "brick"), mark("top", 84, 13, n, 9), mark("left", 22, 56, 10, 9), mark("in", 84, 39, inr(5 * n), 18, "light"), mark("in2", 84, 73, inr(5 * n), 18, "light")])],
    ],
  },
  {
    id: "x25", name: "Times 25", rule: "A quarter of it, and that many hundreds.",
    gen: (r, hard) => ({ n: hard ? until(() => R(r, 13, 87), (x) => x % 4) : 4 * R(r, 4, 22) }),
    ask: ({ n }) => ({ q: `${n} × 25`, a: 25 * n, slips: [25 * n + 100, 25 * n - 100, 25 * n + 25, 50 * n] }),
    ways: ({ n }) => { const [q, r] = [Math.floor(n / 4), n % 4]; return r ? [`${n} = 4 × ${q} + ${r}`, `${q} × 100 + ${r} × 25 = ${inr(100 * q)} + ${25 * r} = ${inr(25 * n)}`] : [`${n} ÷ 4 = ${q}`, `${q} × 100 = ${inr(25 * n)}`]; },
    steps: ({ n }) => {
      const q = n / 4, parts = (at) => [0, 1, 2, 3].map((i) => cloth(`p${i}`, ...at(i), 30, 20, i % 2 ? "blue2" : "blue", q, 10));
      return [
        [`Four times 25 make 100. So cut ${n} into four equal parts of ${n} ÷ 4 = ${q}.`, `Chaar baar 25 matlab 100. To ${n} ke chaar barabar hisse karo: ${n} ÷ 4 = ${q}.`,
          fig([...parts((i) => [22 + i * 30, 42]), mark("top", 82, 31, n, 10), mark("left", 11, 52, 25, 10)])],
        [`Stack them, and the piece is ${q} wide and 100 high: ${q} × 100 = ${inr(25 * n)}.`, `Inhe ek ke upar ek rakho: chaudai ${q}, oonchai 100. ${q} × 100 = ${inr(25 * n)}.`,
          fig([...parts((i) => [66, 20 + i * 20]), mark("top", 81, 11, q, 10), mark("left", 52, 60, 100, 10)])],
        [`If something is left over, each one is another 25: ${n + 1} × 25 = ${inr(25 * n)} + 25 = ${inr(25 * n + 25)}.`, `Kuch bach jaaye to har ek ka 25 aur jodo: ${n + 1} × 25 = ${inr(25 * n)} + 25 = ${inr(25 * n + 25)}.`,
          fig([...parts((i) => [54, 20 + i * 20]), cloth("one", 88, 80, 18, 20, "brick", 25, 9), mark("top", 69, 11, q, 10), mark("left", 40, 60, 100, 10)])],
      ];
    },
  },
  {
    id: "x125", name: "Times 125", rule: "An eighth of it, and that many thousands.",
    gen: (r, hard) => ({ n: 8 * (hard ? R(r, 7, 24) : R(r, 2, 9)) }),
    ask: ({ n }) => ({ q: `${n} × 125`, a: 125 * n, slips: [125 * n + 1000, 125 * n - 1000, 100 * n + 125, 125 * n + 500, 250 * n] }),
    ways: ({ n }) => [`${n} ÷ 8 = ${n / 8}`, `${n / 8} × 1,000 = ${inr(125 * n)}`],
    steps: ({ n }) => {
      const at = (w, h, a, b, tone = "blue") => fig([cloth("p", 86 - w / 2, 20, w, h, tone), mark("top", 86, 12, a, 10), mark("left", 86 - w / 2 - 14, 20 + h / 2, inr(b), 9)]);
      return [
        [`Halve one side and double the other: the piece stays just as large. ${n} × 125 = ${n / 2} × 250.`, `Ek taraf aadhi, doosri double: kapda utna hi rehta hai. ${n} × 125 = ${n / 2} × 250.`, at(108, 10, n, 125)],
        [`Once more: ${n / 2} × 250 = ${n / 4} × 500.`, `Ek baar phir: ${n / 2} × 250 = ${n / 4} × 500.`, at(54, 20, n / 2, 250)],
        [`And once more: ${n / 4} × 500 = ${n / 8} × 1,000 = ${inr(125 * n)}.`, `Aur ek baar: ${n / 4} × 500 = ${n / 8} × 1,000 = ${inr(125 * n)}.`, at(27, 40, n / 4, 500)],
        [`Three halvings are an eighth, because 8 × 125 = 1,000.`, `Teen baar aadha matlab aathvaan hissa, kyunki 8 × 125 = 1,000.`, fig([...at(14, 80, n / 8, 1000, "brick").items, mark("res", 128, 60, inr(125 * n), 12)])],
      ];
    },
  },
  {
    id: "x9", name: "Times 9, 19, 29", rule: "Ten, twenty or thirty times, less the number itself.",
    gen: (r, hard) => ({ n: hard ? R(r, 12, 48) : R(r, 23, 89), b: hard ? pick(r, [19, 29, 39]) : 9 }),
    ask: ({ n, b }) => ({ q: `${n} × ${b}`, a: n * b, slips: [n * (b + 1) - b, n * b + 10, n * (b + 1) + n, n * b - 10] }),
    ways: ({ n, b }) => [`${n} × ${b + 1} = ${inr(n * (b + 1))}`, `${inr(n * (b + 1))} − ${n} = ${inr(n * b)}`],
    steps: ({ n }) => {
      const rows = (last) => [...Array.from({ length: 9 }, (_, i) => cloth(`r${i}`, 40, 18 + i * 8, 90, 8, i % 2 ? "blue2" : "blue")), cloth("r9", 40, 90, 90, 8, last)];
      const m = (n % 30) + 12;
      return [
        [`Lay ten rows of ${n} instead of nine. That is easy: ${10 * n}.`, `${n} ki nau ki jagah das line lagao. Yeh aasaan hai: ${10 * n}.`, fig([...rows("brick"), mark("top", 85, 10, n, 9), mark("left", 26, 58, 10, 10), mark("in", 85, 54, 10 * n, 18, "light")])],
        [`One row was too many. Take it away: ${10 * n} − ${n} = ${9 * n}.`, `Ek line zyada thi. Use hatao: ${10 * n} − ${n} = ${9 * n}.`, fig([...rows("gone"), mark("top", 85, 10, n, 9), mark("left", 26, 54, 9, 10), mark("in", 85, 54, 9 * n, 18, "light")])],
        [`The same with 19, 29 or 39: ${m} × 19 = ${m} × 20 − ${m} = ${20 * m} − ${m} = ${19 * m}.`, `19, 29 ya 39 ke saath bhi yahi: ${m} × 19 = ${m} × 20 − ${m} = ${20 * m} − ${m} = ${19 * m}.`,
          fig([cloth("r0", 40, 20, 90, 60, "blue", 19 * m, 18), cloth("r9", 40, 80, 90, 10, "gone"), mark("top", 85, 11, m, 9), mark("left", 26, 50, 19, 10)])],
      ];
    },
  },
  {
    id: "x99", name: "Times 99", rule: "One less, then what is missing to 100.",
    gen: (r, hard) => ({ n: until(() => R(r, 12, 97), (x) => x % 10), b: hard && r() < 0.5 ? 98 : 99 }),
    ask: ({ n, b }) => ({ q: `${n} × ${b}`, a: n * b, slips: [n * 100 - (100 - b), n * b + 100, n * b - 10, n * b + 10] }),
    ways: ({ n, b }) => { const k = 100 - b; return [`${inr(100 * n)} − ${k * n} = ${inr(n * b)}`, ...(k === 1 ? [`In two halves: ${n} − 1 = ${n - 1}, and 100 − ${n} = ${100 - n}.`] : [])]; },
    steps: ({ n }) => [
      [`99 is one short of 100. So take ${inr(100 * n)}, and give ${n} back: ${inr(100 * n)} − ${n}.`, `99, 100 se ek kam hai. To ${inr(100 * n)} lo aur ${n} wapas karo: ${inr(100 * n)} − ${n}.`,
        fig([cloth("big", 50, 18, 60, 68, "blue", inr(100 * n), 14), cloth("row", 50, 86, 60, 9, "gone"), mark("top", 80, 10, n, 9), mark("left", 36, 52, 99, 10), mark("less", 124, 90.5, `− ${n}`, 9, "hot")])],
      [`Open one of the ${n} hundreds. ${n} − 1 = ${n - 1} stay whole, and the open one keeps 100 − ${n} = ${100 - n}.`, `${n} sau mein se ek ko kholo. ${n} − 1 = ${n - 1} poore rehte hain, aur khule hue mein 100 − ${n} = ${100 - n} bachta hai.`, halves(n - 1, two(100 - n), [`${n} − 1`, `100 − ${n}`])],
      [`Write the two side by side, and it is done: ${n} × 99 = ${inr(99 * n)}.`, `Dono ko saath likh do, bas: ${n} × 99 = ${inr(99 * n)}.`, fig([mark("res", 80, 54, inr(99 * n), 38)])],
    ],
  },
  {
    id: "halve", name: "Halve one, double the other", rule: "Half of the even one, double the one that ends in 5.",
    gen: (r, hard) => ({ a: hard ? 2 * R(r, 13, 32) : 2 * R(r, 6, 9), b: pick(r, hard ? [15, 35, 45, 55] : [15, 35, 45]) }),
    ask: ({ a, b }) => ({ q: `${a} × ${b}`, a: a * b, slips: [(a / 2) * b, a * b + 2 * b, a * b - a, a * b + 10, a * b - 100] }),
    ways: ({ a, b }) => [`${a} × ${b} = ${a / 2} × ${2 * b}`, `${a / 2} × ${2 * b} = ${inr(a * b)}`],
    steps: ({ a, b }) => {
      const h = a / 2;
      return [
        [`${a} × ${b} is awkward. Cut the ${a} in half: two pieces of ${h} × ${b}.`, `${a} × ${b} seedha mushkil hai. ${a} ko beech se kaato: ${h} × ${b} ke do tukde.`, fig([cloth("p", 36, 34, 46, 40, "blue", h, 12), cloth("q", 82, 34, 46, 40, "brick", h, 12), mark("top", 82, 24, a, 10), mark("left", 23, 54, b, 10)])],
        [`Put one below the other. Now it is ${h} wide and ${2 * b} high.`, `Ek ko doosre ke neeche rakho. Ab chaudai ${h} hai aur oonchai ${2 * b}.`, fig([cloth("p", 58, 20, 46, 40, "blue"), cloth("q", 58, 60, 46, 40, "brick"), mark("top", 81, 11, h, 10), mark("left", 43, 60, 2 * b, 10)])],
        [`Nothing was lost, and this one you know: ${h} × ${2 * b} = ${inr(a * b)}.`, `Kuch kam nahi hua, aur yeh to aata hai: ${h} × ${2 * b} = ${inr(a * b)}.`, fig([cloth("p", 58, 20, 46, 40, "blue"), cloth("q", 58, 60, 46, 40, "blue"), mark("top", 81, 11, h, 10), mark("left", 43, 60, 2 * b, 10), mark("in", 81, 60, inr(a * b), 14, "light")])],
      ];
    },
  },
  {
    id: "sq5", name: "Squares ending in 5", rule: "The tens times one more, and 25 behind it.",
    gen: (r, hard) => ({ t: hard ? R(r, 7, 12) : R(r, 2, 8) }),
    ask: ({ t }) => { const n = 10 * t + 5; return { q: `${n}²`, a: n * n, slips: [t * t * 100 + 25, n * n + 100, n * n - 100, (t + 1) ** 2 * 100 + 25], step: 200 }; },
    ways: ({ t }) => [`${t} × ${t + 1} = ${t * (t + 1)}, and 25 behind it`, `${10 * t} × ${10 * t + 10} + 25 = ${inr((10 * t + 5) ** 2)}`],
    steps: ({ t }) => {
      const n = 10 * t + 5, m = 10 * t;
      return [
        [`A square of ${n} by ${n}. Cut a strip of 5 off the bottom, ${m} long.`, `${n} × ${n} ka chaukor kapda. Neeche se 5 chaudi patti kaato, ${m} lambi.`, squareFig(n, 5, false, { corner: 25 })],
        [`Sew it on at the side. Now it is ${m} × ${m + 10}, and a corner of 5 × 5 is left.`, `Use side mein sil do. Ab kapda ${m} × ${m + 10} hai, aur 5 × 5 ka kona bachta hai.`, squareFig(n, 5, true, { corner: 25 })],
        [`${m} × ${m + 10} = ${inr(m * (m + 10))}, and 25 more: ${inr(n * n)}. So ${t} × ${t + 1} = ${t * (t + 1)}, and 25 behind it.`, `${m} × ${m + 10} = ${inr(m * (m + 10))}, aur 25: ${inr(n * n)}. Yaani ${t} × ${t + 1} = ${t * (t + 1)}, aur peeche 25.`, halves(t * (t + 1), 25, [`${t} × ${t + 1}`, "5 × 5"])],
      ];
    },
  },
  {
    id: "sqany", name: "Any square, by a round neighbour", rule: "Down and up by the same, multiply, and add the square of the step.",
    gen: (r, hard) => { const t = hard ? R(r, 4, 9) : R(r, 2, 6), k = hard ? R(r, 2, 4) : R(r, 1, 3); return { n: hard && r() < 0.6 ? 10 * t - k : 10 * t + k, k }; },
    ask: ({ n, k }) => ({ q: `${n}²`, a: n * n, slips: [(n - k) * (n + k), (n - k) * (n + k) - k * k, n * n + 100, n * n - 100, n * n + 10] }),
    ways: ({ n, k }) => [`${n - k} × ${n + k} = ${inr((n - k) * (n + k))}`, `${inr((n - k) * (n + k))} + ${k}² = ${inr(n * n)}`],
    steps: ({ n, k }) => {
      const m = n - k;
      return [
        [`${n} is ${k} away from ${n % 10 < 5 ? m : n + k}. Cut a strip ${k} wide off the bottom of the square.`, `${n}, ${n % 10 < 5 ? m : n + k} se ${k} door hai. Chaukor ke neeche se ${k} chaudi patti kaato.`, squareFig(n, k, false, { corner: k * k })],
        [`At the side it makes a piece of ${m} × ${n + k}. Only the corner is left, ${k} × ${k} = ${k * k}.`, `Side mein lagao to ${m} × ${n + k} ban jaata hai. Sirf kona bachta hai, ${k} × ${k} = ${k * k}.`, squareFig(n, k, true, { corner: k * k })],
        [`${m} × ${n + k} = ${inr(m * (n + k))}, and ${k * k} more: ${inr(n * n)}.`, `${m} × ${n + k} = ${inr(m * (n + k))}, aur ${k * k} jodo: ${inr(n * n)}.`, squareFig(n, k, true, { inside: inr(m * (n + k)), corner: k * k })],
      ];
    },
  },
  {
    id: "sq50", name: "Squares near 50", rule: "25 plus or minus the step, then the step squared in two digits.",
    gen: (r, hard) => ({ k: (hard ? R(r, 4, 9) : R(r, 2, 4)) * (r() < 0.5 ? -1 : 1) }),
    ask: ({ k }) => { const n = 50 + k; return { q: `${n}²`, a: n * n, slips: [2500 + k * k, (25 - k) * 100 + k * k, n * n + 100, n * n - 100] }; },
    ways: ({ k }) => { const a = Math.abs(k), s = k < 0 ? "−" : "+"; return [`25 ${s} ${a} = ${25 + k}, and ${a}² = ${a * a}`, `${25 + k} × 100 + ${a * a} = ${inr((50 + k) ** 2)}`]; },
    steps: ({ k }) => {
      const n = 50 + k, a = Math.abs(k), m = n - a, top = n + a, far = m === 50 ? top : m, s = k < 0 ? "−" : "+";
      return [
        [`${n} is ${a} away from 50. Cut a strip ${a} wide off the bottom of the square.`, `${n}, 50 se ${a} door hai. Chaukor ke neeche se ${a} chaudi patti kaato.`, squareFig(n, a, false, { corner: a * a })],
        [`At the side it makes ${m} × ${top}. One side is 50, so that is ${far / 2} hundreds: ${m} × ${top} = ${far / 2} × 100.`, `Side mein lagao to ${m} × ${top}. Ek taraf 50 hai, yaani ${far / 2} sau: ${m} × ${top} = ${far / 2} × 100.`, squareFig(n, a, true, { inside: inr(m * top), corner: a * a })],
        [`Those hundreds are always 25 and the step: 25 ${s} ${a} = ${25 + k}. Behind them the corner, ${a}² = ${a * a}.`, `Yeh sau hamesha 25 aur doori se bante hain: 25 ${s} ${a} = ${25 + k}. Peeche kona, ${a}² = ${a * a}.`, halves(25 + k, two(a * a), [`25 ${s} ${a}`, `${a} × ${a}`])],
      ];
    },
  },
  {
    id: "sq100", name: "Squares near 100", rule: "Twice the step off 100, then the step squared in two digits.",
    gen: (r, hard) => ({ k: hard ? (r() < 0.5 ? R(r, 2, 9) : -R(r, 5, 9)) : -R(r, 2, 6) }),
    ask: ({ k }) => { const n = 100 + k; return { q: `${n}²`, a: n * n, slips: [(100 + k) * 100 + k * k, n * n + 100, n * n - 100, 10000 + k * k] }; },
    ways: ({ k }) => { const a = Math.abs(k), s = k < 0 ? "−" : "+"; return [`100 ${s} 2 × ${a} = ${100 + 2 * k}, and ${a}² = ${a * a}`, `${100 + 2 * k} × 100 + ${a * a} = ${inr((100 + k) ** 2)}`]; },
    steps: ({ k }) => {
      const a = Math.abs(k), n = 100 - a, m = n - a;
      return [
        [`${n} is ${a} short of 100. Cut a strip ${a} wide off the bottom of the square.`, `${n}, 100 se ${a} kam hai. Chaukor ke neeche se ${a} chaudi patti kaato.`, squareFig(n, a, false, { corner: a * a })],
        [`At the side it makes the piece 100 long: ${m} × 100 = ${inr(m * 100)}.`, `Side mein lagao to lambai poori 100 ho jaati hai: ${m} × 100 = ${inr(m * 100)}.`, squareFig(n, a, true, { inside: inr(m * 100), corner: a * a })],
        [`So 100 less twice ${a} in front, 100 − ${2 * a} = ${m}, and the corner behind, ${a}² = ${a * a}.`, `Yaani aage 100 mein se ${a} ka double kam, 100 − ${2 * a} = ${m}, aur peeche kona, ${a}² = ${a * a}.`, halves(m, two(a * a), [`100 − ${2 * a}`, `${a} × ${a}`])],
      ];
    },
  },
  {
    id: "near100", name: "Two numbers near 100", rule: "One less what the other lacks, then the two gaps multiplied.",
    gen: (r, hard) => { const s = hard && r() < 0.5 ? 1 : -1, [p, q] = until(() => [R(r, 2, hard ? 9 : 7), R(r, 2, hard ? 9 : 7)], ([a, b]) => a !== b); return { p, q, s }; },
    ask: ({ p, q, s }) => { const [a, b] = [100 + s * p, 100 + s * q]; return { q: `${a} × ${b}`, a: a * b, slips: [(100 + s * (p + q)) * 100 + p + q, a * b + 100, a * b - 100, 10000 - p * q, (100 + s * (p + q)) * 100 + 10 * p + q] }; },
    ways: ({ p, q, s }) => { const a = 100 + s * p, o = s < 0 ? "−" : "+"; return [`${a} ${o} ${q} = ${a + s * q}, and ${p} × ${q} = ${p * q}`, `${a + s * q} × 100 + ${p * q} = ${inr(a * (100 + s * q))}`]; },
    steps: ({ p, q }) => {
      const a = 100 - p, b = 100 - q, m = a - q, x = 40, y = 18;
      const pieces = (moved) => [cloth("main", x, y, 62, 56, "blue", moved ? inr(m * 100) : "", 12),
        moved ? cloth("strip", x, y + 56, 62, 14, "brick") : cloth("strip", x + 62, y, 16, 42, "brick"),
        moved ? cloth("rest", x + 62, y + 56, 20, 14, "white", p * q, 8) : cloth("rest", x + 62, y + 42, 16, 14, "white")];
      return [
        [`${a} is ${p} short of 100, and ${b} is ${q} short. Cut a strip ${q} wide off the ${a}.`, `${a}, 100 se ${p} kam hai, aur ${b}, ${q} kam. ${a} mein se ${q} chaudi patti kaato.`, fig([...pieces(false), mark("top", x + 39, y - 8, a, 9), mark("left", x - 12, y + 28, b, 9)])],
        [`Laid below, it fills the ${b} up to 100. What sticks out is ${p} × ${q} = ${p * q}.`, `Neeche rakho to ${b} poora 100 ho jaata hai. Jo bahar nikla, woh ${p} × ${q} = ${p * q}.`, fig([...pieces(true), mark("top", x + 31, y - 8, m, 9), mark("left", x - 14, y + 35, 100, 9)])],
        [`In front ${a} − ${q} = ${m}, behind it ${p} × ${q} = ${p * q}: together ${inr(a * b)}.`, `Aage ${a} − ${q} = ${m}, peeche ${p} × ${q} = ${p * q}: milake ${inr(a * b)}.`, halves(m, two(p * q), [`${a} − ${q}`, `${p} × ${q}`])],
        [`Above 100, add instead: ${100 + p} × ${100 + q} = ${100 + p + q} × 100 + ${p * q} = ${inr((100 + p) * (100 + q))}.`, `100 se upar ho to jodo: ${100 + p} × ${100 + q} = ${100 + p + q} × 100 + ${p * q} = ${inr((100 + p) * (100 + q))}.`, halves(100 + p + q, two(p * q), [`${100 + p} + ${q}`, `${p} × ${q}`])],
      ];
    },
  },
  {
    id: "diffsq", name: "Same distance from a round number", rule: "The middle squared, less the step squared.",
    gen: (r, hard) => ({ m: hard ? 10 * R(r, 3, 11) - (r() < 0.4 ? 5 : 0) : 10 * R(r, 3, 9), k: hard ? R(r, 2, 6) : R(r, 1, 3) }),
    ask: ({ m, k }) => ({ q: `${m + k} × ${m - k}`, a: m * m - k * k, slips: [m * m + k * k, m * m, m * m - k, m * m - 10 * k * k, m * m - 2 * k * k] }),
    ways: ({ m, k }) => [`${m} is in the middle, ${k} from each`, `${m}² − ${k}² = ${inr(m * m)} − ${k * k} = ${inr(m * m - k * k)}`],
    steps: ({ m, k }) => {
      const x = 44, y = 18;
      const pieces = (moved, t) => [cloth("main", x, y, 66, 52, "blue", t, 12), moved ? cloth("strip", x, y + 52, 52, 14, "brick") : cloth("strip", x + 66, y, 14, 52, "brick"), ...(moved ? [cloth("hole", x + 52, y + 52, 14, 14, "gone", k * k, 7)] : [])];
      return [
        [`${m} lies in the middle of ${m - k} and ${m + k}. Cut the strip of ${k} that is wider than ${m}.`, `${m}, ${m - k} aur ${m + k} ke beech mein hai. ${m} se zyada jo ${k} chaudi patti hai, use kaato.`, fig([...pieces(false, ""), mark("top", x + 40, y - 8, m + k, 9), mark("left", x - 12, y + 26, m - k, 9)])],
        [`Laid below, it almost makes a square of ${m}. Only a corner of ${k} × ${k} = ${k * k} is missing.`, `Neeche rakho to lagbhag ${m} ka chaukor ban jaata hai. Sirf ${k} × ${k} = ${k * k} ka kona kam hai.`, fig([...pieces(true, ""), mark("top", x + 33, y - 8, m, 9), mark("left", x - 12, y + 33, m, 9)])],
        [`So ${m}² − ${k}² = ${inr(m * m)} − ${k * k} = ${inr(m * m - k * k)}.`, `Isliye ${m}² − ${k}² = ${inr(m * m)} − ${k * k} = ${inr(m * m - k * k)}.`, fig([...pieces(true, inr(m * m - k * k)), mark("top", x + 33, y - 8, m, 9), mark("left", x - 12, y + 33, m, 9)])],
      ];
    },
  },
];
