import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseBirths, parseDyk, parsePotd, commonsFileOf, freeLicence, attachImageCredits, firstSentences, BAD } from "../src/modules/spark/parse.js";

const births = JSON.parse(readFileSync(new URL("./fixtures/births-12-13.json", import.meta.url)));
const featured = JSON.parse(readFileSync(new URL("./fixtures/featured-2026-12-13.json", import.meta.url)));

test("births keep makers and discoverers, music first, nobody born after 2005", () => {
  const out = parseBirths(births);
  assert.ok(out.length >= 10);
  assert.ok(out[0].music);
  for (const b of out) {
    assert.ok(b.year <= 2005);
    assert.ok(b.extract.length > 0 && b.url.startsWith("https://"));
  }
  // historical people are not dropped for "(died 1980)"
  assert.ok(out.some((b) => /died/.test(b.text)));
});

test("grim things never pass", () => {
  const fake = { births: [{ year: 1950, text: "X, American singer", pages: [{ title: "X", description: "American singer convicted of fraud", extract: "X." }] }] };
  assert.equal(parseBirths(fake).length, 0);
  assert.ok(BAD.test("that the war ended"));
  assert.equal(parseDyk({ dyk: [{ html: "... that a <b><a href=\"./Y\">man</a></b> was killed?" }] }).length, 0);
});

test("did you know items carry a link to the bold article", () => {
  const out = parseDyk(featured);
  assert.ok(out.length > 3);
  for (const d of out) assert.ok(d.text.startsWith("…") && d.url.startsWith("https://"));
});

test("picture of the day needs a free licence and is cut at a sentence", () => {
  const p = parsePotd(featured);
  assert.ok(p && freeLicence(p.licence));
  assert.match(p.title, /[.!?]$/);
  assert.equal(parsePotd({ image: { ...featured.image, license: { type: "Fair use" } } }), null);
});

test("only Commons images; credits attached; non-free dropped", () => {
  assert.equal(commonsFileOf("https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/A_%282025%29.jpg/330px-A.jpg?x"), "A_(2025).jpg");
  assert.equal(commonsFileOf("https://upload.wikimedia.org/wikipedia/en/thumb/1/12/Poster.jpg/200px-Poster.jpg"), null);
  const items = [{ imgFile: "A.jpg", imgSrc: "s" }, { imgFile: "B.jpg", imgSrc: "s" }, { imgFile: null, imgSrc: "s" }];
  const out = attachImageCredits(items, { "A.jpg": { licence: "CC BY-SA 4.0", artist: "Me" }, "B.jpg": { licence: "Fair use" } });
  assert.equal(out[0].img.licence, "CC BY-SA 4.0");
  assert.equal(out[1].img, undefined);
  assert.equal(out[2].imgSrc, null);
  assert.ok(freeLicence("Public domain") && freeLicence("CC0") && freeLicence("CC BY 2.0") && !freeLicence("Fair use"));
});

test("firstSentences", () => {
  assert.equal(firstSentences("A b. C d. E f.", 2), "A b. C d.");
});
