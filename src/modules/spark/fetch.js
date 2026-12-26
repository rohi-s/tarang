// Fetches today's Spark items (Did you know…, picture of the day) from Wikipedia once a day and keeps
// them on the device, so the feed still has them offline. Parsing and the "positive only" rules are in parse.js (tested).
import { parseDyk, parsePotd, parseSummary } from "./parse.js";

// v2: v1 copies held "born on this day" items, which were dropped
const KEY = "tarang.spark.v2";
const HEADERS = { "Api-User-Agent": "Tarang/0.1 (https://github.com/rohi-s/tarang)" };
const pad = (n) => String(n).padStart(2, "0");

async function getJson(url) {
  const r = await fetch(url, { headers: HEADERS });
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
}

async function fetchDay(d) {
  let featured = null;
  for (const back of [0, 1]) {
    const x = new Date(d.getTime() - back * 86400000);
    try { featured = await getJson(`https://en.wikipedia.org/api/rest_v1/feed/featured/${x.getFullYear()}/${pad(x.getMonth() + 1)}/${pad(x.getDate())}`); break; } catch { /* try the day before */ }
  }
  if (!featured) return [];
  const potd = parsePotd(featured);
  return [...parseDyk(featured), ...(potd ? [potd] : [])];
}

/** Today's items (from the device copy if already fetched today; the last copy when offline). */
export async function loadSpark(now = new Date()) {
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let cached = null;
  try { localStorage.removeItem("tarang.spark.v1"); } catch { /* */ }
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

const told = new Map();
/** The first lines of a Wikipedia article and its picture (only one from Commons, where everything is free). */
export async function summaryOf(title) {
  if (told.has(title)) return told.get(title);
  const j = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
  const story = parseSummary(j);
  if (!story.extract) throw new Error("nothing there");
  told.set(title, story);
  return story;
}
