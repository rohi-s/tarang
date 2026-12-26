// Builds public/packs/clips.json: short music videos for 🎬 Clip cards.
//
//   npm run pack:clips
//
// - commons: performance videos from Wikimedia Commons music categories. The licence is read from each
//   file's own metadata and only an allowlist is accepted (PD, PDM, CC0, CC BY, CC BY-SA). 30 s – 10 min.
//   The app plays a small transcode (360p VP9 WebM, or whatever is closest) streamed from Commons.
// - youtube: a short hand-picked list of videos from official channels (the artist's, label's or
//   venue's own). Each id is checked with YouTube's public oEmbed endpoint, which also gives the title
//   and channel name; they are stored exactly as returned. A video that won't embed (oEmbed 401/404)
//   is dropped. The app loads nothing from Google until the user taps, then a youtube-nocookie embed.
//
// Polite with Wikimedia (as it asks): one request at a time, ~1/s, backs off on 429, a plain
// User-Agent. oEmbed calls are one at a time too.
import { writeFileSync, mkdirSync } from "node:fs";
import { commonsText, shortArtist } from "./commons-text.mjs";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const ALLOWED = /^(Public domain|PDM-owner|CC0|CC BY 1\.0|CC BY 2\.0|CC BY 2\.5|CC BY 3\.0|CC BY 4\.0|CC BY-SA 1\.0|CC BY-SA 2\.0|CC BY-SA 2\.5|CC BY-SA 3\.0|CC BY-SA 4\.0)$/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const noUtm = (u = "") => u.replace(/\?utm_.*$/, "");

async function wget(url, { json = true, allow404 = false } = {}) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(1100);
    let res;
    try { res = await fetch(url, { headers: { "User-Agent": UA } }); }
    catch { await sleep(5000 * (attempt + 1)); continue; } // network hiccup: wait and try again
    if (res.status === 429 || res.status >= 500) { await sleep(15000 * (attempt + 1)); continue; }
    if (allow404 && (res.status === 401 || res.status === 403 || res.status === 404)) return null;
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return json ? res.json() : res.text();
  }
  throw new Error(`Still refused: ${url}`);
}
const api = (params) => wget("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", ...params }));

// ---------------------------------------------------------------- 1. Commons
// [category, region, depth (subcategories to follow)]
const CATEGORIES = [
  ["Videos of classical music of India", "india", 1],
  ["Videos of music of India", "india", 1],
  ["Panchavadyam", "india", 0],
  ["Tabla", "india", 0],
  ["Rudra veena", "india", 0],
  ["Indian santoor", "india", 0],
  ["Videos of musical instruments", "world", 1],
  ["Videos of music performances", "world", 1],
  ["Videos of singing", "world", 1],
  ["Videos of organs", "world", 0],
];
// Not music, or not something to watch for a minute (clocks, silent machines, ads, test files).
const NOT_MUSIC = /\b(clock|town ?hall|without soundtrack|silent|running|radio baton|noise|tapping|demo|demonstration|comparison|test|tutorial|lesson|basics|teaching|interview|lecture|unboxing|advert|trailer|birds?|ambience|derby|fans|lungs|slaughter|manifestaci\w*|protest|rally|school|morphometric|vocal tract|well in haiti|usps|klon|ts-?808|flanger|overdrive|pedals?)\b|\.mpg$/i;
// Left out by hand: a licence its own page is unsure of ("believed to be permissible"), and a film
// scene tied to blackface; then a funeral, and a few whose titles say they are not worth a card.
const LEAVE_OUT = /Jolson|Singing Fool|MusicInFuneral|kun afrikanoj|Kantantaj vizitantoj|^(File:)?Spirk|Top Secret Edinburgh|Binbataye|^(File:)?0\d+\.{4}/i;
// Never in the app, whatever its licence: adult material and the like.
const NEVER = /\b(av|porn\w*|erotic\w*|nude|naked|sex\w*|strip\w*)\b|배우|av배우/i;
const INDIA = /\b(India|Indian|Tamil|Kerala|Karnataka|Carnatic|Hindustani|Bengal|Punjab|Rajasthan|Odisha|Assam|Maharashtra|Gujarat|Telangana|Andhra|Manipur|Sitar|Tabla|Veena|Mridang\w*|Miruthangam|Nadaswaram|Shehnai|Santoor|Sarod|Bansuri|Ghatam|Chenda|Thavil|Panchavadyam|Raga|Raag|Dhrupad|Bharatanatyam|Kathak\w*)\b/i;
const MAX_PER_SOURCE = 2; // no more than this from one uploader or one series (keeps the mix varied)

async function members(cat, depth, seen = new Set()) {
  if (seen.has(cat)) return [];
  seen.add(cat);
  const files = [], subs = [];
  let cont = {};
  do {
    const d = await api({ action: "query", list: "categorymembers", cmtitle: "Category:" + cat, cmlimit: "200", cmtype: "file|subcat", ...cont });
    for (const m of d.query?.categorymembers || []) (m.ns === 14 ? subs : files).push(m.title);
    cont = d.continue || null;
  } while (cont);
  if (depth > 0) for (const s of subs) files.push(...await members(s.replace(/^Category:/, ""), depth - 1, seen));
  return files;
}

/** What to play: ~360–480p WebM (src) and a 240p one for slow or data-saver connections (low). */
export function pickSource(vi) {
  const webm = (vi.derivatives || []).filter((d) => /^video\/webm/.test(d.type) && d.height >= 240)
    .sort((a, b) => a.height - b.height);
  const at = (h) => webm.find((d) => d.height === h);
  const main = at(360) || at(480) || webm.find((d) => d.height > 240 && d.height <= 720) || at(240);
  const low = at(240) || main;
  if (main) return { src: noUtm(main.src), low: noUtm(low.src), type: "video/webm" };
  if (/^video\/webm/.test(vi.mime) && vi.size < 40e6) return { src: noUtm(vi.url), low: noUtm(vi.url), type: "video/webm" };
  return null;
}

/** Same performance uploaded twice ("(small)", "-ver2", numbered parts of one series): one key. */
export const dupKey = (title) => title.toLowerCase().replace(/\((small|\d+ of \d+|\d+)\)|-?ver\d+|\b\d+\b/g, " ").replace(/[^\p{L}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 28);

/** "Hardanger Fiddle - St Cecilia's Hall.webm" → "Hardanger Fiddle - St Cecilia's Hall"; tidy shouting. */
export function clipTitle(objectName, fileTitle) {
  let t = (objectName || fileTitle.replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, "")).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/^\(\d+\)\s*/, "").replace(/\bWIKIPEDIA VIDEO\b\s*/i, "");
  if (t === t.toUpperCase() && /[A-Z]{4}/.test(t)) t = t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return t.slice(0, 110);
}

const sourceKey = (artist, title) => (artist || title.split(/\s[-–(]/)[0]).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function commons() {
  const titles = new Map(); // title → region (India wins if a file is in both)
  for (const [cat, region, depth] of CATEGORIES) {
    const files = (await members(cat, depth)).filter((t) => /\.(webm|ogv)$/i.test(t));
    console.log(`${cat}: ${files.length} video files`);
    for (const t of files) if (!titles.has(t) || region === "india") titles.set(t, region);
  }
  const all = [...titles.keys()].filter((t) => !NOT_MUSIC.test(t)).sort();
  console.log(`${all.length} candidates`);
  const out = [], perSource = new Map(), dups = new Set();
  for (let i = 0; i < all.length; i += 20) {
    const d = await api({
      action: "query", titles: all.slice(i, i + 20).join("|"), prop: "videoinfo",
      viprop: "url|size|mime|extmetadata|derivatives", viurlwidth: "640",
      viextmetadatafilter: "LicenseShortName|Artist|ObjectName|ImageDescription|DateTimeOriginal|Categories",
    });
    for (const pg of (d.query?.pages || []).sort((a, b) => a.title.localeCompare(b.title))) {
      const vi = pg.videoinfo?.[0];
      if (!vi) continue;
      const em = vi.extmetadata || {};
      const licence = commonsText(em.LicenseShortName?.value || "");
      const why = !ALLOWED.test(licence) ? `licence ${licence || "?"}`
        : !(vi.duration >= 30 && vi.duration <= 600) ? `length ${Math.round(vi.duration || 0)} s`
        : !vi.thumburl ? "no poster" : !pickSource(vi) ? "no WebM" : null;
      if (why) { console.log(`   skip ${pg.title}: ${why}`); continue; }
      const title = clipTitle(commonsText(em.ObjectName?.value || "", { english: true }), pg.title);
      const artist = shortArtist(em.Artist?.value || "").slice(0, 80) || null;
      const desc = commonsText(em.ImageDescription?.value || "", { english: true });
      const cats = em.Categories?.value || "";
      if (NOT_MUSIC.test(title) || NOT_MUSIC.test(desc.slice(0, 200))) { console.log(`   skip ${pg.title}: not music`); continue; }
      if (LEAVE_OUT.test(`${pg.title} ${title}`)) { console.log(`   skip ${pg.title}: left out by hand`); continue; }
      if (NEVER.test(`${title} ${desc} ${cats}`)) { console.log(`   skip ${pg.title}: never`); continue; }
      const dk = dupKey(title);
      if (dups.has(dk)) { console.log(`   skip ${pg.title}: duplicate`); continue; }
      dups.add(dk);
      const key = sourceKey(artist, title);
      if ((perSource.get(key) || 0) >= MAX_PER_SOURCE) continue;
      perSource.set(key, (perSource.get(key) || 0) + 1);
      out.push({
        id: "c:" + pg.pageid, from: "commons",
        region: titles.get(pg.title) === "india" || INDIA.test(`${pg.title} ${cats} ${desc}`) ? "india" : "world",
        title, artist,
        about: desc && desc.length > 12 && !/uploaded as a part of|contest/i.test(desc) ? trimTo(desc, 200) : null,
        date: commonsText(em.DateTimeOriginal?.value || "").slice(0, 40) || null,
        seconds: Math.round(vi.duration), ...pickSource(vi),
        poster: noUtm(vi.thumburl), w: vi.thumbwidth, h: vi.thumbheight,
        page: vi.descriptionurl, licence,
      });
    }
  }
  return out;
}

const trimTo = (t, max) => {
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return end > 40 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
};

// ---------------------------------------------------------------- 2. YouTube (official channels only)
// [video id, category]. Categories: raag, bhajan, old (old Hindi film songs), desi (newer Indian and South
// Asian songs), live (one-take sessions), classical (Western), pop, rock. Hand-picked from the artists', labels' and NPR's own channels; the build checks each with
// oEmbed and keeps the title and channel name exactly as YouTube gives them.
export const YOUTUBE = [
  // raag: Hindustani and Carnatic, from the festivals' and artists' own channels
  ["xsBPsj5pLH4", "raag"], ["p3xkGRL3UeE", "raag"], ["Y2CAq9ZO5Go", "raag"], ["AQ17yjlFbtc", "raag"], ["-YFcCZGRsdU", "raag"], ["Y3mxXLeC4ag", "raag"],
  ["FHF86aWmnhY", "raag"], ["YeDzQ1xc3uk", "raag"], ["VWPDsvb6n08", "raag"], ["As-ClXicqdY", "raag"], ["nCG72GxBK28", "raag"], ["dv1KDpBfzqw", "raag"],
  ["GX_Zvej_CWQ", "raag"], ["tw_IH7NIPzw", "raag"], ["rFjasQ7y7fg", "raag"], ["vi2YaKqsKXM", "raag"], ["P0R74u72C2c", "raag"], ["YSszGolvI6Y", "raag"],
  ["psQb660ZZr0", "raag"], ["m1SkOi6q7Z0", "raag"], ["DWLFnfaOL3s", "raag"], ["uEqYzdz3Zvg", "raag"], ["7IAivpTR8H8", "raag"], ["bkvuAZ0Uo4k", "raag"],
  ["SRcBb2pxAiE", "raag"], ["PzCZomuHVVQ", "raag"], ["pFenlzgBEns", "raag"], ["7n7hfHL6hAU", "raag"], ["ed4SIvGjqNI", "raag"], ["U4myYpHTmto", "raag"],
  ["yfMHiTIm-zc", "raag"], ["cE9jux6qUII", "raag"], ["-DIQzBKW1qI", "raag"], ["uBTxiXznjg4", "raag"], ["cfsN51vb7tM", "raag"],
  ["CdMZXjsT6Mc", "raag"],
  // bhajans and old film songs, from their labels
  ["w1M15on7cQ8", "bhajan"], ["elIh6Xawb2E", "bhajan"], ["-skQsBXkb50", "bhajan"], ["KBqQH-isAk0", "bhajan"],
  ["1aCWGqUcP3o", "old"], ["rvm_VBRgBMQ", "old"], ["ZSgJ6ssKEJM", "old"], ["sCIiVN0zIGE", "old"],
  ["7SDrjwtfKMk", "desi"], ["a18py61_F_w", "desi"], ["_-65XaYsn8w", "desi"], ["iUUN9cD6bT8", "desi"], ["pEQWnDARLqU", "live"], ["dn_1O3J56E8", "live"],
  // violin
  ["cBNTDlI1-nQ", "live"], ["45xpnTzqSw8", "classical"], ["JY5Km0c8YmE", "classical"], ["MFvdjfPIeDA", "classical"], ["odWyjLVWcl8", "classical"],
  ["T94PHkuydcw", "desi"], ["bzSTpdcs-EI", "desi"], ["BddP6PYo2gs", "desi"], ["YR12Z8f1Dh8", "desi"],
  ["sK7riqg2mr4", "desi"], ["gvyUuxdRdR4", "desi"], ["k4yXQkG2s1E", "desi"], ["2mDCVzruYzQ", "desi"],
  ["x6Q7c9RyMzk", "desi"], ["fRD_3vJagxk", "desi"], ["YxWlaYCA8MU", "desi"], ["5Eqb_-j3FDA", "desi"],
  ["kw4tT7SCmaY", "desi"],
  ["ferZnZ0_rSM", "live"], ["QrR_gm6RqCo", "live"], ["F4neLJQC1_E", "live"], ["Us-TVg40ExM", "live"],
  ["1prweT95Mo0", "classical"], ["uT3SBzmDxGk", "classical"], ["6Dakd7EIgBE", "classical"], ["aHjpOzsQ9YI", "classical"],
  ["kJQP7kiw5Fk", "pop"], ["9bZkp7q19f0", "pop"], ["hT_nvWreIhg", "pop"], ["JGwWNGJdvx8", "pop"],
  ["OPf0YbXqDm0", "pop"], ["60ItHLz5WEA", "pop"], ["YQHsXMglC9A", "pop"], ["hLQl3WQQoQ0", "pop"],
  ["RgKAFK5djSk", "pop"], ["4NRXx6U8ABQ", "pop"], ["3MteSlpxCpo", "pop"], ["RBumgq5yVrA", "pop"], ["YkgkThdzX-8", "pop"],
  ["fJ9rUzIMcZQ", "rock"], ["tAGnKpE4NCI", "rock"], ["hTWKbfoikeg", "rock"], ["1w7OgIMMRc4", "rock"],
  ["btPJPFnesV4", "rock"], ["pAgnJDJN4VA", "rock"],
];

async function youtube() {
  const out = [];
  for (const [id, cat] of YOUTUBE) {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`;
    const o = await wget(url, { allow404: true });
    if (!o?.title) { console.log(`   drop ${id}: oEmbed refused (deleted, private or no embedding)`); continue; }
    out.push({ id: "y:" + id, from: "youtube", yt: id, cat, title: o.title, channel: o.author_name, channelUrl: o.author_url, page: `https://www.youtube.com/watch?v=${id}` });
    console.log(`   ok ${id}  ${o.author_name} — ${o.title}`);
  }
  return out;
}

// ---------------------------------------------------------------- write
if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv[2];
  const old = await import("node:fs").then((fs) => { try { return JSON.parse(fs.readFileSync("public/packs/clips.json", "utf8")); } catch { return {}; } });
  const pack = {
    built: new Date().toISOString().slice(0, 10),
    commons: only === "--youtube-only" ? old.commons || [] : await commons(),
    youtube: only === "--commons-only" ? old.youtube || [] : await youtube(),
  };
  mkdirSync("public/packs", { recursive: true });
  writeFileSync("public/packs/clips.json", JSON.stringify(pack));
  console.log(`commons ${pack.commons.length} (india ${pack.commons.filter((c) => c.region === "india").length}), youtube ${pack.youtube.length}`);
}
