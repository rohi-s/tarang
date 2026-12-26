import { test } from "node:test";
import assert from "node:assert/strict";
import { sentences, choose, body, plainWiki, whole, withoutAsides } from "../scripts/sentences.mjs";

test("sentences: abbreviations, initials and quotes don't cut one in two", () => {
  assert.deepEqual(sentences("Painted c. 1665 by J. Vermeer. It is small. “Is it?” She looks at us."), ["Painted c. 1665 by J. Vermeer.", "It is small.", "“Is it?”", "She looks at us."]);
  assert.deepEqual(sentences("He said, \"Look at St. Mark.\" Then he left."), ["He said, \"Look at St. Mark.\"", "Then he left."]);
});

test("choose: word for word, or an error", () => {
  const t = "One is here. Two is there. Three is gone.";
  assert.equal(choose(t, ["One", "Three"]), "One is here. Three is gone.");
  assert.throws(() => choose(t, ["Four"]));
});

test("body: no headings, no references", () => {
  assert.deepEqual(body("Lead.\n\n\n== Description ==\nWords.\n=== Detail ===\nMore.\n== References ==\nNo."), ["Lead.", "Words.", "More."]);
});

test("plainWiki: wikitext to plain text; what has no plain words marks its sentence as unusable", () => {
  const t = plainWiki(`{{Infobox artwork
| title = X | image = [[File:A.jpg|thumb|a [[link]]]]
}}
'''''The Glass''''' ({{lang|fr|Le Verre}}) is a painting by [[Jan Steen|Steen]], {{circa|1660}}.<ref name="a">Cite [[x]].</ref> It is {{convert|3|cm}} high. A dog sleeps{{snd}}or seems to.{{sfn|Smith|p=3}}
[[File:B.jpg|thumb|Caption with [[a|b]] in it.]]
== Description ==
* a list
The woman holds a glass&nbsp;of wine.
==References==
{{reflist}}`);
  const lines = body(t);
  assert.deepEqual(lines.flatMap(sentences).filter(whole), [
    "The Glass (Le Verre) is a painting by Steen, c. 1660.", "A dog sleeps – or seems to.", "The woman holds a glass of wine.",
  ]);
});

test("withoutAsides: pronunciations, other scripts and conversions in brackets go, everything else stays", () => {
  assert.equal(withoutAsides("Jal Mahal (Hindi: [dʒəl mɛːɦəl], lit. 'Water Palace') is a palace."), "Jal Mahal is a palace.");
  assert.equal(withoutAsides("It rises 122 m (400 ft) over 1,200 acres (486 hectares), 96 by 43 feet (29 m × 13 m), and 134 km (83 mi)."), "It rises 122 m over 1,200 acres, 96 by 43 feet, and 134 km.");
  assert.equal(withoutAsides("Built by Shah Jahan (r. 1628–1658) of brick (and stone), 11 for trains (with code CSMT)."), "Built by Shah Jahan (r. 1628–1658) of brick (and stone), 11 for trains (with code CSMT).");
});
