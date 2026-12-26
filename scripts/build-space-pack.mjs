// Space pictures → public/packs/space.json, from the picture feeds of ESA/Hubble and ESA/Webb. Pictures and texts
// there are CC BY 4.0 (https://esahubble.org/copyright/, https://esawebb.org/copyright/): the full credit must stay
// visible beside the picture, and texts may be cut. The pictures themselves stay on ESA's servers.
//
//   npm run pack:space                 (the feeds are kept in media-cache/space, so a rerun asks nothing twice)
//   npm run pack:space -- --list 40    prints what would be taken, with thumbnails' addresses, and writes nothing
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LEFT_OUT } from "./space-left-out.mjs";
import { aboutIt, callIt, cutText, plain, statedDistances } from "./space-text.mjs";

const UA = "TarangPackBuilder/1.0 (non-commercial learning app; low volume)";
const CACHE = new URL("../media-cache/space/", import.meta.url);
const SITES = [["esawebb.org", "ESA/Webb"], ["esahubble.org", "ESA/Hubble"]];
const WANT = { near: 80, far: 91 }; // inside our galaxy and beyond it: as many as were looked at and kept
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(CACHE, { recursive: true });

async function feed(host) {
  const all = [];
  for (let p = 1, pages = 1; p <= pages; p++) {
    const file = new URL(`${host}-${p}.json`, CACHE);
    if (!existsSync(file)) {
      const r = await fetch(`https://${host}/images/d2d/?page=${p}`, { headers: { "User-Agent": UA } });
      if (!r.ok) throw new Error(`${host} page ${p}: ${r.status}`);
      writeFileSync(file, await r.text());
      await sleep(1500);
    }
    const j = JSON.parse(readFileSync(file));
    pages = Math.ceil(j.Count / 100);
    all.push(...j.Collections);
  }
  return all;
}

// drawings, graphs, labelled versions, other telescopes, people and machines: not what this card shows
const NOT = /artist|concept|annotat|compass|spectr|graph|chart|diagram|illustrat|impression|ground|wide.?field (view|image)|digiti[sz]ed|comparison|compar|collage|poster|logo|simulat|video|technician|launch|mirror|astronaut|servicing|infographic|before and after|animation|labell?ed|inset|pull.?out|location|map\b|sequence|time.?lapse|cutout|field of|detail|crop|panel|side.by.side|slider|banner/i;

function entry(x, site) {
  const a = x.Assets?.[0];
  const o = a?.ObservationData || {};
  const res = Object.fromEntries((a?.Resources || []).map((r) => [r.ResourceType, r]));
  const ly = o.Distance?.[0];
  const names = x.Subject?.Name || [];
  if (!ly || ly < 5 || NOT.test(x.Title) || !names.length || !/Attribution 4\.0/.test(x.Rights) || !res.Small) return null;
  if (LEFT_OUT.has(x.ID)) return null;
  const [w, h] = res.Original?.Dimensions || res.Large?.Dimensions || [];
  if (!w || Math.min(w, h) < 900 || w / h > 2.4 || h / w > 2) return null;
  const about = aboutIt(plain(x.Description));
  const text = about || cutText(plain(x.Description));
  const called = callIt(x.Title, names);
  if (!text || plain(x.Credit).length > 170) return null;
  // the text and the data must agree on how far it is
  const said = statedDistances(plain(x.Description));
  if (!said.length && ly < 20000 && /\bgalax(y|ies)\b/i.test(text) && !/Milky Way/.test(text)) return null; // a slip in the data: no galaxy is that near
  if (said.length && !said.some((d) => Math.abs(Math.log(d / ly)) < 0.2)) return null;
  const [ra, dec] = o.Spatial?.ReferenceValue || [];
  return {
    id: x.ID, title: called.title, names: names.slice(0, 3), ly, text, credit: plain(x.Credit), site,
    from: /webb/i.test(site) ? "Webb" : "Hubble", w, h, page: x.ReferenceURL, date: x.PublicationDate.slice(0, 10),
    ...(ra != null ? { ra: +ra.toFixed(2), dec: +dec.toFixed(2) } : {}),
    img: res.Small.URL, big: res.Small.URL.replace("/screen/", "/publicationjpg/"), rank: x.Priority + called.rank + (about ? 5 : 0) + (site === "ESA/Webb" ? 4 : 0) + (said.length ? 1 : 0),
  };
}

const found = [];
for (const [host, site] of SITES) for (const x of await feed(host)) { const e = entry(x, site); if (e) found.push(e); }
found.sort((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : 1));

const taken = [], seen = new Set();
const count = { near: 0, far: 0 };
for (const e of found) {
  const side = e.ly < 100000 ? "near" : "far";
  const keys = e.names.map((n) => n.toLowerCase().replace(/^messier /, "m ").replace(/\s+/g, ""));
  if (count[side] >= WANT[side] || keys.some((k) => seen.has(k)) || seen.has(e.title.toLowerCase())) continue;
  keys.forEach((k) => seen.add(k));
  seen.add(e.title.toLowerCase());
  count[side]++;
  taken.push(e);
}
console.log(`${found.length} fit, ${taken.length} taken: ${count.near} in our galaxy, ${count.far} beyond; ${taken.filter((e) => e.from === "Webb").length} from Webb`);
const list = process.argv.indexOf("--list");
if (list > 0) for (const e of taken.slice(0, +process.argv[list + 1] || 20)) console.log(`${e.id}  ${e.ly}  ${e.title}  [${e.names.join(", ")}]\n    ${e.text}`);
else {
  const items = taken.map(({ rank, ...e }) => e); // eslint-disable-line no-unused-vars
  const out = { source: "ESA/Hubble and ESA/Webb picture archives", licence: "CC BY 4.0", built: new Date().toISOString().slice(0, 10), items };
  writeFileSync(new URL("../public/packs/space.json", import.meta.url), JSON.stringify(out));
  console.log(`public/packs/space.json: ${Math.round(JSON.stringify(out).length / 1024)} KB`);
}
