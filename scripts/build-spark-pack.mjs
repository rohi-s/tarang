// Builds public/packs/spark.json: real, sourced facts and pictures for ✨ Spark cards. Nothing here is
// written by hand or by AI: every line is copied from Wikipedia or Wikimedia Commons, with a link back.
//
//   npm run pack:spark
//
// - hooks: "Did you know…" hooks from Wikipedia's DYK archive (each one is cited in its article),
//   sorted by keywords into music / science / dark / history / weird. Text CC BY-SA 4.0.
// - unusual: Wikipedia:Unusual articles: Wikipedians' one-line teaser, then the article's first
//   sentences (CC BY-SA 4.0), with its lead picture when that's a free Commons file.
// - years: Commons featured pictures of historical events, with the year their gallery gives.
// - instruments: an instrument's lead picture (free Commons files only) and its article's first lines.
//
// Polite with Wikimedia (as it asks): one request at a time, ~1/s, backs off on 429, a User-Agent
// with the repo link. Dark facts stay as text; pictures of dead bodies or executions are skipped, and
// sexual violence, suicide and genocide are left out entirely.
import { writeFileSync, mkdirSync } from "node:fs";
import { commonsText, shortArtist } from "./commons-text.mjs";

const UA = "TarangPackBuilder/0.1 (https://github.com/rohi-s/tarang)";
const ALLOWED = /^(Public domain|PDM-owner|CC0|CC BY 1\.0|CC BY 2\.0|CC BY 2\.5|CC BY 3\.0|CC BY 4\.0|CC BY-SA 1\.0|CC BY-SA 2\.0|CC BY-SA 2\.5|CC BY-SA 3\.0|CC BY-SA 4\.0)$/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wget(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`Still refused: ${url}`);
}
const api = (host, params) => wget(`https://${host}/w/api.php?` + new URLSearchParams({ format: "json", formatversion: "2", ...params }));
const wikitext = async (host, page) => (await api(host, { action: "parse", page, prop: "wikitext", redirects: "1" })).parse.wikitext;

// ---------------------------------------------------------------- wikitext → plain text
const SIMPLE_TEMPLATES = [
  [/\{\{-\?\}\}/g, "?"], [/\{\{`s\}\}/g, "’s"], [/\{\{\s*(nbsp|thinsp)\s*\}\}/gi, " "], [/\{\{\s*'"?\s*\}\}/g, "'"],
  [/\{\{\s*(nowrap|nobr|small|lang-?\w*\|[^|}]*|lang\|[^|}]*|transl\|[^|}]*|script\|[^|}]*)\|([^{}]*)\}\}/gi, "$2"],
  [/\{\{\s*(nowrap|nobr)\s*\|([^{}]*)\}\}/gi, "$2"],
];
export function cleanWiki(s) {
  let t = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "");
  for (const [re, to] of SIMPLE_TEMPLATES) t = t.replace(re, to);
  if (/\{\{|\}\}/.test(t)) return null; // a template we don't understand: skip rather than garble
  t = t.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'{2,}/g, "")
    .replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
  t = t.replace(/\s*\((?:[^()]*\bpictured\b[^()]*)\)/gi, "").replace(/\s+/g, " ").trim();
  return t || null;
}

// ---------------------------------------------------------------- what to leave out, how to sort
const NEVER = /\b(rap(e|ed|es|ist|ists)|sexual\w*|sexually|paedophil\w*|pedophil\w*|child abuse|molest\w*|incest|suicid\w*|self-harm|genocide|holocaust|lynch\w*|porn\w*|bestiality)\b/i;
const GORY_PICTURE = /\b(corpse\w*|dead|bodies|body of|execution\w*|executed|hang(ing|ed)|massacre\w*|atrocit\w*|victims?|killed|murder\w*|skull\w*|mutilat\w*)\b/i;
const CATS = [
  ["music", /\b(music\w*|song\w*|album\w*|singer\w*|sang|sings|compos\w*|band|bands|orchestra\w*|opera\w*|symphon\w*|concerto|guitar\w*|piano\w*|violin\w*|drum\w*|raga|raag|sitar|tabla|melod\w*|choir|hymn\w*|jazz|rapper|chart\w*|instrument\w*|lyric\w*|musician\w*|ballad\w*|carnatic|hindustani|bollywood soundtrack|flute|cello|organist)\b/i],
  ["dark", /\b(ghost\w*|haunt\w*|murder\w*|kill\w*|death|died|dead|corpse\w*|skeleton\w*|skull\w*|cursed?|poison\w*|cannibal\w*|plague\w*|execut\w*|beheaded|grave\w*|tomb\w*|coffin\w*|mummif\w*|vampire\w*|witch\w*|demon\w*|exorcis\w*|serial|blood\w*|torture\w*|disappear\w*|mysterious\w*|crypt\w*|bones?)\b/i],
  ["science", /\b(species|scientist\w*|physic\w*|chemi\w*|astronom\w*|planet\w*|star\b|galax\w*|bacteri\w*|virus\w*|fossil\w*|dinosaur\w*|insect\w*|spider\w*|beetle\w*|fungus|fungi|moths?|snail\w*|frog\w*|fish\w*|bird\w*|shark\w*|whale\w*|genus|genes?|genetic\w*|DNA|molecul\w*|atom\w*|volcan\w*|asteroid\w*|comet\w*|telescope\w*|mathematic\w*|theorem|evolution\w*|brain\w*|organism\w*|plant\w*|orchid\w*|mineral\w*|meteor\w*|lizard\w*|snake\w*|ant\b|ants\b|bees?\b|wasp\w*)\b/i],
  ["history", /\b(century|centuries|ancient|medieval|empire|emperor\w*|king\b|kings\b|queen\w*|dynasty|pharaoh\w*|roman\b|romans\b|viking\w*|samurai|mughal\w*|maharaja\w*|sultan\w*|crusade\w*|castle\w*|BC\b|BCE\b)\b/i],
];
export const categoryOf = (text) => (CATS.find(([, re]) => re.test(text)) || ["weird"])[0];
// Adult (not grim) subjects: real articles, shown only with Settings → Jokes → "A bit naughty".
const ADULT = /\b(penis\w*|vagina\w*|genital\w*|testic\w*|sex|sexy|brothel\w*|prostitut\w*|nude|nudity|naked|erotic\w*|condom\w*|masturbat\w*|orgasm\w*|strip(per|tease)\w*|cock|breasts?|nipples?|buttocks|phallic|aphrodisiac\w*|lingerie|bdsm|fetish\w*|semen|sperm|castrat\w*|eunuch\w*|concubine\w*|courtesan\w*|geisha|playboy|pornograph\w*)\b/i;
export const isAdult = (text) => ADULT.test(text);
/** Whole sentences only, up to about max characters (never cut mid-word). */
export function trimSentences(t = "", max = 320) {
  const parts = t.match(/[^.!?]+[.!?]+["'”’)]*(\s|$)/g) || []; // no whole sentence → "" (item left out)
  let out = "";
  for (const x of parts) { if (out && (out + x).length > max) break; out += x; }
  return out.trim();
}
/** Wikipedia intro text without pronunciation and language glosses: "(English: or ; IAST: sitāra)". */
export const cleanExtract = (t = "") => t.replace(/\s*\((?=[^()]*[:;\[])[^()]*\)/g, "").replace(/\s+([,.])/g, "$1").replace(/\s+/g, " ").trim();

// ---------------------------------------------------------------- 1. Did you know… archive
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
async function hooks(nMonths = 6, perCat = 260) {
  const all = [];
  const now = new Date();
  for (let k = 1; k <= nMonths; k++) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    const page = `Wikipedia:Did you know archive/${d.getFullYear()}/${MONTHS[d.getMonth()]}`;
    const wt = await wikitext("en.wikipedia.org", page);
    let n = 0;
    for (const line of wt.split("\n")) {
      if (!/^\*\s*\.\.\.\s*that\b/.test(line)) continue;
      const bold = /'{3,}\s*\[\[([^|\]]+)/.exec(line); // '''[[Article]]''' (or bold italic)
      const text = cleanWiki(line.replace(/^\*\s*/, ""));
      if (!text || !bold || NEVER.test(text) || text.length > 260) continue;
      all.push({ text: text.replace(/^\.\.\.\s*/, "… "), title: bold[1].trim(), cat: categoryOf(text), ...(isAdult(text) ? { adult: true } : {}) });
      n++;
    }
    console.log(`  ${page}: ${n} hooks`);
  }
  // an even spread: up to perCat of each kind, chosen evenly through the months
  const out = [];
  for (const cat of ["music", "science", "dark", "history", "weird"]) {
    const xs = all.filter((h) => h.cat === cat);
    const step = Math.max(1, xs.length / perCat);
    for (let i = 0; i < xs.length && out.filter((h) => h.cat === cat).length < perCat; i += step) out.push(xs[Math.floor(i)]);
  }
  return out.map((h, i) => ({ id: `h${i}`, ...h }));
}

// ---------------------------------------------------------------- 2. unusual articles
const UA_PAGES = ["History", "Science", "Death", "Folklore", "Places and infrastructure", "Popular culture, entertainment and the arts", "Food", "Technology, inventions and products", "Language", "Mathematics and numbers", "Society, economy and law", "Religion and spirituality", "Sports", "Military"];
async function unusual(perPage = 40) {
  const rows = [];
  for (const sub of UA_PAGES) {
    const wt = await wikitext("en.wikipedia.org", `Wikipedia:Unusual articles/${sub}`);
    const found = [];
    const re = /\|-\s*\n\|[^\n]*?'''\[\[([^|\]]+)(?:\|[^\]]*)?\]\]'''[^\n]*\n\|\s*(?:width="\d+%"\s*\|\s*)?([^\n]+)/g;
    for (let m; (m = re.exec(wt));) {
      const teaser = cleanWiki(m[2].replace(/^\s*((rowspan|colspan|style|class|width)="[^"]*"\s*)+\|\s*/, "")); // table cells bring their attributes along
      if (!teaser || NEVER.test(teaser + " " + m[1])) continue;
      found.push({ title: m[1].trim(), teaser, section: sub });
    }
    const step = Math.max(1, found.length / perPage);
    for (let i = 0; i < found.length && i / step < perPage; i += step) rows.push(found[Math.floor(i)]);
    console.log(`  Unusual articles/${sub}: ${found.length} entries`);
  }
  await addArticleInfo(rows);
  return rows.filter((r) => r.extract && !NEVER.test(r.extract))
    .map((r, i) => ({ id: `u${i}`, ...r, ...(isAdult(`${r.title} ${r.teaser} ${r.extract}`) ? { adult: true } : {}) }));
}

/** First sentences and (free) lead picture for each row with a `title`. */
async function addArticleInfo(rows) {
  for (let i = 0; i < rows.length; i += 20) {
    const batch = rows.slice(i, i + 20);
    const d = await api("en.wikipedia.org", {
      action: "query", titles: batch.map((r) => r.title).join("|"), redirects: "1",
      prop: "extracts|pageimages", exintro: "1", explaintext: "1", exsentences: "3", exlimit: "20", piprop: "name", pilimit: "20",
    });
    const redirect = Object.fromEntries((d.query.redirects || []).concat(d.query.normalized || []).map((x) => [x.from, x.to]));
    for (const r of batch) {
      let t = r.title;
      for (let k = 0; k < 3 && redirect[t]; k++) t = redirect[t];
      const pg = d.query.pages.find((p) => p.title === t);
      if (!pg || pg.missing) continue;
      r.title = pg.title;
      r.extract = trimSentences(cleanExtract(pg.extract || "")) || null;
      r.url = `https://en.m.wikipedia.org/wiki/${encodeURIComponent(pg.title.replace(/ /g, "_"))}`;
      if (pg.pageimage) r.imgFile = pg.pageimage;
    }
  }
  await addCommonsPictures(rows.filter((r) => r.imgFile), (r) => r.imgFile, (r, pic) => { r.img = pic; delete r.imgFile; });
  for (const r of rows) delete r.imgFile;
}

/** Commons URL, author and licence for each file; files that aren't free (or not on Commons) get none. */
async function addCommonsPictures(rows, fileOf, put, width = 640) {
  const files = [...new Set(rows.map(fileOf))];
  const info = {};
  for (let i = 0; i < files.length; i += 40) {
    const d = await api("commons.wikimedia.org", {
      action: "query", titles: files.slice(i, i + 40).map((f) => "File:" + f).join("|"),
      prop: "imageinfo", iiprop: "url|extmetadata|mime", iiurlwidth: String(width),
      iiextmetadatafilter: "LicenseShortName|Artist|ImageDescription",
    });
    const norm = Object.fromEntries((d.query.normalized || []).map((x) => [x.to, x.from]));
    for (const p of d.query.pages) {
      const ii = p.imageinfo?.[0];
      if (!ii || p.missing) continue;
      const lic = commonsText(ii.extmetadata?.LicenseShortName?.value || "");
      if (!ALLOWED.test(lic) || !/^image\/(jpeg|png|webp|gif)/.test(ii.mime)) continue;
      const file = (norm[p.title] || p.title).replace(/^File:/, "");
      // (Commons adds utm_* tracking parameters to thumbnail links; they are not needed)
      info[file] = { src: (ii.thumburl || ii.url).replace(/\?utm_.*$/, ""), page: ii.descriptionurl, licence: lic, artist: shortArtist(ii.extmetadata?.Artist?.value || "") || null };
    }
  }
  for (const r of rows) {
    const f = fileOf(r);
    const hit = info[f] || info[f.replace(/_/g, " ")];
    if (hit) put(r, hit);
  }
}

// ---------------------------------------------------------------- 3. guess the year
const YEAR_PAGES = ["Commons:Featured pictures/Historical", "Commons:Featured pictures/Historical/1800s", "Commons:Featured pictures/Historical/1900s"];
async function years() {
  const rows = [];
  for (const page of YEAR_PAGES) {
    const wt = await wikitext("commons.wikimedia.org", page);
    let n = 0;
    for (const line of wt.split("\n")) {
      const m = /^(?:File|Image):([^|]+)\|\s*'''\s*(\d{3,4})\s*'''\s*(?:<br\s*\/?>)?\s*(.*)$/i.exec(line.trim());
      if (!m) continue;
      const caption = cleanWiki(m[3]) || "";
      const year = +m[2];
      if (year < 1000 || year > 2000 || GORY_PICTURE.test(caption + " " + m[1]) || NEVER.test(caption)) continue;
      rows.push({ file: m[1].trim(), year, caption: caption.slice(0, 200) });
      n++;
    }
    console.log(`  ${page}: ${n} dated pictures`);
  }
  await addCommonsPictures(rows, (r) => r.file, (r, pic) => { r.img = pic; });
  return rows.filter((r) => r.img).map((r, i) => ({ id: `y${i}`, year: r.year, caption: r.caption, img: r.img }));
}

// ---------------------------------------------------------------- 4. which instrument?
// [English Wikipedia article, the name to show, group for the wrong options]
const INSTRUMENTS = [
  ["Sitar", "Sitar", "india"], ["Sarod", "Sarod", "india"], ["Sarangi", "Sarangi", "india"], ["Santoor", "Santoor", "india"],
  ["Shehnai", "Shehnai", "india"], ["Bansuri", "Bansuri", "india"], ["Tabla", "Tabla", "india"], ["Mridangam", "Mridangam", "india"],
  ["Saraswati veena", "Saraswati veena", "india"], ["Harmonium", "Harmonium", "india"], ["Pakhavaj", "Pakhavaj", "india"],
  ["Ghatam", "Ghatam", "india"], ["Tanpura", "Tanpura", "india"], ["Esraj", "Esraj", "india"], ["Dilruba", "Dilruba", "india"],
  ["Rudra veena", "Rudra veena", "india"], ["Nadaswaram", "Nadaswaram", "india"], ["Kanjira", "Kanjira", "india"], ["Dhol", "Dhol", "india"],
  ["Ektara", "Ektara", "india"], ["Morsing", "Morsing", "india"], ["Jal tarang", "Jal tarang", "india"], ["Thavil", "Thavil", "india"],
  ["Chenda", "Chenda", "india"], ["Rubab (instrument)", "Rubab", "india"],
  ["Oud", "Oud", "world"], ["Kora (instrument)", "Kora", "world"], ["Erhu", "Erhu", "world"], ["Guzheng", "Guzheng", "world"],
  ["Koto (instrument)", "Koto", "world"], ["Shamisen", "Shamisen", "world"], ["Didgeridoo", "Didgeridoo", "world"], ["Theremin", "Theremin", "world"],
  ["Hang (instrument)", "Hang", "world"], ["Mbira", "Mbira", "world"], ["Bagpipes", "Bagpipes", "world"], ["Accordion", "Accordion", "world"],
  ["Hurdy-gurdy", "Hurdy-gurdy", "world"], ["Balalaika", "Balalaika", "world"], ["Charango", "Charango", "world"], ["Steelpan", "Steelpan", "world"],
  ["Djembe", "Djembe", "world"], ["Ocarina", "Ocarina", "world"], ["Glass harmonica", "Glass harmonica", "world"], ["Nyckelharpa", "Nyckelharpa", "world"],
  ["Duduk", "Duduk", "world"], ["Pipa", "Pipa", "world"], ["Banjo", "Banjo", "world"], ["Mandolin", "Mandolin", "world"], ["Cimbalom", "Cimbalom", "world"],
  ["Alphorn", "Alphorn", "world"], ["Serpent (instrument)", "Serpent", "world"], ["Gamelan", "Gamelan", "world"], ["Kalimba", "Kalimba", "world"],
  ["Harp", "Harp", "orchestra"], ["Harpsichord", "Harpsichord", "orchestra"], ["Celesta", "Celesta", "orchestra"], ["Contrabassoon", "Contrabassoon", "orchestra"],
  ["Oboe", "Oboe", "orchestra"], ["Bassoon", "Bassoon", "orchestra"], ["French horn", "French horn", "orchestra"], ["Tuba", "Tuba", "orchestra"],
  ["Cello", "Cello", "orchestra"], ["Double bass", "Double bass", "orchestra"], ["Viola", "Viola", "orchestra"], ["Clarinet", "Clarinet", "orchestra"],
  ["Saxophone", "Saxophone", "orchestra"], ["Trombone", "Trombone", "orchestra"], ["Xylophone", "Xylophone", "orchestra"], ["Marimba", "Marimba", "orchestra"],
  ["Vibraphone", "Vibraphone", "orchestra"], ["Timpani", "Timpani", "orchestra"], ["Pipe organ", "Pipe organ", "orchestra"], ["Piccolo", "Piccolo", "orchestra"],
];
async function instruments() {
  const rows = INSTRUMENTS.map(([title, name, group]) => ({ title, name, group }));
  await addArticleInfo(rows);
  const out = rows.filter((r) => r.img && r.extract).map((r) => ({ id: `i:${r.name.toLowerCase().replace(/[^a-z]+/g, "-")}`, name: r.name, group: r.group, extract: r.extract, url: r.url, img: r.img }));
  const missing = rows.filter((r) => !r.img || !r.extract).map((r) => r.name);
  if (missing.length) console.log(`  instruments without a free lead picture (left out): ${missing.join(", ")}`);
  return out;
}

// ---------------------------------------------------------------- build
if (process.argv[1]?.endsWith("build-spark-pack.mjs")) {
  console.log("Did you know archive…");
  const h = await hooks();
  console.log("Unusual articles…");
  const u = await unusual();
  console.log("Historical pictures…");
  const y = await years();
  console.log("Instruments…");
  const ins = await instruments();
  mkdirSync("public/packs", { recursive: true });
  const pack = { built: new Date().toISOString().slice(0, 10), hooks: h, unusual: u, years: y, instruments: ins };
  writeFileSync("public/packs/spark.json", JSON.stringify(pack));
  const cats = Object.entries(h.reduce((a, x) => ({ ...a, [x.cat]: (a[x.cat] || 0) + 1 }), {})).map(([k, v]) => `${k} ${v}`).join(", ");
  console.log(`spark.json: ${h.length} hooks (${cats}), ${u.length} unusual (${u.filter((x) => x.img).length} with pictures), ${y.length} dated pictures, ${ins.length} instruments`);
}
