import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packs } from "../src/packs.js";
import { MODULES, belongs } from "../src/modules/index.js";
import { nextCard, onlyOf } from "../src/feed/next.js";
import { initialState, seeCard, readCard, answer, setSetting } from "../src/lib/state.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../public/packs/${name}.json`, import.meta.url)));
Object.assign(packs, { chess: load("chess"), asl: load("asl"), listen: load("listen"), poems: load("poems"), clips: load("clips"), sparkPack: load("spark"), space: load("space"), songs: load("songs"), tales: load("tales"), look: load("look"), places: load("places") });

function feed(only, n, act = (s) => s) {
  let s = setSetting({ ...initialState(), settings: { ...initialState().settings, muted: false } }, "only", only);
  const session = { start: Date.now(), breaks: 0 }, out = [];
  for (let i = 0; i < n; i++) {
    const c = nextCard(s, out, session);
    out.push(c);
    s = act(readCard(seeCard(s, c), c), c, i);
  }
  return out;
}

test("only one kind: nothing else comes, however long you go on", () => {
  for (const m of MODULES) {
    assert.ok(m.about, `${m.id} has no line for the chooser`);
    for (const c of feed({ kind: m.id, variant: null }, 60)) assert.ok(c.kind === m.id && c.data && !c.standIn, `${m.id}: got ${c.kind}`);
  }
});

test("only one part of a kind: every part has enough to show", () => {
  for (const m of MODULES) {
    for (const [id, label, types] of m.variants || []) {
      const cards = feed({ kind: m.id, variant: id }, 40);
      for (const c of cards) {
        assert.equal(c.kind, m.id, `${m.id}/${id}`);
        assert.ok(c.data && !c.standIn, `${m.id}/${id} (${label}): nothing to show`);
        if (types) assert.ok(belongs({ kind: m.id, variant: id }, c), `${m.id}/${id}: ${c.data.type} doesn't belong`);
      }
    }
  }
});

test("a missed question comes back when it belongs to what you chose", () => {
  let missed = null;
  const cards = feed({ kind: "learn", variant: "keysig" }, 40, (s, c, i) => {
    if (i !== 2) return s;
    missed = c.data.qkey;
    return answer(s, c, false);
  });
  assert.ok(cards.slice(3).some((c) => c.again && c.data.qkey === missed));
});

test("a choice that no longer exists gives the mix back", () => {
  assert.equal(onlyOf({ only: { kind: "gone" } }), null);
  assert.equal(onlyOf({ only: null }), null);
  assert.ok(new Set(feed({ kind: "gone" }, 40).map((c) => c.kind)).size > 5);
});
