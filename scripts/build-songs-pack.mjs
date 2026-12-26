// Builds public/packs/songs.json: Hindi film songs, bhajans and ghazals with the raag they are based on, for 🎞️ Song
// cards. Facts only (song, film, year, composer, singers, raag); not one line of lyrics.
//
//   npm run pack:songs        (node scripts/build-songs-pack.mjs [--cache <dir>])
//
// Source: English Wikipedia, "List of film songs based on ragas" and the film-song tables in its raga articles
// (CC BY-SA 4.0). Those tables are kept by many hands, so an entry gets in only if
//   - no other row of any of these tables puts the same song in another raag,
//   - scripts/song-picks.mjs names it: songs people know, whose raag isn't in doubt.
// Everything shown about a song comes from the tables; the picks only say which rows, and mend spelling.
//
// Polite with Wikimedia: one request at a time, ~1.1 s apart, backs off on 429/5xx. --cache keeps the raw answers.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const CACHE = process.argv.includes("--cache") ? process.argv[process.argv.indexOf("--cache") + 1] : null;
const LIST = "List of film songs based on ragas";
// raga articles with a film-song table → the raag's id (src/data/raags.js where it is there)
export const ARTICLES = {
  "Ahir Bhairav": "ahir-bhairav", Asavari: "asavari", "Bahar (raga)": "bahar", "Bairagi (raga)": "bairagi", "Bhimpalasi": "bhimpalasi", Bhoopali: "bhoopali", Bihag: "bihag",
  "Brindavani Sarang": "brindavani-sarang", "Desh (raga)": "desh", "Dhani (raga)": "dhani", Hameer: "hameer", Jaijaivanti: "jaijaivanti", "Jog (raga)": "jog", "Kafi (raga)": "kafi",
  "Kedar (raga)": "kedar", Khamaj: "khamaj", "Lalit (raga)": "lalit", Malkauns: "malkauns", "Megh (raga)": "megh", Patdeep: "patdeep", "Pilu (raga)": "pilu", Purvi: "purvi",
  Rageshree: "rageshree", Shivaranjani: "shivaranjani", Sohni: "sohni", "Tilak Kamod": "tilak-kamod", "Todi (raga)": "todi",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wget(url) {
  const file = CACHE && `${CACHE}/${createHash("sha1").update(url).digest("hex")}.json`;
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (!res || res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const json = await res.json();
    if (file) writeFileSync(file, JSON.stringify(json));
    return json;
  }
  throw new Error(`Still refused: ${url}`);
}

// ---------------------------------------------------------------- wikitext
/** Plain text of a table cell: no references, templates, markup; a link keeps its label. */
export function plain(cell) {
  let t = cell.replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[^>]*\/>/gi, "").replace(/<ref[\s\S]*?<\/ref>/gi, "").replace(/<br\s*\/?>/gi, ", ").replace(/<[^>]+>/g, "");
  for (let i = 0; i < 4; i++) t = t.replace(/\{\{[^{}]*\}\}/g, "");
  return t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[https?:\S+ ?([^\]]*)\]/g, "$1").replace(/'{2,}/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").replace(/ ,/g, ",").replace(/^[\s,"“”*]+|[\s,"“”*]+$/g, "").trim();
}
const linkOf = (cell) => /\[\[([^\]|#]+)/.exec(cell.replace(/<ref[\s\S]*?<\/ref>/gi, ""))?.[1]?.trim();

/** The tables of a page as rows of raw cells, with rowspans and colspans filled in: [{ heading, head: string[], rows: string[][] }]. */
export function tables(wikitext) {
  const text = wikitext.replace(/<!--[\s\S]*?-->/g, "");
  const out = [];
  for (const m of text.matchAll(/\{\|[\s\S]*?\n\|\}/g)) {
    const heading = [...text.slice(0, m.index).matchAll(/^=+ *(.*?) *=+ *$/gm)].map((h) => plain(h[1])).slice(-3).join(" / ");
    const grid = [];
    let head = null;
    const carry = []; // column → { left, cell }
    for (const part of m[0].split(/\n\|-[^\n]*/).slice(0)) {
      const lines = part.replace(/^\{\|[^\n]*/, "").replace(/\n\|\}$/, "").split("\n");
      const cells = [];
      let isHead = false;
      for (const line of lines) {
        if (/^\|\+/.test(line)) continue;
        if (/^[|!]/.test(line)) {
          if (line[0] === "!") isHead = true;
          cells.push(...line.slice(1).split(line[0] === "!" ? /!!|\|\|/ : /\|\|/));
        } else if (cells.length) cells[cells.length - 1] += `\n${line}`;
      }
      if (!cells.length) continue;
      const row = [];
      let c = 0;
      const fill = () => { while (carry[c]?.left > 0) { carry[c].left--; row[c] = carry[c].cell; c++; } };
      for (const raw of cells) {
        fill();
        const a = /^((?:[^|[{]|\{\{[^}]*\}\})*?(?:rowspan|colspan|style|align|class|scope|width)\s*=[^|[]*)\|(?!\|)([\s\S]*)$/i.exec(raw);
        const attrs = a ? a[1] : "", cell = a ? a[2] : raw;
        const rs = +(/rowspan\s*=\s*"?(\d+)/i.exec(attrs)?.[1] || 1), cs = +(/colspan\s*=\s*"?(\d+)/i.exec(attrs)?.[1] || 1);
        for (let k = 0; k < cs; k++) { row[c] = cell; if (rs > 1) carry[c] = { left: rs - 1, cell }; c++; }
      }
      fill();
      if (isHead && !head) head = row.map(plain);
      else grid.push(row);
    }
    if (head) out.push({ heading, head, rows: grid });
  }
  return out;
}

/** A song's name reduced so that "Mana Mohana Bade Jhoothe" and "Man Mohana bade jhute" are one. */
export const songKey = (s) => s.toLowerCase().normalize("NFKD").replace(/\(.*?\)/g, "").replace(/[^a-z]/g, "").replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v").replace(/([bcdgjkpst])h/g, "$1").replace(/(.)\1/g, "$1").replace(/n(?=[^aeiou])/g, "n").replace(/y/g, "i").replace(/ii/g, "i").replace(/z/g, "j").replace(/a$/g, "");

/** Every Hindi song row in a page: { song, film, filmPage, year, composer, singers, raag (as written), page }. */
export function songRows(page, wikitext, raagHere) {
  const out = [];
  for (const { heading, head, rows } of tables(wikitext)) {
    const col = (re) => head.findIndex((h) => re.test(h));
    const at = { raag: col(/^r[āa]g/i), song: col(/song/i), film: col(/movie|film|album/i), composer: col(/compos|music/i), singers: col(/singer|artist/i), lang: col(/^lang/i), year: col(/year/i) };
    if (at.song < 0 || at.film < 0) continue;
    for (const row of rows) {
      const get = (k) => (at[k] >= 0 && row[at[k]] ? row[at[k]] : "");
      const lang = plain(get("lang")) || (/Language ?: ?(\w+)/i.exec(heading)?.[1] ?? "");
      const film = plain(get("film")), song = plain(get("song"));
      if (!song) continue;
      out.push({
        song, film: film.replace(/\s*\(.*$/, "").trim(), filmPage: linkOf(get("film")), year: +(/\b(19[2-9]\d|20[0-2]\d)\b/.exec(plain(get("year")) || film || "")?.[1] || /\((19[2-9]\d|20[0-2]\d)/.exec(get("film"))?.[1] || 0) || undefined,
        composer: plain(get("composer")), singers: plain(get("singers")), raag: at.raag >= 0 ? plain(get("raag")) : raagHere, lang, heading, page,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- from rows to cards
const API = (q) => `https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&redirects=1&${q}`;
const SPELL = {
  "Hemanta Kumar Mukhopadhyay": "Hemant Kumar", "Mohammad Rafi": "Mohammed Rafi", "Sachin Dev Burman": "S. D. Burman", "R D Burman": "R. D. Burman", "Mohammed Zahur Khayyam": "Khayyam", "C Ramchandra": "C. Ramchandra",
  "Jagjit singh": "Jagjit Singh", "Ustad Ghulam Ali": "Ghulam Ali", "Kavita Krishnamurthy": "Kavita Krishnamurti", "Shankar Jaikishan": "Shankar-Jaikishan", "Lachhiram Tomar": "Lachhiram", "Lacchiram Tamar": "Lachhiram", "Niyaz Ahmed Khan": "Ustad Niaz Ahmed Khan",
};
/** Names in a cell: "Mukesh (singer) & Lata Mangeshkar" → ["Mukesh", "Lata Mangeshkar"]. */
export const names = (cell) => cell.replace(/\s*\((singer|musician|composer|music director|actor|traditional)\)/gi, "").replace(/&+/g, "&").split(/\s*(?:&|,\s*and |,| and )\s*/).map((s) => s.trim().replace(/[–—]/g, "-").replace(/\b([A-Z])\.(?=[A-Z])/g, "$1. ")).filter((s) => s && !/^(chorus|traditional)$/i.test(s)).map((s) => SPELL[s] || s);
export const slug = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The raags a table's wording names, as ids. */
export function raagIds(text, words) {
  if (words[text]) return [text];
  const found = Object.keys(words).filter((id) => words[id].test(text));
  return found.length ? found : [`?${text}`];
}

/**
 * The picked songs with everything the tables say about them. A pick is refused when a row of the same song and film
 * names another raag, and reported when no row has it.
 */
export function chooseSongs(rows, picks, words) {
  const start = (s, n = 9) => songKey(s).replace(/v/g, "b").slice(0, n), film = (s) => slug(s).replace(/-/g, "");
  const songs = [], refused = [];
  for (const [raag, list] of Object.entries(picks)) for (const [begins, inFilm, title, more = {}] of list) {
    const key = songKey(begins).replace(/v/g, "b");
    const same = rows.filter((r) => film(r.film).startsWith(film(inFilm)) && (songKey(r.song).replace(/v/g, "b").startsWith(key) || start(r.song) === start(begins)));
    const right = same.filter((r) => raagIds(r.raag, words).includes(raag));
    if (!right.length) { refused.push(`${title} (${inFilm}): not in the tables as ${raag}`); continue; }
    const other = same.find((r) => !raagIds(r.raag, words).includes(raag));
    if (other) { refused.push(`${title} (${inFilm}): ${raag}, but also ${other.raag} in "${other.page}"`); continue; }
    // the raga's own article is usually the tidier row
    const r = right.find((x) => !x.page.startsWith("List of")) || right[0];
    const pick = (k) => r[k] || right.map((x) => x[k]).find(Boolean);
    songs.push({ title, film: r.film, filmPage: pick("filmPage"), year: pick("year"), composer: names(pick("composer") || ""), singers: names(pick("singers") || ""), raag, page: r.page, ...more });
  }
  return { songs, refused };
}

const NAMES_OF_FILMS = { "Pahali nazar": "Pehli Nazar", "Geet Gaya Patharon Ne": "Geet Gaya Pattharon Ne", "Haré Rama Haré Krishna": "Hare Rama Hare Krishna", Gazal: "Ghazal", "Main Suhagan Hun": "Main Suhagan Hoon" };

async function main() {
  const { PICKS, NAMES, RAAG_WORDS, RAAG_HI, HI } = await import("./song-picks.mjs");
  if (CACHE) mkdirSync(CACHE, { recursive: true });
  const titles = [LIST, ...Object.keys(ARTICLES)], rows = [];
  for (const title of titles) {
    const page = (await wget(API(`prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(title)}`))).query.pages[0];
    if (page.missing) throw new Error(`No page: ${title}`);
    rows.push(...songRows(title, page.revisions[0].slots.main.content, ARTICLES[title]));
  }
  console.log(`${rows.length} rows in ${titles.length} pages`);
  const { songs, refused } = chooseSongs(rows, PICKS, RAAG_WORDS);
  refused.forEach((r) => console.log("  left out:", r));

  // A film's year is a category of its article ("1961 films").
  const pages = [...new Set(songs.filter((s) => !s.year && s.filmPage).map((s) => s.filmPage))], years = {};
  for (let i = 0; i < pages.length; i += 40) {
    const names = pages.slice(i, i + 40);
    let more = "";
    do {
      const got = await wget(API(`prop=categories&cllimit=500&titles=${encodeURIComponent(names.join("|"))}${more}`));
      const from = Object.fromEntries([...(got.query.normalized || []), ...(got.query.redirects || [])].map((r) => [r.to, r.from]));
      for (const p of got.query.pages) for (const c of p.categories || []) {
        const y = /^Category:(\d{4}) films$/.exec(c.title);
        if (y) for (let t = p.title; t; t = from[t]) { years[t] ||= +y[1]; if (from[t] === t) break; }
      }
      more = got.continue ? `&clcontinue=${encodeURIComponent(got.continue.clcontinue)}&continue=${encodeURIComponent(got.continue.continue)}` : "";
    } while (more);
  }
  const ofFilm = {}; // a film without a link in one row often has one in another
  for (const s of songs) ofFilm[s.film] ||= s.year || years[s.filmPage];
  const count = {};
  for (const s of songs) count[slug(s.title)] = (count[slug(s.title)] || 0) + 1;
  for (const s of songs) if (!HI[s.title]) throw new Error(`No Devanagari for ${s.title}`);
  const pack = {
    source: "English Wikipedia: List of film songs based on ragas, and the film songs in its raga articles", url: `https://en.wikipedia.org/wiki/${LIST.replace(/ /g, "_")}`, licence: "CC BY-SA 4.0",
    names: NAMES, hi: RAAG_HI,
    songs: songs.map((s) => ({
      id: slug(s.title) + (count[slug(s.title)] > 1 ? `-${slug(s.film)}` : ""), title: s.title, hi: HI[s.title], film: NAMES_OF_FILMS[s.film] || s.film, year: s.year || years[s.filmPage] || ofFilm[s.film] || undefined,
      composer: s.composer.join(", "), singers: s.singers, raag: s.raag, page: s.page.replace(/ /g, "_"), quiet: s.quiet,
    })),
  };
  writeFileSync("public/packs/songs.json", JSON.stringify(pack));
  const per = {};
  for (const s of pack.songs) per[s.raag] = (per[s.raag] || 0) + 1;
  console.log(`${pack.songs.length} songs, ${Object.keys(per).length} raags, ${pack.songs.filter((s) => !s.year).length} without a year\n`, per);
}
if (process.argv[1] === new URL(import.meta.url).pathname) await main();
