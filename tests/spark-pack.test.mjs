import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeSpark, yearQuestion, yearNote, instrumentQuestion, reviewSpark } from "../src/modules/spark/make.js";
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
  for (const y of pack.years) assert.ok(y.year >= 1000 && y.year <= 2000, y.id);
});

test("guess the year: four different decades, the right one is the answer", () => {
  const rng = makeRng(3);
  for (const y of pack.years) {
    const q = yearQuestion(rng, y);
    assert.equal(new Set(q.decades).size, 4);
    assert.equal(q.decades[q.answer], Math.floor(y.year / 10) * 10);
    assert.ok(q.decades.every((d) => d <= 2000));
  }
  assert.equal(yearNote(1910, 1915), "Yes: 1915.");
  assert.equal(yearNote(1890, 1915), "It's from 1915: you were 2 decades early.");
  assert.equal(yearNote(1930, 1915), "It's from 1915: you were 2 decades late.");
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
