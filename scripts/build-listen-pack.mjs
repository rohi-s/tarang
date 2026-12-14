// Builds public/packs/listen.json: recordings + paintings for 🎧 Listen cards, all from Wikimedia
// Commons, each with its own licence and author read from the file's metadata (never typed by hand).
// "Why it matters" lines are the first sentences of the work's English Wikipedia article (CC BY-SA 4.0),
// fetched here and credited in the app.
//
//   npm run pack:listen
//
// Only these licences are accepted; anything else stops the build.
const ALLOWED = /^(Public domain|PDM-owner|CC0|CC BY 1\.0|CC BY 3\.0|CC BY 4\.0|CC BY-SA 3\.0|CC BY-SA 4\.0)$/i;
const UA = "TarangPackBuilder/0.1 (https://github.com/rohi-s/tarang)";

import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { commonsText, shortArtist } from "./commons-text.mjs";

// [Commons file, English Wikipedia article for the work, region for painting choice]
const TRACKS = [
  ["Grieg - Peer Gynt Suite No. 1, Op. 46 - I. Morning Mood (Musopen Symphony).flac", "Morning Mood", "world"],
  ["Grieg - Peer Gynt Suite No. 1, Op. 46 - IV. In the Hall of the Mountain King (Musopen Symphony).flac", "In the Hall of the Mountain King", "world"],
  ["Mozart K525 Serenade in G Major 1 - Allegro.ogg", "Eine kleine Nachtmusik", "world"],
  ["The Modena Chamber Orchestra - Vivaldi's Spring, RV 269 - I. Allegro.ogg", "The Four Seasons (Vivaldi)", "world"],
  ["The Modena Chamber Orchestra - Vivaldi's Summer, RV 315 - III. Presto.ogg", "The Four Seasons (Vivaldi)", "world"],
  ["The Modena Chamber Orchestra - Vivaldi's Autumn, RV 293 - I. Allegro.ogg", "The Four Seasons (Vivaldi)", "world"],
  ["The Modena Chamber Orchestra - Vivaldi's Winter, RV 297 - II. Largo.ogg", "The Four Seasons (Vivaldi)", "world"],
  ["Haydn - String Quartet, Op. 64 No. 5 in D major 'The Lark' - I. Allegro moderato (Musopen String Quartet).flac", "String Quartets, Op. 64 (Haydn)", "world"],
  ["Dvořák - String Quartet No. 12 in F major, Op. 96 'American' - I. Allegro ma non troppo (Musopen String Quartet).flac", "String Quartet No. 12 (Dvořák)", "world"],
  ["Antonin Dvorak - symphony no. 9 in e minor 'from the new world', op. 95 - ii. largo.ogg", "Symphony No. 9 (Dvořák)", "world"],
  ["Bach, Johann Sebastian - Suite No.2 in B Minor - X. Badinerie.ogg", "Orchestral suites (Bach)", "world"],
  ["Bach, BWV 147, 10. Jesus bleibet meine Freude.ogg", "Jesu, Joy of Man's Desiring", "world"],
  ["JS Bach - Well Tempered Clavier - Prelude in Fugue No.1 in C major.ogg", "Prelude and Fugue in C major, BWV 846", "world"],
  ["Bach, J S - Goldberg Variations, BWV988 - 01. Aria (Shelley Katz).flac", "Goldberg Variations", "world"],
  ["Ludwig van Beethoven - symphony no. 6 in f major 'pastoral', op. 68 - i. allegro non troppo.ogg", "Symphony No. 6 (Beethoven)", "world"],
  ["Ludwig van Beethoven - sonata no. 14 in c sharp minor 'moonlight', op. 27 no. 2 - i. adagio sostenuto.ogg", "Piano Sonata No. 14 (Beethoven)", "world"],
  ["Chopin Nocturne No. 2 in E Flat Major, Op. 9.ogg", "Nocturnes, Op. 9 (Chopin)", "world"],
  ["Mendelssohn - Symphony No. 4 in A major, Op. 90 'Italian' - I. Allegro vivace (Musopen Symphony).flac", "Symphony No. 4 (Mendelssohn)", "world"],
  ["Suk - Meditation on the Old Czech Chorale Saint Wenceslas, Op. 35a (Musopen String Quartet).flac", "Saint Wenceslas Chorale", "world"],
  ["Handel - Suites for Harpsichord - No.5 in E major - The Harmonious Blacksmith.ogg", "The Harmonious Blacksmith", "world"],
  ["Robert Schumann - scenes from childhood, op. 15 - vii. dreaming.ogg", "Kinderszenen", "world"],
  ["Violin Concerto no. 1 in B flat major K. 207 III. Presto (Mozart) European Archive.ogg", "Violin Concerto No. 1 (Mozart)", "world"],
  ["Strauss, An der schönen blauen Donau.ogg", "The Blue Danube", "world"],
  ["Tchaikovsky - Swan Lake Op.20 - Act II Pt.1.ogg", "Swan Lake", "world"],
  ["Rag Khamaj - NCERT.ogg", "Khamaj", "india"],
  ["Rag Des - NCERT.ogg", "Desh (raga)", "india"],
  ["Rag Bhimpalasi - NCERT.ogg", "Bhimpalasi", "india"],
  ["Rag Darbari Kanhada - NCERT.ogg", "Darbari Kanada", "india"],
  ["Rag Kedar - NCERT.ogg", "Kedar (raga)", "india"],
  ["Rag Poorwi - NCERT.ogg", "Purvi (raga)", "india"],
  ["Rag Jai Jai Wanti - NCERT.ogg", "Jaijaivanti", "india"],
  ["Ustad Abdul Karim Khan- Jamuna Ke Teer - Thumri in Raag Bhairvi.wav", "Abdul Karim Khan", "india"],
  ["Ustad Abdul Karim Khan - Raag Jhinjhoti.ogg", "Abdul Karim Khan", "india"],
  ["Sitar sample yaman.ogg", "Yaman (raga)", "india"],
  ["Kiravani-L Ramakrishnan.ogg", "Kiravani", "india"],
];

const PAINTING_CATS = [
  ["Featured pictures of paintings from France", "world", 18],
  ["Featured pictures of paintings from the Netherlands", "world", 14],
  ["Featured pictures of paintings from Japan", "world", 8],
  ["Featured pictures of paintings from Norway", "world", 6],
  ["Featured pictures of paintings from Italy", "world", 12],
  ["Featured pictures of paintings from the United States", "world", 8],
  ["Featured pictures of paintings from India", "india", 20],
  ["Ragamala paintings in the Brooklyn Museum", "india", 14],
  ["Ragamala paintings in the British Museum", "india", 10],
  ["Ragamala, LACMA", "india", 10],
];

const meta = (em, k, opts) => commonsText(em?.[k]?.value || "", opts);

async function api(params) {
  const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", ...params });
  const res = await wget(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

function licenceOf(em) {
  const lic = meta(em, "LicenseShortName");
  if (!ALLOWED.test(lic)) return null;
  return { name: lic, url: em?.LicenseUrl?.value || null };
}

async function tracks() {
  const out = [];
  for (let i = 0; i < TRACKS.length; i += 10) {
    const batch = TRACKS.slice(i, i + 10);
    const d = await api({
      action: "query", titles: batch.map(([f]) => "File:" + f).join("|"),
      prop: "videoinfo", viprop: "url|size|mediatype|extmetadata|derivatives",
      viextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ImageDescription|Credit|ObjectName|DateTimeOriginal",
    });
    for (const [file, wiki, region] of batch) {
      const page = d.query.pages.find((pg) => pg.title === "File:" + file || pg.title.replace(/_/g, " ") === "File:" + file);
      const vi = page?.videoinfo?.[0];
      if (!vi) throw new Error(`Missing on Commons: ${file}`);
      const em = vi.extmetadata;
      const lic = licenceOf(em);
      if (!lic) throw new Error(`Licence not allowed for ${file}: ${meta(em, "LicenseShortName")}`);
      // a small transcode the phone can stream: MP3 if offered, else Ogg Vorbis, else the original
      const ders = vi.derivatives || [];
      const mp3 = ders.find((x) => /audio\/mpeg/.test(x.type));
      const ogg = ders.find((x) => /ogg/.test(x.type) && /vorbis|opus/i.test(x.type + x.transcodekey));
      const isSmall = /\.(ogg|oga|mp3|opus)$/i.test(file);
      const src = mp3?.src || (isSmall ? vi.url : ogg?.src) || vi.url;
      out.push({
        id: "t" + (out.length + 1),
        file, page: vi.descriptionurl, src, duration: Math.round(vi.duration || 0), region,
        title: cleanTitle(file),
        artist: meta(em, "Artist") || null, credit: meta(em, "Credit") || null, description: meta(em, "ImageDescription").slice(0, 300) || null,
        licence: lic, wiki,
      });
    }
  }
  return out;
}

function cleanTitle(file) {
  return file.replace(/\.(ogg|oga|flac|mp3|wav|opus)$/i, "").replace(/\s*\((Musopen[^)]*|Shelley Katz|Mozart|Mendelssohn)\)\s*/g, " ").replace(/European Archive/, "").replace(/\s+/g, " ").trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Polite fetch for Wikipedia: ~1 request/s, backs off on 429. */
async function wget(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status === 429) { await sleep(15000 * (attempt + 1)); continue; }
    return res;
  }
  throw new Error(`Still rate-limited: ${url}`);
}

const whyCache = new Map();
async function why(title) {
  if (whyCache.has(title)) return whyCache.get(title);
  let res = await wget("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title.replace(/ /g, "_")));
  if (res.status === 404) {
    const s = await (await wget("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ action: "query", list: "search", srsearch: title, srlimit: "1", format: "json" }))).json();
    const found = s.query.search[0]?.title;
    if (!found) throw new Error(`No Wikipedia article for ${title}`);
    console.log(`   (searched "${title}" → "${found}")`);
    res = await wget("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(found.replace(/ /g, "_")));
  }
  if (!res.ok) throw new Error(`Wikipedia ${res.status} for ${title}`);
  const j = await res.json();
  const sentences = (j.extract || "").match(/[^.!?]+[.!?]+(\s|$)/g) || [j.extract || ""];
  let text = "";
  for (const s of sentences) { if ((text + s).length > 260 && text) break; text += s; }
  const out = { text: text.trim(), title: j.title, url: j.content_urls?.desktop?.page };
  whyCache.set(title, out);
  return out;
}

// "Featured pictures of paintings" also holds modern photos (of murals, of painters at work); we want
// old paintings only, each once.
const EXCLUDE = [
  [/Du Faget - Costume designs/, "costume designs; the Artist field names the restorer"],
];
function skipPainting(file, title, artist, date, sofar) {
  const ex = EXCLUDE.find(([re]) => re.test(file));
  if (ex) return ex[1];
  if (/^\d{4}-\d{2}-\d{2}/.test(date)) return "a photo (camera timestamp)";
  const year = +(date.match(/\b(1[0-9]{3}|20[0-9]{2})\b/) || [])[1];
  if (year > 1935) return `dated ${year}`;
  if (/photo|feel free|\(actm\)/i.test(artist + " " + title)) return "a photo";
  if (sofar.some((p) => p.title === title && p.artist === (artist || null) && p.date === (date || null))) return "duplicate";
  return null;
}

async function paintings() {
  const out = [];
  for (const [cat, region, max] of PAINTING_CATS) {
    const d = await api({
      action: "query", generator: "categorymembers", gcmtitle: "Category:" + cat, gcmtype: "file", gcmlimit: "60",
      prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "1080",
      iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|ObjectName|DateTimeOriginal|Credit",
    });
    let n = 0;
    for (const pg of (d.query?.pages || []).sort((a, b) => a.title.localeCompare(b.title))) {
      const ii = pg.imageinfo?.[0];
      if (!ii || n >= max) continue;
      const lic = licenceOf(ii.extmetadata);
      if (!lic || !/\.(jpe?g|png|tiff?)$/i.test(pg.title) || ii.width < 600) continue;
      const title = meta(ii.extmetadata, "ObjectName", { english: true }) || pg.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, "");
      const artist = shortArtist(ii.extmetadata?.Artist?.value || "");
      const date = meta(ii.extmetadata, "DateTimeOriginal");
      const why = skipPainting(pg.title, title, artist, date, out);
      if (why) { console.log(`   skip ${pg.title}: ${why}`); continue; }
      out.push({
        id: "p" + (out.length + 1), region, cat,
        title: title.slice(0, 120), artist: artist.slice(0, 80) || null,
        date: date.slice(0, 60) || null,
        src: ii.thumburl, w: ii.thumbwidth, h: ii.thumbheight, page: ii.descriptionurl, licence: lic,
      });
      n++;
    }
    console.log(`${cat}: ${n}`);
  }
  return out;
}

// --paintings-only keeps the tracks already in the pack and refreshes only the paintings
const PAINTINGS_ONLY = process.argv.includes("--paintings-only");
const t = PAINTINGS_ONLY ? JSON.parse(readFileSync("public/packs/listen.json", "utf8")).tracks : await tracks();
if (!PAINTINGS_ONLY) for (const tr of t) {
  tr.why = await why(tr.wiki);
  console.log(`${tr.id} ${tr.licence.name.padEnd(14)} ${tr.duration}s ${tr.title}\n     why[${tr.why.title}]: ${tr.why.text.slice(0, 140)}`);
}
const ps = await paintings();
mkdirSync("public/packs", { recursive: true });
writeFileSync("public/packs/listen.json", JSON.stringify({ built: new Date().toISOString().slice(0, 10), tracks: t, paintings: ps }, null, 1));
console.log(`${t.length} tracks, ${ps.length} paintings`);
