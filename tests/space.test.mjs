import test from "node:test";
import assert from "node:assert/strict";
import { cleanTitle, cutText, plain, statedDistances } from "../scripts/space-text.mjs";

test("titles lose the instrument, not the name", () => {
  assert.equal(cleanTitle("Trifid Nebula (Wide Field Camera 3 Image)"), "Trifid Nebula");
  assert.equal(cleanTitle("Hubble image of the Ring Nebula (Messier 57)"), "The Ring Nebula (Messier 57)");
  assert.equal(cleanTitle("New view of the Pillars of Creation — visible"), "New view of the Pillars of Creation");
  assert.equal(cleanTitle("Westerlund 2 — Hubble’s 25th anniversary image"), "Westerlund 2");
  assert.equal(cleanTitle("A Waterfall of Stars"), "A Waterfall of Stars");
});

test("the text is whole sentences, and none about files or programmes", () => {
  const t = plain("<p>This nebula is about 5000 light-years away.&nbsp;It is <a href='x'>bright</a> and full of young stars, and winds from them have carved the pillars at its edge over a very long time.</p><p>Data from this programme were used. The dark lanes are dust.</p>");
  const cut = cutText(t);
  assert.ok(cut.startsWith("This nebula is about 5000 light-years away. It is bright"));
  assert.ok(!/programme|<|&/.test(cut));
  assert.ok(/[.!?]$/.test(cut));
  assert.equal(cutText("Too short."), "");
});

test("distances in the text are read", () => {
  assert.deepEqual(statedDistances("about 5000 light-years from Earth, 2.5 million light-years, and 12,400 light years"), [5000, 2.5e6, 12400]);
  assert.deepEqual(statedDistances("no distance"), []);
});

import { big, eveningMonth, journey, makeSpace, startOf, whenItSetOut, yearOf } from "../src/modules/space/make.js";
import { EVENTS } from "../src/modules/space/events.js";
import { makeRng } from "../src/lib/rng.js";

test("numbers the way people say them", () => {
  assert.equal(big(5000), "5,000");
  assert.equal(big(15166), "15,200");
  assert.equal(big(31000000), "31 million");
  assert.equal(big(13400000000), "13.4 billion");
  assert.equal(yearOf(5000, 2026), "2975 BCE");
  assert.equal(startOf(8000, 2026), "Around 6000 BCE");
  assert.equal(startOf(25, 2026), "2001");
  assert.equal(startOf(1350, 2026), "Around 700 CE");
  assert.equal(startOf(450, 2026), "Around 1580");
  assert.equal(startOf(3e7, 2026), "30 million years ago");
  assert.equal(yearOf(2025, 2026), "1 CE");
  assert.equal(yearOf(2026, 2026), "1 BCE"); // there was no year 0
  assert.equal(yearOf(394, 2026), "1632");
  assert.equal(yearOf(66e6, 2026), "66 million years ago");
});

test("the way of the light: in order, to scale, never crowded", () => {
  for (const ly of [40, 300, 1300, 5000, 20000, 160000, 2.5e6, 31e6, 65e6, 3e8, 7.5e9, 13.4e9]) {
    const j = journey(ly, 2026);
    assert.ok(j.length <= 5);
    for (let i = 0; i < j.length; i++) {
      assert.ok(j[i].at > 0 && j[i].at < 1, `${ly}: ${j[i].id} at ${j[i].at}`);
      if (i) assert.ok(j[i].at - j[i - 1].at >= 0.13 - 1e-9);
    }
  }
  const taj = journey(5000, 2026).find((e) => e.id === "taj");
  assert.ok(Math.abs(taj.at - (1 - 394 / 5000)) < 1e-9);
  assert.ok(journey(1300, 2026).length >= 2 && journey(31e6, 2026).length >= 1);
});

test("what was going on when it set out, only when it fits", () => {
  assert.equal(whenItSetOut(65e6, 2026).id, "dinosaurs");
  assert.equal(whenItSetOut(4600, 2026).id, "giza");
  assert.equal(whenItSetOut(2e7, 2026), null);
});

test("every event has a source and words that can follow a date", () => {
  assert.equal(new Set(EVENTS.map((e) => e.id)).size, EVENTS.length);
  for (const e of EVENTS) assert.ok(e.src && e.weight && (e.year || e.ago) && !/[.!]$/.test(e.text), e.id);
});

test("the month in which it stands highest in the evening", () => {
  assert.equal(eveningMonth(83.8), "January"); // Orion Nebula
  assert.equal(eveningMonth(270.6), "August"); // Trifid Nebula, Sagittarius
  assert.equal(eveningMonth(10.7), "November"); // Andromeda Galaxy
});

test("near, far, one picture, and nothing twice before all were seen", () => {
  const pack = { items: [{ id: "a", ly: 1300 }, { id: "b", ly: 2.5e6 }, { id: "c", ly: 5000 }] };
  assert.equal(makeSpace(makeRng(1), {}, pack, "far").item.id, "b");
  assert.equal(makeSpace(makeRng(1), {}, pack, "c").item.id, "c");
  assert.equal(makeSpace(makeRng(1), { met: { space: ["a", "b"] } }, pack).item.id, "c");
  assert.equal(makeSpace(makeRng(1), {}, null), null);
});
