import { test } from "node:test";
import assert from "node:assert/strict";
import { openStrings, spotsFor, mainSpot, fingerAt, range, midiName } from "../src/modules/violin/fingering.js";
import { GENERATORS, TEACHERS, makeViolin, reviewViolin, boardFor, notesIn, allowedSwaras, noteTopic, SHUDDHA, genFind } from "../src/modules/violin/gen.js";
import { emptyStats, recordAnswer } from "../src/lib/mastery.js";
import { SA_CHOICES, saMidi, SWARA_LONG } from "../src/lib/music.js";
import { makeRng } from "../src/lib/rng.js";

const bad = (s) => typeof s !== "string" || !s.trim() || /undefined|null|NaN|\[object/.test(s);

test("fingering: Western strings, every spot of a note, the usual spot", () => {
  assert.deepEqual(openStrings("western", 62), [55, 62, 69, 76]);
  assert.deepEqual(openStrings("indian", 62), [57, 62, 69, 74]); // A3 D4 A4 D5 for Sa = D
  assert.deepEqual(range("western", 62), [55, 83]); // G3 … B5
  // F#4 (66): D string, 4 half-steps, 2nd finger high
  assert.deepEqual(spotsFor(66, "western", 62), [{ string: 1, semis: 4 }]);
  assert.equal(fingerAt(4).text, "2nd finger (high)");
  // A4 (69): 4th finger on D or the open A string; open is the usual one
  assert.deepEqual(spotsFor(69, "western", 62), [{ string: 1, semis: 7 }, { string: 2, semis: 0 }]);
  assert.deepEqual(mainSpot(69, "western", 62), { string: 2, semis: 0 });
  assert.deepEqual(spotsFor(54, "western", 62), []); // below the G string
  assert.equal(midiName(66), "F#4");
});

test("board: every spot is named for the key (C♯ in A major, not D♭)", () => {
  const b = boardFor({ sa: "D", tuning: "western" }, "A");
  assert.deepEqual(b.strings.map((s) => s.name), ["G", "D", "A", "E"]);
  assert.equal(b.board.length, 4);
  assert.equal(b.board[0].length, 8);
  const cs = b.board[2][4]; // A string, 2nd finger high = C#5
  assert.equal(cs.western, "C♯");
  assert.equal(cs.swara, "Ga");
  assert.equal(cs.oct, 1); // Sa = A3 (57) is the middle Sa, so C#5 is upper Ga
  assert.equal(b.board[1][0].swara, "Ma"); // open D = Ma in A major
  assert.equal(b.keyText, "Sa = A (A major)");
});

test("questions: the answer spots really hold the note; names match the key", () => {
  const rng = makeRng(5);
  for (const sa of SA_CHOICES) {
    for (const tuning of ["western", "indian"]) {
      const ctx = { sa, tuning, stats: emptyStats(), muted: false };
      for (let k = 0; k < 30; k++) {
        const d = genFind(rng, ctx);
        assert.ok(d.answers.length >= 1 && d.answers.length <= 2, `${sa} ${tuning}: ${d.answers.length} spots`);
        for (const s of d.answers) assert.equal(d.board[s.string][s.semis].midi, d.note.midi);
        const cell = d.board[d.answers[0].string][d.answers[0].semis];
        assert.equal(cell.swara, d.note.swara);
        assert.equal(cell.western, d.note.western);
        assert.ok(SHUDDHA.includes(cell.idx), "only shuddha swaras at first");
        assert.ok(!bad(d.explain) && !bad(d.hi.explain) && !bad(d.prompt));
      }
    }
  }
});

test("every type, in every Sa and both tunings, is complete (English and Hinglish)", () => {
  const rng = makeRng(9);
  for (const sa of SA_CHOICES) {
    for (const tuning of ["western", "indian"]) {
      const ctx = { sa, tuning, stats: emptyStats(), muted: false };
      for (const g of GENERATORS) {
        const d = g.gen(rng, ctx);
        assert.ok(d, `${g.id} ${sa} ${tuning}`);
        assert.ok(d.topics[0].startsWith("vn:") && d.qkey);
        if (d.type === "vn-name") {
          assert.equal(d.options.length, 4);
          assert.equal(new Set(d.options).size, 4);
          assert.equal(d.options[d.answer], d.board[d.spot.string][d.spot.semis].swara);
        }
        if (d.type === "vn-hear") {
          assert.equal(d.play.seq.at(-1)[0], d.note.midi);
          assert.equal(d.play.seq[0][0], saMidi(d.keySa));
        }
        assert.ok(!bad(d.hi.explain), `${g.id}: "${d.hi.explain}"`);
      }
      for (const t of TEACHERS) {
        const d = t.gen(rng, { ...ctx, force: t.id === "teach-vn-key" ? { key: "A" } : undefined });
        assert.ok(d, `${t.id} ${sa} ${tuning}`);
        assert.equal(d.hi.body.length, d.body.length);
        for (const l of [...d.body, ...d.hi.body, d.title]) assert.ok(!bad(l), `${t.id}: "${l}"`);
        assert.ok(d.show.length >= 3 && d.meets.length >= 1);
        for (const s of d.show) assert.ok(d.board[s.string][s.semis], "a shown spot is on the board");
        assert.ok(d.followUp?.type === "vn-find" && !bad(d.followUp.hi.explain));
      }
    }
  }
});

test("teach a string: it stops once its spots are met; muted never asks by ear", () => {
  const rng = makeRng(3);
  const ctx = { sa: "D", tuning: "western", stats: emptyStats(), muted: true };
  const t = TEACHERS.find((x) => x.id === "teach-vn-string").gen(rng, ctx);
  assert.equal(t.string, 1); // the D string first
  assert.equal(t.body[0], "Open D is Sa when Sa = D.");
  const memory = Object.fromEntries(
    [0, 1, 2, 3].flatMap((s) => boardFor(ctx, "D").board[s].map((c) => [noteTopic(ctx, c.midi), { level: 0, met: 1 }])),
  );
  const stats = { ...emptyStats(), memory };
  assert.equal(TEACHERS[0].gen(rng, { ...ctx, stats }), null);
  for (let k = 0; k < 200; k++) assert.notEqual(makeViolin(rng, { ...ctx, stats })?.type, "vn-hear");
});

test("komal and tivra swaras join after 12 mastered spots; reviews follow the tuning", () => {
  let stats = emptyStats();
  assert.deepEqual(allowedSwaras(stats), SHUDDHA);
  for (let m = 60; m < 72; m++) for (let k = 0; k < 3; k++) stats = recordAnswer(stats, [`vn:w:${m}`], true);
  assert.equal(allowedSwaras(stats).length, 12);
  const ctx = { sa: "D", tuning: "western", stats: emptyStats() };
  assert.equal(notesIn(ctx, "D").length, 17); // D major from G3 to B5: G A B C# D E F# ×2 + upper notes
  const rng = makeRng(1);
  const r = reviewViolin(rng, ctx, "vn:w:66");
  assert.ok(r && r.topics[0] === "vn:w:66");
  assert.equal(reviewViolin(rng, ctx, "vn:iD:66"), null); // learned in Indian tuning, using Western now
  assert.equal(SWARA_LONG.length, 12);
});
