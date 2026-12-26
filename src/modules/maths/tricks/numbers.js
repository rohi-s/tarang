// Shortcuts about what is left over, last digits and roots, and for the questions told in words. See ../tricks.js.
import { between as R, until, pick, inr, show, fr, lcm, gcd } from "../num.js";
import { cloth, mark, fig, tape } from "../figure.js";

const digits = (n) => String(n).split("").map(Number);
const sum = (l) => l.reduce((a, b) => a + b, 0);
/** 4,527's digits side by side, and under each what it leaves; `say` stands below. */
const leftUnder = (n, under, say, tone = "hot") => {
  const d = digits(n), w = 30, x = 80 - ((d.length - 1) * w) / 2;
  return fig([...d.map((t, i) => mark(`d${i}`, x + i * w, 28, t, 30)), ...(under || []).map((t, i) => mark(`u${i}`, x + i * w, 60, t, 15, tone)), ...(say ? [mark("say", 80, 90, say, 14)] : [])]);
};
const LEFT = (n, by, a) => ({ text: `${inr(n)} ÷ ${by}: how much is left over?`, a, step: 1, min: 0 });
const leaves = (a) => (a ? `${a} is left` : "nothing is left"), bache = (a) => (a ? `${a} bachta hai` : "kuch nahi bachta");

const CYCLE = { 2: [2, 4, 8, 6], 3: [3, 9, 7, 1], 7: [7, 9, 3, 1], 8: [8, 4, 2, 6] };
const root9 = (n) => { let x = n; while (x > 9) x = sum(digits(x)); return x; };

export const NUMBERS = [
  {
    id: "rem9", name: "Left over by 9, or by 3", rule: "Add the digits; what the sum leaves, the number leaves.",
    gen: (r, hard) => ({ n: until(() => R(r, 1124, 8987), (x) => !digits(x).includes(0) && (hard || sum(digits(x)) < 27)), by: hard ? pick(r, [9, 3]) : 9 }),
    ask: ({ n, by }) => ({ ...LEFT(n, by, n % by), slips: [(n + 1) % by, (n + 2) % by, (n + by - 1) % by, 3] }),
    ways: ({ n, by }) => { const s = sum(digits(n)); return [`${digits(n).join(" + ")} = ${s}`, s < by ? `${s} is smaller than ${by}, so it stays.` : `${by} × ${Math.floor(s / by)} + ${n % by} = ${s}, so ${leaves(n % by)}.`]; },
    steps: ({ n }) => {
      const d = digits(n), s = sum(d);
      return [
        ["1,000 is 999 + 1, 100 is 99 + 1, and 10 is 9 + 1. Each of them leaves just 1 when shared by 9.", "1,000 yaani 999 + 1, 100 yaani 99 + 1, aur 10 yaani 9 + 1. 9 se baanto to har ek se sirf 1 bachta hai.", fig([["1,000", "999"], ["100", "99"], ["10", "9"]].flatMap(([a, b], i) => [mark(`a${i}`, 38, 24 + i * 28, a, 17), mark(`b${i}`, 96, 24 + i * 28, b, 17, "soft"), mark(`c${i}`, 134, 24 + i * 28, "+ 1", 17, "hot")]))],
        [`So the ${d[0]} thousands leave ${d[0]}, the ${d[1]} hundreds leave ${d[1]}, and so on: each digit leaves itself.`, `Isliye ${d[0]} hazaar se ${d[0]} bachta hai, ${d[1]} sau se ${d[1]}, aur aise hi aage: har digit khud bachta hai.`, leftUnder(n, d)],
        [`Together ${d.join(" + ")} = ${s}. By 9, ${s} leaves ${s % 9}, and so does ${inr(n)}.`, `Kul ${d.join(" + ")} = ${s}. 9 se ${s % 9} bachta hai, aur ${inr(n)} se bhi.`, leftUnder(n, d.map((x, i) => (i ? `+${x}` : x)), `${s}: ${leaves(s % 9)}`)],
        ["9 is made of threes, so the same sum works for 3.", "9 teen teen se bana hai, isliye yahi jod 3 ke liye bhi chalta hai.", leftUnder(n, d.map((x, i) => (i ? `+${x}` : x)), `by 3: ${leaves(s % 3)}`)],
      ];
    },
  },
  {
    id: "rem4", name: "Left over by 4, or by 8", rule: "Last two digits for 4, last three for 8.",
    gen: (r, hard) => ({ n: until(() => (hard ? R(r, 11, 79) * 1000 + R(r, 104, 996) : R(r, 1112, 9887)), (x) => x % 100 > 11 && !digits(x).includes(0)), by: hard ? pick(r, [8, 4]) : 4 }),
    ask: ({ n, by }) => ({ ...LEFT(n, by, n % by), slips: by === 4 ? [0, 1, 2, 3] : [(n + 1) % 8, (n + 2) % 8, (n + 4) % 8, (n + 7) % 8] }),
    ways: ({ n, by }) => { const t = by === 4 ? n % 100 : n % 1000; return [`${by === 4 ? "100 = 4 × 25" : "1,000 = 8 × 125"}, so only ${t} counts.`, `${by} × ${Math.floor(t / by)} + ${n % by} = ${t}, so ${leaves(n % by)}.`]; },
    steps: ({ n }) => {
      const t = n % 100, h = n - t;
      const f = (tone, say) => fig([cloth("h", 14, 22, 84, 40, tone, inr(h), 19), cloth("t", 98, 22, 48, 40, "brick", t, 19), mark("say", 80, 86, say, 12)]);
      return [
        [`Cut the number after the hundreds: ${inr(h)} + ${t} = ${inr(n)}.`, `Number ko sau ke baad kaato: ${inr(h)} + ${t} = ${inr(n)}.`, f("blue", "")],
        ["A hundred is 4 × 25 = 100. So all the hundreds can be shared by 4, and leave nothing.", "Ek sau yaani 4 × 25 = 100. To saare sau 4 mein poore bant jaate hain, kuch nahi bachta.", f("gone", "4 × 25 = 100")],
        [`Only ${t} counts: 4 × ${Math.floor(t / 4)} + ${t % 4} = ${t}, so ${leaves(t % 4)}. For 8 take three digits, because 8 × 125 = 1,000.`, `Sirf ${t} dekhna hai: 4 × ${Math.floor(t / 4)} + ${t % 4} = ${t}, yaani ${bache(t % 4)}. 8 ke liye teen digit lo, kyunki 8 × 125 = 1,000.`, f("gone", leaves(t % 4))],
      ];
    },
  },
  {
    id: "rem7", name: "Left over by 7", rule: "Double the hundreds, add the rest, and look again.",
    gen: (r, hard) => ({ n: until(() => (hard ? R(r, 1112, 4987) : R(r, 212, 987)), (x) => x % 100 > 10 && x % 10) }),
    ask: ({ n }) => ({ ...LEFT(n, 7, n % 7), slips: [(n + 1) % 7, (n + 3) % 7, (n + 6) % 7, (n + 2) % 7] }),
    ways: ({ n }) => { const h = Math.floor(n / 100), t = 2 * h + (n % 100); return [`100 = 7 × 14 + 2, so each hundred leaves 2.`, `2 × ${h} + ${n % 100} = ${t}`, `7 × ${Math.floor(t / 7)} + ${t % 7} = ${t}, so ${leaves(t % 7)}.`]; },
    steps: ({ n }) => {
      const h = Math.floor(n / 100), o = n % 100, t = 2 * h + o;
      const row = (say, two) => fig([...Array.from({ length: h }, (_, i) => cloth(`h${i}`, 8 + i * 11, 24, 10, 34, two ? "gone" : "blue", two ? 2 : "", 9)), cloth("t", 112, 24, 40, 34, "brick", o, 17), mark("lh", Math.max(30, 8 + (h * 11) / 2), 70, two ? "2 each" : `${h} hundred${h > 1 ? "s" : ""}`, 9, "soft"), mark("say", 80, 91, say, 14)]);
      return [
        [`A hundred holds 7 × 14 = 98, and 2 are left. So each hundred leaves 2.`, `Ek sau mein 7 × 14 = 98 aata hai, aur 2 bachte hain. Yaani har sau se 2 bachta hai.`, row("", false)],
        [`${h} ${h > 1 ? "hundreds leave" : "hundred leaves"} 2 × ${h} = ${2 * h}. With the ${o} that makes ${2 * h} + ${o} = ${t}.`, `${h} sau se 2 × ${h} = ${2 * h} bacha. ${o} ke saath ${2 * h} + ${o} = ${t}.`, row(`${2 * h} + ${o} = ${t}`, true)],
        [`And that is small enough: 7 × ${Math.floor(t / 7)} + ${t % 7} = ${t}. So ${leaves(t % 7)}.`, `Itna chhota to aasaan hai: 7 × ${Math.floor(t / 7)} + ${t % 7} = ${t}. Yaani ${bache(t % 7)}.`, row(`${t}: ${leaves(t % 7)}`, true)],
      ];
    },
  },
  {
    id: "rem11", name: "Left over by 11", rule: "From the right: plus, minus, plus, minus.",
    gen: (r, hard) => { const alt = (x) => digits(x).reverse().reduce((s, d, i) => s + (i % 2 ? -d : d), 0); return { n: until(() => (hard ? R(r, 1112, 9987) : R(r, 122, 987)), (x) => !digits(x).includes(0) && alt(x) >= (hard ? -10 : 1) && alt(x) < 11) }; },
    ask: ({ n }) => ({ ...LEFT(n, 11, n % 11), slips: [(n + 1) % 11, (n + 2) % 11, (n + 10) % 11, (n + 9) % 11] }),
    ways: ({ n }) => { const d = digits(n).reverse(), alt = d.reduce((s, x, i) => s + (i % 2 ? -x : x), 0); return [`From the right: ${d.map((x, i) => (i ? `${i % 2 ? "− " : "+ "}${x}` : x)).join(" ")} = ${show(alt)}`, alt < 0 ? `Below nothing, so add 11: 11 − ${-alt} = ${11 + alt}` : `So ${leaves(alt)}.`]; },
    steps: ({ n }) => {
      const d = digits(n), back = [...d].reverse(), alt = back.reduce((s, x, i) => s + (i % 2 ? -x : x), 0);
      return [
        ["10 is one short of 11: 11 − 1 = 10. But 100 is one more than nine elevens: 9 × 11 + 1 = 100.", "10, 11 se ek kam hai: 11 − 1 = 10. Aur 100 nau gyarah se ek zyada: 9 × 11 + 1 = 100.", fig([mark("a", 40, 32, "10", 22), mark("a2", 106, 32, "11 − 1", 18, "hot"), mark("b", 40, 72, "100", 22), mark("b2", 106, 72, "99 + 1", 18, "hot")])],
        ["So the places take turns: ones count plus, tens minus, hundreds plus again, thousands minus.", "Isliye jagah baari baari se chalti hai: ikaai plus, dahaai minus, sau phir plus, hazaar minus.", leftUnder(n, d.map((_, i) => ((d.length - 1 - i) % 2 ? "−" : "+")))],
        [`From the right: ${back.map((x, i) => (i ? `${i % 2 ? "− " : "+ "}${x}` : x)).join(" ")} = ${alt}. So ${leaves(alt)}. With 0, it can be shared by 11.`, `Daayin taraf se: ${back.map((x, i) => (i ? `${i % 2 ? "− " : "+ "}${x}` : x)).join(" ")} = ${alt}. Yaani ${bache(alt)}. 0 aaye to 11 se poora bant jaata hai.`, leftUnder(n, d.map((x, i) => `${(d.length - 1 - i) % 2 ? "−" : "+"}${x}`), leaves(alt))],
      ];
    },
  },
  {
    id: "last", name: "The last digit of a power", rule: "It goes round in fours, so divide the power by 4.",
    gen: (r, hard) => ({ b: pick(r, hard ? [12, 13, 17, 18, 23, 27] : [2, 3, 7, 8]), e: until(() => R(r, 11, hard ? 99 : 40), (x) => hard || x % 4) }),
    ask: ({ b, e }) => { const c = CYCLE[b % 10], a = c[(e + 3) % 4]; return { text: `What is the last digit of ${b}^${e}?`, q: `${b}^${e}`, a, slips: c.filter((x) => x !== a), step: 1 }; },
    ways: ({ b, e }) => { const c = CYCLE[b % 10], k = e % 4; return [`The last digits go ${c.join(", ")}, and round again.`, `${e} = 4 × ${Math.floor(e / 4)} + ${k}, so it is ${k ? `number ${k} of the four` : "the fourth of them"}: ${c[(e + 3) % 4]}.`]; },
    steps: ({ b, e }) => {
      const c = CYCLE[b], k = e % 4 || 4;
      const row = (on, more = []) => fig([...c.map((d, i) => cloth(`c${i}`, 12 + i * 35, 30, 31, 36, i === on ? "brick" : "blue", d, 24)), ...[1, 2, 3, 4].map((i) => mark(`n${i}`, 27.5 + (i - 1) * 35, 78, `${b}^${i}`, 10, "soft")), ...more]);
      return [
        [`Only the last digit matters. ${b} × ${b} ends in ${c[1]}, times ${b} in ${c[2]}, times ${b} in ${c[3]}.`, `Sirf aakhri digit dekhna hai. ${b} × ${b} ka aakhri digit ${c[1]}, phir × ${b} se ${c[2]}, phir ${c[3]}.`, row(-1)],
        [`Once more brings ${c[0]} back: ${c[3]} × ${b} = ${c[3] * b}. So the four go round and round.`, `Ek baar aur, to ${c[0]} waapas: ${c[3]} × ${b} = ${c[3] * b}. Yaani chaaron ghoomte rehte hain.`, row(0)],
        [`${e} = 4 × ${Math.floor(e / 4)} + ${e % 4}. After ${Math.floor(e / 4)} full rounds, take number ${k}: ${c[k - 1]}.`, `${e} = 4 × ${Math.floor(e / 4)} + ${e % 4}. ${Math.floor(e / 4)} poore chakkar ke baad number ${k} lo: ${c[k - 1]}.`, row(k - 1, [mark("say", 80, 97, `${b}^${e} ends in ${c[k - 1]}`, 9)])],
      ];
    },
  },
  {
    id: "cast9", name: "Checking a product by its digits", rule: "Digit sums multiply like the numbers. If they don’t fit, it is wrong.",
    gen: (r, hard) => {
      const g = () => { const a = R(r, hard ? 34 : 12, 98), b = R(r, hard ? 34 : 12, 89), p = String(a * b), at = R(r, 1, p.length - 2); return { a, b, at }; };
      return until(g, ({ a, b, at }) => { const d = digits(a * b); return a % 10 && b % 10 && root9(a) < 9 && root9(b) < 9 && d.length === (hard ? 4 : 3) && d[at] > 0 && d[at] < 9; });
    },
    ask: ({ a, b, at }) => { const d = digits(a * b), x = d[at]; const shown = inr(a * b).split(""); let seen = -1; for (let i = 0; i < shown.length; i++) if (shown[i] !== "," && ++seen === at) shown[i] = "?"; return { text: `${a} × ${b} came to ${shown.join("")}. Which digit is missing?`, a: x, slips: [x + 1, x - 1, x + 2, x - 2], step: 1 }; },
    ways: ({ a, b, at }) => { const d = digits(a * b), rest = sum(d) - d[at], m = root9(root9(a) * root9(b)); return [`${a} leaves ${root9(a)} and ${b} leaves ${root9(b)} by 9: ${root9(a)} × ${root9(b)} = ${root9(a) * root9(b)}${root9(a) * root9(b) > 9 ? `, which leaves ${m}` : ""}.`, `The digits you see make ${rest}: ${rest} + ${d[at]} = ${rest + d[at]}, which leaves ${m} too.`]; },
    steps: ({ a, b }) => {
      const p = a * b, [x, y] = [root9(a), root9(b)], m = root9(x * y), s = sum(digits(p));
      const down = (n) => { const out = []; let v = n; while (v > 9) { out.push(`${digits(v).join(" + ")} = ${sum(digits(v))}`); v = sum(digits(v)); } return out.join(", "); };
      const f = (n) => fig([mark("a", 30, 28, a, 20), mark("x", 52, 28, "×", 14), mark("b", 74, 28, b, 20), mark("e", 96, 28, "=", 14), mark("p", 128, 28, inr(p), 20), mark("a1", 30, 62, x, 20, "hot"), mark("x1", 52, 62, "×", 12, "soft"), mark("b1", 74, 62, y, 20, "hot"), ...(n > 1 ? [mark("m1", 74, 92, m, 20, "hot"), mark("w", 38, 92, "leaves", 9, "soft")] : []), ...(n > 2 ? [mark("p1", 128, 62, s, 20, "hot"), mark("p2", 128, 92, m, 20, "hot")] : [])]);
      return [
        [`Is ${a} × ${b} = ${inr(p)} right? Add the digits until one is left: ${down(a)}; ${down(b)}.`, `Kya ${a} × ${b} = ${inr(p)} sahi hai? Digits jodte jao jab tak ek bache: ${down(a)}; ${down(b)}.`, f(1)],
        [`Multiply those: ${x} × ${y} = ${x * y}${x * y > 9 ? `, then ${down(x * y)}` : ""}. The right answer has to lead to ${m} too.`, `Inka guna: ${x} × ${y} = ${x * y}${x * y > 9 ? `, phir ${down(x * y)}` : ""}. Sahi jawab ko bhi ${m} par hi aana chahiye.`, f(2)],
        [`${down(p)}. It fits. A slip in one digit nearly always shows here, two swapped digits never do.`, `${down(p)}. Theek baithta hai. Ek digit ki galti yahan lagbhag hamesha dikh jaati hai, do digit ki adla badli kabhi nahi.`, f(3)],
      ];
    },
  },
  {
    id: "root", name: "Square roots of square numbers", rule: "The end leaves two, the middle decides.",
    gen: (r, hard) => ({ n: until(() => (hard ? R(r, 41, 99) : R(r, 21, 69)), (x) => x % 10 && x % 5) }),
    ask: ({ n }) => { const t = n - (n % 10); return { q: `√${inr(n * n)}`, a: n, slips: [t + 10 - (n % 10), n + 10, n - 10, n + 1], step: 1 }; },
    ways: ({ n }) => { const t = n - (n % 10), o = t + 10 - (n % 10); return [`${t}² = ${inr(t * t)} and ${t + 10}² = ${inr((t + 10) ** 2)}, so it lies between ${t} and ${t + 10}.`, `The ${(n * n) % 10} at the end leaves ${Math.min(n, o)} and ${Math.max(n, o)}.`, `${t + 5}² = ${inr((t + 5) ** 2)} is ${n > t + 5 ? "less" : "more"}, so ${n}.`]; },
    steps: ({ n }) => {
      const t = n - (n % 10), o = t + 10 - (n % 10), q = n * n;
      const f = (pins) => fig([], { tape: tape(66, t, t + 10, { each: 1, minor: 0.5, pins }) });
      const ends = [[t, inr(t * t), "up"], [t + 10, inr((t + 10) ** 2), "up"]];
      return [
        [`Between which tens does it lie? ${t}² = ${inr(t * t)} and ${t + 10}² = ${inr((t + 10) ** 2)}, so between ${t} and ${t + 10}.`, `Kin dahaai ke beech hai? ${t}² = ${inr(t * t)} aur ${t + 10}² = ${inr((t + 10) ** 2)}, to ${t} aur ${t + 10} ke beech.`, f(ends)],
        [`${inr(q)} ends in ${q % 10}. Only squares of numbers ending in ${Math.min(n % 10, 10 - (n % 10))} or ${Math.max(n % 10, 10 - (n % 10))} do that: ${Math.min(n, o)} or ${Math.max(n, o)}.`, `${inr(q)} ke ant mein ${q % 10} hai. Aisa sirf ${Math.min(n % 10, 10 - (n % 10))} ya ${Math.max(n % 10, 10 - (n % 10))} par khatam hone wale number ka square hota hai: ${Math.min(n, o)} ya ${Math.max(n, o)}.`, f([...ends, [n, n, "down", "hot"], [o, o, "down", "hot"]])],
        [`Half way, ${t + 5}² = ${inr((t + 5) ** 2)}. ${inr(q)} is ${n > t + 5 ? "more" : "less"}, so it is ${n}.`, `Beech mein ${t + 5}² = ${inr((t + 5) ** 2)}. ${inr(q)} us se ${n > t + 5 ? "zyada" : "kam"} hai, to ${n}.`, f([[t + 5, inr((t + 5) ** 2), "up"], [n, n, "down", "hot"]])],
      ];
    },
  },
  {
    id: "cube", name: "Cube roots of cube numbers", rule: "The last digit gives the ones, the thousands give the tens.",
    gen: (r, hard) => ({ n: until(() => (hard ? R(r, 41, 98) : R(r, 12, 49)), (x) => x % 10 > 1) }),
    ask: ({ n }) => ({ q: `∛${inr(n ** 3)}`, a: n, slips: [n - (n % 10) + 10 - (n % 10), n + 10, n - 10, n + 1], step: 1 }),
    ways: ({ n }) => { const u = n % 10, t = (n - u) / 10, k = Math.floor(n ** 3 / 1000); return [`${u} × ${u} × ${u} = ${u ** 3}, and no other digit’s cube ends in ${n ** 3 % 10}.`, `${t}³ = ${t ** 3} is not more than ${k}, but ${t + 1}³ = ${inr((t + 1) ** 3)} is: the tens are ${t}.`]; },
    steps: ({ n }) => {
      const u = n % 10, t = (n - u) / 10, c = n ** 3, k = Math.floor(c / 1000), rest = String(c % 1000).padStart(3, "0");
      const f = (a, b) => fig([cloth("k", 22, 20, 52, 34, a ? "brick" : "blue", k, 19), cloth("r", 78, 20, 60, 34, b ? "brick" : "blue", rest, 19), mark("t", 48, 80, a ? t : "?", 28, a ? "hot" : "soft"), mark("u", 108, 80, u, 28, "hot")]);
      const other = u === 2 || u === 8 || u === 3 || u === 7;
      return [
        [`${u} × ${u} × ${u} = ${u ** 3}. No other digit’s cube ends in ${c % 10}, so the root ends in ${u}.${other ? ` (${u} and ${10 - u} change places.)` : ""}`, `${u} × ${u} × ${u} = ${u ** 3}. Kisi aur digit ka cube ${c % 10} par khatam nahi hota, to root ka aakhri digit ${u} hai.${other ? ` (${u} aur ${10 - u} jagah badalte hain.)` : ""}`, f(false, true)],
        [`Forget those three digits. ${k} lies between ${t}³ = ${t ** 3} and ${t + 1}³ = ${inr((t + 1) ** 3)}, so the tens are ${t}.`, `Un teen digits ko bhool jao. ${k}, ${t}³ = ${t ** 3} aur ${t + 1}³ = ${inr((t + 1) ** 3)} ke beech hai, to dahaai ${t} hai.`, f(true, false)],
      ];
    },
  },
  {
    id: "nearroot", name: "A root that doesn’t come out", rule: "How far from the last square to the next: that is the decimal.",
    gen: (r, hard) => {
      const ok = ({ a, n }) => { const g = Math.round((10 * (n - a * a)) / (2 * a + 1)); const x = 10 * a + g; return g > 0 && g < 10 && (2 * x - 1) ** 2 < 400 * n && 400 * n < (2 * x + 1) ** 2; };
      return until(() => { const a = R(r, hard ? 9 : 5, hard ? 15 : 9); return { a, n: a * a + R(r, 2, 2 * a - 1) }; }, ok);
    },
    ask: ({ a, n }) => { const g = Math.round((10 * (n - a * a)) / (2 * a + 1)); return { text: `√${n} is about ${a} point what? One digit.`, a: g, slips: [g + 2, g - 2, g + 3, g - 3, g + 4, g - 4], step: 2 }; },
    ways: ({ a, n }) => { const d = 2 * a + 1, k = n - a * a; return [`${a}² = ${a * a} and ${a + 1}² = ${(a + 1) ** 2} are ${d} apart.`, `${n} − ${a * a} = ${k}, so it is ${k} of ${d} on the way: about ${a}.${Math.round((10 * k) / d)}.`]; },
    steps: ({ a, n }) => {
      const lo = a * a, hi = (a + 1) ** 2, k = n - lo, d = 2 * a + 1, g = Math.round((10 * k) / d);
      const f = (pins, spans, big) => fig([mark("now", 80, 15, big, 15)], { tape: tape(68, lo, hi, { each: d > 14 ? 5 : 2, pins, spans }) });
      return [
        [`${n} is no square. It lies between ${a}² = ${lo} and ${a + 1}² = ${hi}, so its root lies between ${a} and ${a + 1}.`, `${n} poora square nahi hai. Yeh ${a}² = ${lo} aur ${a + 1}² = ${hi} ke beech hai, to root ${a} aur ${a + 1} ke beech.`, f([[lo, `√ = ${a}`, "down"], [hi, `√ = ${a + 1}`, "down"], [n, n, "down", "hot"]], [], `√${n}`)],
        [`From ${lo} to ${hi} it is ${d} steps, and ${n} is ${k} of them along.`, `${lo} se ${hi} tak ${d} kadam hain, aur ${n} un mein se ${k} aage hai.`, f([[n, n, "down", "hot"]], [[lo, n, k], [n, hi, d - k]], `${k} of ${d}`)],
        [`${k} of ${d} is about ${g} tenths, so √${n} is about ${a}.${g}.`, `${d} mein se ${k} lagbhag ${g} dasvaan hissa hai, to √${n} lagbhag ${a}.${g}.`, f([[n, n, "down", "hot"]], [[lo, n, k], [n, hi, d - k]], `${a}.${g}`)],
      ];
    },
  },
];

const WHO = [["Asha", "Ravi"], ["Meera", "Arjun"], ["Kavita", "Imran"], ["Leela", "Farhan"], ["Sunita", "Joseph"]];
const TRIPS = [[40, 60], [30, 60], [20, 30], [60, 90], [60, 120], [45, 90], [30, 70], [15, 30], [10, 15], [36, 45], [24, 48], [12, 36]];
const PAIRS = [[12, 6], [12, 4], [6, 3], [10, 15], [20, 5], [18, 9], [24, 12], [30, 15], [20, 30], [24, 8], [15, 30], [36, 18]];

export const WORDS = [
  {
    id: "avg", name: "Average by the distance from a guess", rule: "Guess, add up how far each is off, share that out.",
    gen: (r, hard) => { const g = 10 * R(r, 3, 8), n = hard ? pick(r, [4, 5, 6]) : 5; const list = until(() => Array.from({ length: n }, () => g + R(r, -9, 9)), (l) => new Set(l).size === n && !l.includes(g) && sum(l) % n === 0 && sum(l) !== g * n && l.some((x) => x < g) && l.some((x) => x > g) && Math.max(...l) - g > 2 && l.every((x, i) => l.every((y, j) => i === j || Math.abs(x - y) > 1))); return { g, list }; },
    ask: ({ g, list }) => { const a = sum(list) / list.length; return { text: `What is the average of ${list.join(", ")}?`, a, slips: [g, a + 1, a - 1, a + 2, a - 2], step: 1 }; },
    ways: ({ g, list }) => { const off = list.map((x) => x - g), s = sum(off), n = list.length; return [`From ${g}: ${off.map((x, i) => (i ? `${x < 0 ? "− " : "+ "}${Math.abs(x)}` : show(x))).join(" ")} = ${show(s)}`, `${show(s)} ÷ ${n} = ${show(s / n)}, so ${g} ${s < 0 ? "−" : "+"} ${Math.abs(s / n)} = ${g + s / n}`]; },
    steps: ({ g, list }) => {
      const off = list.map((x) => x - g), s = sum(off), n = list.length, a = g + s / n, plus = sum(off.filter((x) => x > 0)), less = -sum(off.filter((x) => x < 0));
      const pins = list.map((x) => [x, x, "down"]), T = (p, spans) => tape(64, g - 10, g + 10, { each: 10, pins: p, spans });
      return [
        [`Guess something round in the middle: ${g}.`, `Beech mein koi round number socho: ${g}.`, fig([mark("now", 80, 18, g, 24)], { tape: T([...pins, [g, "", "up", "hot"]], []) })],
        [`How far off is each? Above it ${off.filter((x) => x > 0).join(" + ")} = ${plus}, below it ${off.filter((x) => x < 0).map((x) => -x).join(" + ")} = ${less}.`.replace(/(Above it|below it) (\d+) = \d+/g, "$1 $2"), `Har ek kitna door? Upar ${off.filter((x) => x > 0).join(" + ")} = ${plus}, neeche ${off.filter((x) => x < 0).map((x) => -x).join(" + ")} = ${less}.`.replace(/(Upar|neeche) (\d+) = \d+/g, "$1 $2"), fig([mark("now", 80, 18, `${plus} − ${less}`, 20)], { tape: T(list.map((x) => [x, x > g ? `+${x - g}` : `−${g - x}`, "down", x > g ? "ink" : "hot"]), []) })],
        [`${plus} − ${less} = ${show(s)}. Shared among ${n} that is ${show(s / n)} each, so the average is ${g} ${s < 0 ? "−" : "+"} ${Math.abs(s / n)} = ${a}.`, `${plus} − ${less} = ${show(s)}. ${n} mein baanto to har ek par ${show(s / n)}, to average ${g} ${s < 0 ? "−" : "+"} ${Math.abs(s / n)} = ${a}.`, fig([mark("now", 80, 18, a, 24, "hot")], { tape: T([...pins, [a, "", "up", "hot"]], []) })],
      ];
    },
  },
  {
    id: "mix", name: "Mixtures by crossing", rule: "The distances, crossed: the nearer price takes the larger share.",
    gen: (r, hard) => { const lo = 5 * R(r, hard ? 5 : 6, hard ? 14 : 10); const [x, y] = pick(r, hard ? [[3, 7], [7, 3], [5, 7], [4, 9], [8, 5], [2, 7]] : [[2, 3], [3, 2], [3, 5], [1, 3], [3, 1], [5, 3]]); const k = hard ? R(r, 1, 3) : pick(r, [2, 4]); return { lo, mid: lo + x * k, hi: lo + (x + y) * k, kg: (x + y) * R(r, hard ? 2 : 1, hard ? 6 : 5) }; },
    ask: ({ lo, mid, hi, kg }) => { const a = (kg * (hi - mid)) / (hi - lo); return { text: `Rice at ₹${lo} and at ₹${hi} a kilo is mixed to cost ₹${mid}. How many of the ${kg} kg are the cheaper rice?`, unit: "kg", a, slips: [kg - a, fr(kg, 2), a + 2, a - 2, a + 1], step: 1 }; },
    ways: ({ lo, mid, hi, kg }) => { const g = gcd(hi - mid, mid - lo), [p, q] = [(hi - mid) / g, (mid - lo) / g]; return [`Up to ${hi}: ${hi} − ${mid} = ${hi - mid}. Down to ${lo}: ${mid} − ${lo} = ${mid - lo}.`, `Crossed, that is ${p} of the cheaper to ${q} of the dearer.`, `${kg} ÷ ${p + q} × ${p} = ${(kg * p) / (p + q)}`]; },
    steps: ({ lo, mid, hi }) => {
      const g = gcd(hi - mid, mid - lo), [p, q] = [(hi - mid) / g, (mid - lo) / g];
      const f = (pins, spans, more = []) => fig(more, { tape: tape(more.length ? 44 : 60, lo, hi, { each: hi - lo > 14 ? 5 : 2, pins, spans }) });
      const ends = [[lo, `₹${lo}`, "down"], [hi, `₹${hi}`, "down"], [mid, `₹${mid}`, "down", "hot"]];
      const w = 144 / (p + q), bar = Array.from({ length: p + q }, (_, i) => cloth(`b${i}`, 8 + i * w, 72, w, 22, i < p ? "blue" : "brick", w > 12 ? 1 : "", 10));
      return [
        [`Rice at ₹${lo} and at ₹${hi}, mixed to cost ₹${mid}. Put the three on one tape.`, `₹${lo} aur ₹${hi} wala chaawal, mila ke ₹${mid}. Teenon ko ek hi tape par rakho.`, f(ends, [])],
        [`Each kilo at ₹${lo} is ${mid - lo} too cheap, each at ₹${hi} is ${hi - mid} too dear. That has to balance.`, `₹${lo} wala har kilo ${mid - lo} sasta hai, ₹${hi} wala har kilo ${hi - mid} mehenga. Dono barabar hone chahiye.`, f(ends, [[lo, mid, mid - lo], [mid, hi, hi - mid]])],
        [`So take them crossed: ${hi - mid} of the cheap to ${mid - lo} of the dear${g > 1 ? `, that is ${p} to ${q}` : ""}. Then ${hi - mid} × ${mid - lo} stands on both sides.`, `Isliye ulta lo: saste ka ${hi - mid}, mehenge ka ${mid - lo}${g > 1 ? `, yaani ${p} aur ${q}` : ""}. Tab dono taraf ${hi - mid} × ${mid - lo} hota hai.`, f([[mid, `₹${mid}`, "up", "hot"]], [], bar)],
      ];
    },
  },
  {
    id: "trip", name: "Average speed there and back", rule: "Twice the product, over the sum. Never the plain middle.",
    gen: (r, hard) => { const [u, v] = pick(r, hard ? TRIPS : TRIPS.slice(0, 5)); return { u, v }; },
    ask: ({ u, v }) => { const a = (2 * u * v) / (u + v); return { text: `There at ${u} km/h, back the same way at ${v} km/h. What is the average speed?`, unit: "km/h", a, slips: [fr(u + v, 2), (u * v) / (u + v), a + 4, a - 4, a + 2], step: 2 }; },
    ways: ({ u, v }) => { const d = lcm(u, v); return [`Say it is ${d} km each way: ${d} ÷ ${u} = ${d / u} h and ${d} ÷ ${v} = ${d / v} h.`, `${2 * d} ÷ ${d / u + d / v} = ${(2 * d) / (d / u + d / v)}`]; },
    steps: ({ u, v }) => {
      const d = lcm(u, v), [h1, h2] = [d / u, d / v], a = (2 * d) / (h1 + h2), w = 110 / (h1 + h2), H = (s) => (s / Math.max(u, v)) * 62, y = 84;
      const col = (i, s, tone, x) => cloth(`c${i}`, x, y - H(s), w, H(s), tone);
      const f = (flat) => fig([...Array.from({ length: h1 + h2 }, (_, i) => col(i, flat ? a : i < h1 ? u : v, i < h1 ? "blue" : "brick", 30 + i * w)), mark("s1", 30 + (h1 * w) / 2, y - H(flat ? a : u) / 2, flat ? "" : `${u}`, 13, "light"), mark("s2", 30 + (h1 + h2 / 2) * w, y - H(flat ? a : v) / 2, flat ? "" : `${v}`, 13, "light"), ...(flat ? [mark("s", 85, y - H(a) / 2, a, 20, "light")] : []), mark("h1", 30 + (h1 * w) / 2, 95, `${h1} h`, 9), mark("h2", 30 + (h1 + h2 / 2) * w, 95, `${h2} h`, 9)]);
      return [
        [`The distance doesn’t matter, so pick an easy one: ${d} km each way. That takes ${d} ÷ ${u} = ${h1} h and ${d} ÷ ${v} = ${h2} h.`, `Doori se fark nahi padta, to aasaan wali lo: ek taraf ${d} km. Samay ${d} ÷ ${u} = ${h1} h aur ${d} ÷ ${v} = ${h2} h.`, f(false)],
        [`You spend longer at the slow speed, so it counts for more. The plain middle, ${show(fr(u + v, 2))}, is too high.`, `Dheemi speed par zyada samay jaata hai, isliye uska wazan zyada hai. Seedha beech, ${show(fr(u + v, 2))}, zyada hai.`, f(false)],
        [`Level it out: ${2 * d} km in ${h1 + h2} h, ${2 * d} ÷ ${h1 + h2} = ${a}. Or straight away 2 × ${u} × ${v} ÷ ${u + v} = ${a}.`, `Barabar kar do: ${h1 + h2} h mein ${2 * d} km, ${2 * d} ÷ ${h1 + h2} = ${a}. Ya seedha 2 × ${u} × ${v} ÷ ${u + v} = ${a}.`, f(true)],
      ];
    },
  },
  {
    id: "work", name: "Working together", rule: "Cut the job into the common multiple, and count pieces a day.",
    gen: (r, hard) => { const [a, b] = pick(r, hard ? PAIRS : PAIRS.slice(0, 4)); return { a, b, who: pick(r, WHO) }; },
    ask: ({ a, b, who }) => { const x = (a * b) / (a + b); return { text: `${who[0]} needs ${a} days for a job, ${who[1]} needs ${b}. How many days together?`, unit: "days", a: x, slips: [fr(a + b, 2), Math.abs(a - b), x + 1, x + 2, x - 1], step: 1 }; },
    ways: ({ a, b, who }) => { const l = lcm(a, b), [p, q] = [l / a, l / b]; return [`Cut the job into ${l} pieces: ${who[0]} does ${p} a day, ${who[1]} ${q}.`, `${p} + ${q} = ${p + q} a day, and ${l} ÷ ${p + q} = ${l / (p + q)}`]; },
    steps: ({ a, b, who }) => {
      const l = lcm(a, b), [p, q] = [l / a, l / b], days = l / (p + q), w = Math.min(26, 136 / days), h = Math.min(18, 72 / (p + q)), x0 = 80 - (days * w) / 2;
      const f = (n) => fig([...Array.from({ length: days }, (_, d) => Array.from({ length: p + q }, (_, i) => cloth(`c${d}-${i}`, x0 + d * w, 8 + i * h, w, h, d < n ? (i < p ? "blue" : "brick") : "white"))).flat(), ...Array.from({ length: Math.min(n, days) }, (_, d) => mark(`d${d}`, x0 + (d + 0.5) * w, 16 + (p + q) * h, d + 1, 9))]);
      return [
        [`Cut the job into ${l} pieces, because both ${a} and ${b} go into ${l}.`, `Kaam ke ${l} tukde karo, kyunki ${a} aur ${b} dono ${l} mein poore jaate hain.`, f(0)],
        [`${who[0]} does ${l} ÷ ${a} = ${p} a day, ${who[1]} ${l} ÷ ${b} = ${q}. Together ${p} + ${q} = ${p + q} on the first day.`, `${who[0]} roz ${l} ÷ ${a} = ${p}, ${who[1]} ${l} ÷ ${b} = ${q}. Pehle din milake ${p} + ${q} = ${p + q}.`, f(1)],
        [`${l} ÷ ${p + q} = ${days}, so it is done after ${days} days. No fractions anywhere.`, `${l} ÷ ${p + q} = ${days}, to ${days} din mein kaam poora. Kahin fraction nahi.`, f(days)],
      ];
    },
  },
  {
    id: "ages", name: "When a ratio changes", rule: "The difference stays the same, so make its parts equal.",
    gen: (r, hard) => {
      // p : q now, and p + d : q + d later, in the same parts
      const [p, q, d] = pick(r, hard ? [[1, 3, 1], [2, 5, 1], [1, 4, 2], [3, 7, 1], [1, 5, 1]] : [[3, 5, 2], [2, 5, 2], [3, 4, 1], [2, 3, 1], [1, 3, 1]]);
      return { p, q, d, part: R(r, 3, hard ? 9 : 6), who: pick(r, WHO) };
    },
    ask: ({ p, q, d, part, who }) => { const g = gcd(p + d, q + d); return { text: `The ages of ${who[0]} and ${who[1]} are as ${p} to ${q}. In ${d * part} years they will be as ${(p + d) / g} to ${(q + d) / g}. How old is ${who[0]} now?`, unit: "years", a: p * part, slips: [(p + d) * part, q * part, p * part + 2, p * part - 2, p * part + 5], step: 1 }; },
    ways: ({ p, q, d, part }) => { const g = gcd(p + d, q + d); return [g > 1 ? `Between them always ${q - p} parts, so write ${(p + d) / g} to ${(q + d) / g} as ${p + d} to ${q + d}.` : `Between them there are always ${q - p} ${q - p > 1 ? "parts" : "part"}.`, `From ${p} to ${p + d}: ${d} ${d > 1 ? "parts are" : "part is"} ${d * part} years, one is ${d * part} ÷ ${d} = ${part}`, `${p} × ${part} = ${p * part}`]; },
    steps: ({ p, q, d, part, who }) => {
      const n = q + d, w = 112 / n, g = gcd(p + d, q + d), later = `${(p + d) / g} to ${(q + d) / g}`;
      const row = (y, k, id, grown, t) => [...Array.from({ length: k }, (_, i) => cloth(`${id}${i}`, 42 + i * w, y, w, 26, "blue", t, 11)), ...(grown ? Array.from({ length: d }, (_, i) => cloth(`${id}n${i}`, 42 + (k + i) * w, y, w, 26, "brick", t, 11)) : [])];
      const f = (grown, t = "") => fig([mark("w1", 20, 33, who[0], 7.5), mark("w2", 20, 71, who[1], 7.5), ...row(20, p, "a", grown, t), ...row(58, q, "b", grown, t)]);
      return [
        [`Now the ages are as ${p} to ${q}. Between them lie ${q - p} ${q - p > 1 ? "parts" : "part"}.`, `Abhi umar ${p} aur ${q} ke hisaab se hai. Beech mein ${q - p} hisse ka fark hai.`, f(false)],
        [`In ${d * part} years both are ${d * part} older, and the difference is still the same. That makes ${p + d} to ${q + d}${g > 1 ? `, which is ${later}` : ""}.`, `${d * part} saal baad dono ${d * part} saal bade, par fark wahi. Yaani ${p + d} aur ${q + d}${g > 1 ? `, matlab ${(p + d) / g} aur ${(q + d) / g}` : ""}.`, f(true)],
        [`So ${d} new ${d > 1 ? "parts are" : "part is"} ${d * part} years, and one is ${d * part} ÷ ${d} = ${part}. ${who[0]} is ${p} × ${part} = ${p * part}, ${who[1]} ${q} × ${part} = ${q * part}.`, `To ${d} ${d > 1 ? "naye hisse" : "naya hissa"} yaani ${d * part} saal, ek hissa ${d * part} ÷ ${d} = ${part}. ${who[0]} ${p} × ${part} = ${p * part}, ${who[1]} ${q} × ${part} = ${q * part}.`, f(true, part)],
      ];
    },
  },
];
