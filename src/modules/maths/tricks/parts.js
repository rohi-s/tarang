// Shortcuts for adding and taking away, and for percentages and fractions. See ../tricks.js.
import { between as R, until, pick, inr, show, fr, times, over, gcd } from "../num.js";
import { cloth, mark, fig, thread } from "../figure.js";

const pct = (n, d = 1) => `${show(fr(n, d))}%`;
/** k of d parts of d × m, worked out. */
const share = (d, k, m) => (k === 1 ? `${d * m} ÷ ${d} = ${m}` : `${d * m} ÷ ${d} × ${k} = ${m} × ${k} = ${k * m}`);
const parts = (n) => [n - (n % 100), (n % 100) - (n % 10), n % 10];

/** The whole as a row of equal pieces: `n` of them over 144 units, standing in `groups`, the first `lit` in brick. */
function strip(n, groups, { lit = 0, labels = [], y = 34, h = 32, size = 8 } = {}) {
  const gap = 3, per = n / groups, w = (144 - gap * (groups - 1)) / n;
  return [
    ...Array.from({ length: n }, (_, i) => cloth(`e${i}`, 8 + i * w + gap * Math.floor(i / per), y, w, h, i < lit ? "brick" : "blue")),
    ...labels.map((t, i) => { const g = (144 - gap * (groups - 1)) / groups; return mark(`l${i}`, 8 + (i + 0.5) * g + i * gap, y + h + 11, t, size); }),
  ];
}

export const ADDING = [
  {
    id: "addleft", name: "Adding from the left", rule: "Hundreds first, then tens, then ones.",
    gen: (r, hard) => { const [a, b] = until(() => [R(r, 135, hard ? 789 : 480), R(r, 123, hard ? 689 : 389)], ([x, y]) => y % 10 && y % 100 > 10 && (!hard || (x % 10) + (y % 10) > 9)); return { a, b }; },
    ask: ({ a, b }) => ({ q: `${a} + ${b}`, a: a + b, slips: [a + b - 10, a + b - 100, a + b + 10, a + b + 100] }),
    ways: ({ a, b }) => { const [h, t, u] = parts(b); return [`${a} + ${h} = ${inr(a + h)}`, `${inr(a + h)} + ${t} = ${inr(a + h + t)}`, `${inr(a + h + t)} + ${u} = ${inr(a + b)}`]; },
    steps: ({ a, b }) => {
      const [h, t, u] = parts(b), x = [18, 74, 112, 143], v = [a, a + h, a + h + t, a + b], hop = [h, t, u].map((n) => `+ ${n}`);
      const at = (n) => fig([mark("now", 80, 22, inr(v[n]), 26)], { thread: thread(78, x.slice(0, n + 1).map((p, i) => [p, inr(v[i])]), hop.slice(0, n).map((s, i) => [i, i + 1, s])) });
      return [
        [`The largest part first: ${a} + ${h} = ${inr(a + h)}. You know at once how big it gets.`, `Sabse bada hissa pehle: ${a} + ${h} = ${inr(a + h)}. Turant pata chal jaata hai ki kitna bada hoga.`, at(1)],
        [`Then the tens: ${inr(a + h)} + ${t} = ${inr(a + h + t)}.`, `Phir dahaai: ${inr(a + h)} + ${t} = ${inr(a + h + t)}.`, at(2)],
        [`And the ones: ${inr(a + h + t)} + ${u} = ${inr(a + b)}. There is only ever one number to keep in mind.`, `Aur ikaai: ${inr(a + h + t)} + ${u} = ${inr(a + b)}. Dimaag mein har waqt sirf ek hi number rakhna hai.`, at(3)],
      ];
    },
  },
  {
    id: "countup", name: "Taking away by counting up", rule: "Walk from the smaller to the larger and add the steps.",
    gen: (r, hard) => { const lo = until(() => R(r, 124, hard ? 688 : 388), (x) => x % 100 > 12 && x % 10), top = 100 * Math.ceil(lo / 100); return { lo, hi: top + 100 * R(r, 1, hard ? 6 : 3) + (hard ? R(r, 11, 68) : R(r, 2, 9)) }; },
    ask: ({ lo, hi }) => ({ q: `${inr(hi)} − ${lo}`, a: hi - lo, slips: [hi - lo + 100, hi - lo - 10, hi - lo + 10, hi - lo - 100] }),
    ways: ({ lo, hi }) => { const t = 100 * Math.ceil(lo / 100), h = hi - (hi % 100); return [`${lo} + ${t - lo} = ${t}, ${t} + ${h - t} = ${inr(h)}, ${inr(h)} + ${hi - h} = ${inr(hi)}`, `${t - lo} + ${h - t} + ${hi - h} = ${hi - lo}`]; },
    steps: ({ lo, hi }) => {
      const t = 100 * Math.ceil(lo / 100), h = hi - (hi % 100), stops = [[20, lo], [54, t], [112, inr(h)], [141, inr(hi)]];
      const at = (n, sum) => fig(sum ? [mark("now", 80, 22, hi - lo, 26, "hot")] : [mark("now", 80, 22, `${inr(hi)} − ${lo}`, 18)], { thread: thread(78, n ? stops : [stops[0], stops[3]], n ? [[0, 1, t - lo], [1, 2, h - t], [2, 3, hi - h]].slice(0, n) : [[0, 1, "?"]]) });
      return [
        [`${hi} − ${lo} is the distance between the two. Nobody has to borrow anything.`, `${hi} − ${lo} matlab dono ke beech ki doori. Udhaar lene ki zaroorat hi nahi.`, at(0)],
        [`Walk up to the next hundred: ${lo} + ${t - lo} = ${t}. Then on to ${h}, that is ${h - t}.`, `Agle sau tak chalo: ${lo} + ${t - lo} = ${t}. Phir ${h} tak, yaani ${h - t}.`, at(2)],
        [`The last step is ${hi - h}. Together ${t - lo} + ${h - t} + ${hi - h} = ${hi - lo}.`, `Aakhri kadam ${hi - h}. Kul milake ${t - lo} + ${h - t} + ${hi - h} = ${hi - lo}.`, at(3, true)],
      ];
    },
  },
  {
    id: "nines", name: "Change from 1,000", rule: "Each digit up to 9, the last one up to 10.",
    gen: (r, hard) => { const n = until(() => (hard ? R(r, 1234, 8765) : R(r, 123, 876)), (x) => x % 10 && Math.floor(x / 10) % 10); return { n, of: hard ? 10000 : 1000 }; },
    ask: ({ n, of }) => ({ q: `${inr(of)} − ${inr(n)}`, a: of - n, slips: [of - n + 10, of - n + 110, of - n + 100, of - n - 1, of - n - 10] }),
    ways: ({ n, of }) => { const d = String(n).split("").map(Number), l = d.length - 1; return [d.map((x, i) => `${i === l ? 10 : 9} − ${x} = ${(i === l ? 10 : 9) - x}`).join(", "), `${inr(n)} + ${inr(of - n)} = ${inr(of)}`]; },
    steps: ({ n }) => {
      const d = String(n).split("").map(Number), X = [48, 82, 118], top = [9, 9, 10];
      const f = (row, done) => fig([mark("w1", 14, 26, "₹", 10, "soft"), ...top.map((t, i) => mark(`t${i}`, X[i], 26, t, 24)), ...(row ? d.map((t, i) => mark(`d${i}`, X[i], 57, `−${t}`, 18, "soft")) : []), ...(done ? d.map((t, i) => mark(`r${i}`, X[i], 88, top[i] - t, 24, "hot")) : [])]);
      return [
        [`₹1,000 is 9 hundreds, 9 tens and 10 ones: 900 + 90 + 10 = 1,000.`, `₹1,000 matlab 9 sau, 9 dahaai aur 10 ikaai: 900 + 90 + 10 = 1,000.`, f(false)],
        [`Now ${n} can be taken away place by place. Nothing is ever borrowed.`, `Ab ${n} ko ek ek digit karke ghatao. Kahin udhaar nahi lena padta.`, f(true)],
        [`${d.map((x, i) => `${top[i]} − ${x} = ${top[i] - x}`).join(", ")}. The change is ₹${1000 - n}.`, `${d.map((x, i) => `${top[i]} − ${x} = ${top[i] - x}`).join(", ")}. Chhutta ₹${1000 - n}.`, f(true, true)],
      ];
    },
  },
];

// up by b/a of itself: what brings it back is b/(a + b)
const BACK = [[4, 1], [3, 1], [9, 1], [1, 1], [3, 2]];
const TWICE = [[20, 10], [10, 10], [30, 10], [20, 20], [10, 50], [20, 30], [40, 20], [50, 10], [30, 30]];
const MIXED = [[20, -10], [30, -10], [40, -10], [50, -10], [50, -20], [40, -20], [30, -20], [60, -20], [20, 10]];

export const PERCENT = [
  {
    id: "swap", name: "Turn the percentage round", rule: "a% of b is the same as b% of a.",
    gen: (r, hard) => { const n = pick(r, hard ? [75, 50, 25] : [25, 50]); return { n, p: until(() => 4 * R(r, 2, hard ? 22 : 12), (x) => x !== n && x !== 20 && x !== 40) }; },
    ask: ({ n, p }) => ({ q: `${p}% of ${n}`, a: (p * n) / 100, slips: [n === 50 ? p / 4 : p / 2, (p * n) / 100 + 2, (p * n) / 100 - 2, (p * n) / 100 + 4] }),
    ways: ({ n, p }) => [`${p}% of ${n} = ${n}% of ${p}`, n === 75 ? `3/4 of ${p} = ${(3 * p) / 4}` : `${p} ÷ ${100 / n} = ${(p * n) / 100}`],
    steps: ({ n, p }) => [
      [`${p}% of ${n} is ${p} × ${n} ÷ 100: a piece ${p} wide and ${n} high.`, `${p}% of ${n} matlab ${p} × ${n} ÷ 100: kapda ${p} chauda, ${n} ooncha.`, fig([cloth("p", 62, 22, 40, 74, "blue", `${p} × ${n}`, 7), mark("top", 82, 13, p, 10), mark("left", 48, 59, n, 10)])],
      [`Turn it, and it is still the same piece: ${n} × ${p} ÷ 100. That is ${n}% of ${p}.`, `Ghuma do, kapda wahi hai: ${n} × ${p} ÷ 100. Yaani ${n}% of ${p}.`, fig([cloth("p", 45, 34, 74, 40, "brick", `${n} × ${p}`, 11), mark("top", 82, 25, n, 10), mark("left", 31, 54, p, 10)])],
      [n === 75 ? `And 75% is easy, three quarters: 3/4 of ${p} = ${(3 * p) / 4}.` : `And ${n}% is easy: ${p} ÷ ${100 / n} = ${(p * n) / 100}.`, n === 75 ? `Aur 75% aasaan hai, teen chauthai: 3/4 of ${p} = ${(3 * p) / 4}.` : `Aur ${n}% aasaan hai: ${p} ÷ ${100 / n} = ${(p * n) / 100}.`, fig([mark("res", 80, 56, (p * n) / 100, 44)])],
    ],
  },
  {
    id: "eighths", name: "Eighths as percent", rule: "One eighth is 12_1/2%, so 37_1/2% is three of them.",
    gen: (r, hard) => ({ k: pick(r, hard ? [3, 5, 7] : [1, 3, 5]), m: R(r, hard ? 5 : 2, hard ? 15 : 9) }),
    ask: ({ k, m }) => ({ q: `${pct(100 * k, 8)} of ${8 * m}`, a: k * m, slips: [(k + 1) * m, (k - 1) * m, k * m + k, k * m + 2] }),
    ways: ({ k, m }) => [`${pct(100 * k, 8)} = ${k}/8`, share(8, k, m)],
    steps: ({ k, m }) => [
      ["Cut 100% in half, and in half again: 100 ÷ 4 = 25.", "100% ko aadha karo, phir aadha: 100 ÷ 4 = 25.", fig(strip(8, 4, { labels: ["25%", "25%", "25%", "25%"], size: 10 }))],
      ["Once more, and there are eight pieces: 100 ÷ 8 = 12_1/2.", "Ek baar aur, to aath tukde: 100 ÷ 8 = 12_1/2.", fig(strip(8, 8, { labels: Array(8).fill("12_1/2"), size: 6.5 }))],
      [`So ${k}/8 = ${k} × 12_1/2% = ${pct(100 * k, 8)}. Such a percentage is really a small fraction.`, `Yaani ${k}/8 = ${k} × 12_1/2% = ${pct(100 * k, 8)}. Aisa percent asal mein ek chhota sa fraction hai.`, fig([...strip(8, 8, { lit: k }), mark("sum", 80, 86, pct(100 * k, 8), 15, "hot")])],
      [`${pct(100 * k, 8)} of ${8 * m} is ${k} of eight parts of ${m}: ${k} × ${m} = ${k * m}.`, `${pct(100 * k, 8)} of ${8 * m}: ${m} ke aath hisson mein se ${k}, ${k} × ${m} = ${k * m}.`, fig([...strip(8, 8, { lit: k, labels: Array(8).fill(m), size: 9 }), mark("sum", 80, 17, 8 * m, 13)])],
    ],
  },
  {
    id: "sixths", name: "Thirds, sixths and twelfths", rule: "33_1/3%, half of it 16_2/3%, half again 8_1/3%.",
    gen: (r, hard) => { const [k, d] = pick(r, hard ? [[5, 6], [1, 12], [5, 12], [7, 12]] : [[1, 6], [1, 3], [2, 3], [5, 6]]); return { k, d, m: R(r, 2, hard ? 9 : 12) }; },
    ask: ({ k, d, m }) => ({ q: `${pct(100 * k, d)} of ${d * m}`, a: k * m, slips: [(k + 1) * m, k * m + 2, Math.round((k * d * m) / (d - 1)), 2 * k * m] }),
    ways: ({ k, d, m }) => [`${pct(100 * k, d)} = ${k}/${d}`, share(d, k, m)],
    steps: () => [
      ["A third of 100% is 33_1/3%, because 3 × 33_1/3 = 100.", "100% ka tihaai 33_1/3% hai, kyunki 3 × 33_1/3 = 100.", fig(strip(12, 3, { labels: Array(3).fill("33_1/3%"), size: 10 }))],
      ["Half of that is a sixth: 33_1/3 ÷ 2 = 16_2/3.", "Uska aadha chhatha hissa: 33_1/3 ÷ 2 = 16_2/3.", fig(strip(12, 6, { labels: Array(6).fill("16_2/3"), size: 8 }))],
      ["Half again is a twelfth: 16_2/3 ÷ 2 = 8_1/3.", "Phir aadha, baarahva hissa: 16_2/3 ÷ 2 = 8_1/3.", fig(strip(12, 12, { labels: Array(12).fill("8_1/3"), size: 4.9 }))],
      ["Near the top, count what is missing: 5/6 = 100% − 16_2/3% = 83_1/3%.", "Upar ke paas ho to jo kam hai use gino: 5/6 = 100% − 16_2/3% = 83_1/3%.", fig([...strip(12, 6, { lit: 10 }), mark("sum", 68, 86, "83_1/3%", 14, "hot"), mark("l5", 140, 86, "16_2/3", 7, "soft")])],
    ],
  },
  {
    id: "sevenths", name: "Sevenths as percent", rule: "Each seventh is 14 and two sevenths.",
    gen: (r, hard) => ({ k: R(r, 2, 6), m: hard ? R(r, 2, 12) : 0 }),
    ask: ({ k, m }) => (m ? { q: `${pct(100 * k, 7)} of ${7 * m}`, a: k * m, slips: [(k + 1) * m, (k - 1) * m, k * m + 2] } : { q: `${pct(100 * k, 7)} = ?/7`, a: k, slips: [k + 1, k - 1, k + 2] }),
    ways: ({ k, m }) => [`${k} × 14_2/7 = ${show(fr(100 * k, 7))}, so ${pct(100 * k, 7)} = ${k}/7`, ...(m ? [share(7, k, m)] : [])],
    steps: ({ k }) => {
      const ring = [1, 4, 2, 8, 5, 7], from = ring.indexOf(Math.floor((10 * k) / 7)), read = [...ring.slice(from), ...ring.slice(0, from)].join("");
      return [
        ["Share 100 by seven: 7 × 14 = 98, and 2 are left. So one seventh is 14_2/7%.", "100 ko saat mein baanto: 7 × 14 = 98, aur 2 bache. To ek hissa 14_2/7% hai.", fig([...strip(7, 7, { labels: Array(7).fill("14"), size: 10 }), mark("sum", 80, 17, "7 × 14 + 2", 12)])],
        [`${k} of them: ${k} × 14 = ${14 * k}, and ${k} × 2/7 = ${show(fr(2 * k, 7))}. That makes ${pct(100 * k, 7)}.`, `Aise ${k}: ${k} × 14 = ${14 * k}, aur ${k} × 2/7 = ${show(fr(2 * k, 7))}. Kul ${pct(100 * k, 7)}.`, fig([...strip(7, 7, { lit: k }), mark("sum", 80, 87, pct(100 * k, 7), 15, "hot")])],
        [`As decimals all sevenths go round one ring of six digits. ${k}/7 comes in at the ${ring[from]}: 0.${read}, again and again.`, `Decimal mein saare saatvein hisse chhe digits ke ek hi chakkar mein ghoomte hain. ${k}/7, ${ring[from]} se shuru hota hai: 0.${read}, baar baar.`,
          fig(ring.map((d, i) => { const a = (i / 6) * 2 * Math.PI - Math.PI / 2; return mark(`r${i}`, 80 + 50 * Math.cos(a), 52 + 36 * Math.sin(a), d, i === from ? 25 : 16, i === from ? "hot" : "ink"); }))],
      ];
    },
  },
  {
    id: "ninths", name: "Ninths and elevenths", rule: "A ninth is 11 and a ninth, an eleventh is 9 and an eleventh.",
    gen: (r, hard) => { const d = hard ? 11 : 9; return { d, k: until(() => R(r, 1, d - 1), (x) => gcd(x, d) === 1), m: R(r, 2, 9) }; },
    ask: ({ d, k, m }) => ({ q: `${pct(100 * k, d)} of ${d * m}`, a: k * m, slips: [(k + 1) * m, (k - 1) * m, k * m + 1, k * m + 3] }),
    ways: ({ d, k, m }) => [`${pct(100 * k, d)} = ${k}/${d}`, share(d, k, m)],
    steps: ({ k }) => {
      const grid = Array.from({ length: 9 }, (_, i) => cloth(`g${i}`, 34 + i * 11, 20, 11, 70, i % 2 ? "blue2" : "blue")), j = k > 8 ? 4 : k;
      return [
        ["Nine columns of eleven: 9 × 11 = 99. Only 1 is missing to 100.", "Gyarah gyarah ki nau line: 9 × 11 = 99. 100 se sirf 1 kam.", fig([...grid, mark("top", 83, 11, 9, 10), mark("left", 22, 55, 11, 10), mark("in", 83, 55, 99, 26, "light"), mark("one", 148, 55, "+ 1", 10, "hot")])],
        ["So a ninth of 100 is 11 and a little: 100 ÷ 9 = 11_1/9. An eleventh is 9 and a little: 100 ÷ 11 = 9_1/11.", "To 100 ka nauvaan hissa 11 aur zara sa: 100 ÷ 9 = 11_1/9. Gyarahvaan hissa 9 aur zara sa: 100 ÷ 11 = 9_1/11.", fig([cloth("n", 10, 28, 68, 42, "blue", "11_1/9%", 14), cloth("e", 82, 28, 68, 42, "brick", "9_1/11%", 14), mark("nn", 44, 82, "1/9", 12), mark("ee", 116, 82, "1/11", 12)])],
        [`The two always change places: ${j}/9 = ${j} × 11_1/9% = ${pct(100 * j, 9)}, and ${j}/11 = ${j} × 9_1/11% = ${pct(100 * j, 11)}.`, `Dono hamesha jagah badalte hain: ${j}/9 = ${j} × 11_1/9% = ${pct(100 * j, 9)}, aur ${j}/11 = ${j} × 9_1/11% = ${pct(100 * j, 11)}.`, fig([cloth("n", 10, 28, 68, 42, "blue", pct(100 * j, 9), 14), cloth("e", 82, 28, 68, 42, "brick", pct(100 * j, 11), 14), mark("nn", 44, 82, `${j}/9`, 12), mark("ee", 116, 82, `${j}/11`, 12)])],
      ];
    },
  },
  {
    id: "updown", name: "Up and down by the same percent", rule: "It always ends lower, by the percent squared over 100.",
    gen: (r, hard) => { const p = pick(r, hard ? [10, 20, 30, 40, 50] : [10, 20, 30, 40]); return { p, n: hard ? pick(r, [200, 300, 400, 500, 800]) : 0 }; },
    ask: ({ p, n }) => (n
      ? { text: `A price of ₹${n} goes up by ${p}% and then down by ${p}%. What is it now?`, unit: "₹", a: n - (n * p * p) / 10000, slips: [n, n + (n * p * p) / 10000, n - (n * p) / 100, n - (n * p * p) / 10000 + 10] }
      : { text: `Up by ${p}%, then down by ${p}%. By how many percent is it lower at the end?`, unit: "%", a: (p * p) / 100, slips: [0, p / 10, (p * p) / 100 + 2, p, (p * p) / 100 + 1] }),
    ways: ({ p, n }) => [`${p} × ${p} ÷ 100 = ${(p * p) / 100}, so ${(p * p) / 100}% lower`, ...(n ? [`${n} − ${(p * p) / 100}% of ${n} = ${n} − ${(n * p * p) / 10000} = ${n - (n * p * p) / 10000}`] : [])],
    steps: ({ p }) => {
      const loss = (p * p) / 100, w = 1.02, full = 100 * w, add = p * w, cut = ((100 + p) * p) / 100 * w, x = 9;
      const bar = (a, b, gone) => [cloth("a", x, 32, a, 32, "blue", b ? 100 : "", 12), ...(b ? [cloth("b", x + full, 32, b, 32, "brick", p > 15 ? p : "", 9)] : []), ...(gone ? [cloth("g", x + full + add - gone, 32, gone, 32, "gone", p > 10 ? show(fr((100 + p) * p, 100)) : "", 9)] : [])];
      return [
        [`Start with 100. Up by ${p}% makes ${100 + p}.`, `100 se shuru karo. ${p}% badha to ${100 + p}.`, fig([...bar(full, add), mark("sum", 80, 84, 100 + p, 16)])],
        [`Now ${p}% go off, but of ${100 + p}, not of 100: ${p}% of ${100 + p} = ${(p * (100 + p)) / 100}.`, `Ab ${p}% ghatega, magar ${100 + p} ka, 100 ka nahi: ${p}% of ${100 + p} = ${(p * (100 + p)) / 100}.`, fig([...bar(full + add - cut, 0, cut), mark("sum", 80, 84, `${100 + p} − ${(p * (100 + p)) / 100}`, 14)])],
        [`${100 + p} − ${(p * (100 + p)) / 100} = ${100 - loss}. That is ${loss}% less, just ${p} × ${p} ÷ 100 = ${loss}.`, `${100 + p} − ${(p * (100 + p)) / 100} = ${100 - loss}. Yaani ${loss}% kam, seedha ${p} × ${p} ÷ 100 = ${loss}.`, fig([...bar(full + add - cut, 0, cut), mark("sum", 80, 84, 100 - loss, 18, "hot")])],
      ];
    },
  },
  {
    id: "two", name: "Two changes in a row", rule: "Add the two, and add their product over 100.",
    gen: (r, hard) => { const [a, b] = pick(r, hard ? [...MIXED, [40, 20], [30, 30]] : TWICE); return { a, b }; },
    ask: ({ a, b }) => ({ text: b < 0 ? `Up by ${a}%, then down by ${-b}%. How many percent up in all?` : `Up by ${a}%, then up by ${b}% more. How many percent up in all?`, unit: "%", a: a + b + (a * b) / 100, slips: [a + b, a + b - (a * b) / 100, a + b + (a * b) / 100 + 5, a - b] }),
    ways: ({ a, b }) => (b < 0 ? [`${a} − ${-b} = ${a + b}, and ${a} × ${-b} ÷ 100 = ${(-a * b) / 100} goes off too`, `${a + b} − ${(-a * b) / 100} = ${a + b + (a * b) / 100}`] : [`${a} + ${b} = ${a + b}, and ${a} × ${b} ÷ 100 = ${(a * b) / 100}`, `${a + b} + ${(a * b) / 100} = ${a + b + (a * b) / 100}`]),
    steps: ({ a, b: b0 }) => {
      const b = Math.abs(b0), x = 36, y = 20, M = 56, sa = 26, sb = 20;
      const f = (n) => fig([cloth("main", x, y, M, M, "blue", 100, 14), cloth("side", x + M, y, sa, M, "brick", a, 12), ...(n > 1 ? [cloth("foot", x, y + M, M, sb, "brick", b, 12), cloth("corner", x + M, y + M, sa, sb, "white", (a * b) / 100, 11)] : []), mark("ta", x + M + sa / 2, y - 8, `+ ${a}%`, 7), ...(n > 1 ? [mark("tb", x - 15, y + M + sb / 2, `+ ${b}%`, 7)] : [])]);
      return [
        [`Start with 100. The first change puts ${a} beside it.`, `100 se shuru karo. Pehla badlaav uske paas ${a} jod deta hai.`, f(1)],
        [`The second one, ${b}%, is taken of all of it: ${b} from the 100, and ${b}% of ${a} = ${show(fr(a * b, 100))} from the new piece.`, `Doosra, ${b}%, poore par lagta hai: 100 par ${b}, aur naye tukde par ${b}% of ${a} = ${show(fr(a * b, 100))}.`, f(2)],
        [`${a} + ${b} + ${(a * b) / 100} = ${a + b + (a * b) / 100}. It is a little more than ${a} + ${b} = ${a + b}, by that small corner.`, `${a} + ${b} + ${(a * b) / 100} = ${a + b + (a * b) / 100}. Yeh ${a} + ${b} = ${a + b} se zara zyada hai, us chhote kone jitna.`, fig([...f(2).items.map((i) => (i.id === "corner" ? { ...i, tone: "sun" } : i))])],
      ];
    },
  },
  {
    id: "back", name: "The way back", rule: "Up by a fourth is undone by a fifth, up by a third by a fourth.",
    gen: (r, hard) => { const [a, b] = pick(r, hard ? BACK.slice(1) : BACK.slice(0, 3)); return { a, b, down: hard && r() < 0.5 }; },
    ask: ({ a, b, down }) => {
      if (down) { const [x, y] = b === 2 ? [2, 1] : [a, b]; const p = fr(100 * y, x + y), back = fr(100 * y, x); return { text: `A price fell by ${show(p)}%. By how many percent must it rise to be back?`, unit: "%", a: back, slips: [p, over(p, 2), times(p, 2), fr(back.n + 5 * back.d, back.d)] }; }
      const p = fr(100 * b, a), back = fr(100 * b, a + b);
      return { text: `A price rose by ${show(p)}%. By how many percent must it fall to be back?`, unit: "%", a: back, slips: [p, fr(back.n + 5 * back.d, back.d), over(p, 2), fr(back.n - 5 * back.d, back.d)] };
    },
    ways: ({ a, b, down }) => { if (down) { const [x, y] = b === 2 ? [2, 1] : [a, b]; return [`${pct(100 * y, x + y)} = ${y}/${x + y}, so ${x} of ${x + y} parts are left.`, `${y} on top of ${x}: ${y}/${x} = ${pct(100 * y, x)}`]; } return [`${pct(100 * b, a)} = ${b}/${a}: ${b} new on top of ${a} makes ${a + b} parts.`, `${b} of ${a + b} go off again: ${b}/${a + b} = ${pct(100 * b, a + b)}`]; },
    steps: ({ a, b }) => {
      const w = 140 / (a + b), at = (n, tones, more) => fig([...Array.from({ length: n }, (_, i) => cloth(`c${i}`, 10 + i * w, 34, w, 34, tones(i), w > 24 && tones(i) !== "gone" ? 1 : "", 12)), ...more]);
      return [
        [`Up by ${pct(100 * b, a)} means one part more for every ${a}, for ${b}/${a} = ${pct(100 * b, a)}.`, `${pct(100 * b, a)} badhna matlab har ${a} hisson par ek hissa aur, kyunki ${b}/${a} = ${pct(100 * b, a)}.`, at(a + b, (i) => (i < a ? "blue" : "brick"), [mark("l", 10 + (a * w) / 2, 80, `${a} parts`, 10), mark("m", 10 + (a + b / 2) * w, 22, "+ 1", 10, "hot")])],
        [`Now there are ${a + b} parts, all the same size.`, `Ab ${a + b} hisse hain, sab barabar.`, at(a + b, () => "blue", [mark("l", 80, 80, `${a + b} parts`, 10)])],
        [`To get back, one of the ${a + b} has to go: ${b}/${a + b} = ${pct(100 * b, a + b)}. Less than before, because the whole has grown.`, `Waapas aane ke liye ${a + b} mein se ek jaana chahiye: ${b}/${a + b} = ${pct(100 * b, a + b)}. Pehle se kam, kyunki poora bada ho gaya.`, at(a + b, (i) => (i < a ? "blue" : "gone"), [mark("l", 80, 84, `− ${pct(100 * b, a + b)}`, 15, "hot")])],
      ];
    },
  },
  {
    id: "ci", name: "Compound against simple, two years", rule: "The difference is the interest on the first year’s interest.",
    gen: (r, hard) => { const p = pick(r, hard ? [4, 5, 8, 12, 15] : [5, 10, 20]); return { p, P: until(() => (hard ? 2500 : 1000) * R(r, 2, 12), (x) => (x * p * p) % 10000 === 0) }; },
    ask: ({ p, P }) => ({ text: `₹${inr(P)} for 2 years at ${p}% a year. How much more does compound interest bring than simple?`, unit: "₹", a: (P * p * p) / 10000, slips: [(P * p) / 100, (P * p) / 1000, (2 * P * p * p) / 10000, (P * p * p) / 10000 + 10, 0] }),
    ways: ({ p, P }) => [`First year: ${p}% of ${inr(P)} = ${inr((P * p) / 100)}`, `Interest on that: ${p}% of ${inr((P * p) / 100)} = ${inr((P * p * p) / 10000)}`],
    steps: ({ p, P }) => {
      const i = (P * p) / 100, d = (i * p) / 100, x = 34, y = 14, M = 58, s = 26;
      const f = (corner, inside) => fig([cloth("main", x, y, M, M, "blue", inside || inr(P), 11), cloth("side", x + M, y, s + 6, M, "brick", inr(i), 9), cloth("foot", x, y + M, M, s - 4, "brick", inr(i), 9), ...(corner ? [cloth("corner", x + M, y + M, s + 6, s - 4, "sun", inr(d), 9)] : []), mark("y1", x + M + s + 6 + 14, y + M / 2, "year 1", 6), mark("y2", x - 16, y + M + 11, "year 2", 6)]);
      return [
        [`Simple interest: ${p}% of ${inr(P)} = ${inr(i)}, once for each year. Two years, ${inr(i)} + ${inr(i)} = ${inr(2 * i)}.`, `Simple interest: ${p}% of ${inr(P)} = ${inr(i)}, har saal ek baar. Do saal mein ${inr(i)} + ${inr(i)} = ${inr(2 * i)}.`, f(false)],
        [`Compound interest pays in the second year on the first year’s ${inr(i)} too: ${p}% of ${inr(i)} = ${inr(d)}.`, `Compound interest doosre saal pehle saal ke ${inr(i)} par bhi milta hai: ${p}% of ${inr(i)} = ${inr(d)}.`, f(true)],
        [`That small piece is the whole difference: ${inr(2 * i)} + ${inr(d)} = ${inr(2 * i + d)}.`, `Bas wahi chhota tukda poora fark hai: ${inr(2 * i)} + ${inr(d)} = ${inr(2 * i + d)}.`, f(true, `₹${inr(d)}`)],
      ];
    },
  },
];
