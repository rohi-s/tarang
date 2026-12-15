import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERATORS as LEARN } from "../src/modules/learn/gen.js";
import { TEACHERS as LEARN_TEACH, genTaal, raagCheck } from "../src/modules/learn/teach.js";
import { GENERATORS as EAR, TEACHERS as EAR_TEACH } from "../src/modules/ear/gen.js";
import { keyTip, hiJoin, hiAltered, hiSig } from "../src/lib/hinglish.js";
import { emptyStats } from "../src/lib/mastery.js";
import { SA_CHOICES } from "../src/lib/music.js";
import { RAAGS } from "../src/data/raags.js";
import { makeRng } from "../src/lib/rng.js";

const bad = (s) => typeof s !== "string" || !s.trim() || /undefined|null|NaN|\[object/.test(s);

test("every explanation has a Hinglish version, with no gaps, in every Sa", () => {
  const rng = makeRng(11);
  let n = 0;
  for (const sa of SA_CHOICES) {
    const ctx = { sa, stats: emptyStats(), muted: false };
    for (const g of [...LEARN, ...EAR]) {
      for (let k = 0; k < 4; k++) {
        const d = g.gen(rng, ctx);
        if (!d) continue;
        assert.ok(d.hi, `${g.id} has no hi`);
        assert.ok(!bad(d.hi.explain), `${g.id} ${sa}: "${d.hi.explain}"`);
        n++;
      }
    }
    for (const t of [...LEARN_TEACH, ...EAR_TEACH]) {
      const d = t.gen(rng, ctx);
      if (!d) continue;
      assert.equal(d.hi?.body?.length, d.body.length, `${t.id}: one Hinglish line per English line`);
      for (const l of d.hi.body) assert.ok(!bad(l), `${t.id} ${sa}: "${l}"`);
      if (d.followUp) assert.ok(!bad(d.followUp.hi?.explain), `${t.id} follow-up`);
    }
  }
  for (const r of RAAGS) assert.ok(!bad(raagCheck(rng, r).hi.explain));
  for (let k = 0; k < 20; k++) assert.ok(!bad(genTaal(rng).hi.explain));
  assert.ok(n > 300);
});

test("naming a key from its signature: sharps, one flat, two or more flats", () => {
  assert.match(keyTip("D"), /last sharp \(C♯\) is Ni/);
  assert.match(keyTip("F"), /one flat \(B♭\) is always F major/);
  assert.match(keyTip("F", "hi"), /Sirf ek flat \(B♭\) matlab hamesha F major/);
  assert.match(keyTip("Eb"), /second-last flat \(E♭\)/);
  assert.match(keyTip("Ab", "hi"), /Aakhri se pehla flat \(A♭\)/);
  assert.equal(keyTip("C"), "");
  assert.equal(hiJoin(["Re", "Ga", "Dha"]), "Re, Ga aur Dha");
  assert.equal(hiAltered([0, 2, 4, 5, 7, 9, 11]), "saare shuddha swar");
  assert.equal(hiSig("C"), "koi sharp ya flat nahi");
  assert.equal(hiSig("Bb"), "2 flats: B♭ E♭");
});
