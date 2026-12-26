// A polite, cached fetch for the pack builders: one request at a time, about one a second, backing off when asked to.
// Raw answers are kept in CACHE (default /tmp/tarang-cache), so running a builder again asks nothing twice.
// A run stops asking after MAX_MIN minutes (default 7) and says so: start it again and it carries on.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const CACHE = process.env.CACHE || "/tmp/tarang-cache";
const MAX_MS = (Number(process.env.MAX_MIN) || 7) * 60000;
let gap = 1100; // grows when a server says it is too much
const started = Date.now();
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(CACHE, { recursive: true });

export class OutOfTime extends Error {}

/** The body of `url`, from the cache or the network. binary: a Buffer. Null for 404. */
export async function polite(url, { binary = false, accept = "*/*" } = {}) {
  const file = `${CACHE}/${createHash("sha1").update(url).digest("hex")}`;
  if (existsSync(file)) return readFileSync(file, binary ? null : "utf8");
  for (let attempt = 0; attempt < 6; attempt++) {
    if (Date.now() - started > MAX_MS) throw new OutOfTime("Time for a break: run this again to carry on.");
    await sleep(Math.max(0, last + gap - Date.now()));
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: accept } });
    last = Date.now();
    if (res.status === 429 || res.status >= 500) {
      const wait = Math.max(Number(res.headers.get("retry-after")) || 0, 10 * (attempt + 1));
      if (res.status === 429) gap = Math.min(3000, gap + 400);
      console.log(`   ${res.status}, waiting ${wait} s (${url.slice(8, 60)})`);
      await sleep(wait * 1000);
      continue;
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const body = Buffer.from(await res.arrayBuffer());
    if (body.subarray(0, 9).toString() === '{"error":') { // MediaWiki says "too busy" in an answer that looks like a success
      const { error } = JSON.parse(body);
      if (!/busy|lag|limit|timeout|readonly/i.test(error.code)) throw new Error(`${error.code}: ${error.info} ${url}`);
      const wait = Math.max(Number(res.headers.get("retry-after")) || 0, 15 * (attempt + 1));
      console.log(`   ${error.code}, waiting ${wait} s`);
      await sleep(wait * 1000);
      continue;
    }
    writeFileSync(file, body);
    return binary ? body : body.toString("utf8");
  }
  throw new Error(`Still refused: ${url}`);
}

export const json = async (url, opts) => JSON.parse(await polite(url, { accept: "application/json", ...opts }));

/** One MediaWiki API call. host: "en.wikipedia.org", "commons.wikimedia.org", "www.wikidata.org". */
export const api = (host, params) =>
  json(`https://${host}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", maxlag: "5", ...params })}`);

/** Rows of a Wikidata query, as plain values. */
export async function sparql(query) {
  const d = await json(`https://query.wikidata.org/sparql?${new URLSearchParams({ query, format: "json" })}`, { accept: "application/sparql-results+json" });
  return d.results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace(/^http:\/\/www\.wikidata\.org\/entity\//, "")])));
}

/** `list` in pieces of `n`. */
export const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
