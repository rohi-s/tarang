import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { commonsText, shortArtist } from "../scripts/commons-text.mjs";

const files = JSON.parse(readFileSync(new URL("./fixtures/commons-meta.json", import.meta.url)));
const byTitle = (re) => files.find((f) => re.test(f.title));

test("hidden QuickStatements copies and Wikidata icons are dropped", () => {
  for (const f of files) {
    for (const k of ["ObjectName", "DateTimeOriginal", "Artist"]) {
      const t = commonsText(f[k], { english: true });
      assert.doesNotMatch(t, /QS:|Edit this at Wikidata|<|>/, `${f.title} ${k}: ${t}`);
    }
  }
});

test("the English title is kept when there is one", () => {
  assert.equal(commonsText(byTitle(/Pearl/).ObjectName, { english: true }), "Girl with a Pearl Earring");
  assert.equal(commonsText(byTitle(/Halévy/).ObjectName, { english: true }), "Halévy Street, View from the Seventh Floor");
});

test("dates and artists come out short and clean", () => {
  assert.equal(commonsText(byTitle(/Carnival/).DateTimeOriginal), "1886");
  assert.equal(shortArtist(byTitle(/Carnival/).Artist), "Henri-Julien-Félix Rousseau");
  assert.equal(shortArtist(byTitle(/Pearl/).Artist), "Johannes Vermeer");
});

test("plain text and entities", () => {
  assert.equal(commonsText("Tom &amp; Jerry&#39;s <b>day</b>"), "Tom & Jerry's day");
  assert.equal(commonsText('<div style="display: none;">label QS:Len,"x"</div>Hello'), "Hello");
});
