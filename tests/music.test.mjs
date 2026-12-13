import { test } from "node:test";
import assert from "node:assert/strict";
import {
  swaraToWestern, swaraPitch, saMidi, SA_CHOICES, nameToMidi, pretty, spellAbove, keySigList, keyCount,
  RELATIVE_MINOR, MAJOR_KEYS, majorOf, keyTier, SCALES, scaleNotes, scaleById, THAATS, sargamSemis,
  alteredWords, pitchClass, parseSwara, accidentals, keyLabel,
} from "../src/lib/music.js";

const westernOf = (sargam, sa) => sargamSemis(sargam).map((s, i) => spellAbove(sa, s, i));

test("swaras spell by degree for any Sa (Violin Sheet: Sa=D gives Ga=F#, komal Re=Eb)", () => {
  assert.equal(swaraToWestern(4, "D"), "F#");
  assert.equal(swaraToWestern(1, "D"), "Eb");
  assert.equal(swaraToWestern(4, "G"), "B"); // "Sa = G: what Western note is Ga?"
  assert.equal(swaraToWestern(6, "C"), "F#"); // tivra Ma
  assert.equal(swaraToWestern(10, "F"), "Eb"); // komal Ni
  assert.equal(swaraToWestern(11, "Bb"), "A");
  assert.equal(swaraToWestern(3, "E"), "G"); // komal Ga on E
  assert.equal(swaraToWestern(1, "Db"), "Ebb"); // honest double flat
});

test("every Sa choice spells all 12 swaras with distinct letters per degree", () => {
  for (const sa of SA_CHOICES) {
    for (let i = 0; i < 12; i++) assert.ok(swaraToWestern(i, sa), `${sa} ${i}`);
    const major = [0, 2, 4, 5, 7, 9, 11].map((i) => swaraToWestern(i, sa)[0]);
    assert.equal(new Set(major).size, 7, `${sa}: ${major}`);
  }
});

test("Sa sits in G3–F#4 and swaraPitch keeps letter octaves right", () => {
  for (const sa of SA_CHOICES) {
    const m = saMidi(sa);
    assert.ok(m >= 55 && m <= 66, `${sa} → ${m}`);
    assert.equal(m % 12, pitchClass(sa));
  }
  assert.equal(swaraPitch(0, 0, "D"), "D4");
  assert.equal(swaraPitch(4, 0, "D"), "F#4");
  assert.equal(swaraPitch(0, 1, "D"), "D5");
  assert.equal(swaraPitch(0, 0, "G"), "G3");
  assert.equal(swaraPitch(11, 0, "Db"), "C5"); // Sa = Db4, so Ni is C5
  assert.equal(nameToMidi(swaraPitch(11, 0, "Db")), saMidi("Db") + 11);
  for (const sa of SA_CHOICES) for (let i = 0; i < 12; i++) {
    assert.equal(nameToMidi(swaraPitch(i, 0, sa)), saMidi(sa) + i, `${sa} ${i}`);
  }
});

test("pretty glyphs", () => {
  assert.equal(pretty("F#"), "F♯");
  assert.equal(pretty("Bb"), "B♭");
  assert.equal(pretty("Ebb"), "E𝄫");
  assert.equal(pretty("Fx"), "F𝄪");
});

test("key signatures (Violin Sheet staffText tables)", () => {
  assert.deepEqual(keySigList("D").map((k) => k.letter + k.acc), ["F#", "C#"]);
  assert.deepEqual(keySigList("Bb").map((k) => k.letter + k.acc), ["Bb", "Eb"]);
  assert.equal(keyCount("Bm"), 2);
  assert.equal(keyCount("Gm"), -2);
  assert.equal(majorOf("F#m"), "A");
  assert.equal(RELATIVE_MINOR.G, "E"); // Violin Sheet: "One sharp could mean G major or E minor"
  assert.equal(keyLabel("F#m"), "F♯ minor");
  assert.equal(Object.keys(MAJOR_KEYS).length, 15);
  // relative minor is 3 half steps below the major tonic
  for (const [maj, min] of Object.entries(RELATIVE_MINOR)) assert.equal((pitchClass(maj) - pitchClass(min) + 12) % 12, 3, maj);
  // the key signature equals the accidentals of the major scale
  for (const key of Object.keys(MAJOR_KEYS)) {
    const notes = scaleNotes(key, scaleById("major").semis);
    const altered = notes.filter((n) => n.length > 1).map((n) => n).sort();
    const sig = keySigList(key).map((k) => k.letter + k.acc).sort();
    assert.deepEqual(altered, sig, key);
  }
});

test("key tiers lean on C G D A F as easy", () => {
  for (const k of ["C", "G", "D", "A", "F", "Am", "Em", "Bm", "Dm"]) assert.equal(keyTier(k), 1, k);
  assert.equal(keyTier("E"), 2);
  assert.equal(keyTier("Bb"), 2);
  assert.equal(keyTier("Ab"), 3);
  assert.equal(keyTier("F#"), 4);
  assert.equal(keyTier("Cb"), 4);
});

test("scales match Violin Sheet's minor-keys chapter", () => {
  // "A harmonic minor: the raised 7th, G#"
  assert.deepEqual(scaleNotes("A", scaleById("harmonic").semis), ["A", "B", "C", "D", "E", "F", "G#"]);
  // "D melodic minor: B natural and C# going up"
  assert.deepEqual(scaleNotes("D", scaleById("melodic").semis), ["D", "E", "F", "G", "A", "B", "C#"]);
  // "E natural minor: G major's notes, with E as Sa"
  assert.deepEqual(scaleNotes("E", scaleById("natural").semis), ["E", "F#", "G", "A", "B", "C", "D"]);
  for (const s of SCALES) assert.deepEqual(sargamSemis(s.sargam), s.semis, s.id);
});

test("thaats match Wikipedia and Violin Sheet's Sa = D comparison", () => {
  assert.equal(THAATS.length, 10);
  const by = Object.fromEntries(THAATS.map((t) => [t.id, t]));
  // Violin Sheet rm-modes (Sa = D): tivra Ma = G#, komal ni = C, komal ga = F, komal dha = Bb, komal re = Eb
  assert.equal(westernOf(by.kalyan.sargam, "D")[3], "G#");
  assert.equal(westernOf(by.khamaj.sargam, "D")[6], "C");
  assert.equal(westernOf(by.kafi.sargam, "D")[2], "F");
  assert.equal(westernOf(by.asavari.sargam, "D")[5], "Bb");
  assert.equal(westernOf(by.bhairavi.sargam, "D")[1], "Eb");
  // Wikipedia: Todi = komal r g d + tivra M; Poorvi = komal r d + tivra M; Marwa = komal r + tivra M
  assert.equal(alteredWords(sargamSemis(by.todi.sargam)), "komal Re, komal Ga, tivra Ma and komal Dha");
  assert.equal(alteredWords(sargamSemis(by.poorvi.sargam)), "komal Re, tivra Ma and komal Dha");
  assert.equal(alteredWords(sargamSemis(by.marwa.sargam)), "komal Re and tivra Ma");
  assert.equal(alteredWords(sargamSemis(by.bilawal.sargam)), "all shuddha swaras");
  // all ten are distinct seven-swara sets
  assert.equal(new Set(THAATS.map((t) => t.sargam)).size, 10);
  for (const t of THAATS) assert.equal(sargamSemis(t.sargam).length, 7);
  // church-mode thaats: same notes as the major scale rotated (Kafi on D = C major notes from D)
  assert.deepEqual(westernOf(by.kafi.sargam, "D"), ["D", "E", "F", "G", "A", "B", "C"]);
});

test("small helpers", () => {
  assert.deepEqual(parseSwara("n,"), { idx: 10, oct: -1 });
  assert.deepEqual(parseSwara("R'"), { idx: 2, oct: 1 });
  assert.equal(parseSwara("X"), null);
  assert.equal(accidentals("Ebb"), 2);
  assert.equal(accidentals("C"), 0);
});
