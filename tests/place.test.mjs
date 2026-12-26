import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { project, unproject, distanceKm, FRAMES, viewOf, viewOfBoth, keepInside, toPoint, toPixel } from "../src/modules/place/geo.js";
import { makePlace, verdict, roundKm } from "../src/modules/place/make.js";
import { WORLD, INDIA } from "../src/modules/place/outlines.js";
import { makeRng } from "../src/lib/rng.js";

const TAJ = [78.0421, 27.1751], EIFFEL = [2.2945, 48.8582], SYDNEY = [151.2153, -33.8572], FIJI = [178, -18], SAMOA = [-172, -13.6];
const near = (a, b, d) => Math.abs(a - b) <= d;

test("project and unproject undo each other, also across the date line", () => {
  for (const p of [TAJ, EIFFEL, SYDNEY, FIJI, SAMOA, [-155, 19.8], [0, 0]]) {
    const [lon, lat] = unproject(project(p));
    assert.ok(near(lon, p[0], 1e-6) && near(lat, p[1], 1e-6), `${p} → ${lon},${lat}`);
  }
});

test("distances: Agra to Paris, and the short way over the date line", () => {
  assert.ok(near(distanceKm(TAJ, EIFFEL), 6790, 60), String(distanceKm(TAJ, EIFFEL)));
  assert.ok(distanceKm(FIJI, SAMOA) < 1300);
  assert.equal(distanceKm(TAJ, TAJ), 0);
});

test("a tap: pixel → map → pixel", () => {
  const v = viewOf(FRAMES.world, 412, 228);
  const px = toPixel(v, 412, 228, project(TAJ));
  const [lon, lat] = unproject(toPoint(v, 412, 228, px));
  assert.ok(near(lon, TAJ[0], 1e-6) && near(lat, TAJ[1], 1e-6));
  assert.ok(px[0] > 0 && px[0] < 412 && px[1] > 0 && px[1] < 228);
});

test("the answer's view holds both points, inside the map", () => {
  for (const [a, b, f] of [[TAJ, EIFFEL, "world"], [SYDNEY, SAMOA, "world"], [EIFFEL, [2.4, 48.9], "world"], [TAJ, [77.55, 8.08], "india"]]) {
    const v = viewOfBoth(project(a), project(b), FRAMES[f], 412, 170, 9);
    for (const p of [a, b]) { const [x, y] = toPixel(v, 412, 170, project(p)); assert.ok(x > 5 && x < 407 && y > 5 && y < 165, `${p}: ${x},${y}`); }
  }
  const c = keepInside({ cx: 500, cy: 0, k: 5 }, FRAMES.world, 400, 200);
  assert.ok(c.cx + 40 <= FRAMES.world.x1 + 0.01);
});

test("outlines: small, and only path letters and numbers", () => {
  for (const s of [WORLD.land, WORLD.lines, INDIA.land, INDIA.near, INDIA.lines]) assert.match(s, /^[Mlz0-9 -]+$/);
  assert.ok(JSON.stringify([WORLD, INDIA]).length < 90000);
});

test("verdict: India is judged on its own scale", () => {
  assert.deepEqual(verdict(42, "india"), { good: true, text: "Spot on: 40 km away" });
  assert.equal(verdict(150, "world").text, "Spot on: 150 km away");
  assert.equal(verdict(150, "india").text, "Close: 150 km away");
  assert.deepEqual(verdict(1234, "world"), { good: false, text: "1,250 km away" });
  assert.equal(roundKm(2), "10");
});

const pack = JSON.parse(readFileSync(new URL("../public/packs/places.json", import.meta.url), "utf8"));

test("places pack: enough, a third in India, every field there, free licences", () => {
  const { places } = pack;
  assert.ok(places.length >= 200, String(places.length));
  const india = places.filter((p) => p.map === "india");
  assert.ok(india.length / places.length > 0.28, `${india.length} in India`);
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
  assert.ok(places.filter((p) => !/\/(lossy-page1-)?960px-/.test(p.src)).length <= 4, "photographs smaller than a card");
  for (const p of places) {
    assert.ok(p.name && p.where && p.text && p.url && p.page, p.id);
    assert.match(p.src, /^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//, p.id);
    assert.ok(p.by || /^(Public domain|CC0)/i.test(p.licence), `${p.id}: who took it?`);
    assert.doesNotMatch(p.by || "", /@|https?:/, p.id);
    assert.match(p.licence, /^(Public domain|CC0|CC BY(-SA)? [\d.]+|FAL|PDM|Attribution|No restrictions)/i, p.id);
    assert.ok(p.text.length >= 80 && p.text.length <= 490, `${p.id}: ${p.text.length}`);
    const f = FRAMES[p.map], [x, y] = project(p.at);
    assert.ok(x > f.x0 && x < f.x1 && y > f.y0 && y < f.y1, `${p.id} lies on its map`);
    assert.doesNotMatch(p.text, /\s{2}|\(\s*[,;)]|\[\w{1,2}\]/, p.id);
  }
});

test("makePlace: one you haven't had; by id; by map", () => {
  const { places } = pack;
  const met = { place: places.slice(1).map((p) => p.id) };
  assert.equal(makePlace(makeRng(1), { met }, pack).item.id, places[0].id);
  assert.equal(makePlace(makeRng(1), {}, pack, places[5].id).item.id, places[5].id);
  assert.equal(makePlace(makeRng(1), {}, pack, "india").item.map, "india");
  assert.equal(makePlace(makeRng(1), {}, null), null);
});
