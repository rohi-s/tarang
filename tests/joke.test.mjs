import { test } from "node:test";
import assert from "node:assert/strict";
import { JOKES, JOKE_KINDS } from "../src/data/jokes.js";
import { pickJoke, reactJoke, emptyJokes, kindFactor } from "../src/modules/joke/pick.js";
import { migrate } from "../src/lib/state.js";
import { makeRng } from "../src/lib/rng.js";

test("joke data: unique ids, known kinds, a setup and a punchline each", () => {
  assert.equal(new Set(JOKES.map((j) => j.id)).size, JOKES.length);
  for (const j of JOKES) {
    assert.ok(JOKE_KINDS.includes(j.kind), j.id);
    assert.ok(["en", "hinglish"].includes(j.lang), j.id);
    assert.ok(j.setup.length > 5 && j.punch.length > 3, j.id);
    assert.equal(typeof j.naughty, "boolean");
  }
  assert.ok(JOKES.filter((j) => !j.naughty).length >= 70);
  assert.ok(JOKES.some((j) => j.lang === "hinglish") && JOKES.some((j) => j.naughty));
});

test("clean means clean: no naughty joke unless the setting asks for it", () => {
  const rng = makeRng(1);
  for (let k = 0; k < 500; k++) assert.equal(pickJoke(rng, { naughty: false }).item.naughty, false);
  let seen = 0;
  for (let k = 0; k < 500; k++) if (pickJoke(rng, { naughty: true }).item.naughty) seen++;
  assert.ok(seen > 20, `naughty on: ${seen}/500`);
});

test("no joke seen lately; everything seen → still a joke", () => {
  const rng = makeRng(2);
  const recent = new Set(JOKES.filter((j) => !j.naughty).slice(0, -1).map((j) => j.id));
  const last = JOKES.filter((j) => !j.naughty).at(-1);
  for (let k = 0; k < 20; k++) assert.equal(pickJoke(rng, { recent }).item.id, last.id);
  assert.ok(pickJoke(rng, { recent: new Set(JOKES.map((j) => j.id)) }).item);
});

test("your laughs tilt the kinds; changing your mind undoes the old reaction", () => {
  const music = JOKES.find((j) => j.kind === "music" && !j.naughty);
  let p = reactJoke(emptyJokes(), music, "lol");
  assert.equal(p.kinds.music, 1);
  p = reactJoke(p, music, "meh");
  assert.equal(p.kinds.music, -1);
  assert.equal(p.rated[music.id], "meh");
  let q = emptyJokes();
  for (const j of JOKES.filter((x) => x.kind === "chess")) q = reactJoke(q, j, "lol");
  for (const j of JOKES.filter((x) => x.kind === "tech")) q = reactJoke(q, j, "meh");
  assert.ok(kindFactor(q, "chess") > 2 && kindFactor(q, "tech") <= 0.3);
});

test("old saved state gets the jokes setting (clean) and an empty reaction list", () => {
  const s = migrate({ settings: { sa: "D", mood: "mix" } });
  assert.equal(s.settings.jokes, "clean");
  assert.deepEqual(s.jokes, { rated: {}, kinds: {} });
  assert.equal(migrate({ settings: { jokes: "filthy" } }).settings.jokes, "clean");
});
