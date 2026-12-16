import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRng } from "../src/lib/rng.js";
import { makePoem, poemSize } from "../src/modules/poem/make.js";
import { findDohe, groupDohe, verseLines, textBlocks } from "../scripts/build-poetry-pack.mjs";

const pack = JSON.parse(readFileSync(new URL("../public/packs/poems.json", import.meta.url), "utf8"));
const poems = pack.poems;

test("poems pack: enough poems, a real mix of languages", () => {
  assert.ok(poems.length >= 80, `${poems.length} poems`);
  const indian = poems.filter((p) => p.lang === "hi" || p.lang === "ur").length;
  assert.ok(indian >= 30, `${indian} Hindi/Urdu poems`);
});

test("poems pack: unique ids, every field there, public domain, from Wikisource", () => {
  const ids = new Set();
  for (const p of poems) {
    assert.ok(p.id && !ids.has(p.id), `duplicate or missing id ${p.id}`);
    ids.add(p.id);
    assert.ok(p.title && p.poet, `${p.id}: title and poet`);
    assert.ok(["hi", "ur", "en"].includes(p.lang), `${p.id}: lang ${p.lang}`);
    assert.ok(Array.isArray(p.lines) && p.lines.filter(Boolean).length >= 2, `${p.id}: lines`);
    assert.match(p.url, /^https:\/\/(hi|en)\.wikisource\.org\/wiki\//, `${p.id}: url`);
    assert.equal(p.licence, "Public domain", `${p.id}: licence`);
  }
});

test("poems pack: no leftover markup, short enough for one screen", () => {
  for (const p of poems) {
    const text = [p.title, ...p.lines].join("\n");
    assert.doesNotMatch(text, /\{\{|\}\}|\[\[|\]\]|'''|<ref|<\/?[a-z][^>]*>|&[a-z]+;|&#\d+;/i, `${p.id}: markup in ${JSON.stringify(text.slice(0, 80))}`);
    assert.doesNotMatch(text, /[​⁠﻿]/, `${p.id}: invisible characters`);
    assert.ok(p.lines.filter(Boolean).length <= 20, `${p.id}: ${p.lines.length} lines`);
    assert.ok(p.lines.length <= 24, `${p.id}: ${p.lines.length} lines with stanza breaks`);
    assert.ok(p.lines[0] !== "" && p.lines.at(-1) !== "", `${p.id}: starts or ends with a blank line`);
    for (const l of p.lines) assert.equal(l, l.trim(), `${p.id}: untrimmed line`);
  }
});

test("poems pack: Hindi/Urdu lines are in Devanagari, no commentary", () => {
  for (const p of poems.filter((x) => x.lang !== "en")) {
    for (const l of p.lines.filter(Boolean)) {
      assert.match(l, /[ऀ-ॿ]/, `${p.id}: ${l}`);
      assert.doesNotMatch(l, /[A-Za-z]|भावार्थ|शब्दार्थ|सन्दर्भ|संदर्भ/, `${p.id}: ${l}`);
    }
  }
});

test("makePoem avoids recent ids, and gives null for an empty or missing pack", () => {
  const rng = makeRng(7);
  const recent = new Set(poems.slice(1).map((p) => p.id));
  for (let i = 0; i < 20; i++) assert.equal(makePoem(rng, { recent }, pack).item.id, poems[0].id);
  const ids = new Set(Array.from({ length: 60 }, () => makePoem(rng, { recent: new Set() }, pack).item.id));
  assert.ok(ids.size > 20, "picks vary");
  assert.equal(makePoem(rng, {}, { poems: [] }), null);
  assert.equal(makePoem(rng, {}, null), null);
  // everything seen lately: still gives a poem rather than nothing
  assert.ok(makePoem(rng, { recent: new Set(poems.map((p) => p.id)) }, pack).item);
});

test("poemSize steps down for longer poems", () => {
  assert.equal(poemSize({ lines: Array(14).fill("short line") }), "");
  assert.equal(poemSize({ lines: Array(16).fill("short line") }), "long");
  assert.equal(poemSize({ lines: Array(22).fill("short line") }), "longer");
});

test("doha parser pairs numbered couplets and skips commentary", () => {
  const html = `<div><p>दोहे।</p><p>पहली पंक्ति यहाँ है, कुछ शब्द।<br>
दूसरी पंक्ति यहाँ है, कुछ शब्द॥१॥</p><p>भावार्थ—यह टिप्पणी है।</p>
<p>तीसरी पंक्ति यहाँ है, कुछ शब्द।<br>चौथी पंक्ति यहाँ है, कुछ शब्द॥२॥</p><p>छोटी पंक्ति है।<br>छोटी पंक्ति भी॥३॥</p><p>↑ पाद टिप्पणी</p></div>`;
  const d = findDohe(html);
  assert.deepEqual(d.map((x) => x.n), [1, 2]);
  assert.deepEqual(d[0].lines, ["पहली पंक्ति यहाँ है, कुछ शब्द।", "दूसरी पंक्ति यहाँ है, कुछ शब्द॥"]);
  assert.equal(groupDohe(d, 2, 5).length, 1);
});

test("verse parser keeps stanzas, drops headers, notes and footnote marks", () => {
  const html = `<div class="ws-header"><div>Poems by Someone</div></div><p>I.</p><p>SUCCESS.</p>
<p>[An editor's note]<br>on two lines</p><p>SUCCESS is counted sweetest<br>
By those who ne'er succeed.<sup class="reference">[1]</sup></p><p>Not one of all<br>Who took the flag</p>`;
  assert.deepEqual(verseLines(html), ["Success is counted sweetest", "By those who ne'er succeed.", "", "Not one of all", "Who took the flag"]);
  assert.ok(textBlocks(html).every((b) => !b.join(" ").includes("Poems by Someone")));
});
