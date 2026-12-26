import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeLook, atWidth, labelOf } from "../src/modules/look/make.js";
import { makeRng } from "../src/lib/rng.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/look.json", import.meta.url), "utf8"));
const { paintings } = pack;

test("look pack: enough paintings, India well represented", () => {
  assert.ok(paintings.length >= 250 && paintings.length <= 360, String(paintings.length));
  assert.ok(paintings.filter((p) => p.region === "india").length >= 60);
  assert.equal(new Set(paintings.map((p) => p.id)).size, paintings.length);
  assert.equal(new Set(paintings.map((p) => p.src)).size, paintings.length);
});

test("look pack: every field there, a free licence, words that fit and carry no markup", () => {
  for (const p of paintings) {
    assert.ok(p.title && p.page && p.url && p.from, p.id);
    assert.match(p.src, /^https:\/\/(upload|thumb)\.wikimedia\.org\//, p.id);
    assert.match(p.licence, /^(Public domain|PDM|CC0|CC BY(-SA)? [\d.]+)/i, `${p.id}: ${p.licence}`);
    assert.match(p.wall, /^#[0-9a-f]{6}$/, p.id);
    assert.ok(p.w >= 560 && p.h >= 400, `${p.id}: ${p.w}×${p.h}`);
    assert.ok(p.text.length >= 110 && p.text.length <= 500, `${p.id}: ${p.text.length} characters`);
    assert.match(p.text, /[.!?]["”’')]*$/, p.id);
    assert.doesNotMatch(p.text, /<|\{|\[\d|\s{2}|\(\s*[,;)]| [,.;]/, `${p.id}: ${p.text}`);
  }
});

test("walls are dark enough for the words on them", () => {
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const text = lum("#d8d1c5");
  for (const p of paintings) assert.ok((text + 0.05) / (lum(p.wall) + 0.05) >= 7, `${p.id} ${p.wall}`);
});

test("makeLook: one you haven't had; by id; by region", () => {
  const met = { look: paintings.slice(1).map((p) => p.id) };
  assert.equal(makeLook(makeRng(1), { met }, pack).item.id, paintings[0].id);
  assert.equal(makeLook(makeRng(1), {}, pack, paintings[7].id).item.id, paintings[7].id);
  assert.equal(makeLook(makeRng(1), {}, pack, "india").item.region, "india");
  assert.equal(makeLook(makeRng(1), {}, null), null);
});

test("atWidth: another standard width of the same file, never larger than the original", () => {
  const src = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/960px-X.jpg";
  assert.match(atWidth({ src, w: 5000 }, 1920), /\/1920px-X\.jpg$/);
  const tiff = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.tif/lossy-page1-960px-X.tif.jpg";
  assert.match(atWidth({ src: tiff, w: 5000 }, 3840), /\/lossy-page1-3840px-X\.tif\.jpg$/);
  assert.equal(atWidth({ src, w: 1500, full: "orig" }, 1920), "orig");
  assert.equal(labelOf({ artist: "A", date: "1650", where: null }), "A, 1650");
});
