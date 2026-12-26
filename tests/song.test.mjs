import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRng } from "../src/lib/rng.js";
import { answer, initialState } from "../src/lib/state.js";
import { entryOf } from "../src/lib/memory.js";
import { RAAGS } from "../src/data/raags.js";
import { areNear, guessCard, ladder, listenAt, makeSong, raagName, reviewSong, shelves, singersOf } from "../src/modules/song/make.js";
import { names, slug } from "../scripts/build-songs-pack.mjs";
import { creditsFor } from "../src/modules/credits.js";
import { topicLabel } from "../src/modules/you/summary.js";

const pack = JSON.parse(readFileSync(new URL("../public/packs/songs.json", import.meta.url), "utf8"));
const { songs } = pack;
const FIELDS = ["id", "title", "hi", "film", "year", "composer", "singers", "raag", "page", "quiet"];

test("songs pack: many songs, many raags, every field there, no two songs of one id", () => {
  assert.ok(songs.length >= 150, `${songs.length} songs`);
  assert.ok(new Set(songs.map((s) => s.raag)).size >= 25);
  assert.equal(new Set(songs.map((s) => s.id)).size, songs.length);
  for (const s of songs) {
    assert.ok(s.title && s.film && s.composer && s.singers.length && s.page, `${s.id}: a field is missing`);
    assert.match(s.hi, /^[\u0900-\u097f -]+$/, `${s.id}: title in Devanagari`);
    assert.ok(RAAGS.some((r) => r.id === s.raag) || pack.names[s.raag], `${s.id}: raag ${s.raag}`);
    assert.ok(pack.hi[s.raag], `${s.raag} in Devanagari`);
    if (s.year) assert.ok(s.year > 1930 && s.year < 2027, `${s.id}: ${s.year}`);
  }
  assert.match(pack.licence, /CC BY-SA/);
});

test("songs pack: titles only, never a line of a song", () => {
  for (const s of songs) {
    assert.ok(s.title.length <= 45, s.title);
    assert.deepEqual(Object.keys(s).filter((k) => !FIELDS.includes(k)), []);
  }
});

test("songs pack: one song never stands under two raags", () => {
  const seen = {};
  for (const s of songs) {
    const k = `${slug(s.title)} ${slug(s.film)}`;
    assert.ok(!seen[k], `${s.title}: ${seen[k]} and ${s.raag}`);
    seen[k] = s.raag;
  }
});

test("songs pack: names out of the tables' cells", () => {
  assert.deepEqual(names("Lata Mangeshkar and Mukesh"), ["Lata Mangeshkar", "Mukesh"]);
});

test("song: a guess has four different raags, one right, and none that could pass for it", () => {
  const raags = [...new Set(songs.map((s) => s.raag))];
  for (let i = 0; i < 400; i++) {
    const d = makeSong(makeRng(i), {}, pack, "guess");
    assert.equal(d.options.length, 4);
    assert.equal(new Set(d.options).size, 4);
    assert.equal(d.options[d.answer], raagName(d.item.raag, pack));
    const ids = d.options.map((o) => raags.find((r) => raagName(r, pack) === o));
    ids.forEach((r, k) => k !== d.answer && assert.ok(!areNear(r, d.item.raag), `${r} next to ${d.item.raag}`));
    assert.ok(!d.item.quiet, `${d.item.title} isn't known well enough to ask about`);
    d.alike.forEach((s) => assert.ok(s.raag === d.item.raag && s.id !== d.item.id));
    assert.deepEqual(d.topics, [`song:${d.item.id}`]);
  }
});

test("song: a raag's card has three songs of it from different films, and asks about one of them later", () => {
  for (const shelf of shelves(pack)) {
    const d = makeSong(makeRng(7), {}, pack, shelf.raag);
    assert.equal(d.type, "song-shelf");
    assert.equal(new Set(d.songs.map((s) => s.id)).size, 3);
    assert.ok(d.songs.every((s) => s.raag === shelf.raag));
    if (new Set(shelf.songs.map((s) => s.film)).size >= 3) assert.equal(new Set(d.songs.map((s) => s.film)).size, 3);
    assert.ok(d.songs.some((s) => s.id === d.followUp.item.id), "the question is about a song that was shown");
    assert.equal(d.followUp.qkey, d.followUp.topics[0]);
  }
});

test("song: the raag is played as the app's raag table writes it", () => {
  const y = ladder("yaman", "D");
  assert.equal(y.notes.map((n) => n.s).join(" "), "N R G M D N S S N D P M G R S");
  assert.equal(y.notes[0].oct, -1);
  assert.deepEqual(y.seq.slice(0, 3).map(([m]) => m - y.seq.at(-1)[0]), [-1, 2, 4]);
  assert.equal(ladder("yaman", "E").seq[0][0] - y.seq[0][0], 2);
  assert.equal(ladder("pilu"), null);
  for (const r of new Set(songs.map((s) => s.raag))) {
    const l = ladder(r);
    if (l) for (const [m, beats] of l.seq) assert.ok(Number.isFinite(m) && beats > 0, r);
  }
});

test("song: what was asked comes back as a review; a song that left the pack doesn't", () => {
  const d = reviewSong(makeRng(1), `song:${songs[0].id}`, pack);
  assert.equal(d.item.id, songs[0].id);
  assert.equal(reviewSong(makeRng(1), "song:not-there", pack), null);
  assert.equal(makeSong(makeRng(1), {}, null), null);
  const card = { id: "x", kind: "song", data: guessCard(makeRng(2), songs[0], pack) };
  const s = answer(initialState(), card, true, () => 0.5, { ms: 4000 });
  assert.ok(entryOf(s.stats, `song:${songs[0].id}`), "remembered per song");
  assert.match(topicLabel(`song:${songs[0].id}`), /^the raag of /);
});

test("song: the link only searches, and the credits lead to the Wikipedia page", () => {
  assert.ok(listenAt(songs[0]).startsWith("https://www.youtube.com/results?search_query="));
  assert.equal(singersOf({ singers: ["A", "B", "C"] }), "A, B and others");
  const credits = creditsFor({ kind: "song", data: makeSong(makeRng(3), {}, pack, "yaman") });
  assert.ok(credits.some((c) => /CC BY-SA/.test(c.text) && c.href.startsWith("https://en.wikipedia.org/wiki/")));
});
