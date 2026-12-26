import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSummary } from "../src/modules/spark/parse.js";
import { makeSpark, yearRange, yearNote, sizeFor, groundFor, instrumentQuestion, reviewSpark } from "../src/modules/spark/make.js";
import { makeRng } from "../src/lib/rng.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/spark.json", import.meta.url)));
const FREE = /^(Public domain|PDM-owner|CC0|CC BY(-SA)? [1-4]\.[05])$/i;
const NEVER = /\b(rap(e|ed|es|ist)|sexual\w*|suicid\w*|genocide|holocaust|lynch\w*|paedophil\w*|pedophil\w*)\b/i;

test("the pack: sourced text, free pictures only, nothing from the never-list", () => {
  assert.ok(pack.hooks.length > 300 && pack.unusual.length > 200 && pack.years.length > 50 && pack.instruments.length > 40);
  for (const h of pack.hooks) {
    assert.ok(h.text.startsWith("… that") && h.title, h.id);
    assert.ok(!NEVER.test(h.text), h.text);
    assert.ok(!/\{\{|\}\}|\[\[|'''/.test(h.text), `markup left in: ${h.text}`);
  }
  for (const u of pack.unusual) assert.ok(u.teaser && u.extract && u.url && !NEVER.test(u.teaser + u.extract), u.title);
  for (const x of [...pack.unusual, ...pack.instruments]) assert.match(x.extract, /[.!?]["'”’)]*$/, `cut mid-sentence: ${x.extract.slice(-40)}`);
  for (const x of [...pack.unusual.filter((u) => u.img), ...pack.years, ...pack.instruments]) {
    assert.ok(FREE.test(x.img.licence), `${x.id}: ${x.img.licence}`);
    assert.match(x.img.src, /^https:\/\/(upload|thumb)\.wikimedia\.org\/[^?]*$/);
  }
  const MARKUP = /(rowspan|colspan|style)=|&[a-z]+;|%5B|\{\{|\[\[/;
  for (const x of [...pack.hooks, ...pack.unusual, ...pack.years, ...pack.instruments]) assert.ok(!MARKUP.test([x.text, x.teaser, x.title, x.extract, x.caption].join(" ")), `markup left in ${x.id}`);
  for (const y of pack.years) assert.ok(y.year >= 1000 && y.year <= 2000, y.id);
});

test("guess the year: the answer is always on the ruler, and the note says how far off", () => {
  for (const y of pack.years) { const [from, to] = yearRange(y); assert.ok(y.year >= from && y.year <= to, y.id); }
  assert.equal(yearNote(1915, 1915), "Exactly right.");
  assert.equal(yearNote(1890, 1915), "You were 25 years early.");
  assert.equal(yearNote(1916, 1915), "You were 1 year late, as good as right.");
});

test("every fact has a colour, and long ones are set smaller", () => {
  const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  for (const it of [...pack.hooks, ...pack.unusual]) assert.ok((light("#fdf6e6") + 0.05) / (light(groundFor(it)) + 0.05) > 7, `${it.id} ${groundFor(it)}`);
  assert.deepEqual([40, 100, 150, 200, 300].map((n) => sizeFor("x".repeat(n))), ["xl", "l", "m", "s", ""]);
});

test("a summary: whole sentences, and only pictures from Commons", () => {
  const j = { title: "X", extract: `One. ${"Two is a rather long sentence that goes on. ".repeat(12)}`, thumbnail: { source: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/A_b.jpg/320px-A_b.jpg" } };
  const s = parseSummary(j);
  assert.ok(s.extract.length <= 430 && s.extract.endsWith("."));
  assert.equal(s.img.page, "https://commons.wikimedia.org/wiki/File:A_b.jpg");
  assert.equal(parseSummary({ ...j, thumbnail: { source: "https://upload.wikimedia.org/wikipedia/en/a/a2/Poster.jpg" } }).img, undefined);
});

test("which instrument: right name among three from the same family; a review asks the same instrument", () => {
  const rng = makeRng(4);
  for (const it of pack.instruments) {
    const q = instrumentQuestion(rng, it, pack.instruments);
    assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.answer], it.name);
  }
  const sitar = pack.instruments.find((x) => x.name === "Sitar");
  const r = reviewSpark(rng, "inst:sitar", pack);
  assert.equal(r.item.name, "Sitar");
  assert.deepEqual(r.topics, ["inst:sitar"]);
  assert.ok(sitar);
});

test("adult items only with the naughty setting; recent items don't come back; one kind on request", () => {
  const rng = makeRng(5);
  for (let k = 0; k < 400; k++) assert.ok(!makeSpark(rng, { recent: new Set() }, pack, null).item.adult);
  let adult = 0;
  for (let k = 0; k < 3000; k++) if (makeSpark(rng, { recent: new Set(), naughty: true }, pack, null).item.adult) adult++;
  assert.ok(adult > 0, "adult items appear when allowed");
  const recent = new Set(pack.years.slice(1).map((y) => y.id));
  for (let k = 0; k < 10; k++) assert.equal(makeSpark(rng, { recent, naughty: true }, pack, null, "year").item.id, pack.years[0].id);
  assert.equal(makeSpark(rng, { recent: new Set() }, pack, null, "instrument").item.type, "instrument");
  assert.equal(makeSpark(rng, { recent: new Set() }, null, null), null);
});
