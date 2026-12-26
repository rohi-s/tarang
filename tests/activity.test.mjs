import { test } from "node:test";
import assert from "node:assert/strict";
import { describeCard, startView, tickView, addAct, viewRecord, summarize, IDLE_AFTER, MAX_GAP } from "../src/lib/activity.js";

const sign = { id: "x", kind: "sign", check: true, data: { type: "sign-watch", label: "ASL", topics: ["sign:hello"], prompt: "What does this sign mean?", gloss: "HELLO", options: ["a"], answer: 0 } };

test("describeCard keeps the kind, type and topics, and nothing bulky", () => {
  assert.deepEqual(describeCard(sign), { kind: "sign", check: true, type: "sign-watch", label: "ASL", topics: ["sign:hello"], what: "What does this sign mean?", gloss: "HELLO" });
  const teach = { kind: "sign", data: { type: "teach-sign", teach: true, title: "New sign: hello", followUp: { topics: ["sign:hello"] } } };
  assert.deepEqual(describeCard(teach).topics, ["sign:hello"]);
  assert.deepEqual(describeCard({ kind: "puzzle", data: { row: ["abc", "fen", "m", 1200, "fork"] } }), { kind: "puzzle", id: "abc", rating: 1200, themes: "fork" });
  assert.deepEqual(describeCard({ kind: "place", data: { item: { id: "Q9141", name: "Taj Mahal", map: "india", text: "It was…" } } }), { kind: "place", id: "Q9141", cat: "india", title: "Taj Mahal" });
  assert.deepEqual(describeCard({ kind: "game", data: { item: { id: "crowns-2-k3f9", type: "crowns", board: [1] } } }), { kind: "game", id: "crowns-2-k3f9", type: "crowns" });
  assert.equal(describeCard({ kind: "make", data: { variant: "taal", taal: "dadra", cols: [[1]] } }).taal, "dadra");
  assert.deepEqual(describeCard({ kind: "page", data: { page: "settings" } }), { kind: "page", page: "settings" });
});

test("only time with the app in front counts; a sleeping phone's gap doesn't", () => {
  let v = startView(sign, 0, "k");
  v = tickView(v, 1000);
  v = tickView(v, 2000, { visible: false });
  v = tickView(v, 3000);
  assert.equal(v.ms, 2000);
  v = tickView(v, 3000 + MAX_GAP + 1); // phone asleep
  assert.equal(v.ms, 2000);
});

test("idle: on screen with no touch and no sound for over a minute", () => {
  let v = startView(sign, 0, "k");
  for (let t = 1000; t <= IDLE_AFTER + 5000; t += 1000) v = tickView(v, t, { lastInput: 0 });
  assert.equal(v.idleMs, 5000);
  let w = startView(sign, 0, "k");
  for (let t = 1000; t <= IDLE_AFTER + 5000; t += 1000) w = tickView(w, t, { lastInput: 0, sound: true });
  assert.equal(w.idleMs, 0, "music playing is attention, not idle");
});

test("acts: answers with their time, counters, listening time; quick swipes are skips", () => {
  let v = startView(sign, 1000, "k");
  v = addAct(v, "answer", true, 4000);
  v = addAct(v, "like", 1, 5000);
  v = addAct(v, "like", 1, 5000);
  v = addAct(v, "listenMs", 1500.4, 5000);
  assert.deepEqual(v.acts, { answers: [{ ok: true, ms: 3000 }], like: 2, listenMs: 1500 });
  const quick = viewRecord(tickView(startView(sign, 0, "q"), 800), 800);
  assert.equal(quick.skipped, true);
  assert.equal("last" in quick, false);
  assert.equal(viewRecord(v, 6000).skipped, false);
});

test("summarize: time, skips and accuracy by kind, type and topic", () => {
  const r1 = { ...viewRecord(addAct(tickView(startView(sign, 0, "a"), 3000), "answer", true, 3000), 3000) };
  const r2 = { ...viewRecord(addAct(tickView(startView(sign, 10000, "b"), 12000), "answer", false, 12000), 12000) };
  const r3 = viewRecord(tickView(startView({ kind: "spark", data: { item: { type: "dyk", id: "d" } } }, 20000, "c"), 20500), 20500);
  const s = summarize([r1, r2, r3]);
  assert.equal(s.views, 3);
  assert.deepEqual(s.byKind.sign, { views: 2, ms: 5000, skips: 0, answers: 2, right: 1, likes: 0, saves: 0, listenMs: 0 });
  assert.equal(s.byKind.spark.skips, 1);
  assert.equal(s.byTopic["sign:hello"].views, 2);
  assert.equal(s.byType["sign:sign-watch"].right, 1);
});
