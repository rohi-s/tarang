import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeRng } from "../src/lib/rng.js";
import { makeClip, clipLength, embedUrl, pickVideo } from "../src/modules/clip/make.js";
import { pickSource, clipTitle, dupKey, YOUTUBE } from "../scripts/build-clips-pack.mjs";

const pack = JSON.parse(readFileSync(new URL("../public/packs/clips.json", import.meta.url), "utf8"));
const ALLOWED = /^(Public domain|PDM-owner|CC0|CC BY(-SA)? [1-4]\.[05])$/i;

test("pack: Commons clips are free-licensed, 30 s – 10 min, streamed WebM with a poster", () => {
  assert.ok(pack.commons.length >= 25, `${pack.commons.length} Commons clips`);
  assert.ok(pack.commons.some((c) => c.region === "india"), "some from India");
  const ids = new Set();
  for (const c of pack.commons) {
    assert.ok(!ids.has(c.id), `duplicate ${c.id}`); ids.add(c.id);
    assert.match(c.licence, ALLOWED, `${c.id} ${c.licence}`);
    assert.ok(c.seconds >= 30 && c.seconds <= 600, `${c.id} ${c.seconds}s`);
    for (const u of [c.src, c.low]) assert.match(u, /^https:\/\/upload\.wikimedia\.org\/[^?]+\.webm$/, `${c.id} ${u}`);
    assert.match(c.poster, /^https:\/\/(upload|thumb)\.wikimedia\.org\/[^?]+$/, `${c.id} poster`);
    assert.match(c.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.ok(c.title && c.title.length <= 110);
    assert.doesNotMatch(`${c.title} ${c.about || ""}`, /\b(av|porn\w*|erotic\w*|nude|naked)\b|배우/i);
  }
});

test("pack: YouTube entries came through oEmbed (title + channel), and only from the hand-picked list", () => {
  assert.ok(pack.youtube.length >= 25, `${pack.youtube.length} YouTube clips`);
  const picked = new Map(YOUTUBE);
  for (const y of pack.youtube) {
    assert.match(y.yt, /^[\w-]{11}$/);
    assert.equal(y.id, `y:${y.yt}`);
    assert.equal(y.cat, picked.get(y.yt), `${y.yt} is on the list`);
    assert.ok(y.title && y.channel, `${y.yt} has oEmbed title and channel`);
    assert.equal(y.page, `https://www.youtube.com/watch?v=${y.yt}`);
  }
});

test("makeClip: both sources come up, recent clips are skipped, ?variant= narrows", () => {
  const rng = makeRng(7);
  const seen = { commons: 0, youtube: 0 };
  for (let i = 0; i < 200; i++) seen[makeClip(rng, { recent: new Set() }, pack).item.from]++;
  assert.ok(seen.commons > 40 && seen.youtube > 40, JSON.stringify(seen));

  const recent = new Set(pack.youtube.slice(1).map((y) => y.id));
  for (let i = 0; i < 20; i++) {
    const c = makeClip(rng, { recent }, pack, "youtube").item;
    assert.equal(c.id, pack.youtube[0].id);
  }
  // everything recent: still a card (repeat rather than nothing)
  const allRecent = new Set([...pack.commons, ...pack.youtube].map((x) => x.id));
  assert.ok(makeClip(rng, { recent: allRecent }, pack));

  for (const only of ["commons", "youtube", "india", "desi", "rock"]) {
    const c = makeClip(rng, { recent: new Set() }, pack, only).item;
    assert.ok(c.from === only || c.region === only || c.cat === only, `${only} → ${c.id}`);
  }
  const one = pack.commons[3].id;
  assert.equal(makeClip(rng, {}, pack, one).item.id, one);
  assert.equal(makeClip(rng, {}, null), null);
  assert.equal(makeClip(rng, {}, pack, "nothing-like-this"), null);
});

test("helpers: length, embed URL, slow-network file choice", () => {
  assert.equal(clipLength(185), "3:05");
  assert.equal(clipLength(59), "0:59");
  assert.equal(clipLength(59.6), "1:00");
  assert.equal(embedUrl("abc_DEF-123"), "https://www.youtube-nocookie.com/embed/abc_DEF-123?autoplay=1&playsinline=1&rel=0");
  const item = { src: "main.webm", low: "low.webm" };
  assert.equal(pickVideo(item, undefined), "main.webm");
  assert.equal(pickVideo(item, { effectiveType: "4g" }), "main.webm");
  assert.equal(pickVideo(item, { effectiveType: "3g" }), "low.webm");
  assert.equal(pickVideo(item, { effectiveType: "slow-2g" }), "low.webm");
  assert.equal(pickVideo(item, { saveData: true, effectiveType: "4g" }), "low.webm");
});

test("build helpers: transcode choice, title tidy, duplicate key", () => {
  const d = (h, type = 'video/webm; codecs="vp9, opus"') => ({ src: `https://upload.wikimedia.org/x.${h}p.webm?utm_source=a`, type, height: h });
  assert.deepEqual(pickSource({ derivatives: [d(240), d(480), d(360, "video/quicktime")] }),
    { src: "https://upload.wikimedia.org/x.480p.webm", low: "https://upload.wikimedia.org/x.240p.webm", type: "video/webm" });
  assert.equal(pickSource({ derivatives: [d(240), d(360), d(720)] }).src, "https://upload.wikimedia.org/x.360p.webm");
  assert.equal(pickSource({ derivatives: [], mime: "video/mp4" }), null);
  assert.equal(clipTitle("", "File:(002) WIKIPEDIA VIDEO UKRAINIAN SONG.ogv"), "Ukrainian Song");
  assert.equal(clipTitle("", "File:Hardanger_Fiddle - St Cecilia's Hall.webm"), "Hardanger Fiddle - St Cecilia's Hall");
  assert.equal(dupKey("Organ, Virginia (small)"), dupKey("Organ, Virginia"));
});
