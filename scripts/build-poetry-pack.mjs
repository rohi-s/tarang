// Builds public/packs/poems.json: short public-domain poems for 📜 Poem cards. No line of a poem is typed by
// hand, written or translated by AI: every line is read from its Wikisource page, with a link back.
//
//   npm run pack:poems        (node scripts/build-poetry-pack.mjs [--cache <dir>])
//
// - Hindi (hi.wikisource.org): the verses named in scripts/hindi-picks.mjs, one doha or one short pad to a card, from
//   कविता-कौमुदी, part 1 (ed. Ramnaresh Tripathi, 1918; he died in 1962), रहीम-कवितावली (1926) and
//   भ्रमरगीत-सार (ed. Ramchandra Shukla, 1926; he died in 1941). They are read from the proofread pages of the scanned
//   book (पृष्ठ:…), so the link on a card opens the scan beside the text.
//   What a verse means is Claude's own explanation in simple Hindi, and the card says so; the glosses in the
//   Bhramargeet pads are Shukla's.
//   Not here because the text isn't free: Ghalib in Devanagari (Sardar Jafri's edition of 1958; he died in 2000),
//   Vinay Patrika (Poddar, died 1971), Sant-kavya (Chaturvedi, died 1979), Bihari Satsai (Benipuri's edition, 1948).
// - English (en.wikisource.org): poets dead for more than 60 years (India's term), books published before 1930.
//
// Polite with Wikimedia (as it asks): one request at a time, ~1.1 s apart, backs off on 429/5xx and on network errors.
// --cache keeps the raw answers in a folder, so that a second run asks for nothing twice. A page whose header doesn't
// name the expected poet is skipped, so a wrong page can't slip in under someone's name.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DIVIDE, FIX, KK, KV, RK, SUR, SUR_PAGES, TAGORE, TAGORE_ALONE } from "./hindi-picks.mjs";
import { halves } from "../src/modules/poem/make.js";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const CACHE = process.argv.includes("--cache") ? process.argv[process.argv.indexOf("--cache") + 1] : null;
const HI = "hi.wikisource.org", EN = "en.wikisource.org";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

async function wget(url) {
  const file = CACHE && `${CACHE}/${createHash("sha1").update(url).digest("hex")}.json`;
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    requests++;
    let res;
    try { res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }); }
    catch { await sleep(10000 * (attempt + 1)); continue; } // network hiccup: wait, then try again
    if (res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const json = await res.json();
    if (file) writeFileSync(file, JSON.stringify(json));
    return json;
  }
  throw new Error(`Still refused: ${url}`);
}
const api = (host, params) => wget(`https://${host}/w/api.php?` + new URLSearchParams({ format: "json", formatversion: "2", ...params }));
const rendered = async (host, page) => (await api(host, { action: "parse", page, prop: "text", redirects: "1" })).parse?.text || "";
// Wikitext of many pages, 50 to a request, as { title: text }.
async function wikitexts(host, titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const j = await api(host, { action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: titles.slice(i, i + 50).join("|") });
    for (const p of j.query.pages) out[p.title] = p.revisions?.[0]?.slots?.main?.content ?? "";
  }
  return out;
}
async function allPages(host, prefix) {
  const j = await api(host, { action: "query", list: "allpages", apprefix: prefix, aplimit: "500" });
  return j.query.allpages.map((p) => p.title);
}
const pageUrl = (host, title) => `https://${host}/wiki/${encodeURIComponent(title.replace(/ /g, "_")).replace(/%2F/g, "/")}`;

// ---------------------------------------------------------------- rendered HTML → text
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…" };
export function decode(s) {
  return s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n] ?? m).replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl");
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
export function unshout(line) {
  const m = /^([“"'‘(]?)((?:[A-Z][A-Z’']+|A(?= [A-Z][A-Z’']))(?: [A-Z][A-Z’']+)*)(?=[?!,.;:]? \S*[a-z]|[?!,.;:]? I )/.exec(line);
  return m ? m[1] + m[2][0] + m[2].slice(1).toLowerCase() + line.slice(m[0].length) : line;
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

// ---------------------------------------------------------------- Hindi: a proofread page of a scanned book
const devNum = (n) => String(n).replace(/\d/g, (d) => DEV_DIGITS[d]);
// Letters only, so that a verse is found by its first words whatever the punctuation, spacing or nukta.
const bare = (s) => s.normalize("NFD").replace(/[^\u0900-\u0963]/g, "").replace(/[\u093c\u0964]/g, "").replace(/\u0901/g, "\u0902");

/** The printed lines of a पृष्ठ: page, without its header, footnotes, templates and tags. */
export function pageLines(wikitext) {
  return decode(wikitext.replace(/<noinclude>[\s\S]*?<\/noinclude>/g, "").replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/?poem>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/\{\{(?:gap|dhr|nop|rule|custom rule)[^{}]*\}\}/gi, " ").replace(/\{\{(?:[a-z -]+\|)+/gi, "").replace(/\}\}/g, "").replace(/'{2,}/g, ""))
    .replace(/[\u200b-\u200d\u2060\ufeff\u00ad]/g, "").split("\n")
    .map((l) => l.replace(/^:+/, "").replace(/[\s\u00a0]+/g, " ").replace(/।।/g, "॥").replace(/ ([,।॥?!])/g, "$1").trim()).filter(Boolean);
}

const VERSE_END = /\s*[।॥]?\s*([०-९]+)\s*[।॥]\s*$/;

/** One verse out of a page's lines: from the line that begins with `start` to the line that carries its number
 * (॥५॥), or `count` lines where the book prints no number. `{ lines, n }`, or null. */
export function takeVerse(lines, start, count = 0) {
  const from = lines.findIndex((l) => bare(l).startsWith(bare(start)));
  if (from < 0) return null;
  const out = [];
  for (const l of lines.slice(from)) {
    const end = VERSE_END.exec(l);
    out.push(end ? `${l.slice(0, end.index).trim()}॥` : l);
    if (end) return { lines: out, n: +toAscii(end[1]) };
    if (out.length === count) return { lines: out, n: 0 };
    if (out.length > 20) return null;
  }
  return null;
}

/** The pads of भ्रमरगीत-सार by number: `{ raag, lines, words }`, the words being the editor's own footnotes. */
export function numberedPads(texts) {
  const all = texts.map((t) => t.replace(/<noinclude>[\s\S]*?<\/noinclude>/g, "")).join("\n");
  const pads = {};
  for (const m of all.matchAll(/<section begin="?(\d+)"? ?\/>([\s\S]*?)<section end="?\1"? ?\/>/g)) pads[m[1]] = `${pads[m[1]] || ""}\n${m[2]}`;
  return Object.fromEntries(Object.entries(pads).map(([n, t]) => {
    const words = [...t.matchAll(/<ref>([\s\S]*?)<\/ref>/g)].map((m) => m[1].replace(/\s+/g, " ").trim().split("=")).filter((w) => w.length === 2 && !/\.\.|…/.test(w[0]) && w[1].length < 90)
      .map(([w, a]) => [w.trim(), a.trim().replace(/।$/, "")]);
    const lines = pageLines(t);
    const raag = /^राग (.+)$/.exec(lines[0])?.[1];
    return [n, { raag, words, lines: (raag ? lines.slice(1) : lines).map((l) => l.replace(VERSE_END, "॥")) }];
  }));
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
  dharmdas: { poet: "Dharmdas", poetNative: "धर्मदास", poetYears: "15th–16th century", lang: "hi" },
  nanak: { poet: "Guru Nanak", poetNative: "गुरु नानक", poetYears: "1469–1539", lang: "hi" },
  surdas: { poet: "Surdas", poetNative: "सूरदास", poetYears: "15th–16th century", lang: "hi" },
  mira: { poet: "Mirabai", poetNative: "मीराबाई", poetYears: "16th century", lang: "hi" },
  tulsi: { poet: "Tulsidas", poetNative: "तुलसीदास", poetYears: "died 1623", lang: "hi" },
  akbar: { poet: "Akbar", poetNative: "अकबर", poetYears: "1542–1605", lang: "hi" },
  dadu: { poet: "Dadu Dayal", poetNative: "दादू दयाल", poetYears: "1544–1603", lang: "hi" },
  raskhan: { poet: "Raskhan", poetNative: "रसखान", poetYears: "16th–17th century", lang: "hi" },
  maluk: { poet: "Malukdas", poetNative: "मलूकदास", poetYears: "17th century", lang: "hi" },
  bihari: { poet: "Bihari", poetNative: "बिहारी", poetYears: "1595–1663", lang: "hi" },
  ghananand: { poet: "Ghananand", poetNative: "घनानंद", poetYears: "18th century", lang: "hi" },
  vrind: { poet: "Vrind", poetNative: "वृंद", poetYears: "1643–1723", lang: "hi" },
  rasnidhi: { poet: "Rasnidhi", poetNative: "रसनिधि", poetYears: "18th century", lang: "hi" },
  ghagh: { poet: "Ghagh", poetNative: "घाघ", poetYears: "17th–18th century", lang: "hi" },
  sahjo: { poet: "Sahjobai", poetNative: "सहजोबाई", poetYears: "18th century", lang: "hi" },
  daya: { poet: "Dayabai", poetNative: "दयाबाई", poetYears: "18th century", lang: "hi" },
  giridhar: { poet: "Giridhar Kaviray", poetNative: "गिरिधर कविराय", poetYears: "18th century", lang: "hi" },
  deendayal: { poet: "Deendayal Giri", poetNative: "दीनदयाल गिरि", poetYears: "19th century", lang: "hi" },
  kabiren: { poet: "Kabir", poetYears: "15th century", lang: "en" },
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
  housman: { poet: "A. E. Housman", poetYears: "1859–1936", lang: "en", by: /Housman/ },
  yeats: { poet: "W. B. Yeats", poetYears: "1865–1939", lang: "en", by: /Yeats/ },
  teasdale: { poet: "Sara Teasdale", poetYears: "1884–1933", lang: "en", by: /Teasdale/ },
  naidu: { poet: "Sarojini Naidu", poetYears: "1879–1949", lang: "en", by: /Naidu/ },
  crane: { poet: "Stephen Crane", poetYears: "1871–1900", lang: "en", by: /Crane/ },
  millay: { poet: "Edna St. Vincent Millay", poetYears: "1892–1950", lang: "en", by: /Millay/ },
  hopkins: { poet: "Gerard Manley Hopkins", poetYears: "1844–1889", lang: "en", by: /Hopkins/ },
  whitman: { poet: "Walt Whitman", poetYears: "1819–1892", lang: "en", by: /Whitman/ },
  stevenson: { poet: "Robert Louis Stevenson", poetYears: "1850–1894", lang: "en", by: /Stevenson/ },
  thomas: { poet: "Edward Thomas", poetYears: "1878–1917", lang: "en", by: /Thomas/ },
  davies: { poet: "W. H. Davies", poetYears: "1871–1940", lang: "en", by: /Davies/ },
  tennyson: { poet: "Alfred Tennyson", poetYears: "1809–1892", lang: "en", by: /Tennyson/ },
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
  ["davies", "Leisure (Davies)", "Leisure"],
  ["tennyson", "Demeter and other poems/Crossing the Bar"],
];

// From Tagore's Stray Birds (1916): sayings of a line or two, by number.
const STRAY = [1, 6, 9, 12, 18, 23, 30, 35, 43, 45, 48, 53, 57, 58, 65, 69, 75, 82, 83, 86, 93, 95, 100, 102, 109, 123, 124, 126, 127, 130, 134, 146, 153, 154, 160, 163, 171, 172, 176, 184, 193, 202, 231, 235, 237];

// More short poems, by book: [poet, book, [page, title when the page's own name won't do]…]. Books printed before 1930.
const BOOKS = [
  ["housman", "A Shropshire Lad/", ["Loveliest of trees, the cherry now", "When I was one-and-twenty", "Into my heart an air that kills", "With rue my heart is laden",
    "Oh, when I was in love with you", "From far, from eve and morning", "Look not in my eyes, for fear", "White in the moon the long road lies"]],
  ["yeats", "The Wind Among the Reeds/", ["Aedh wishes for the Cloths of Heaven", "The Song of the old Mother", "Into the Twilight", "The Moods", "The Fiddler of Dooney", "Aedh tells of the Rose in his Heart"]],
  ["yeats", "The Wild Swans at Coole (Collection)/", ["A Deep-Sworn Vow", "Memory", "The Balloon of the Mind", "An Irish Airman Foresees his Death", "To a Squirrel at Kyle-na-gno", "On Being Asked for a War Poem"]],
  ["teasdale", "Flame and Shadow/", ['"There Will Come Soft Rains"', '"Let It Be Forgotten"', "Blue Squills", "Moonlight", "Thoughts", "The Coin", "Alone", "Winter Stars", "Stars", "Faces"]],
  ["teasdale", "Rivers to the Sea (Collection)/", ["The Look", "I Shall Not Care", "Night in Arizona", "Joy", "April", "Debt", "The Kiss", "Morning", "Gifts"]],
  ["naidu", "The Golden Threshold/", ["Folk Songs/Palanquin-Bearers", "Folk Songs/Cradle-Song", "Folk Songs/Indian Weavers", "Songs for Music/Autumn Song", "Songs for Music/Alabaster", "Poems/Life", "Poems/Past and Future"]],
  ["naidu", "The Bird of Time/", ["Songs of Life/Transience", "Songs of the Springtime/Golden Cassia"]],
  ["crane", "The Black Riders & Other Lines/", ["In the Desert", "I Saw a Man Pursuing the Horizon", '"Think as I think," said a man', "A man saw a ball of gold in the sky", "I stood upon a high place,",
    "If I should cast off this tattered coat", "A learned man came to me once", "There was a man who lived a life of fire", "Many workmen", "The ocean said to me once"]],
  ["crane", "War is Kind & Other Lines/", ["A Man Said to the Universe"]],
  ["millay", "A Few Figs from Thistles (Harper & Brothers, 1922)/", ["First Fig", "Second Fig", "Grown-Up", "Thursday", "The Unexplorer", "Midnight Oil", "The Philosopher"]],
  ["hopkins", "Poems of Gerard Manley Hopkins/", ["Pied Beauty", "Heaven—Haven", "Spring and Fall", "God's Grandeur", "Spring", "Inversnaid", "Repeat that, repeat"]],
  ["whitman", "Leaves of Grass (1882)/", ["By the Roadside/When I Heard the Learn'd Astronomer", "By the Roadside/A Farm Picture", "By the Roadside/The Runner", "By the Roadside/Mother and Babe", "By the Roadside/O Me! O Life!",
    "By the Roadside/Gliding o'er All", "By the Roadside/The Dalliance of the Eagles", "Autumn Rivulets/My Picture-Gallery", "Whispers of Heavenly Death/A Noiseless Patient Spider", "Inscriptions/To You"]],
  ["stevenson", "Underwoods (Stevenson)/", ["Requiem"]],
  ["stevenson", "A Child's Garden of Verses/", ["Happy Thought", "Rain", "Windy Nights", "Bed in Summer", "Where Go the Boats?", "At the Sea-Side", "The Swing", "Auntie's Skirts", "Time to Rise", "Looking Forward", "Autumn Fires", "The Cow"]],
  ["thomas", "Poems (Edward Thomas, 1917)/", ["Thaw", "Tall Nettles", "Cock-crow", "In Memoriam", "Adlestrop", "Like the touch of rain", "The Owl", "The Penny Whistle", "It rains"]],
  ["frost", "North of Boston/", ["The Pasture"]],
  ["frost", "A Boy's Will/", ["Now Close the Windows", "Flower-Gathering", "In Neglect", "Stars"]],
  ["frost", "Mountain Interval/", ["A Patch of Old Snow", "A Time to Talk", "Range-finding", "Hyla Brook"]],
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

const SUR_BOOK = "पृष्ठ:भ्रमरगीत-सार.djvu/";
const SCANS = [
  { key: "kk", picks: KK, pages: "पृष्ठ:कविता-कौमुदी 1.pdf/", book: "कविता-कौमुदी" },
  { key: "kv", picks: KV, pages: "पृष्ठ:कबीर वचनावली.djvu/", book: "कबीर वचनावली" },
];

// Slips of the transcription, put right where the scan of that page shows it, and words the old press set without
// a space between them (scripts/hindi-picks.mjs has both lists).
export function mend(lines, page) {
  let text = lines.join("\n");
  for (const [wrong, right] of [...(FIX[page] || []), ...(DIVIDE[page] || [])]) {
    if (!text.includes(wrong)) throw new Error(`${page}: "${wrong}" isn't on the page any more`);
    text = text.replace(wrong, right);
  }
  return text.split("\n");
}

// A verse is called by its first half-line.
const KABIR_BOOK = "Page:One Hundred Poems of Kabir - translated by Rabindranath Tagore, Evelin Underhill.pdf/";
/** One Hundred Poems of Kabir by number, English only: every poem starts with its original in italics or roman letters, and
 * the translation begins at the word set in small capitals. */
export function kabirInEnglish(texts) {
  const all = {};
  for (const t of texts) for (const m of t.replace(/<noinclude>[\s\S]*?<\/noinclude>/g, "").matchAll(/<section begin="([IVXLC]+)" ?\/>([\s\S]*?)<section end="\1" ?\/>/g)) all[m[1]] = `${all[m[1]] || ""}\n${m[2]}`;
  const out = {};
  for (const [n, t] of Object.entries(all)) {
    const at = t.indexOf("{{sc|");
    if (at < 0) continue;
    const text = t.slice(t.lastIndexOf("\n", at) + 1).replace(/<nowiki>[\s\S]*$/, "").replace(/\{\{sc\|([^{}]*)\}\}/g, "$1").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/start=follow\|/g, "")
      .replace(/<br ?\/?>/g, "").replace(/\{\{(?:dhr|nop|gap|block center\/[se]|hin\/[se])[^{}]*\}\}/g, "").replace(/\{\{[a-z ]+\|(?:1em\|)?/g, "").replace(/[{}]/g, "").replace(/''/g, "");
    const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim());
    while (lines.at(-1) === "") lines.pop();
    out[n] = lines.filter((l, i) => l || lines[i - 1]);
    out[n][0] = unshout(out[n][0]).replace(/^IT\b/, "It").replace(/^MY\b/, "My");
  }
  return out;
}

/** Stray Birds out of its scanned pages' wikitext, in order: number → lines. */
export function strayBirds(texts) {
  const parts = texts.join("\n").replace(/<noinclude>[\s\S]*?<\/noinclude>/g, "").split(/\{\{ph\|(\d+)\}\}/), out = {};
  for (let i = 1; i < parts.length; i += 2) {
    out[parts[i]] = parts[i + 1].replace(/\{\{(?:smallcaps|sc)\|([^{}]*)\}\}/g, "$1").replace(/\{\{(?:block left\||ppoem\||nop|dhr)/g, "").replace(/[{}]/g, "").replace(/''/g, "")
      .split("\n").map((l) => l.replace(/^:+/, "").replace(/\s+/g, " ").trim()).filter(Boolean);
  }
  return out;
}

const callIt = (lines) => (lines[0].length < 40 && lines.length > 2 ? lines[0] : halves(lines[0])[0]).replace(/[\s,;।॥?!]+$/, "");

export async function hindi(add, problems) {
  const kabirPages = Array.from({ length: 50 }, (_, i) => `${KABIR_BOOK}${i + 15}`), kabirTexts = await wikitexts(EN, kabirPages);
  const kabir = kabirInEnglish(kabirPages.map((p) => kabirTexts[p] || ""));
  const kabirPage = (n) => `https://${EN}/wiki/One_Hundred_Poems_of_Kabir/${n}`;
  const verse = (id, who, lines, page, book, extra) => add({
    ...poem(id, who, callIt(lines), lines, HI, page), book, ...extra, ...(TAGORE[id] ? { tr: { lines: kabir[TAGORE[id]], by: "Rabindranath Tagore", year: 1915, url: kabirPage(TAGORE[id]) } } : {}),
  });
  const wordsOf = (words) => (words ? { words: Object.entries(words) } : {});

  // कविता-कौमुदी and कबीर वचनावली: each verse from its page (and the next one, where it runs over)
  for (const { key, picks, pages, book } of SCANS) {
    const texts = await wikitexts(HI, [...new Set(picks.flatMap(([, n]) => [n, n + 1]))].map((n) => pages + devNum(n)));
    const read = (n) => mend(pageLines(texts[pages + devNum(n)] || ""), key + n);
    for (const [who, page, start, arth, words, { lines: count = 0, split = false } = {}] of picks) {
      const v = takeVerse([...read(page), ...read(page + 1)], start, count);
      if (!v) { problems.push(`${who}, ${key} page ${page}: "${start}…" not found whole`); continue; }
      const nth = v.n || picks.filter((k) => k[1] === page).findIndex((k) => k[2] === start) + 1;
      verse(who === "kabir" ? `kabir-${key}${v.n}` : `${who}-${page}-${nth}`, who, split ? v.lines.flatMap((l) => halves(l)) : v.lines,
        pages + devNum(page), book, { ...(arth ? { arth } : {}), ...wordsOf(words) });
    }
  }

  // रहीम-कवितावली: dohe, then sorthe
  const missing = new Set(RK.map(([start]) => start));
  for (const [page, prefix] of [["रहीम-कवितावली/दोहे", "rahim-"], ["रहीम-कवितावली/सोरठे", "rahim-s"]]) {
    const dohe = findDohe(await rendered(HI, page));
    for (const [start, arth, words] of RK) {
      const d = dohe.find((x) => bare(x.lines[0]).startsWith(bare(start)));
      if (!d) continue;
      missing.delete(start);
      verse(prefix + d.n, "rahim", mend(d.lines, `rk${d.n}`), page, "रहीम-कवितावली", { ...(prefix === "rahim-s" ? { sortha: true } : {}), ...(arth ? { arth } : {}), ...wordsOf(words) });
    }
  }
  for (const n of TAGORE_ALONE) add({ ...poem(`kabiren-${n.toLowerCase()}`, "kabiren", kabir[n][0].replace(/[\s,.;:!?]+$/, ""), kabir[n], EN, `One Hundred Poems of Kabir/${n}`), by: "in Rabindranath Tagore's English", book: "One Hundred Poems of Kabir" });

  for (const start of missing) problems.push(`Rahim: "${start}…" not found`);

  // भ्रमरगीत-सार: pads with their raag and the editor's glosses
  const padTexts = await wikitexts(HI, SUR_PAGES.map((n) => SUR_BOOK + devNum(n)));
  const at = Object.entries(padTexts);
  const pads = numberedPads(at.map(([, t]) => t));
  for (const [n, arth, extra] of SUR) {
    const pad = pads[n];
    const page = at.find(([, t]) => t.includes(`<section begin="${n}"`))?.[0];
    if (!pad || !page) { problems.push(`Surdas: pad ${n} not found`); continue; }
    verse(`surdas-b${n}`, "surdas", mend(pad.lines, `sur${n}`), page, "भ्रमरगीत-सार", { raag: pad.raag, arth, ...(pad.words.length ? { words: pad.words, wordsBy: "रामचन्द्र शुक्ल" } : {}), ...extra });
  }
}

async function main() {
  const poems = [], problems = [];
  const add = (p) => { if (!poems.some((q) => q.id === p.id)) poems.push(p); };

  await hindi(add, problems);

  // English, from lists and single pages.
  const english = async (who, page, prose = false, title = leaf(page), bookBy = null) => {
    const html = await rendered(EN, page);
    if (!html) { problems.push(`missing: ${page}`); return false; }
    const head = headerText(html);
    if (POETS[who].by && !POETS[who].by.test(head) && !(bookBy && bookBy.test(head))) { problems.push(`header doesn't name ${POETS[who].poet}: ${page}`); return false; }
    const lines = prose ? proseLines(html) : verseLines(html);
    // the title and a note under it, printed over the poem ("There Will Come Soft Rains", "(War Time)")
    if (lines && lines.indexOf("") > 0 && lines.indexOf("") < 3 && !/[a-z]/.test(lines[0]) && slug(lines[0]) === slug(title)) lines.splice(0, lines.indexOf("") + 1);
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
  {
    const pages = Array.from({ length: 85 }, (_, i) => `Page:Stray Birds.djvu/${i + 13}`), texts = await wikitexts(EN, pages);
    const all = strayBirds(pages.map((p) => texts[p] || ""));
    for (const n of STRAY) {
      if (!all[n]?.length) { problems.push(`Stray Birds ${n} not found`); continue; }
      add({ ...poem(`tagore-stray-birds-${n}`, "tagore", `Stray Birds ${n}`, all[n], EN, pages.find((p) => texts[p]?.includes(`{{ph|${n}}}`))), book: "Stray Birds" });
    }
  }
  for (const [who, page, name, bookBy] of SINGLES) {
    const ok = await english(who, page, false, name || leaf(page).replace(/^Sonnet: |^Song \(|["'“”()]/g, "").replace(/; late and soon$|, Sept\. 3, 1803$/, "").trim(), bookBy);
    if (!ok) problems.push(`skipped (too long or unparsed): ${page}`);
  }

  for (const [who, volume, pages] of BOOKS) {
    for (const page of pages) {
      const ok = await english(who, volume + page, false, leaf(page).replace(/^["“]([^"“”]*)["”]$/, "$1").replace(/,$/, ""));
      if (!ok) problems.push(`skipped (too long or unparsed): ${volume}${page}`);
    }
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
