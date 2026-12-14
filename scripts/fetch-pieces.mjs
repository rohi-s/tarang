// Downloads Cburnett's chess pieces from Wikimedia Commons into public/pieces/ (run once; the files
// are committed). Commons offers them under GFDL, CC BY-SA 3.0, BSD 3-clause and GPL 2+ ("You may
// select the license of your choice"); Tarang uses the BSD option (see public/pieces/LICENSE).
// The script stops unless every file page carries the {{BSD}} licence template.
import { writeFileSync } from "node:fs";
const UA = "TarangPackBuilder/0.1 (https://github.com/rohi-s/tarang)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const names = [];
for (const c of ["l", "d"]) for (const p of ["k", "q", "r", "b", "n", "p"]) names.push(`Chess_${p}${c}t45.svg`);
const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
  action: "query", format: "json", formatversion: "2", prop: "imageinfo|templates", iiprop: "url|extmetadata",
  iiextmetadatafilter: "Artist", tltemplates: "Template:BSD", tllimit: "max", titles: names.map((n) => "File:" + n).join("|"),
});
const d = await (await fetch(url, { headers: { "User-Agent": UA } })).json();
for (const pg of d.query.pages) {
  const ii = pg.imageinfo[0];
  const bsd = (pg.templates || []).some((t) => t.title === "Template:BSD");
  if (!bsd) throw new Error(`${pg.title}: no BSD licence template on the file page`);
  const artist = ii.extmetadata.Artist?.value.replace(/<[^>]+>/g, "");
  let svg = "";
  for (let i = 0; i < 6 && !/^(<\?xml|<svg)/.test(svg); i++) {
    await sleep(1500 * (i + 1));
    svg = await (await fetch(ii.url, { headers: { "User-Agent": UA } })).text();
  }
  if (!/^(<\?xml|<svg)/.test(svg)) throw new Error(`${pg.title}: not an SVG`);
  const m = /Chess[ _](.)(.)t45/.exec(pg.title);
  const file = `${m[2] === "l" ? "w" : "b"}${m[1].toUpperCase()}.svg`;
  writeFileSync(`public/pieces/${file}`, svg);
  console.log(file, svg.length, "bytes |", artist, "| BSD template: yes |", ii.descriptionurl);
}
