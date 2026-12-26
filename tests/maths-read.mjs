// Reads the arithmetic in a text and works it out again, on its own: BigInt fractions, none of the app's code. Used by
// maths.test.mjs to check every line the maths cards can say.
const g = (a, b) => (b ? g(b, a % b) : a < 0n ? -a : a);
const q = (n, d = 1n) => { if (d === 0n) throw new Error("divided by nothing"); if (d < 0n) { n = -n; d = -d; } const k = g(n, d) || 1n; return [n / k, d / k]; };
const ops = {
  "+": (a, b) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]), "−": (a, b) => q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]),
  "×": (a, b) => q(a[0] * b[0], a[1] * b[1]), "÷": (a, b) => q(a[0] * b[1], a[1] * b[0]),
};
ops.of = ops["×"];
/** The exact root of a whole number, or an error. */
function rootOf([n, d], k) {
  if (d !== 1n) throw new Error("root of a fraction");
  let r = BigInt(Math.round(Number(n) ** (1 / Number(k))));
  for (const x of [r - 1n, r, r + 1n]) if (x >= 0n && x ** k === n) return q(x);
  throw new Error(`no exact root of ${n}`);
}

const UNITS = "km/h|km|kg|h";
const TOKEN = new RegExp(`\\s+|₹|(?<n>\\d[\\d,]*\\d|\\d)(?:\\.(?<dec>\\d+))?(?:_(?<a>\\d+)/(?<b>\\d+)|/(?<d>\\d+))?|(?<op>[+−×÷()=%²³√∛]|of\\b)|(?<unit>(?:${UNITS})\\b)`, "y");

/** The runs of arithmetic in a text: lists of tokens, cut at every word that isn't part of a sum. */
function runs(text) {
  const out = [];
  let run = [], at = 0;
  // "of" at the edge is the word ("a square of 80"), between two numbers it multiplies ("15% of 80")
  const cut = () => { while (run[0] === "of") run.shift(); while (run.at(-1) === "of") run.pop(); if (run.length) out.push(run); run = []; };
  while (at < text.length) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(text);
    if (!m) { cut(); at += /[\p{L}]/u.test(text[at]) ? text.slice(at).match(/^[\p{L}’']+/u)[0].length : 1; continue; }
    at = TOKEN.lastIndex;
    const t = m.groups;
    if (t.n) {
      const n = BigInt(t.n.replace(/,/g, ""));
      if (!/^(\d{1,3}|\d{1,2}(,\d\d)*,\d{3})$/.test(t.n)) throw new Error(`"${t.n}" isn't written the Indian way in: ${text}`);
      run.push(t.a ? q(n * BigInt(t.b) + BigInt(t.a), BigInt(t.b)) : t.d ? q(n, BigInt(t.d)) : t.dec ? q(BigInt(t.n.replace(/,/g, "") + t.dec), 10n ** BigInt(t.dec.length)) : q(n));
    } else if (t.op) run.push(t.op);
  }
  cut();
  return out;
}

function work(tokens) {
  let i = 0;
  const isOp = (...o) => typeof tokens[i] === "string" && o.includes(tokens[i]);
  const atom = () => {
    if (isOp("−")) { i++; const v = atom(); return q(-v[0], v[1]); }
    if (isOp("√", "∛")) { const k = tokens[i++] === "√" ? 2n : 3n; return rootOf(atom(), k); }
    let v;
    if (isOp("(")) { i++; v = sum(); if (!isOp(")")) throw new Error("bracket left open"); i++; } else if (Array.isArray(tokens[i])) v = tokens[i++];
    else throw new Error(`a number is missing at ${i}`);
    while (isOp("%", "²", "³")) { const o = tokens[i++]; v = o === "%" ? q(v[0], v[1] * 100n) : o === "²" ? ops["×"](v, v) : ops["×"](v, ops["×"](v, v)); }
    return v;
  };
  const product = () => { let v = atom(); while (isOp("×", "÷", "of")) v = ops[tokens[i++]](v, atom()); return v; };
  const sum = () => { let v = product(); while (isOp("+", "−")) v = ops[tokens[i++]](v, product()); return v; };
  const v = sum();
  if (i !== tokens.length) throw new Error("something is left over");
  return v;
}

/** What an expression comes to, as "n/d". */
export function value(text) {
  const all = runs(text);
  if (all.length !== 1) throw new Error(`not one expression: ${text}`);
  return work(all[0]).join("/");
}

/** Every chain "a = b = c" in a text, worked out: [{ ok, sides }]. Throws when one can't be read. */
export function equations(text) {
  const out = [];
  for (const run of runs(text)) {
    if (!run.includes("=")) continue;
    const sides = [[]];
    for (const t of run) (t === "=" ? sides.push([]) : sides.at(-1).push(t));
    let values;
    try { values = sides.map((s) => work(s).join("/")); } catch (e) { throw new Error(`can't read "${text}": ${e.message}`); }
    out.push({ ok: new Set(values).size === 1, sides: values });
  }
  return out;
}
