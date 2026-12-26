// Builds public/packs/look.json: paintings and what there is to see in them (the "look" card).
//
//   CACHE=<folder for raw answers> node scripts/build-look-pack.mjs     (needs ImageMagick for the wall colours)
//
// scripts/look-picks.json names the paintings and, for each, which sentences to show: by how they begin. The sentences
// come unchanged from the painting's English Wikipedia article (CC BY-SA 4.0) or, for most of the Indian ones, from the
// curators of the Cleveland Museum of Art (Open Access, CC0). A sentence that is no longer there leaves the painting out and is reported, so
// nothing can creep in that nobody has read. Who, when and where come from Wikidata (CC0) or the museum; the picture
// from Wikimedia Commons, only with a free licence stated on its page.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { api, chunks, json, polite, OutOfTime } from "./polite.mjs";
import { FREE, pictures, plain } from "./commons.mjs";
import { body, choose, plainWiki, whole } from "./sentences.mjs";

const picks = JSON.parse(readFileSync(new URL("./look-picks.json", import.meta.url), "utf8"));
const OUT = new URL("../public/packs/look.json", import.meta.url);
const problems = [];

/** A dark wall with a little of the painting's own colour in it. */
async function wall(src) {
  const buf = await polite(src.replace(/960px-(?=[^/]*$)/, "330px-"), { binary: true });
  const rgb = execFileSync("magick", ["-[0]", "-resize", "24x24!", "-alpha", "off", "-colorspace", "sRGB", "-depth", "8", "rgb:-"], { input: buf });
  let a = 0, b = 0;
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  for (let i = 0; i < rgb.length; i += 3) {
    const [R, G, B] = [lin(rgb[i]), lin(rgb[i + 1]), lin(rgb[i + 2])];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    a += 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    b += 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  }
  const n = rgb.length / 3, c = Math.hypot(a / n, b / n) || 1e-6;
  const k = Math.min(0.034, c * 0.75) / c;
  return oklch(0.235, (a / n) * k, (b / n) * k);
}
function oklch(L, a, b) {
  const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  return "#" + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, "0"); }).join("");
}

// ---- Wikipedia and Wikidata ----
const YEAR = (t) => Number(/^([+-]\d+)/.exec(t)[1]);
/** Wikidata's date in words: "1656", "c. 1665", "1889–1890", "1640s", "15th century". */
function when(claims) {
  const c = best(claims.P571)[0];
  const v = c?.mainsnak?.datavalue?.value;
  if (!v) return null;
  const q = (id) => c.qualifiers?.[id]?.[0]?.datavalue?.value;
  const circa = q("P1480")?.id === "Q5727902" ? "c. " : "";
  const [from, to] = [q("P580") || q("P1319"), q("P582") || q("P1326")];
  if (from && to && YEAR(from.time) !== YEAR(to.time)) return `${circa}${YEAR(from.time)}–${YEAR(to.time)}`;
  const y = YEAR(v.time);
  if (v.precision >= 9) return `${circa}${y}`;
  if (v.precision === 8) return `${circa}${Math.floor(y / 10) * 10}s`;
  if (v.precision === 7) { const n = Math.ceil(y / 100); return `${n}${["th", "st", "nd", "rd"][n % 10 < 4 && (n < 11 || n > 13) ? n % 10 : 0]} century`; }
  return null;
}
const best = (list = []) => {
  const ok = list.filter((c) => c.rank !== "deprecated" && c.mainsnak?.snaktype === "value" && !c.qualifiers?.P582);
  const top = ok.filter((c) => c.rank === "preferred");
  return top.length ? top : ok;
};
const ids = (list) => best(list).map((c) => c.mainsnak.datavalue.value.id);

async function fromWikipedia() {
  const list = Object.entries(picks.wikipedia || {}).map(([k, p]) => [k.replace(/#.*/, ""), p]); // "Article#2": another picture for the same article
  const q = {}, claims = {};
  for (const b of chunks([...new Set(list.map(([t]) => t))], 50)) {
    const d = await api("en.wikipedia.org", { action: "query", prop: "pageprops", ppprop: "wikibase_item", titles: b.join("|") });
    for (const p of d.query.pages) q[p.title] = p.pageprops?.wikibase_item;
  }
  for (const b of chunks([...new Set(Object.values(q).filter(Boolean))], 50)) {
    const d = await api("www.wikidata.org", { action: "wbgetentities", ids: b.join("|"), props: "claims" });
    for (const [id, e] of Object.entries(d.entities)) claims[id] = e.claims;
  }
  const label = {};
  const named = [...new Set(Object.values(claims).flatMap((c) => [...ids(c.P170), ...ids(c.P195), ...ids(c.P276)]))];
  for (const b of chunks(named, 50)) {
    const d = await api("www.wikidata.org", { action: "wbgetentities", ids: b.join("|"), props: "labels", languages: "en|mul" });
    for (const [id, e] of Object.entries(d.entities)) label[id] = e.labels?.en?.value || e.labels?.mul?.value;
  }
  const wikitext = {};
  for (const b of chunks([...new Set(list.map(([t]) => t))], 40)) {
    let more = {};
    do {
      const d = await api("en.wikipedia.org", { action: "query", prop: "revisions", rvprop: "content", rvslots: "main", titles: b.join("|"), ...more });
      for (const p of d.query.pages) wikitext[p.title] ??= p.revisions?.[0]?.slots?.main?.content;
      more = d.continue;
    } while (more);
  }
  const rows = [];
  for (const [article, p] of list) {
    const c = claims[q[article]] || {};
    let text;
    try {
      text = plain(choose(body(plainWiki(wikitext[article] || "")).map(plain), p.say)).replace(/ \(see [^()]*(above|below)\)/g, "");
      if (!whole(text)) throw new Error("a chosen sentence has a gap");
    } catch (e) { problems.push(`${article}: ${e.message}`); continue; }
    rows.push({
      id: p.id || q[article], from: "wikipedia", article, region: p.region || "world",
      title: p.title || article.replace(/ \([^)]*\)$/, ""),
      artist: p.artist !== undefined ? p.artist : ids(c.P170).slice(0, 2).map((x) => label[x]).filter(Boolean).join(" and ") || null,
      date: p.date !== undefined ? p.date : when(c),
      where: p.where !== undefined ? p.where : (label[ids(c.P195)[0]] || label[ids(c.P276)[0]])?.replace(/^Department of .* of the Louvre$/, "Louvre") || null,
      text, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, "_"))}`,
      file: p.file || best(c.P18)[0]?.mainsnak.datavalue.value,
    });
  }
  const found = await pictures(rows.map((r) => r.file).filter(Boolean));
  return rows.map(({ file, ...r }) => ({ ...r, ...found[file] }));
}

// ---- The Cleveland Museum of Art ----
async function fromCleveland() {
  const list = Object.entries(picks.cleveland || {});
  const found = await pictures(list.map(([, p]) => p.file).filter(Boolean));
  const rows = [];
  for (const [acc, p] of list) {
    const { data: m } = await json(`https://openaccess-api.clevelandart.org/api/artworks/${acc}`);
    if (m.share_license_status !== "CC0") { problems.push(`${acc}: not CC0`); continue; }
    if (!found[p.file]) { problems.push(`${acc}: not on Commons`); continue; }
    let text;
    try { text = p.say.map((s) => (s === "?" ? plain(m.did_you_know) : choose(plain(m.description), [s]))).join(" "); } catch (e) { problems.push(`${acc}: ${e.message}`); continue; }
    rows.push({
      id: `cma-${acc}`, from: "cma", region: p.region || "india", title: p.title || plain(m.title), artist: p.artist || null,
      date: plain(m.creation_date).replace(/^c (?=\d)/, "c. ").replace(/;.*$/, "").replace(/, mounted.*$/, ""), where: `${p.school}. Cleveland Museum of Art`,
      text, url: m.url || `https://clevelandart.org/art/${acc}`, ...found[p.file],
    });
  }
  return rows;
}

try {
  const rows = [...await fromWikipedia(), ...await fromCleveland()];
  const paintings = [];
  for (const r of rows) {
    if (!r.src) { problems.push(`${r.title}: no picture`); continue; }
    if (!FREE.test(r.licence)) { problems.push(`${r.title}: licence "${r.licence}"`); continue; }
    if (!r.artist) delete r.artist;
    if (r.by === r.artist || !/^(cc by|attribution|fal)/i.test(r.licence)) delete r.by; // an old painting in the public domain needs no photographer
    paintings.push({ ...r, wall: await wall(r.src) });
  }
  if (problems.length) console.log("Problems:\n  " + problems.join("\n  "));
  writeFileSync(OUT, JSON.stringify({
    v: 1,
    credits: "Sentences from English Wikipedia (CC BY-SA 4.0) and the Cleveland Museum of Art Open Access collection (CC0), chosen, not rewritten. Facts from Wikidata (CC0). Pictures: Wikimedia Commons, each with its own licence and page.",
    paintings,
  }));
  console.log(`${paintings.length} paintings, ${paintings.filter((p) => p.region === "india").length} from India → public/packs/look.json`);
} catch (e) {
  if (!(e instanceof OutOfTime)) throw e;
  console.log(e.message); process.exitCode = 3;
}
