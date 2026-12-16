// Builds public/packs/poems.json: short public-domain poems for 📜 Poem cards. Nothing here is typed
// by hand, written or translated by AI: every line is read from the poem's own Wikisource page (its
// rendered text, because most Wikisource books are transcluded from scanned pages), with a link back.
//
//   npm run pack:poems        (node scripts/build-poetry-pack.mjs)
//
// - Hindi / Urdu (hi.wikisource.org): Rahim's dohe (रहीम-कवितावली, 1926, PD India), Kabir's sakhi
//   (कबीर ग्रंथावली, PD-1996; only the verses, never the modern commentary under them).
//   Not Ghalib: the only typed Devanagari text (दीवान-ए-ग़ालिब) is Sardar Jafri's 1958 edition, and
//   Jafri died in 2000, so the edition is likely still protected in India though the verses aren't.
// - English (en.wikisource.org): Dickinson (Poems, 1890), Shakespeare's sonnets (1883 ed.), Blake
//   (Songs of Innocence and of Experience, 1826), Tagore's Gitanjali (1912), Christina Rossetti,
//   Frost (books from 1916 and 1923), Keats, Wordsworth, Shelley, Henley. All long out of copyright
//   (authors dead more than 60 years, which is India's term, and published before 1930).
//
// Polite with Wikimedia (as it asks): one request at a time, ~1.1 s apart, backs off on 429/5xx and on
// network errors, a User-Agent with the repo link. A page whose header doesn't name the expected poet
// is skipped, so a wrong page can't slip in under someone's name.
import { writeFileSync, mkdirSync } from "node:fs";

const UA = "TarangPackBuilder/0.1 (https://github.com/rohi-s/tarang)";
const HI = "hi.wikisource.org", EN = "en.wikisource.org";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

async function wget(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    requests++;
    let res;
    try { res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }); }
    catch { await sleep(10000 * (attempt + 1)); continue; } // network hiccup: wait, then try again
    if (res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`Still refused: ${url}`);
}
const api = (host, params) => wget(`https://${host}/w/api.php?` + new URLSearchParams({ format: "json", formatversion: "2", ...params }));
const rendered = async (host, page) => (await api(host, { action: "parse", page, prop: "text", redirects: "1" })).parse?.text || "";
async function allPages(host, prefix) {
  const j = await api(host, { action: "query", list: "allpages", apprefix: prefix, aplimit: "500" });
  return j.query.allpages.map((p) => p.title);
}
const pageUrl = (host, title) => `https://${host}/wiki/${encodeURIComponent(title.replace(/ /g, "_")).replace(/%2F/g, "/")}`;

// ---------------------------------------------------------------- rendered HTML → text
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
export function decode(s) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m);
}

// Removes every element (with its children) whose opening tag matches `open`, counting nested tags of
// the same name so the whole block goes.
export function dropElements(html, tag, open) {
  let out = html, guard = 0;
  for (;;) {
    const m = open.exec(out);
    if (!m || guard++ > 500) return out;
    const start = m.index;
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    re.lastIndex = start;
    let depth = 0, end = out.length, t;
    while ((t = re.exec(out))) {
      if (t[0].endsWith("/>")) continue;
      depth += t[1] ? -1 : 1;
      if (depth === 0) { end = t.index + t[0].length; break; }
    }
    out = out.slice(0, start) + out.slice(end);
  }
}

function headerText(html) {
  html = html.replace(/<style[\s\S]*?<\/style>/gi, "");
  const i = html.indexOf('class="ws-header'), j = html.indexOf('class="wst-header-mainblock');
  const k = i >= 0 ? i : j;
  return k < 0 ? "" : decode(html.slice(k, k + 4000).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
}

// Plain text blocks (paragraphs), each a list of lines, without the header, notices, page numbers,
// footnote marks and footnotes.
export function textBlocks(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<sup[\s\S]*?<\/sup>/gi, "");
  h = dropElements(h, "div", /<div[^>]*class="[^"]*\b(ws-header|wst-header-mainblock|ws-noexport|noprint|reflist|references-small|wst-smallrefs|mw-references-wrap)\b[^"]*"[^>]*>/i);
  h = dropElements(h, "span", /<span[^>]*class="[^"]*\b(pagenum|ws-pagenum|ws-noexport)\b[^"]*"[^>]*>/i);
  h = dropElements(h, "ol", /<ol[^>]*class="[^"]*\breferences\b[^"]*"[^>]*>/i);
  h = dropElements(h, "table", /<table\b[^>]*>/i);
  const poemDivs = [...h.matchAll(/<div class="poem"[^>]*>([\s\S]*?)<\/div>/gi)].map((m) => m[1]);
  if (poemDivs.length) h = poemDivs.join("\n</p>\n");
  const text = decode(h.replace(/\s+/g, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d|li|dd|dt)>/gi, "\n\n").replace(/<[^>]+>/g, ""))
    .replace(/[\u200b\u2060\ufeff\u00ad]/g, "").replace(/\u00a0/g, " ");
  return text.split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)).filter((b) => b.length);
}

// "SUCCESS is counted sweetest" → "Success is counted sweetest" (a typesetting habit, not the poem).
function unshout(line) {
  return line.replace(/^([“"'‘(]?)([A-Z][A-Z’']+)\b(?=[?!,.;:]?\s+[A-Za-z][a-z])/, (_, q, w) => q + w[0] + w.slice(1).toLowerCase());
}

const nonBlank = (lines) => lines.filter((l) => l !== "").length;
const chars = (lines) => lines.join("").length;

// ---------------------------------------------------------------- Hindi: dohe and sakhi
const DEV_DIGITS = "०१२३४५६७८९";
const toAscii = (s) => s.replace(/[०-९]/g, (d) => DEV_DIGITS.indexOf(d));
const DOHA_END = /\s*॥\s*([०-९0-9]+)\s*॥\s*$/;

// Every numbered couplet on the page: line 1, then line 2 ending ॥n॥. Commentary paragraphs
// (सन्दर्भ, भावार्थ, शब्दार्थ…) never end in ॥n॥, so they never pair up.
export function findDohe(html) {
  const lines = textBlocks(html).flat();
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const m = DOHA_END.exec(lines[i]);
    if (!m) continue;
    const a = lines[i - 1], b = lines[i].replace(DOHA_END, "॥");
    if (DOHA_END.test(a) || /,$/.test(a) || /[—=↑:]|^\(|[A-Za-z]/.test(a + b) || a.length < 26 || b.length < 26 || a.length > 90 || b.length > 90 || /॰/.test(a + b)) continue; // shorter lines are chaupai or pad lines, not dohe
    if (!/[\u0900-\u097f]/.test(a)) continue;
    out.push({ n: +toAscii(m[1]), lines: [a, b] });
  }
  return out;
}

// Cards of `per` consecutive dohe, spread evenly over the page.
export function groupDohe(dohe, per, want) {
  const groups = [];
  for (let i = 0; i + per <= dohe.length; i++) {
    const g = dohe.slice(i, i + per);
    if (g.every((d, k) => k === 0 || d.n === g[k - 1].n + 1)) groups.push(g);
  }
  const taken = [], used = new Set();
  const step = Math.max(1, groups.length / want);
  for (let x = 0; x < groups.length && taken.length < want; x += step) {
    const g = groups[Math.floor(x)];
    if (g.some((d) => used.has(d.n))) continue;
    g.forEach((d) => used.add(d.n));
    taken.push(g);
  }
  return taken;
}

// ---------------------------------------------------------------- Urdu (Devanagari): ghazals
export function ghazalLines(html) {
  const lines = textBlocks(html).flat().filter((l) => !/^[०-९0-9.\s]+$/.test(l) && /[\u0900-\u097f]/.test(l) && !/[A-Za-z]/.test(l));
  if (lines.length < 4 || lines.length % 2 || lines.some((l) => l.length > 70 || /[—=↑]/.test(l))) return null;
  const out = [];
  lines.forEach((l, i) => { if (i && i % 2 === 0) out.push(""); out.push(l); });
  return out;
}

// ---------------------------------------------------------------- English
// Stanzas are paragraphs of two or more lines; titles, numerals and editorial notes are single lines
// or bracketed and are left out.
export function verseLines(html) {
  const stanzas = textBlocks(html).filter((b) => b.length >= 2 && !/^[[(]/.test(b[0]) && !/^Transcription/i.test(b[0]))
    .map((b) => b.filter((l) => !/^[IVXLC]+\.?$/.test(l)));
  if (!stanzas.length) return null;
  const out = [];
  stanzas.forEach((s, i) => { if (i) out.push(""); out.push(...s); });
  out[0] = unshout(out[0]);
  return out;
}
// Gitanjali is prose poetry: each paragraph is one "line".
export function proseLines(html) {
  const paras = textBlocks(html).filter((b) => b.length === 1 && b[0].length > 30 && !/^[[(]/.test(b[0])).map((b) => b[0]);
  if (!paras.length) return null;
  const out = [];
  paras.forEach((p, i) => { if (i) out.push(""); out.push(p); });
  return out;
}

const POETS = {
  rahim: { poet: "Rahim", poetNative: "रहीम", poetYears: "1556–1627", lang: "hi" },
  kabir: { poet: "Kabir", poetNative: "कबीर", poetYears: "15th century", lang: "hi" },
  raidas: { poet: "Raidas", poetNative: "रैदास", poetYears: "15th–16th century", lang: "hi" },
  ghalib: { poet: "Mirza Ghalib", poetNative: "मिर्ज़ा ग़ालिब", poetYears: "1797–1869", lang: "ur" },
  dickinson: { poet: "Emily Dickinson", poetYears: "1830–1886", lang: "en", by: /Dickinson/ },
  shakespeare: { poet: "William Shakespeare", poetYears: "1564–1616", lang: "en", by: /Shakespeare/ },
  blake: { poet: "William Blake", poetYears: "1757–1827", lang: "en", by: /Blake/ },
  tagore: { poet: "Rabindranath Tagore", poetYears: "1861–1941", lang: "en", by: /Tagore/ },
  rossetti: { poet: "Christina Rossetti", poetYears: "1830–1894", lang: "en", by: /Rossetti/ },
  frost: { poet: "Robert Frost", poetYears: "1874–1963", lang: "en", by: /Frost/ },
  keats: { poet: "John Keats", poetYears: "1795–1821", lang: "en", by: /Keats/ },
  wordsworth: { poet: "William Wordsworth", poetYears: "1770–1850", lang: "en", by: /Wordsworth/ },
  shelley: { poet: "Percy Bysshe Shelley", poetYears: "1792–1822", lang: "en", by: /Shelley/ },
  henley: { poet: "William Ernest Henley", poetYears: "1849–1903", lang: "en", by: /Henley/ },
};

const SONNETS = [18, 29, 30, 33, 55, 60, 64, 65, 71, 73, 94, 104, 106, 116, 130, 138];
const SINGLES = [
  ["rossetti", "Goblin Market and Other Poems (1862)/Remember"],
  ["rossetti", "Goblin Market and Other Poems (1862)/Up-Hill"],
  ["rossetti", "Goblin Market and Other Poems (1862)/A Birthday"],
  ["rossetti", 'Goblin Market and Other Poems (1862)/Song ("When I am dead, my dearest")'],
  ["frost", "New Hampshire, a Poem with Notes and Grace Notes/Fire and Ice"],
  ["frost", "New Hampshire, a Poem with Notes and Grace Notes/Nothing Gold Can Stay"],
  ["frost", "New Hampshire, a Poem with Notes and Grace Notes/Dust of Snow"],
  // this page's header names only the book, New Hampshire (1923), Frost's own collection
  ["frost", "New Hampshire, a Poem with Notes and Grace Notes/Stopping by Woods on a Snowy Evening", null, /New Hampshire \( ?1923 ?\)/],
  ["frost", "Mountain Interval/The Road Not Taken"],
  ["keats", "The Hundred Best Poems (lyrical) in the English language - second series/Bright star, would I were stedfast as thou art"],
  ["keats", "The complete poetical works and letters of John Keats/Sonnet: 'When I have fears that I may cease to be'"],
  ["wordsworth", "Poems, in Two Volumes (Wordsworth, 1807)/Volume 1/The world is too much with us; late and soon"],
  ["wordsworth", "Poems, in Two Volumes (Wordsworth, 1807)/Volume 1/Composed upon Westminster Bridge, Sept. 3, 1803"],
  ["wordsworth", "Poems (Wordsworth, 1815)/Volume 1/My heart leaps up"],
  ["wordsworth", "Poems (Wordsworth, 1815)/Volume 1/She dwelt among the untrodden ways"],
  ["shelley", "Poems That Every Child Should Know/Ozymandias of Egypt", "Ozymandias"],
  ["henley", "Oxford Book of English Verse 1250-1900/Invictus"],
];

// `n` items evenly spread through a list (so not only the A–D of an alphabetical index).
const spread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]));
const leaf = (title) => title.split("/").pop();
const book = (title) => (title.includes("/") ? title.split("/")[0] : null);
const fits = (lines, prose) => lines && nonBlank(lines) >= 2 && nonBlank(lines) <= 20 && lines.length <= 24 && chars(lines) <= (prose ? 700 : 720);

function poem(id, who, title, lines, host, page) {
  const p = POETS[who];
  return {
    id, title, poet: p.poet, ...(p.poetNative ? { poetNative: p.poetNative } : {}), poetYears: p.poetYears, lang: p.lang,
    lines, url: pageUrl(host, page), ...(book(page) ? { book: book(page) } : {}), licence: "Public domain",
  };
}

const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

async function main() {
  const poems = [], problems = [];
  const add = (p) => { if (!poems.some((q) => q.id === p.id)) poems.push(p); };

  // Rahim: 2 dohe per card.
  {
    const page = "रहीम-कवितावली/दोहे";
    const dohe = findDohe(await rendered(HI, page));
    for (const g of groupDohe(dohe, 2, 16)) {
      add(poem(`rahim-${g[0].n}`, "rahim", `Rahim's dohe ${g[0].n}–${g.at(-1).n}`, g.flatMap((d, i) => (i ? ["", ...d.lines] : d.lines)), HI, page));
    }
    console.log(`Rahim: ${dohe.length} dohe found`);
    const spage = "रहीम-कवितावली/सोरठे";
    for (const g of groupDohe(findDohe(await rendered(HI, spage)), 2, 4)) {
      add(poem(`rahim-s${g[0].n}`, "rahim", `Rahim's sorthe ${g[0].n}–${g.at(-1).n}`, g.flatMap((d, i) => (i ? ["", ...d.lines] : d.lines)), HI, spage));
    }
  }

  // Kabir's best-known sakhi, from Kavita Kaumudi (1918): 2 per card.
  {
    const page = "कविता-कौमुदी १/३ कबीर साहब";
    const dohe = findDohe(await rendered(HI, page));
    for (const g of groupDohe(dohe, 2, 22)) {
      add(poem(`kabir-kk${g[0].n}`, "kabir", `Kabir's sakhi ${g[0].n}–${g.at(-1).n}`, g.flatMap((d, i) => (i ? ["", ...d.lines] : d.lines)), HI, page));
    }
    console.log(`Kabir (Kavita Kaumudi): ${dohe.length} sakhi found`);
  }

  // Raidas, from Kavita Kaumudi: his two dohe on one card, and the pads that sit whole on the page
  // (the others are split across scanned pages, so they're left out).
  {
    const page = "कविता-कौमुदी १/४ रैदास";
    const blocks = textBlocks(await rendered(HI, page));
    const starts = (b, s) => b[0].startsWith(s);
    const d1 = blocks.find((b) => starts(b, "हरि सा हीरा")), d2 = blocks.find((b) => starts(b, "रैदास राति"));
    if (d1?.length === 2 && d2?.length === 2) add(poem("raidas-dohe", "raidas", "Raidas's dohe", [...d1, "", ...d2], HI, page));
    else problems.push("Raidas: dohe not found");
    for (const s of ["राम मैं पूजा", "गली गली को जल", "पहले पहरे", "रे चित चेत"]) {
      const b = blocks.find((x) => starts(x, s));
      if (b && b.length <= 12 && /रैदास/.test(b.at(-1)) && /॥$/.test(b.at(-1))) add(poem(`raidas-${blocks.indexOf(b)}`, "raidas", b[0].replace(/[।॥].*$/, "").trim(), b, HI, page));
      else problems.push(`Raidas: pad "${s}…" not found whole`);
    }
  }

  // Kabir: one or two cards of 2 sakhi from each ang (chapter).
  {
    const angs = (await allPages(HI, "कबीर ग्रंथावली/(")).filter((t) => /अंग/.test(t)).slice(0, 8);
    for (const page of angs) {
      const dohe = findDohe(await rendered(HI, page));
      const ang = leaf(page).replace(/^\([०-९]+\)\s*/, "");
      for (const g of groupDohe(dohe, 2, 1)) {
        add(poem(`kabir-${slug(String(angs.indexOf(page)))}-${g[0].n}`, "kabir", `Kabir · ${ang} ${g[0].n}–${g.at(-1).n}`, g.flatMap((d, i) => (i ? ["", ...d.lines] : d.lines)), HI, page));
      }
      if (!dohe.length) problems.push(`Kabir: no sakhi parsed on ${page}`);
    }
  }

  // Ghalib: off (see the top: the Devanagari edition is Jafri's, 1958). Short ghazals (≤ 7 shers),
  // titled by their first line as is the custom, if a clearly public-domain edition turns up.
  if (process.argv.includes("--with-ghalib")) {
    const pages = (await allPages(HI, "दीवान-ए-ग़ालिब/")).sort((a, b) => +toAscii(leaf(a).split(" ")[0]) - +toAscii(leaf(b).split(" ")[0]));
    let got = 0;
    for (const page of pages) {
      if (got >= 18) break;
      const lines = ghazalLines(await rendered(HI, page));
      if (!lines || nonBlank(lines) > 14) continue;
      const n = toAscii(leaf(page).split(" ")[0]);
      add(poem(`ghalib-${n}`, "ghalib", lines[0], lines, HI, page));
      got++;
    }
  }

  // English, from lists and single pages.
  const english = async (who, page, prose = false, title = leaf(page), bookBy = null) => {
    const html = await rendered(EN, page);
    if (!html) { problems.push(`missing: ${page}`); return false; }
    const head = headerText(html);
    if (POETS[who].by && !POETS[who].by.test(head) && !(bookBy && bookBy.test(head))) { problems.push(`header doesn't name ${POETS[who].poet}: ${page}`); return false; }
    const lines = prose ? proseLines(html) : verseLines(html);
    // an anthology may print the poet's name under the poem: that's not a line of it
    if (lines && POETS[who].by.test(lines.at(-1)) && lines.at(-1).length < 40) { lines.pop(); while (lines.at(-1) === "") lines.pop(); }
    if (!fits(lines, prose)) return false;
    add(poem(`${who}-${slug(title)}`, who, title, lines, EN, page));
    return true;
  };

  for (const n of SONNETS) await english("shakespeare", `Shakespeare's Sonnets (1883)/Sonnet ${n}`, false, `Sonnet ${n}`);

  {
    const list = (await allPages(EN, "Poems (Dickinson)/")).filter((t) => !/Prelude|Index|Preface/i.test(t));
    let got = 0;
    for (const page of spread(list, 34)) { if (got >= 22) break; if (await english("dickinson", page)) got++; }
  }
  {
    const list = (await allPages(EN, "Songs of Innocence and of Experience (1826)/Songs of ")).filter((t) => t.split("/").length === 3 && !/Introduction|Frontispiece|Title/i.test(t));
    let got = 0;
    for (const page of list) { if (got >= 12) break; if (await english("blake", page)) got++; }
  }
  {
    let got = 0;
    for (let k = 0; k < 103 && got < 14; k++) {
      const n = ((k * 7) % 103) + 1; // 1, 8, 15, …: from all through the book, not only its start
      if (await english("tagore", `Gitanjali/${n}`, true, `Gitanjali ${n}`)) got++;
    }
  }
  for (const [who, page, name, bookBy] of SINGLES) {
    const ok = await english(who, page, false, name || leaf(page).replace(/^Sonnet: |^Song \(|["'“”()]/g, "").replace(/; late and soon$|, Sept\. 3, 1803$/, "").trim(), bookBy);
    if (!ok) problems.push(`skipped (too long or unparsed): ${page}`);
  }

  mkdirSync("public/packs", { recursive: true });
  const pack = {
    built: new Date().toISOString().slice(0, 10),
    source: "Wikisource (hi.wikisource.org, en.wikisource.org): public-domain texts, read from each page",
    poems,
  };
  writeFileSync("public/packs/poems.json", JSON.stringify(pack));
  const by = (k) => Object.entries(poems.reduce((m, p) => ((m[p[k]] = (m[p[k]] || 0) + 1), m), {})).map(([a, b]) => `${a} ${b}`).join(", ");
  console.log(`${poems.length} poems (${requests} requests)\n by language: ${by("lang")}\n by poet: ${by("poet")}`);
  if (problems.length) console.log("Problems:\n " + problems.join("\n "));
}

if (process.argv[1]?.endsWith("build-poetry-pack.mjs")) await main();
