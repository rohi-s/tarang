// Builds src/modules/place/outlines.js: the world and India as small SVG paths for the "where is this?" cards.
// Shapes from Natural Earth (public domain), simplified with mapshaper (MPL-2.0, only used here, not shipped).
// India's boundary is the one India itself uses (Natural Earth's "_ind" point-of-view file).
//
//   node scripts/build-map.mjs <folder with the two GeoJSON files below>
//   https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
//
// Coordinates are Mercator in degrees (see src/modules/place/geo.js), y pointing down, in steps of 1/SCALE degree.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { LON0 } from "../src/modules/place/geo.js";

const dir = resolve(process.argv[2] || ".");
const COUNTRIES = join(dir, "ne_10m_admin_0_countries_ind.geojson");
const STATES = join(dir, "ne_10m_admin_1_states_provinces.geojson");
const tmp = mkdtempSync(join(tmpdir(), "tarang-map-"));
const shaper = (args) => execFileSync("npx", ["-y", "mapshaper@0.8.32", ...args], { stdio: ["ignore", "ignore", "pipe"] });
const read = (name) => JSON.parse(readFileSync(join(tmp, `${name}.json`), "utf8"));
const merc = `+proj=merc +lon_0=${LON0} +R=57.29577951`;

/** Lines and polygons as one path of relative integer steps. */
function path(geo, scale) {
  const at = ([x, y]) => [Math.round(x * scale), Math.round(-y * scale)];
  let out = "";
  const line = (pts, close) => {
    const p = pts.map(at).filter((q, i, a) => !i || q[0] !== a[i - 1][0] || q[1] !== a[i - 1][1]);
    if (p.length < (close ? 4 : 2)) return;
    let s = `M${p[0][0]} ${p[0][1]}l`;
    const steps = [];
    for (let i = 1; i < p.length - (close ? 1 : 0); i++) steps.push(`${p[i][0] - p[i - 1][0]} ${p[i][1] - p[i - 1][1]}`);
    out += s + steps.join(" ").replace(/ -/g, "-") + (close ? "z" : "");
  };
  const walk = (g) => {
    if (!g) return;
    if (g.type === "FeatureCollection") g.features.forEach((f) => walk(f.geometry));
    else if (g.type === "GeometryCollection") g.geometries.forEach(walk);
    else if (g.type === "Polygon") g.coordinates.forEach((r) => line(r, true));
    else if (g.type === "MultiPolygon") g.coordinates.flat().forEach((r) => line(r, true));
    else if (g.type === "LineString") line(g.coordinates, false);
    else if (g.type === "MultiLineString") g.coordinates.forEach((l) => line(l, false));
  };
  walk(geo);
  return out;
}

shaper([COUNTRIES, "-filter", 'ADM0_A3 != "ATA"', "-filter-fields", "ADM0_A3", "-simplify", "weighted", "interval=13000", "keep-shapes", "-clean", "gap-fill-area=30000km2",
  "-proj", merc, "-rename-layers", "land", "-innerlines", "+", "name=borders", "-dissolve", "target=land", "-filter-islands", "min-area=0.08", "target=land",
  "-o", tmp, "format=geojson", "target=land,borders", "extension=json", "force"]);
shaper([COUNTRIES, "-clip", "bbox=50,-4,112,44", "-filter-fields", "ADM0_A3", "-simplify", "weighted", "interval=5000", "keep-shapes", "-clean", "-proj", merc,
  "-filter", 'ADM0_A3 == "IND"', "-o", join(tmp, "india.json"), "format=geojson", "force"]);
// what lies around India, coarser and wide enough for a low, broad map
shaper([COUNTRIES, "-clip", "bbox=30,-12,135,52", "-dissolve", "-simplify", "weighted", "interval=9000", "keep-shapes", "-clean", "-proj", merc, "-filter-islands", "min-area=0.15",
  "-o", join(tmp, "near.json"), "format=geojson", "force"]);
shaper([STATES, "-filter", 'adm0_a3 == "IND"', "-filter-fields", "iso_3166_2", "-simplify", "weighted", "interval=6000", "keep-shapes", "-clean", "-proj", merc,
  "-innerlines", "-o", join(tmp, "states.json"), "format=geojson", "force"]);

const W = 10, I = 25;
const shapes = {
  world: { scale: W, land: path(read("land"), W), lines: path(read("borders"), W) },
  india: { scale: I, land: path(read("india"), I), near: path(read("near"), I), lines: path(read("states"), I) },
};
const js = `// Made by scripts/build-map.mjs from Natural Earth (public domain). Don't edit by hand.\nexport const WORLD = ${JSON.stringify(shapes.world)};\nexport const INDIA = ${JSON.stringify(shapes.india)};\n`;
writeFileSync(new URL("../src/modules/place/outlines.js", import.meta.url), js);
for (const [k, v] of Object.entries(shapes)) console.log(k, Object.entries(v).map(([n, s]) => `${n} ${typeof s === "string" ? `${(s.length / 1024).toFixed(0)} KB` : s}`).join(", "));
