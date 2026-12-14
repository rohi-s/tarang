// Fetches today's Spark items from Wikipedia once a day and keeps them on the device, so the feed
// still has them offline. Parsing and the "positive only" rules are in parse.js (tested).
import { parseBirths, parseDyk, parsePotd, attachImageCredits } from "./parse.js";

const KEY = "tarang.spark.v1";
const HEADERS = { "Api-User-Agent": "Tarang/0.1 (https://github.com/rohi-s/tarang)" };
const pad = (n) => String(n).padStart(2, "0");

async function getJson(url) {
  const r = await fetch(url, { headers: HEADERS });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

async function imageCredits(files) {
  if (!files.length) return {};
  const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
    action: "query", format: "json", formatversion: "2", origin: "*", prop: "imageinfo", iiprop: "extmetadata",
    iiextmetadatafilter: "LicenseShortName|Artist", titles: files.slice(0, 50).map((f) => "File:" + f).join("|"),
  });
  const d = await getJson(url);
  const back = Object.fromEntries((d.query?.normalized || []).map((n) => [n.to, n.from]));
  const out = {};
  for (const pg of d.query?.pages || []) {
    const em = pg.imageinfo?.[0]?.extmetadata;
    if (!em) continue;
    const original = (back[pg.title] || pg.title).replace(/^File:/, "");
    out[original] = {
      licence: em.LicenseShortName?.value || "",
      artist: (em.Artist?.value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 100),
    };
  }
  return out;
}

async function fetchDay(d) {
  const mm = pad(d.getMonth() + 1), dd = pad(d.getDate());
  const birthsP = getJson(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/births/${mm}/${dd}`);
  let featured = null;
  for (const back of [0, 1]) {
    const x = new Date(d.getTime() - back * 86400000);
    try { featured = await getJson(`https://en.wikipedia.org/api/rest_v1/feed/featured/${x.getFullYear()}/${pad(x.getMonth() + 1)}/${pad(x.getDate())}`); break; } catch { /* try the day before */ }
  }
  const born = parseBirths(await birthsP).slice(0, 30);
  const credits = await imageCredits(born.map((b) => b.imgFile).filter(Boolean)).catch(() => ({}));
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  const items = [
    ...attachImageCredits(born, credits).map((b) => ({ ...b, day })),
    ...(featured ? parseDyk(featured) : []),
    ...(featured && parsePotd(featured) ? [parsePotd(featured)] : []),
  ];
  return items;
}

/** Today's items (from the device copy if already fetched today; the last copy when offline). */
export async function loadSpark(now = new Date()) {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { /* */ }
  if (cached?.date === today && cached.items?.length) return cached.items;
  try {
    const items = await fetchDay(now);
    if (items.length) localStorage.setItem(KEY, JSON.stringify({ date: today, items }));
    return items;
  } catch {
    return cached?.items || [];
  }
}
