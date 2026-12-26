// 📜 Which poem next, from public/packs/poems.json (scripts/build-poetry-pack.mjs): one you haven't had
// yet (lib/deck.js). Every line comes from the poem's Wikisource page; nothing is written or translated here.
// And how a verse is set on the card: where a long line may break, and how large the letters can be.
// Pure (tested in Node).
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

/** A poem card's data: `{ item }`, or null when the pack is empty or not loaded. only (?variant=):
 * a poem's id, a language ("hi", "en") or a poet ("mira", "bihari"…: the first part of the id). */
export function makePoem(rng, ctx = {}, pack, only) {
  let poems = pack?.poems || [];
  if (only) {
    const one = poems.find((p) => p.id === only);
    if (one) return { item: one };
    poems = poems.filter((p) => p.lang === only || p.id.startsWith(`${only}-`));
  }
  if (!poems.length) return null;
  return { item: pick(rng, fresh(poems, "poem", ctx)), deck: "poem" };
}

/** Lines → stanzas (a blank line in the pack separates them). */
export function stanzas(lines) {
  const out = [[]];
  for (const l of lines) {
    if (l === "") { if (out.at(-1).length) out.push([]); }
    else out.at(-1).push(l);
  }
  return out.filter((s) => s.length);
}

// ---------------------------------------------------------------- Hindi metre
const isCons = (c) => /[\u0915-\u0939\u0958-\u095f]/.test(c); // क–ह, and the letters with a nukta
const LONG_VOWEL = /[आईऊएऐओऔॐ]/;
const SHORT_VOWEL = /[अइउऋ]/;
const LONG_SIGN = /[ाीूेैोौॉ]/;

/** Matras in a word, as Hindi prosody counts them: a short syllable 1, a long one 2; anusvara and a
 * conjunct after it make a syllable long, a chandrabindu doesn't. */
export function matras(word) {
  const w = [...word.normalize("NFC")].filter((c) => /[\u0900-\u0963]/.test(c) && c !== "\u093c");
  const syll = []; // weights
  for (let i = 0; i < w.length; i++) {
    const c = w[i];
    if (LONG_VOWEL.test(c)) syll.push(2);
    else if (SHORT_VOWEL.test(c)) syll.push(1);
    else if (isCons(c)) {
      if (w[i + 1] === "्") { if (syll.length) syll[syll.length - 1] = 2; i++; } // half letter: the one before is long
      else syll.push(1);
    } else if (LONG_SIGN.test(c)) syll[syll.length - 1] = 2;
    else if ((c === "ं" || c === "ः") && syll.length) syll[syll.length - 1] = 2;
  }
  return syll.reduce((a, b) => a + b, 0);
}

// Words that lean on the one before them: a half-line doesn't begin with one.
const LEANS = /^(को|कों|कौं|कौ|का|के|की|कै|में|मैं|से|सें|सों|सौं|ते|तें|तैं|पै|पर|है|हैं|हौ|हौं|री|रे|जू)[,।॥]?$/;

/** A long line in its two halves, broken where the metre pauses: after 13 matras in a doha, 11 in a sortha and in the
 * last four lines of a kundaliya (`pause`), after 16 in the longer lines of pads; in the middle when it is none of
 * these. A comma, or a word that leans on the one before, moves the break to its side. One part when it's short. */
export function halves(line, { pause = 13 } = {}) {
  const text = line.trim();
  if (text.length < 20) return [text];
  const words = text.split(" ");
  const total = matras(text.replace(/ /g, ""));
  const want = Math.abs(total - 24) <= 2 ? pause : total >= 27 && total <= 33 ? 16 : total / 2;
  let sum = 0, at = 1, least = Infinity;
  for (let i = 1; i < words.length; i++) {
    sum += matras(words[i - 1]);
    const off = Math.abs(sum - want);
    const cost = off - (off < 4 && /[,;।॥!?]$/.test(words[i - 1]) ? 2 : 0) + (LEANS.test(words[i]) ? 1.6 : 0);
    if (cost < least) { least = cost; at = i; }
  }
  return [words.slice(0, at).join(" "), words.slice(at).join(" ")];
}

/** Where line `i` of a verse of `n` lines pauses, in matras (see halves). */
export const pauseOf = (i, n, sortha) => (sortha || (n === 6 && i > 1) ? 11 : 13);

// ---------------------------------------------------------------- how a verse sits on the screen
const down = (n) => Math.floor(n * 4) / 4;

/**
 * How large a verse can be and where its lines turn, for a box of width × height px: as large as the longest line
 * allows, and never too tall. A Hindi verse has a second way to stand, each line in its two halves (a doha in four
 * lines); it takes whichever gives the larger letters, but stays in whole lines when those are large already.
 * @param {string[][]} verse stanzas of lines
 * @param {{ measure: (line: string, i: number) => number, width: number, height: number, lead: number, gap?: number,
 *   min: number, max: number, halve?: ((line: string, i: number) => string[]) | null, enough?: number }} o
 *   measure: a line's width when set at 1 px; lead: line height, gap: space between stanzas, both in em;
 *   roomy: how large letters may get when lines run over; halve: how line i breaks in two; enough: letters this large (px) need no halving
 * @returns {{ size: number, wrap: boolean, stanzas: string[][] }} wrap: even at the smallest size a line is too long and has to run over
 */
export function layVerse(verse, { measure, width, height, lead, gap = 0, min, max, halve = null, enough = 27, roomy = min + 4 }) {
  const gaps = (verse.length - 1) * gap;
  const lay = (stanzasOf) => {
    let i = 0;
    const widths = stanzasOf.flatMap((s) => s.map((l) => measure(l, i++)));
    const byWidth = width / Math.max(...widths), byHeight = height / (widths.length * lead + gaps);
    if (byWidth >= min) return { size: down(Math.min(max, byWidth, Math.max(byHeight, min))), wrap: false, stanzas: stanzasOf };
    // too long for one row each: the smallest letters, smaller still only when the rows then are too many; larger again
    // where that breaks no more lines, or when many of them run over anyway (Whitman)
    const over = (size) => widths.map((w) => (w * size <= width ? 1 : Math.ceil((w * size) / (width * 0.94))));
    const rows = (size) => over(size).reduce((n, r) => n + r, 0);
    const fits = (size) => (rows(size) * lead + gaps) * size <= height;
    let size = min;
    while (!fits(size) && size > min - 4) size -= 0.5;
    const many = over(min).filter((r) => r > 1).length > widths.length / 3;
    if (size === min) while (size < roomy && fits(size + 0.5) && (many || rows(size + 0.5) === rows(min))) size += 0.5;
    return { size, wrap: true, stanzas: stanzasOf };
  };
  const whole = lay(verse);
  if (!halve || (!whole.wrap && whole.size >= enough)) return whole;
  let i = 0;
  const cut = verse.map((s) => s.map((l) => halve(l, i++)));
  const widest = Math.max(...cut.flat(2).map((l) => measure(l, 0)));
  // a line no wider than the widest half stays in one piece
  const some = lay(cut.map((s) => s.flatMap((parts) => (parts.length > 1 && measure(parts.join(" "), 0) <= widest ? [parts.join(" ")] : parts))));
  return whole.wrap || some.size > whole.size ? some : whole;
}

/** The size (px) for prose that fills width × height: `length` is its width in one endless line at 1 px. */
export function proseSize({ length, paragraphs, width, height, lead, gap, min, max }) {
  for (let size = max; size > min; size -= 0.25) {
    const rows = (length * size) / (width * 0.95) + paragraphs * 0.6;
    if (rows * lead * size + (paragraphs - 1) * gap * size <= height) return size;
  }
  return min;
}

/** Straight quotation marks, as a web page types them, set as a printer would: “ ” ‘ ’. No other mark or letter changes. */
export function curl(line) {
  return line
    .replace(/(^|[\s(—–-])"(?=[\p{L}\p{N}'‘’])/gu, "$1“").replace(/"/g, "”")
    .replace(/(^|[\s(—–“-])'(?!(?:twas|tis|t|s|em|gainst|mid|neath|tween|twixt|til|till|cause)(?!\p{L}))(?=\p{L})/giu, "$1‘").replace(/'/g, "’");
}

/** An English verse opens with a large first letter, as old books did: `{ cap, rest }`, or null when the line opens with a quotation mark. */
export function dropCap(line) {
  const m = /^([A-Z])(\S*\s+\S.*)$/.exec(line);
  return m ? { cap: m[1], rest: m[2] } : null;
}
