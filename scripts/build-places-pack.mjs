// Builds public/packs/places.json: famous and surprising places for the "where is this?" card.
//
//   CACHE=<folder for raw answers> node scripts/build-places-pack.mjs
//
// scripts/places-picks.json names the places by their English Wikipedia articles and says which sentences to show, by
// how they begin (they stand in the article's introduction; a sentence that is gone leaves the place out and is reported). Wikipedia's text
// is CC BY-SA 4.0; brackets that only hold a pronunciation, another script or a unit conversion are left out. Where a
// place lies comes from Wikidata (CC0), the photograph from Wikimedia Commons, only with a free licence on its page.
import { readFileSync, writeFileSync } from "node:fs";
import { api, chunks, OutOfTime } from "./polite.mjs";
import { FREE, pictures, plain } from "./commons.mjs";
import { choose, withoutAsides } from "./sentences.mjs";

const picks = JSON.parse(readFileSync(new URL("./places-picks.json", import.meta.url), "utf8"));
const OUT = new URL("../public/packs/places.json", import.meta.url);
const problems = [];

/** An introduction as TextExtracts gives it, without the holes its removed templates leave. */
const tidy = (t) => plain(t).replace(/\(\s*[;,]?\s*\)/g, "").replace(/\(\s*[;,]\s*/g, "(").replace(/\s+([,.;:)])/g, "$1").replace(/ {2,}/g, " ");
const best = (list = []) => {
  const ok = list.filter((c) => c.rank !== "deprecated" && c.mainsnak.snaktype === "value");
  return (ok.find((c) => c.rank === "preferred") || ok[0])?.mainsnak.datavalue.value;
};

try {
  const pages = {}, facts = {};
  for (const b of chunks(Object.keys(picks).sort(), 20)) {
    const d = await api("en.wikipedia.org", { action: "query", prop: "extracts|pageprops|pageimages|coordinates", exintro: "1", explaintext: "1", exlimit: "20", piprop: "name", ppprop: "wikibase_item", colimit: "50", titles: b.join("|") });
    for (const p of d.query.pages) pages[p.title] = p;
  }
  for (const b of chunks(Object.values(pages).map((p) => p.pageprops?.wikibase_item).filter(Boolean).sort(), 50)) {
    const d = await api("www.wikidata.org", { action: "wbgetentities", ids: b.join("|"), props: "claims" });
    for (const [id, e] of Object.entries(d.entities)) facts[id] = e.claims;
  }
  const rows = [];
  for (const [article, p] of Object.entries(picks)) {
    const page = pages[article], q = page?.pageprops?.wikibase_item, c = facts[q] || {};
    if (!page?.extract) { problems.push(`${article}: no article`); continue; }
    const on = page.coordinates?.[0], where = best(c.P625);
    const at = p.at || (where ? [where.longitude, where.latitude] : on && [on.lon, on.lat]);
    if (!at) { problems.push(`${article}: no coordinates`); continue; }
    let text;
    try { text = withoutAsides(choose(tidy(page.extract), p.say)); } catch (e) { problems.push(`${article}: ${e.message}`); continue; }
    rows.push({
      id: q, name: p.name || article, where: p.where, map: p.map, at: at.map((v) => Math.round(v * 1e4) / 1e4), text,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(article.replace(/ /g, "_"))}`,
      ...(p.focus ? { focus: p.focus } : {}), says: p.by, file: (p.photo || best(c.P18) || page.pageimage || "").replace(/_/g, " "),
    });
  }
  const found = await pictures(rows.map((r) => r.file).filter(Boolean));
  const places = [];
  for (const { file, says, ...r } of rows) {
    const pic = found[file];
    if (!pic) { problems.push(`${r.name}: no picture (${file})`); continue; }
    if (says) pic.by = says; // the page names its author, only not where a machine finds it
    if (!FREE.test(pic.licence)) { problems.push(`${r.name}: licence "${pic.licence}"`); continue; }
    if (pic.w < 900) problems.push(`${r.name}: only ${pic.w} px wide`);
    if (!pic.by && !/^(public domain|pdm|cc0)/i.test(pic.licence)) problems.push(`${r.name}: no author on the page of ${file}`);
    const { full, w, h, ...rest } = pic;
    places.push({ ...r, ...rest });
  }
  if (problems.length) console.log("Problems:\n  " + problems.join("\n  "));
  writeFileSync(OUT, JSON.stringify({
    v: 1,
    credits: "Text from English Wikipedia (CC BY-SA 4.0): sentences chosen, pronunciations and unit conversions in brackets left out. Coordinates from Wikidata (CC0). Photographs: Wikimedia Commons, each with its own author, licence and page. Map: Natural Earth (public domain).",
    places,
  }));
  console.log(`${places.length} places, ${places.filter((p) => p.map === "india").length} in India → public/packs/places.json`);
} catch (e) {
  if (!(e instanceof OutOfTime)) throw e;
  console.log(e.message); process.exitCode = 3;
}
