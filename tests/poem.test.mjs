import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRng } from "../src/lib/rng.js";
import { curl, dropCap, halves, layVerse, makePoem, matras, pauseOf, proseSize, stanzas } from "../src/modules/poem/make.js";
import { findDohe, kabirInEnglish, mend, numberedPads, pageLines, takeVerse, textBlocks, unshout, verseLines } from "../scripts/build-poetry-pack.mjs";
import { creditsFor } from "../src/modules/credits.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/poems.json", import.meta.url), "utf8"));
const poems = pack.poems;
const hindi = poems.filter((p) => p.lang === "hi"), english = poems.filter((p) => p.lang === "en");

test("poems pack: many poems and many poets in both languages", () => {
  assert.ok(hindi.length >= 220, `${hindi.length} Hindi poems`);
  assert.ok(english.length >= 150, `${english.length} English poems`);
  assert.ok(new Set(hindi.map((p) => p.poetNative)).size >= 18, "Hindi poets");
  assert.ok(new Set(english.map((p) => p.poet)).size >= 18, "English poets");
});

test("poems pack: unique ids, every field there, public domain, from Wikisource", () => {
  const ids = new Set();
  for (const p of poems) {
    assert.ok(p.id && !ids.has(p.id), `duplicate or missing id ${p.id}`);
    ids.add(p.id);
    assert.ok(p.title && p.poet, `${p.id}: title and poet`);
    assert.ok(["hi", "en"].includes(p.lang), `${p.id}: lang ${p.lang}`);
    assert.ok(Array.isArray(p.lines) && p.lines.filter(Boolean).length >= 1, `${p.id}: lines`);
    assert.match(p.url, /^https:\/\/(hi|en)\.wikisource\.org\/wiki\//, `${p.id}: url`);
    assert.equal(p.licence, "Public domain", `${p.id}: licence`);
  }
});

test("poems pack: no leftover markup, short enough for one screen", () => {
  for (const p of poems) {
    const text = [p.title, ...p.lines, ...(p.tr?.lines || [])].join("\n");
    assert.doesNotMatch(text, /[{}|]|\[\[|\]\]|'''|<ref|<\/?[a-z][^>]*>|&[a-z]+;|&#\d+;/i, `${p.id}: markup in ${JSON.stringify(text.slice(0, 80))}`);
    assert.doesNotMatch(text, /[​⁠﻿]/, `${p.id}: invisible characters`);
    assert.ok(p.lines.length <= 24, `${p.id}: ${p.lines.length} lines with stanza breaks`);
    assert.ok(p.lines[0] !== "" && p.lines.at(-1) !== "", `${p.id}: starts or ends with a blank line`);
    for (const l of p.lines) assert.equal(l, l.trim(), `${p.id}: untrimmed line`);
  }
});

test("poems pack: Hindi lines are in Devanagari, one short verse to a card, no numbers or commentary left in", () => {
  for (const p of hindi) {
    assert.ok(p.poetNative, `${p.id}: the poet's name in Devanagari`);
    assert.ok(p.lines.length <= 11, `${p.id}: ${p.lines.length} lines`);
    for (const l of p.lines.filter(Boolean)) {
      assert.match(l, /[ऀ-ॿ]/, `${p.id}: ${l}`);
      assert.doesNotMatch(l, /[A-Za-z०-९0-9()]|भावार्थ|शब्दार्थ|।।|।॥/, `${p.id}: ${l}`);
    }
  }
});

test("poems pack: every Hindi verse can be explained, and an explained word is really in the verse", () => {
  const flat = (s) => s.normalize("NFC").replace(/[^ऀ-ॣ]/g, "").replace(/ँ/g, "ं");
  for (const p of hindi) {
    assert.ok(p.arth?.length > 20 || p.tr?.lines.length, `${p.id}: no meaning`);
    for (const [w, a] of p.words || []) {
      assert.ok(w && a, `${p.id}: ${w}`);
      if (!p.wordsBy) for (const x of w.split(", ")) assert.ok(flat(p.lines.join("")).includes(flat(x)), `${p.id}: "${x}" isn't in the verse`);
    }
  }
});

test("the ⓘ sheet says whose words a meaning is in", () => {
  const texts = (p) => creditsFor({ kind: "poem", data: { item: p } }).map((c) => c.text).join(" ");
  assert.match(texts(hindi.find((p) => p.arth && !p.tr)), /Claude/);
  assert.match(texts(hindi.find((p) => p.wordsBy)), /रामचन्द्र शुक्ल/);
  assert.match(texts(hindi.find((p) => p.tr)), /Tagore/);
  assert.doesNotMatch(texts(english[0]), /Claude/);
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

test("?variant= shows one poem, one poet or one language", () => {
  const rng = makeRng(3);
  assert.equal(makePoem(rng, {}, pack, poems[5].id).item.id, poems[5].id);
  for (let i = 0; i < 10; i++) {
    assert.equal(makePoem(rng, {}, pack, "mira").item.poet, "Mirabai");
    assert.equal(makePoem(rng, {}, pack, "en").item.lang, "en");
  }
});

test("matras and the pause in the middle of a line", () => {
  assert.equal(matras("राम"), 3);
  assert.equal(matras("सत्य"), 3);
  assert.equal(matras("चंदन"), 4);
  assert.equal(matras("हँसी"), 3);
  assert.equal(matras("कृष्ण"), 3);
  assert.deepEqual(halves("बड़ा हुआ तो क्या हुआ जैसे पेड़ खजूर।"), ["बड़ा हुआ तो क्या हुआ", "जैसे पेड़ खजूर।"]);
  assert.deepEqual(halves("पायो जी, मैंने नाम रतन धन पायो।").length, 2);
  assert.deepEqual(halves("छोटी सी पंक्ति।"), ["छोटी सी पंक्ति।"]);
  assert.equal(pauseOf(0, 2, false), 13);
  assert.equal(pauseOf(0, 2, true), 11);
  assert.equal(pauseOf(4, 6, false), 11);
  for (const p of hindi) for (const l of p.lines.filter(Boolean)) assert.equal(halves(l).join(" "), l, `${p.id}: halving loses nothing`);
});

test("a verse is as large as its width allows, and halves only when that helps", () => {
  const measure = (l) => l.length * 0.5; // every letter half an em
  const box = { measure, height: 600, lead: 1.5, min: 15, max: 52, halve: (l) => [l.slice(0, l.length / 2), l.slice(l.length / 2)] };
  const doha = [["x".repeat(40), "y".repeat(40)]];
  const narrow = layVerse(doha, { ...box, width: 360 });
  assert.equal(narrow.stanzas[0].length, 4);
  assert.equal(narrow.size, 36);
  const wide = layVerse(doha, { ...box, width: 700 });
  assert.equal(wide.stanzas[0].length, 2, "whole lines when they are large enough");
  assert.equal(wide.wrap, false);
  const tall = layVerse([Array(10).fill("z".repeat(30))], { ...box, width: 360, height: 300 });
  assert.ok(tall.size * 1.5 * tall.stanzas[0].length <= 301, "never too tall");
  const long = layVerse([["w".repeat(120)]], { ...box, width: 360, halve: null });
  assert.ok(long.wrap && long.size === 19, "runs over, in letters a little larger than the smallest");
  const crowd = layVerse([Array(16).fill("w".repeat(90))], { ...box, width: 360, height: 700, halve: null });
  assert.ok(crowd.wrap && crowd.size <= 15, "but no larger when the page is full");
});

test("prose shrinks to fit, a first letter is lifted out, stanzas split at blank lines", () => {
  const o = { length: 400, paragraphs: 2, width: 350, height: 500, lead: 1.4, gap: 0.7, min: 14, max: 26 };
  assert.ok(proseSize(o) > proseSize({ ...o, length: 900 }));
  assert.equal(proseSize({ ...o, length: 9000 }), 14);
  assert.deepEqual(dropCap("Because I could not stop"), { cap: "B", rest: "ecause I could not stop" });
  assert.equal(dropCap("“Hope” is the thing"), null);
  assert.deepEqual(stanzas(["a", "b", "", "c"]), [["a", "b"], ["c"]]);
});

test("doha parser reads numbered couplets and skips commentary", () => {
  const html = `<div><p>दोहे।</p><p>पहली पंक्ति यहाँ है, कुछ शब्द।<br>
दूसरी पंक्ति यहाँ है, कुछ शब्द॥१॥</p><p>भावार्थ—यह टिप्पणी है।</p>
<p>तीसरी पंक्ति यहाँ है, कुछ शब्द।<br>चौथी पंक्ति यहाँ है, कुछ शब्द॥२॥</p><p>छोटी पंक्ति है।<br>छोटी पंक्ति भी॥३॥</p><p>↑ पाद टिप्पणी</p></div>`;
  const d = findDohe(html);
  assert.deepEqual(d.map((x) => x.n), [1, 2]);
  assert.deepEqual(d[0].lines, ["पहली पंक्ति यहाँ है, कुछ शब्द।", "दूसरी पंक्ति यहाँ है, कुछ शब्द॥"]);
});

test("a verse is taken from its first line to the line with its number", () => {
  const lines = pageLines("<noinclude>सिर</noinclude>{{block center|<poem>एक दो तीन।\nचार पाँच छह ।।७।।\nसात आठ नौ ।\nदस ग्यारह बारह।८।</poem>}}");
  assert.deepEqual(lines, ["एक दो तीन।", "चार पाँच छह॥७॥", "सात आठ नौ।", "दस ग्यारह बारह।८।"]);
  assert.deepEqual(takeVerse(lines, "एक दो"), { lines: ["एक दो तीन।", "चार पाँच छह॥"], n: 7 });
  assert.deepEqual(takeVerse(lines, "सात आठ"), { lines: ["सात आठ नौ।", "दस ग्यारह बारह॥"], n: 8 });
  assert.deepEqual(takeVerse(lines, "सात", 1), { lines: ["सात आठ नौ।"], n: 0 });
  assert.equal(takeVerse(lines, "नहीं है"), null);
});

test("a correction must still find what it corrects", () => {
  assert.deepEqual(mend(["पोथी"], "no such page"), ["पोथी"]);
  assert.throws(() => mend(["कुछ और"], "kk89"), /isn't on the page/);
});

test("Surdas: a pad over two pages is joined, with its raag and the editor's glosses", () => {
  const pads = numberedPads(['<section begin="5"/>राग मलार\nपहली पंक्ति<ref>जोय=देख।</ref>।<section end="5"/>', '<section begin="5"/>दूसरी पंक्ति॥५॥<section end="5"/>']);
  assert.equal(pads[5].raag, "मलार");
  assert.deepEqual(pads[5].words, [["जोय", "देख"]]);
  assert.deepEqual(pads[5].lines, ["पहली पंक्ति।", "दूसरी पंक्ति॥"]);
});

test("Tagore's Kabir: the English begins at the small capitals, the original above it is left out", () => {
  const k = kabirInEnglish(['<section begin="II" />{{c|II}}\n{{hin|1em|\'\'pani vic min piyasi\'\'}}<br />\n{{hin|1em|{{sc|I laugh}} when I hear}}<br /><section end="II" />', '<section begin="II" />\n{{hin|1em|that the fish is [[thirst|thirsty]].}}\n<section end="II" />']);
  assert.deepEqual(k, { II: ["I laugh when I hear", "", "that the fish is thirsty."] });
});

test("verse parser keeps stanzas, drops headers, notes and footnote marks", () => {
  const html = `<div class="ws-header"><div>Poems by Someone</div></div><p>I.</p><p>SUCCESS.</p>
<p>[An editor's note]<br>on two lines</p><p>SUCCESS is counted sweetest<br>
By those who ne'er succeed.<sup class="reference">[1]</sup></p><p>Not one of all<br>Who took the flag</p>`;
  assert.deepEqual(verseLines(html), ["Success is counted sweetest", "By those who ne'er succeed.", "", "Not one of all", "Who took the flag"]);
  assert.ok(textBlocks(html).every((b) => !b.join(" ").includes("Poems by Someone")));
});

test("poetry script: capitals that only open a poem in print go back to small letters", () => {
  assert.equal(unshout("SUCCESS is counted sweetest"), "Success is counted sweetest");
  assert.equal(unshout("WHEN I was down beside the sea"), "When I was down beside the sea");
  assert.equal(unshout("A BIRDIE with a yellow bill"), "A birdie with a yellow bill");
  assert.equal(unshout("THE BATTLE rent a cobweb"), "The battle rent a cobweb");
  assert.equal(unshout("THERE’S a patch of old snow"), "There’s a patch of old snow");
  for (const same of ["I saw a man pursuing the horizon", "O Me! O life!", "A noiseless patient spider,", "A man said to the universe:"]) assert.equal(unshout(same), same);
});

test("curl: a printer's quotation marks, and no other change", () => {
  assert.equal(curl('"What language is thine, O sea?"'), "“What language is thine, O sea?”");
  assert.equal(curl('whispered,—"We are thy homesick children, mother"'), "whispered,—“We are thy homesick children, mother”");
  assert.equal(curl("'T was a long parting; 'Twas later, 'tis, th' expense"), "’T was a long parting; ’Twas later, ’tis, th’ expense");
  assert.equal(curl("With 'Here is the fiddler of Dooney!'"), "With ‘Here is the fiddler of Dooney!’");
  assert.equal(curl("My mistress' eyes, a summer's day"), "My mistress’ eyes, a summer’s day");
  const plain = (s) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  for (const p of pack.poems.filter((x) => x.lang === "en")) for (const l of p.lines) assert.equal(plain(curl(l)), plain(l));
});

test("layVerse: lines that run over get larger letters where that costs nothing", () => {
  const box = { measure: (l) => l.length * 0.45, width: 340, height: 600, lead: 1.36, gap: 0.75, min: 16.5, max: 32 };
  const most = layVerse([Array(6).fill("w".repeat(60))], box);
  assert.equal(most.wrap, true);
  assert.ok(most.size > 18 && most.size <= 20.5);
  const one = layVerse([["w".repeat(48), ...Array(8).fill("w".repeat(20))]], box);
  assert.ok(one.wrap && one.size >= 16.5);
});
