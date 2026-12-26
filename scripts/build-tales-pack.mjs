// Builds public/packs/tales.json: fables and tales of at most about 170 words for 🌙 Tale cards, each exactly as its
// book prints it, only divided into two or three pages (scripts/tale-picks.mjs says which tales, and where).
//
//   npm run pack:tales        (node scripts/build-tales-pack.mjs [--cache <dir>])
//
// Sources: Project Gutenberg texts of books printed before 1930 whose writer and translator died more than 60 years
// ago (dates below), read from one of its mirrors, as it asks of programs. --cache keeps the books (<number>.txt).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const CACHE = process.argv.includes("--cache") ? process.argv[process.argv.indexOf("--cache") + 1] : null;
const LONGEST = 175; // words

export const BOOKS = {
  aesop: { n: 11339, by: "Aesop", line: "Aesop, in V. S. Vernon Jones's English of 1912", book: "Æsop's Fables", died: "Vernon Jones died in 1955" },
  tolstoy: { n: 38025, by: "Leo Tolstoy", line: "Leo Tolstoy, after an old Indian fable", book: "Fables for Children, translated by Leo Wiener (1904)", died: "Tolstoy died in 1910, Wiener in 1939" },
  gibran: { n: 5616, by: "Kahlil Gibran", line: "Kahlil Gibran, The Madman, 1918", book: "The Madman (1918)", died: "Gibran died in 1931" },
  nasreddin: { n: 16244, by: "Mulla Nasruddin", line: "A story of Mulla Nasruddin, the Cogia of this old translation", book: "The Turkish Jester, translated by George Borrow (1884)", died: "Borrow died in 1881" },
};

async function bookText(n) {
  const file = CACHE && `${CACHE}/${n}.txt`;
  if (file && existsSync(file)) return readFileSync(file, "utf8");
  const dir = `https://gutenberg.pglaf.org/${String(n).slice(0, -1).split("").join("/")}/${n}/`;
  for (const name of [`${n}-0.txt`, `${n}.txt`]) {
    const r = await fetch(dir + name, { headers: { "User-Agent": UA } });
    await new Promise((ok) => setTimeout(ok, 1500));
    if (!r.ok) continue;
    const text = await r.text();
    if (file) { mkdirSync(CACHE, { recursive: true }); writeFileSync(file, text); }
    return text;
  }
  throw new Error(`Gutenberg ${n}: no text file`);
}

/** The book's blocks of text between its Gutenberg header and footer, each on one line; `set in` marks an indented one. */
export function blocks(text) {
  const all = text.replace(/\r/g, ""), from = all.search(/\*\*\* ?START OF/), to = all.search(/\*\*\* ?END OF/);
  return all.slice(from < 0 ? 0 : all.indexOf("\n", from), to < 0 ? undefined : to).split(/\n(?:[ \t]*\n)+/)
    .map((b) => ({ setIn: /^ {3,}\S/.test(b), text: b.trim().replace(/\s+/g, " ") })).filter((b) => b.text && !/^\[Illustration/.test(b.text));
}

const plain = (s) => s.toLowerCase().replace(/[^a-z]+/g, " ").trim();
/** The tale under this title: its paragraphs up to the next title, and the moral the book prints under it. */
export function taleAt(all, title, isTitle) {
  let at = -1;
  all.forEach((b, i) => { if (plain(b.text) === plain(title) && isTitle(b.text)) at = i; }); // the last one: the first is the contents
  if (at < 0) return null;
  const paras = [];
  let moral = null;
  for (let i = at + 1; i < all.length && !isTitle(all[i].text); i++) all[i].setIn && paras.length ? (moral = all[i].text) : paras.push(all[i].text);
  return { paras, moral };
}

/** Typewriter marks → a printer's: curly quotes, dashes; and the underscores that stand for italics go. */
export const printed = (s) => s.replace(/_/g, "").replace(/ ?-- ?/g, "—").replace(/(^|[\s(—“‘])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s(—“])'/g, "$1‘").replace(/'/g, "’").replace(/\.\.\./g, "…").replace(/  +/g, " ");

/** The text divided at the given beginnings: a list of pages, each a list of paragraphs. */
export function pagesOf(paras, cuts, title = "") {
  const text = paras.join("\n"), at = [0];
  for (const c of cuts) {
    const i = text.indexOf(c, at.at(-1) + 1);
    if (i < 0) throw new Error(`${title}: no "${c}"`);
    at.push(i);
  }
  return at.map((from, i) => text.slice(from, at[i + 1]).trim().split("\n").map((p) => printed(p.trim())).filter(Boolean));
}

const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const count = (paras) => paras.join(" ").split(/\s+/).length;

async function main() {
  const picks = await import("./tale-picks.mjs"), tales = [];
  const add = (from, title, tale, cuts) => {
    if (!tale) throw new Error(`${from}: no "${title}"`);
    const words = count(tale.paras);
    if (words > LONGEST) { console.log(`  too long (${words}): ${title}`); return; }
    tales.push({ id: `${from}-${slug(title)}`, title: printed(title), from, pages: pagesOf(tale.paras, cuts, title), ...(tale.moral ? { moral: printed(tale.moral).replace(/([^.!?”])$/, "$1.") } : {}) });
  };
  const capitals = (t) => /^[^a-z]*[A-Z][^a-z]*$/.test(t) && t.length < 90;
  for (const [from, list, isTitle] of [["aesop", picks.JONES, capitals], ["tolstoy", picks.TOLSTOY, capitals]]) {
    const all = blocks(await bookText(BOOKS[from].n));
    for (const [title, ...cuts] of list) add(from, title, taleAt(all, title, isTitle), cuts);
  }
  {
    const all = blocks(await bookText(BOOKS.gibran.n)), start = all.findLastIndex((b) => b.text === "My Friend");
    const heads = (t) => /^[A-Z][A-Za-z' -]{3,40}$/.test(t);
    for (const [title, ...cuts] of picks.GIBRAN) add("gibran", title, taleAt(all.slice(start), title, heads), cuts);
  }
  {
    const all = blocks(await bookText(BOOKS.nasreddin.n));
    for (const [title, start, ...cuts] of picks.NASREDDIN) {
      const found = all.filter((b) => b.text.startsWith(start));
      if (found.length !== 1) throw new Error(`nasreddin: ${found.length} stories start with "${start}"`);
      add("nasreddin", title, { paras: [found[0].text.replace(/to- day/g, "to-day")] }, cuts);
    }
  }
  const books = Object.fromEntries(Object.entries(BOOKS).map(([k, b]) => [k, { by: b.by, line: printed(b.line), book: b.book, died: b.died, url: `https://www.gutenberg.org/ebooks/${b.n}` }]));
  mkdirSync("public/packs", { recursive: true });
  writeFileSync("public/packs/tales.json", JSON.stringify({ source: "Project Gutenberg", licence: "Public domain", books, tales }));
  console.log(`${tales.length} tales:`, Object.keys(BOOKS).map((k) => `${k} ${tales.filter((t) => t.from === k).length}`).join(", "));
  const longest = tales.flatMap((t) => t.pages.map((p, i) => [p.join(" ").length, `${t.id} page ${i + 1}`])).sort((a, b) => b[0] - a[0]).slice(0, 6);
  console.log("longest pages:", longest.map((x) => x.join(" ")).join("; "));
}
if (process.argv[1]?.endsWith("build-tales-pack.mjs")) await main();
