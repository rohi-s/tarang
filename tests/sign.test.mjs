import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { makeSign, met, videoPath } from "../src/modules/sign/gen.js";
import { emptyStats, recordAnswer } from "../src/lib/mastery.js";
import { initialState, readCard } from "../src/lib/state.js";
import { makeRng } from "../src/lib/rng.js";

const asl = JSON.parse(readFileSync(new URL("../public/packs/asl.json", import.meta.url)));

test("every shipped sign video is the verified, unmodified Signbank file", () => {
  const ids = new Set([...asl.signs.map((s) => s.sb), ...asl.letters.map((l) => l.sb)]);
  assert.equal(ids.size, Object.keys(asl.media).length);
  for (const id of ids) {
    const f = new URL(`../public/${videoPath(id)}`, import.meta.url);
    assert.ok(existsSync(f), `missing ${id}.mp4`);
    const m = asl.media[id];
    assert.equal(statSync(f).size, m.bytes);
    assert.equal(createHash("sha256").update(readFileSync(f)).digest("hex"), m.sha256, `${id}.mp4`);
  }
  assert.equal(asl.letters.length, 26);
});

test("a new learner meets signs first, in lesson order, and quizzes only use met signs", () => {
  const rng = makeRng(1);
  const ctx = { stats: emptyStats(), recent: new Set() };
  const first = makeSign(rng, ctx, asl);
  assert.ok(first.teach, first.type);
  assert.equal(makeSign(rng, ctx, asl, "sign-watch"), null); // nothing met yet
  const lesson0 = Math.min(...asl.signs.filter((s) => s.lesson != null).map((s) => s.lesson));
  const t = makeSign(rng, ctx, asl, "teach-sign");
  assert.equal(asl.signs.find((s) => s.sb === t.video).lesson, lesson0);
});

test("seeing teach cards makes signs 'met'; watch questions then come from them, with right answers", () => {
  const rng = makeRng(2);
  let state = initialState();
  const recent = new Set();
  for (let i = 0; i < 6; i++) {
    const d = makeSign(rng, { stats: state.stats, recent }, asl, "teach-sign");
    recent.add(d.followUp.qkey);
    state = readCard(state, { id: `t${i}`, kind: "sign", data: d });
  }
  const metIds = asl.signs.filter((s) => met(state.stats, `sign:${s.id}`)).map((s) => s.sb);
  assert.equal(metIds.length, 6);
  for (let k = 0; k < 100; k++) {
    const q = makeSign(rng, { stats: state.stats, recent: new Set() }, asl, "sign-watch");
    assert.ok(metIds.includes(q.video));
    const s = asl.signs.find((x) => x.sb === q.video);
    assert.equal(q.options[q.answer], s.en);
    assert.equal(new Set(q.options).size, 4);
  }
});

test("letters and fingerspelling unlock as letters are met; spelled words use only met letters", () => {
  const rng = makeRng(3);
  let stats = emptyStats();
  assert.equal(makeSign(rng, { stats }, asl, "sign-spell"), null);
  for (const L of "ABCDEHILMK") stats = recordAnswer(stats, [`letter:${L}`], true);
  for (let k = 0; k < 50; k++) {
    const q = makeSign(rng, { stats }, asl, "sign-spell");
    assert.ok(q, "spelling should be possible with 10 letters");
    const word = q.options[q.answer];
    assert.ok([...word].every((c) => "ABCDEHILMK".includes(c)), word);
    assert.equal(q.videos.length, word.length);
    for (const o of q.options) assert.ok([...o].every((c) => "ABCDEHILMK".includes(c)), o);
    const l = makeSign(rng, { stats }, asl, "sign-letter");
    assert.ok("ABCDEHILMK".includes(l.options[l.answer]));
  }
});

test("sign text never describes how a sign is made (meaning and lesson only)", () => {
  const rng = makeRng(4);
  const words = /\b(hand|finger|palm|thumb|wrist|tap|twist|circle|move|motion|touch)\w*/i;
  for (let k = 0; k < 200; k++) {
    const d = makeSign(rng, { stats: emptyStats(), recent: new Set() }, asl, "teach-sign");
    for (const line of d.body.slice(0, 2)) assert.doesNotMatch(line, words, line);
  }
});
