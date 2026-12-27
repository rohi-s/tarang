// Headless phone-size check: builds nothing, serves dist/ with `vite preview`, drives Firefox headless
// at 412×915 and screenshots every card kind. Never plays sound on the speakers: Firefox gets no
// audio server (PULSE_SERVER points nowhere), its volume scale is 0, and the app starts muted.
//
//   npm run build && npm run check:ui [-- out-dir]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

import { fileURLToPath } from "node:url";

const OUT = process.argv[2] || "/tmp/tarang-shots";
const PORT = Number(process.env.PORT) || 5181; // another one when two checkouts are checked at once
const BASE = `http://127.0.0.1:${PORT}/`;
mkdirSync(OUT, { recursive: true });

// Three at once, each with its own Firefox and every third section: a third of the time. ONLY="ear" runs just the
// sections whose name has that in it, SHARD="0/1" everything in one go.
const SHARDS = 3;
if (!process.env.SHARD && !process.env.ONLY) {
  const codes = await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((done) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), OUT], { env: { ...process.env, SHARD: `${i}/${SHARDS}`, PORT: String(PORT + i * 10) }, stdio: "inherit" });
    p.on("exit", done);
  })));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const [shard, shards] = (process.env.SHARD || "0/1").split("/").map(Number);
let sectionNo = 0;
/** One part of the check. A part that breaks off is a problem, and the others still run. */
async function section(name, run) {
  const mine = sectionNo++ % shards === shard && (!process.env.ONLY || new RegExp(process.env.ONLY, "i").test(name));
  if (!mine) return;
  const t = Date.now();
  try { await run(); } catch (e) { problems.push(`${name}: broke off: ${e.message}`); }
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
}

// DIST=/some/dir serves another build folder (e.g. while something else rebuilds dist/)
const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort", ...(process.env.DIST ? ["--outDir", process.env.DIST] : [])], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => {
  server.stdout.on("data", (b) => { if (String(b).includes(String(PORT))) resolve(); });
  server.on("exit", (c) => reject(new Error(`preview exited ${c}`)));
  setTimeout(resolve, 6000);
});

const browser = await puppeteer.launch({
  browser: "firefox",
  executablePath: process.env.FIREFOX || "/usr/bin/firefox",
  headless: true,
  env: { ...process.env, PULSE_SERVER: "unix:/nonexistent/pulse", PIPEWIRE_REMOTE: "/nonexistent" },
  extraPrefsFirefox: { "media.volume_scale": "0.0", "media.autoplay.default": 0 },
});

const problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(path, name, seed) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => problems.push(`${name}: page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${name}: console: ${m.text()}`); });
  // a starting state for this profile (written before the app loads, so the app can't overwrite it)
  if (seed) await page.evaluateOnNewDocument((s) => { if (!localStorage.getItem("tarang.state.v1")) localStorage.setItem("tarang.state.v1", s); }, JSON.stringify(seed));
  // ?silent keeps the app's output at zero even after "Sound on" (a second guard besides no audio device)
  await page.goto(BASE + path + (path.includes("?") ? "&silent" : path.startsWith("#") ? "" : "?silent"), { waitUntil: "load" });
  await page.waitForSelector(".card", { timeout: 15000 });
  await sleep(1200);
  return { page, ctx };
}

/** Tap an answer: it must still be where it was once the card has said what it thinks of it. (User: "I tap an answer and the screen goes scrolling.") */
async function answer(page, name, sel = ".opt", nth = 0) {
  const moved = await page.evaluate(async (s, n) => {
    const o = document.querySelectorAll(`.slot[aria-hidden=false] ${s}`)[n];
    if (!o) return null;
    const y = o.getBoundingClientRect().top;
    o.click();
    await new Promise((f) => setTimeout(f, 250));
    return o.isConnected ? Math.round(o.getBoundingClientRect().top - y) : 0;
  }, sel, nth);
  if (Math.abs(moved) > 2) problems.push(`${name}: the tapped answer jumps by ${moved} px`);
  return moved !== null;
}

const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const activeKind = (page) => page.evaluate(() => {
  const el = document.querySelector(".feed");
  const i = Math.round(el.scrollTop / el.firstElementChild.getBoundingClientRect().height);
  return el.children[i]?.querySelector(".card")?.className.replace("card kind-", "");
});
const swipe = async (page) => {
  await page.evaluate(() => { const el = document.querySelector(".feed"); el.scrollBy({ top: el.clientHeight }); });
  await sleep(900);
};

await section("the mixed feed", async () => {
// 1. the mixed feed: a dozen swipes, every kind should turn up
{
  const { page, ctx } = await open("", "feed");
  await sleep(2500); // packs and the Wikipedia feeds load in the background
  const kinds = [];
  for (let i = 0; i < 14; i++) {
    kinds.push(await activeKind(page));
    if (i < 3) await shot(page, `feed-${i}`);
    await swipe(page);
  }
  console.log("feed kinds:", kinds.join(" "));
  // the activity log: one record per card view, with time on screen
  await sleep(1500);
  const log = await page.evaluate(() => new Promise((resolve) => {
    const r = indexedDB.open("tarang-activity");
    r.onsuccess = () => { const q = r.result.transaction("views").objectStore("views").getAll(); q.onsuccess = () => resolve(q.result); };
    r.onerror = () => resolve(null);
  }));
  const kindsLogged = new Set((log || []).map((v) => v.card?.kind));
  console.log(`activity log: ${log?.length} views, kinds ${[...kindsLogged].join(" ")}, ${Math.round((log || []).reduce((a, v) => a + v.ms, 0) / 1000)} s`);
  if (!log || log.length < 10) problems.push(`activity: only ${log?.length} views logged after 14 cards`);
  if (log?.some((v) => typeof v.ms !== "number" || !v.card?.kind)) problems.push("activity: a view without time or kind");
  for (let i = 2; i < kinds.length; i++) if (kinds[i] === kinds[i - 1] && kinds[i] === kinds[i - 2]) problems.push(`feed: three ${kinds[i]} in a row`);
  await ctx.close();
}
});

await section("every learn question type", async () => {
// 2. every learn question type: before and after answering
for (const t of ["swara-western", "keysig", "scale", "thaat", "transpose", "staff-note", "raag"]) {
  const { page, ctx } = await open(`?only=learn&learn=${t}`, `learn-${t}`);
  await shot(page, `learn-${t}`);
  const clicked = await answer(page, `learn-${t}`);
  if (!clicked) problems.push(`learn-${t}: no option button`);
  await sleep(300);
  const explained = await page.$(".explain");
  if (!explained) problems.push(`learn-${t}: no explanation after answering`);
  // memory: a note on what this answer did (and "Knew it / Was a guess" when it was right)
  const note = await page.$eval(".slot[aria-hidden=false] .recall-note", (e) => e.textContent).catch(() => null);
  if (!note) problems.push(`learn-${t}: no memory note after answering`);
  // the app's own "knew it / guess" call is explained, never shown as an already-tapped button
  if (await page.$(".slot[aria-hidden=false] .recall-rate .chip-btn.on")) problems.push(`learn-${t}: a rating button looks tapped before you tapped it`);
  await shot(page, `learn-${t}-answered`);
  // "Hinglish mein samjhao" switches the explanation (Roman script) and back
  const en = await page.$eval(".slot[aria-hidden=false] .explain", (e) => e.textContent).catch(() => "");
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .lang-chip")?.click());
  await sleep(150);
  const hi = await page.$eval(".slot[aria-hidden=false] .explain", (e) => e.textContent).catch(() => "");
  if (!hi || hi === en) problems.push(`learn-${t}: the Hinglish button didn't change the explanation`);
  if (t === "keysig") await shot(page, `learn-${t}-hinglish`);
  await ctx.close();
}
});

await section("teach cards", async () => {
// 2b. teach cards: a title, facts, and a note that a quick check follows
for (const t of ["teach-key", "teach-swaras", "teach-scale", "teach-thaat", "teach-raag", "teach-taal", "taal"]) {
  const { page, ctx } = await open(`?only=learn&learn=${t}`, t);
  await shot(page, t);
  if (t.startsWith("teach")) {
    const ok = await page.evaluate(() => !!document.querySelector(".slot[aria-hidden=false] .facts li"));
    if (!ok) problems.push(`${t}: no facts shown`);
    // "Got it / Not sure yet"
    const rated = await page.evaluate(() => { const b = [...document.querySelectorAll(".slot[aria-hidden=false] .teach-rate .chip-btn")].find((x) => /Not sure/.test(x.textContent)); b?.click(); return !!b; });
    await sleep(200);
    const conf = await page.$(".slot[aria-hidden=false] .teach-rate .recall-note");
    if (!rated || !conf) problems.push(`${t}: no "Got it / Not sure yet" rating`);
    if (t === "teach-raag") await shot(page, `${t}-rated`);
    const en = await page.$eval(".slot[aria-hidden=false] .facts", (e) => e.textContent);
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .lang-chip")?.click());
    await sleep(150);
    const hi = await page.$eval(".slot[aria-hidden=false] .facts", (e) => e.textContent);
    if (hi === en) problems.push(`${t}: the Hinglish button didn't change the facts`);
    const scrolls = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight > b.clientHeight + 2; });
    if (scrolls) problems.push(`${t}: in Hinglish the card needs scrolling`);
    await shot(page, `${t}-hinglish`);
  }
  const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
  if (ox) problems.push(`${t}: ${ox} elements run off the screen`);
  await ctx.close();
}
});

await section("What to show at the top", async () => {
// "What to show" at the top, and the ear training screen (muted here: the microphone exercise needs a running audio
// engine, which this Firefox doesn't have; its pitch part is tested in tests/pitch.test.mjs)
{
  const { page, ctx } = await open("", "choose");
  const tap = (sel, text) => page.evaluate((s, t) => { const b = [...document.querySelectorAll(s)].find((x) => x.textContent.includes(t)); b?.click(); return !!b; }, sel, text);
  const top = () => page.$eval(".now-what", (e) => e.textContent);
  await tap(".now-what", "");
  await sleep(300);
  await shot(page, "choose");
  if (!(await tap(".ch-kind", "Learn"))) problems.push("choose: no Learn");
  await sleep(200);
  if (!(await tap(".ch-parts button", "Key signatures"))) problems.push("choose: Learn doesn't show its parts");
  await sleep(500);
  if (!/key signatures/i.test(await top())) problems.push(`choose: the top says "${await top()}"`);
  for (let i = 0; i < 5; i++) {
    const chip = await page.$eval(".slot[aria-hidden=false] .chip", (e) => e.textContent);
    if (!/Key signatures/.test(chip)) problems.push(`choose: only key signatures, and got "${chip}"`);
    await swipe(page);
  }
  await tap(".now-all", "");
  await sleep(200);
  if (!/Mix/.test(await top())) problems.push("choose: ✕ doesn't bring the mix back");
  await tap(".now-what", "");
  await sleep(200);
  await tap(".ch-kind", "Ear training");
  await sleep(700);
  await shot(page, "ear-page");
  const wide = () => page.evaluate(() => [...document.querySelectorAll(".ep *")].filter((e) => !e.closest(".ep-kinds") && e.getBoundingClientRect().right > innerWidth + 1).length);
  await tap(".ep-main", "");
  await sleep(600);
  if (!/^New: /.test(await page.$eval(".ep-say h1", (e) => e.textContent))) problems.push("ear page: the first swara isn't shown first");
  for (let i = 0; i < 4 && (await page.$(".ep-key.glow")); i++) { // up to three are new at first
    await page.evaluate(() => document.querySelector(".ep-key.glow")?.click());
    await sleep(900);
  }
  await page.evaluate(() => document.querySelector(".ep-key:not(:disabled):not([aria-label^=Sa])")?.click());
  await sleep(300);
  await shot(page, "ear-page-answered");
  if (!/1 right/.test(await page.$eval(".ep-foot span", (e) => e.textContent))) problems.push("ear page: an answer wasn't counted");
  for (const name of ["Phrases", "Komal", "Play or sing", "Intervals", "Major", "Raags", "Taals"]) {
    await tap(".ep-kinds button", name);
    await sleep(350);
    if (await wide()) problems.push(`ear page, ${name}: runs off the screen`);
    if (!(await page.$(".ep-say h1"))) problems.push(`ear page, ${name}: nothing there`);
  }
  await ctx.close();
}
});

await section("chess", async () => {
// 3. chess: "Show me", then make the shown move
{
  const { page, ctx } = await open("?only=puzzle", "puzzle");
  await page.waitForSelector(".board", { timeout: 15000 });
  await sleep(1500);
  const broken = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .board img")].filter((i) => !(i.complete && i.naturalWidth)).map((i) => i.src.split("/").pop()));
  if (broken.length) problems.push(`puzzle: pieces didn't load: ${broken.join(" ")}`);
  await shot(page, "puzzle");
  await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .btn")].find((b) => b.textContent.includes("Show me"))?.click());
  await sleep(200);
  const moved = await page.evaluate(() => { const t = document.querySelector(".slot[aria-hidden=false] .sq.hint"); t?.click(); return !!t; });
  if (!moved) problems.push("puzzle: no hint square to move to");
  await sleep(400);
  const status = await page.$eval(".slot[aria-hidden=false] .status", (e) => e.textContent);
  console.log("puzzle status after shown move:", status);
  if (!/Good|Solved/.test(status)) problems.push(`puzzle: the shown move didn't register ("${status}")`);
  await shot(page, "puzzle-moved");
  await ctx.close();
}
});

await section("listen", async () => {
// 4. listen (muted = look), spark, play and make (muted = shown, silent; then sound on: the UI only, the output is
// silenced)
for (const [q, name] of [["?only=listen", "listen"], ["?only=spark", "spark"], ["?only=play&variant=sargam-keyboard", "play"],
  ["?only=play&variant=kalimba", "kalimba"], ["?only=play&variant=tabla", "tabla"], ["?only=play&variant=glide", "glide"],
  ["?only=make&variant=taal", "make-taal"], ["?only=make&variant=melody", "make-melody"]]) {
  const { page, ctx } = await open(q, name);
  await sleep(name === "spark" ? 3500 : 1500);
  if (name === "listen") {
    const loaded = await page.waitForFunction(() => document.querySelector(".slot[aria-hidden=false] img.painting")?.complete, { timeout: 15000 }).then(() => true, () => false);
    if (!loaded) problems.push("listen: the painting didn't load");
  }
  await shot(page, name);
  const soundOnly = name !== "listen" && name !== "spark";
  if (soundOnly) {
    // muted, the instrument is there all the same with a "Turn sound on" button, which answers the first touch
    const muted = await page.evaluate(() => {
      const s = document.querySelector(".slot[aria-hidden=false]");
      const part = s.querySelector(".key:not(.off), .pad, .tine, .glide, .sg-cell");
      if (!part || !s.querySelector(".sound-on")) return "no instrument, or no way to turn the sound on";
      if (!s.querySelector(".stage") || part.matches(".glide")) return "";
      part.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      return "touched";
    });
    if (muted === "touched") {
      await sleep(60);
      if (!(await page.$(".slot[aria-hidden=false] .sound-on.asked"))) problems.push(`${name}: muted, a touch gets no answer`);
    } else if (muted) problems.push(`${name}: muted, ${muted}`);
    const room = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight - b.clientHeight; });
    if (room > 2) problems.push(`${name}: ${room}px too tall for the screen`);
  }
  if (name !== "spark") {
    if (soundOnly && name.startsWith("make")) await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .sound-on")?.click());
    else await page.click('button[aria-label="Sound on"]');
    await sleep(800);
    const kind = await activeKind(page);
    const want = name.split("-")[0].replace(/kalimba|tabla|glide/, "play");
    if (kind !== want) problems.push(`${name}: after Sound on the card is "${kind}"`);
    if (name !== "listen" && name !== "play") {
      await shot(page, name);
      const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
      if (ox) problems.push(`${name}: ${ox} elements run off the screen`);
    }
  }
  if (name.startsWith("make")) {
    // tap a cell, then Play and Stop: nothing should throw
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .sg-cell:not(.on)")?.click());
    await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .btn")].find((b) => /Play/.test(b.textContent))?.click());
    await sleep(1500);
    const lit = await page.$(".slot[aria-hidden=false] .sg-cell.now");
    // headless Firefox has no audio device, so its audio clock never runs: the step can't advance
    const clockRuns = await page.evaluate(async () => { const c = new AudioContext(); await new Promise((r) => setTimeout(r, 300)); const t = c.currentTime; c.close(); return t > 0; });
    if (!lit && clockRuns) problems.push(`${name}: playing didn't highlight the current step`);
    if (!clockRuns && name === "make-taal") console.log("(audio clock not running here: step highlight checked on a real device instead)");
    await shot(page, `${name}-playing`);
    await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .btn")].find((b) => /Stop/.test(b.textContent))?.click());
  }
  if (name === "tabla" || name === "kalimba") {
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .pad, .slot[aria-hidden=false] .tine")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
  }
  if (name === "listen") {
    await shot(page, "listen-sound-on");
    if (!(await page.$(".slot[aria-hidden=false] input.seek"))) problems.push("listen: no seek bar");
    await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .player .btn")].find((b) => /Keep listening/.test(b.textContent))?.click());
    await sleep(400);
    const fullCtl = await page.evaluate(() => !!document.querySelector('.slot[aria-hidden=false] .player.full button[aria-label="Forward 10 seconds"]'));
    if (!fullCtl) problems.push("listen: Keep listening didn't show the full controls");
    await shot(page, "listen-full");
  }
  if (name === "play") {
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .key:not(.off)")?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    await shot(page, "play-sound-on");
    const overflow = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .key")].filter((k) => k.getBoundingClientRect().right > window.innerWidth - 4).length);
    if (overflow) problems.push(`play: ${overflow} keys run off the screen`);
    const widths = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .key:not(.lit)")].map((k) => Math.round(k.getBoundingClientRect().width)));
    if (Math.max(...widths) - Math.min(...widths) > 2) problems.push(`play: keys differ in width (${Math.min(...widths)}–${Math.max(...widths)}px)`);
  }
  if (name === "spark") {
    // double-tap the card background to like it
    const box = await page.$eval(".slot[aria-hidden=false] .card-body", (e) => { const r = e.getBoundingClientRect(); return { x: r.x + 30, y: r.y + r.height - 30 }; });
    await page.mouse.click(box.x, box.y);
    await sleep(120);
    await page.mouse.click(box.x, box.y);
    await sleep(300);
    const liked = await page.$eval('.slot[aria-hidden=false] button[aria-label="Like"]', (b) => b.getAttribute("aria-pressed"));
    if (liked !== "true") problems.push("spark: double-tap did not like the card");
  }
  await ctx.close();
}
});

await section("sign cards", async () => {
// 4b. sign cards: the Signbank video loads and plays (silent), a quiz answers, ⓘ links the entry.
// Quizzes only use signs you've met, so a few signs and letters are marked as met first.
for (const t of ["teach-sign", "sign-watch", "teach-letter", "sign-letter", "sign-spell"]) {
  const path = `?only=sign&variant=${t}`;
  const seen = { right: 1, wrong: 0, last: Date.now() };
  const topics = Object.fromEntries([
    ...["hello", "bye", "good", "morning", "nice", "meet", "thank-you", "please"].map((id) => [`sign:${id}`, seen]),
    ...[..."ABCDEHILMKOT"].map((L) => [`letter:${L}`, seen]),
  ]);
  const { page, ctx } = await open(path, t, t.startsWith("teach") ? null : { stats: { topics } });
  const playing = await page.waitForFunction(() => { const v = document.querySelector(".slot[aria-hidden=false] .sign-video video"); return v && v.currentTime > 0.2 && !v.paused; }, { timeout: 15000 }).then(() => true, () => false);
  if (!playing) problems.push(`${t}: the sign video didn't play`);
  const kind = await activeKind(page);
  if (kind !== "sign") problems.push(`${t}: the card is "${kind}", not sign`);
  await shot(page, t);
  if (!t.startsWith("teach")) {
    await answer(page, t);
    await sleep(300);
    if (!(await page.$(".slot[aria-hidden=false] .explain"))) problems.push(`${t}: answering showed no explanation`);
    if (!(await page.$(".slot[aria-hidden=false] .recall-note"))) problems.push(`${t}: no memory note after answering`);
    await shot(page, `${t}-answered`);
  }
  await page.click('.slot[aria-hidden=false] button[aria-label="Source and credits"]').catch(() => {});
  await sleep(200);
  const link = await page.evaluate(() => [...document.querySelectorAll(".sheet a")].map((a) => a.href).find((h) => h.includes("aslsignbank.com/dictionary/gloss/")));
  if (!link) problems.push(`${t}: the ⓘ sheet has no Signbank entry link`);
  if (t === "teach-sign") await shot(page, "sign-credits");
  const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
  if (ox) problems.push(`${t}: ${ox} elements run off the screen`);
  await ctx.close();
}
});

await section("🌱 what you've learned", async () => {
// 4c. 🌱 what you've learned (with a week of memory seeded) and a review card for a due topic
{
  const now = Date.now(), D = 86400000;
  const day = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const learned = { level: 2, met: now - 3 * D, last: now - D, due: now + 2 * D, days: [day(now - 2 * D), day(now - D)], lapses: 0, learnedAt: now - D };
  const memory = {
    "sign:hello": learned, "raag:yaman": { ...learned, level: 1, days: [day(now - D)], learnedAt: undefined, due: now - 1000 },
    "key:D": { level: 0, met: now - D, last: now - D, due: now - 1000, days: [], lapses: 2 },
  };
  const seed = { stats: { memory, topics: {}, missed: [], seen: 0, onlyRead: true }, chess: { rating: 1080, solved: 4, history: [{ t: now - D, r: 1040 }, { t: now - 1000, r: 1080 }] } };
  let { page, ctx } = await open("?only=you", "you", seed);
  await page.waitForSelector(".slot[aria-hidden=false] .you", { timeout: 10000 }).catch(() => problems.push("you: no 🌱 card"));
  const head = await page.$eval(".slot[aria-hidden=false] .you .prompt", (e) => e.textContent).catch(() => "");
  console.log("🌱 card:", head);
  if (!/learned 1 thing/.test(head)) problems.push(`you: unexpected headline "${head}"`);
  await shot(page, "you");
  await ctx.close();
  // due topics come back as review cards on a learn turn
  ({ page, ctx } = await open("?only=learn", "review", seed));
  let review = false;
  for (let i = 0; i < 8 && !review; i++) {
    review = await page.evaluate(() => /review/.test(document.querySelector(".slot[aria-hidden=false] .chip")?.textContent || ""));
    if (!review) await swipe(page);
  }
  if (!review) problems.push("review: no review card for due topics in 8 learn cards");
  else await shot(page, "review");
  await ctx.close();
}
});

await section("👂 ear training", async () => {
// 4d. 👂 ear training: muted it's a "needs sound" card; with sound on (output silenced) each type
// plays, answers (phrases by tapping swaras), explains, offers Compare and a memory note
for (const t of ["teach-ear-swara", "teach-ear-komal", "ear-swara", "ear-komal", "ear-taal", "ear-phrase", "ear-raag", "ear-interval", "ear-majmin"]) {
  const { page, ctx } = await open(`?only=ear&variant=${t}`, t);
  if (!(await page.$(".slot[aria-hidden=false] .needs-sound"))) problems.push(`${t}: muted, there's no "needs sound" card`);
  if (t === "ear-swara") await shot(page, "ear-needs-sound");
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .needs-sound .btn")?.click());
  await sleep(1500); // it plays once by itself
  const kind = await activeKind(page);
  if (kind !== "ear") problems.push(`${t}: after Sound on the card is "${kind}"`);
  const drone = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .chip-btn")].find((b) => /Tanpura/.test(b.textContent))?.textContent);
  if (!/ear-(taal|interval|majmin)/.test(t) && drone !== "Tanpura on") problems.push(`${t}: the tanpura isn't on (${drone})`);
  await shot(page, t);
  if (!t.startsWith("teach")) {
    if (t === "ear-phrase") {
      for (let k = 0; k < 4; k++) await page.evaluate(() => document.querySelectorAll(".slot[aria-hidden=false] .ear-pool .opt")[1]?.click());
    } else await answer(page, t);
    await sleep(300);
    if (!(await page.$(".slot[aria-hidden=false] .explain"))) problems.push(`${t}: answering showed no explanation`);
    if (!(await page.$(".slot[aria-hidden=false] .recall-note"))) problems.push(`${t}: no memory note after answering`);
    if (/swara|komal|interval|majmin/.test(t) && !(await page.$(".slot[aria-hidden=false] .compare .chip-btn"))) problems.push(`${t}: no Compare buttons`);
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .compare .chip-btn")?.click());
    await shot(page, `${t}-answered`);
  }
  const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
  if (ox) problems.push(`${t}: ${ox} elements run off the screen`);
  const below = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b && b.scrollHeight > b.clientHeight + 2; });
  if (below) problems.push(`${t}: the card needs scrolling`);
  await ctx.close();
}
});

await section("✨ Spark pack cards", async () => {
// 4d2. ✨ Spark pack cards: a hook, an unusual article (reveal), guess the year, which instrument
for (const v of ["hook", "unusual", "year", "instrument"]) {
  const t = `spark-${v}`;
  const { page, ctx } = await open(`?only=spark&variant=${v}`, t);
  await page.waitForFunction((v) => document.querySelector(`.slot[aria-hidden=false] ${{ hook: ".fact", unusual: ".fact", year: ".yr", instrument: ".spark.instrument" }[v]}`), { timeout: 15000 }, v).catch(() => problems.push(`${t}: no ${v} card`));
  if (v === "year" || v === "instrument") {
    const loaded = await page.waitForFunction(() => document.querySelector(".slot[aria-hidden=false] :is(img.spark-img, .yr-pic)")?.complete, { timeout: 15000 }).then(() => true, () => false);
    if (!loaded) problems.push(`${t}: the picture didn't load`);
  }
  await shot(page, t);
  if (v === "hook" || v === "unusual") await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] button.fact-btn")?.click());
  if (v === "instrument") await answer(page, t);
  if (v === "year") {
    const b = await (await page.$(".slot[aria-hidden=false] .yr-ruler input")).boundingBox();
    await page.mouse.click(b.x + b.width * 0.6, b.y + 20);
    await page.click(".slot[aria-hidden=false] .yr-btn");
  }
  await sleep(500);
  if (v === "hook" || v === "unusual") await page.waitForSelector(".slot[aria-hidden=false] .fact-story h2", { timeout: 10000 }).catch(() => problems.push(`${t}: the story didn't open`));
  if (v === "instrument" && !(await page.$(".slot[aria-hidden=false] .explain"))) problems.push(`${t}: answering showed nothing`);
  if (v === "year" && !/You were|Exactly/.test(await page.$eval(".slot[aria-hidden=false] .yr-said", (e) => e.textContent).catch(() => ""))) problems.push(`${t}: guessing showed nothing`);
  if (v === "instrument" && !(await page.$(".slot[aria-hidden=false] .recall-note"))) problems.push(`${t}: no memory note`);
  await shot(page, `${t}-answered`);
  // real phones show less than 915 px (Chrome's bars, a shorter screen): the answered card must still fit
  {
    await page.setViewport({ width: 412, height: 720, deviceScaleFactor: 2 });
    await sleep(300);
    const short = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight > b.clientHeight + 2; });
    if (short) problems.push(`${t}: on a 720 px tall screen the answered card needs scrolling`);
    await shot(page, `${t}-answered-720`);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await sleep(200);
  }
  const scrolls = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight > b.clientHeight + 2; });
  if (scrolls) problems.push(`${t}: the card needs scrolling`);
  await page.click('.slot[aria-hidden=false] button[aria-label="Source and credits"]').catch(() => {});
  await sleep(200);
  const links = await page.evaluate(() => [...document.querySelectorAll(".sheet a")].map((a) => a.href).filter((h) => /wiki(pedia|media)\.org/.test(h)).length);
  if (!links) problems.push(`${t}: the ⓘ sheet links no Wikipedia/Commons source`);
  await ctx.close();
}
});

await section("😂 a joke", async () => {
// 4e. 😂 a joke: setup, tap for the punchline, react; clean by default (no naughty label)
{
  const { page, ctx } = await open("?only=joke", "joke");
  const kind = await activeKind(page);
  if (kind !== "joke") problems.push(`joke: the card is "${kind}"`);
  const kicker = await page.$eval(".slot[aria-hidden=false] .card-bar .chip", (e) => e.textContent).catch(() => "");
  if (!/by Claude/.test(kicker)) problems.push(`joke: not labelled "by Claude" (${kicker})`);
  if (await page.$(".slot[aria-hidden=false] .joke-by")) problems.push("joke: a naughty joke with the Clean setting");
  await shot(page, "joke");
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .joke button")?.click());
  await sleep(500);
  if (!(await page.$(".slot[aria-hidden=false] .joke-punch"))) problems.push("joke: no punchline after tapping");
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .joke-react button")?.click());
  await sleep(700); // the store writes to localStorage 250 ms after a change
  const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("tarang.state.v1")).jokes.rated));
  if (!saved.includes("lol")) problems.push(`joke: the reaction wasn't saved (${saved})`);
  await shot(page, "joke-revealed");
  await ctx.close();
}
});

await section("📜 poems", async () => {
// 4e2. 📜 poems: the longest and shortest Hindi and English ones fit with no scrolling and nothing off the side, with
// the meaning open too; the card names the poet, and ⓘ leads to the Wikisource page
{
  const poems = JSON.parse(readFileSync(new URL("../public/packs/poems.json", import.meta.url))).poems;
  const size = (x) => x.lines.join("").length + (x.arth || "").length + (x.tr?.lines.join("") || "").length;
  const sorted = (lang) => poems.filter((x) => x.lang === lang).sort((a, b) => size(b) - size(a));
  const hi = sorted("hi"), en = sorted("en");
  for (const p of [hi[0], hi.at(-1), hi.find((x) => x.tr), en[0], en.at(-1)]) {
    const t = `poem-${p.id}`, slot = ".slot[aria-hidden=false]";
    const { page, ctx } = await open(`?only=poem&variant=${p.id}`, t);
    await page.waitForSelector(`${slot} .verse-text`, { timeout: 5000 }).catch(() => problems.push(`${t}: no verse on the card`));
    const fits = async (when) => {
      const bad = await page.evaluate((s) => {
        const b = document.querySelector(`${s} .card-body`), v = document.querySelector(`${s} .verse-page`), r = (e) => e.getBoundingClientRect();
        const out = [...v.querySelectorAll("p, span, dl, h2")].filter((e) => r(e).width && (r(e).right > innerWidth + 1 || r(e).left < -1 || r(e).top < 54 || r(e).bottom > r(b).bottom + 1));
        return (b.scrollHeight > b.clientHeight + 2 ? "it needs scrolling; " : "") + (out.length ? `${out.length} pieces of text are off the screen` : "");
      }, slot);
      if (bad) problems.push(`${t}${when}: ${bad}`);
    };
    await fits("");
    const poet = await page.$eval(`${slot} .verse-poet`, (e) => e.textContent).catch(() => "");
    if (!poet.includes(p.poetNative || p.poet)) problems.push(`${t}: the poet isn't named (${poet})`);
    if (p.lang === "hi") {
      await page.tap(`${slot} .verse-ask`);
      await sleep(600);
      if (!(await page.$(`${slot} .verse-by`))) problems.push(`${t}: the meaning doesn't say whose words it is in`);
      await fits(" with its meaning");
    }
    await shot(page, t);
    await ctx.close();
  }
}
});

await section("🎞️ songs", async () => {
// 4e3. 🎞️ songs: the longest and shortest title in Yaman as a question, answered right (the tallest card), and two raags
// with their songs; all of it fits, the raag plays once the sound is on, and links only lead to YouTube's search
{
  const { songs } = JSON.parse(readFileSync(new URL("../public/packs/songs.json", import.meta.url)));
  const slot = ".slot[aria-hidden=false]";
  const fits = async (page, t) => {
    const bad = await page.evaluate((s) => {
      const b = document.querySelector(`${s} .card-body`), r = (e) => e.getBoundingClientRect();
      const out = [...b.querySelectorAll("p, h2, button, a, .song-contour span")].filter((e) => r(e).width && (r(e).right > innerWidth + 1 || r(e).left < -1 || r(e).top < 54 || r(e).bottom > r(b).bottom + 1));
      const small = [...b.querySelectorAll("button:not(.chip-btn), a")].filter((e) => r(e).height < 43.5);
      return [b.scrollHeight > b.clientHeight + 2 && "it needs scrolling", out.length && `${out.length} pieces are off the screen`, small.length && `${small.length} small touch targets`].filter(Boolean).join("; ");
    }, slot);
    if (bad) problems.push(`${t}: ${bad}`);
  };
  const hear = async (page, t) => {
    if (await page.$(`${slot} .song-hear`)) problems.push(`${t}: a play button though the sound is off`);
    await page.tap(".icon-btn[aria-pressed=false]"); // sound on (?silent keeps the output at zero)
    await sleep(300);
    if (!(await page.$(`${slot} .song-hear`))) { problems.push(`${t}: no play button`); return; }
    await page.tap(`${slot} .song-hear`);
    await sleep(700);
    if (!(await page.$(`${slot} .song-contour .on`))) problems.push(`${t}: no note lights up while it plays`);
  };
  const links = async (page, t) => {
    const ok = await page.$$eval(`${slot} .card-body a`, (as) => as.length && as.every((a) => a.href.startsWith("https://www.youtube.com/results?search_query=") && a.target === "_blank"));
    if (!ok) problems.push(`${t}: a link leads somewhere else, or there is none`);
  };
  const yaman = songs.filter((s) => s.raag === "yaman" && !s.quiet).sort((a, b) => b.hi.length - a.hi.length);
  for (const s of [yaman[0], yaman.at(-1)]) {
    const t = `song-${s.id}`;
    const { page, ctx } = await open(`?only=song&variant=${s.id}`, t);
    await page.waitForSelector(`${slot} .song-options`, { timeout: 5000 }).catch(() => problems.push(`${t}: no question`));
    await fits(page, t);
    await shot(page, t);
    await page.evaluate((q) => [...document.querySelectorAll(`${q} .song-options button`)].find((b) => b.textContent === "Yaman").click(), slot);
    await sleep(700);
    await hear(page, t);
    await fits(page, `${t}, answered`);
    await links(page, t);
    await shot(page, `${t}-answered`);
    await ctx.close();
  }
  for (const raag of ["brindavani-sarang", "pilu"]) {
    const t = `songs-in-${raag}`;
    const { page, ctx } = await open(`?only=song&variant=${raag}`, t);
    await page.waitForSelector(`${slot} .song-shelf`, { timeout: 5000 }).catch(() => problems.push(`${t}: no songs`));
    if (raag !== "pilu") await hear(page, t);
    await fits(page, t);
    await links(page, t);
    await shot(page, t);
    await page.tap(`${slot} .teach-rate button`);
    await sleep(200);
    await fits(page, `${t}, rated`);
    await ctx.close();
  }
}
});

await section("🌙 tales", async () => {
// 4e4. 🌙 tales: the ones with the longest page, the longest ending and the shortest text; every page fits, and the
// ending (with whose tale it is) only comes with the last tap
{
  const { tales, books } = JSON.parse(readFileSync(new URL("../public/packs/tales.json", import.meta.url)));
  const long = (p) => p.join("").length, slot = ".slot[aria-hidden=false]";
  const top = (f) => [...tales].sort((a, b) => f(b) - f(a));
  for (const x of new Set([top((t) => Math.max(...t.pages.map(long)))[0], top((t) => long(t.pages.at(-1)) + (t.moral || "").length)[0], top((t) => long(t.pages.flat()))[tales.length - 1]])) {
    const t = `tale-${x.id}`;
    const { page, ctx } = await open(`?only=tale&variant=${x.id}`, t);
    await page.waitForSelector(`${slot} .tale-text p`, { timeout: 5000 }).catch(() => problems.push(`${t}: no tale`));
    for (let i = 0; i < x.pages.length; i++) {
      const seen = await page.evaluate((s) => {
        const r = (e) => e.getBoundingClientRect(), box = r(document.querySelector(`${s} .tale-text`)), lines = [...document.querySelectorAll(`${s} .tale-text .on p, ${s} .tale h2`)], b = document.querySelector(`${s} .card-body`);
        return { text: lines.map((e) => e.textContent).join(" "), over: b.scrollHeight > b.clientHeight + 2 || lines.some((e) => r(e).bottom > box.bottom + 1 || r(e).top < 54 || r(e).right > innerWidth + 1), by: !!document.querySelector(`${s} .tale-text .on .tale-by`) };
      }, slot);
      if (seen.over) problems.push(`${t}: page ${i + 1} doesn't fit`);
      if (!seen.text.includes(x.pages[i][0])) problems.push(`${t}: page ${i + 1} isn't the book's`);
      if (seen.by !== (i === x.pages.length - 1)) problems.push(`${t}: page ${i + 1} ${seen.by ? "names" : "doesn't name"} ${books[x.from].by}`);
      await shot(page, `${t}-${i + 1}`);
      await page.tap(`${slot} .tale-foot button`);
      await sleep(700);
    }
    await ctx.close();
  }
}
});

await section("🎬 clips", async () => {
// 4f. 🎬 clips: muted it's a "needs sound" card; nothing plays before a tap; a Commons video starts
// muted (?silent); a YouTube clip never loads in ?silent, and nothing is ever fetched from Google
for (const v of ["commons", "youtube"]) {
  const t = `clip-${v}`;
  const { page, ctx } = await open(`?only=clip&variant=${v}`, t);
  const google = [];
  page.on("request", (r) => { if (/youtube|ytimg|google|doubleclick/.test(new URL(r.url()).hostname)) google.push(r.url()); });
  if (!(await page.$(".slot[aria-hidden=false] .needs-sound"))) problems.push(`${t}: muted, there's no "needs sound" card`);
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .needs-sound .btn")?.click());
  await page.waitForSelector(".slot[aria-hidden=false] .clip", { timeout: 15000 }).catch(() => problems.push(`${t}: no clip card after Sound on`));
  if (await page.$(".slot[aria-hidden=false] .clip video, .slot[aria-hidden=false] .clip iframe")) problems.push(`${t}: a player is there before any tap`);
  if (v === "commons") {
    const loaded = await page.waitForFunction(() => { const i = document.querySelector(".slot[aria-hidden=false] .clip-cover img"); return i && i.complete && i.naturalWidth > 0; }, { timeout: 20000 }).then(() => true, () => false);
    if (!loaded) problems.push(`${t}: the poster didn't load`);
  }
  await shot(page, t);
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .clip-cover")?.click());
  await sleep(800);
  if (v === "commons") {
    const vid = await page.evaluate(() => { const e = document.querySelector(".slot[aria-hidden=false] .clip video"); return e && { muted: e.muted, volume: e.volume }; });
    if (!vid) problems.push(`${t}: tapping ▶ made no video`);
    else if (!vid.muted || vid.volume !== 0) problems.push(`${t}: the video isn't silenced in ?silent (${JSON.stringify(vid)})`);
  } else if (await page.$(".slot[aria-hidden=false] .clip iframe")) problems.push(`${t}: YouTube loaded in ?silent`);
  await shot(page, `${t}-tapped`);
  const scrolls = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b && b.scrollHeight > b.clientHeight + 2; });
  if (scrolls) problems.push(`${t}: the card needs scrolling`);
  const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
  if (ox) problems.push(`${t}: ${ox} elements run off the screen`);
  await page.click('.slot[aria-hidden=false] button[aria-label="Source and credits"]').catch(() => {});
  await sleep(200);
  const links = await page.evaluate(() => [...document.querySelectorAll(".sheet a")].map((a) => a.href).filter((h) => /commons\.wikimedia\.org|youtube\.com/.test(h)).length);
  if (!links) problems.push(`${t}: the ⓘ sheet has no source link`);
  if (google.length) problems.push(`${t}: fetched from Google: ${google[0]}`);
  await ctx.close();
}
});

await section("🎻 violin", async () => {
// 4g. 🎻 violin: board fits (also at 720 px), no answer before a tap, explanation + memory note after
for (const v of ["vn-find", "vn-name", "vn-hear", "teach-vn-string", "teach-vn-key"]) {
  const t = `violin-${v}`;
  const { page, ctx } = await open(`?only=violin&variant=${v}`, t);
  if (v === "vn-hear") { await page.click('button[aria-label="Sound on"]').catch(() => {}); await sleep(1500); }
  await page.waitForSelector(".slot[aria-hidden=false] .violin svg.fb", { timeout: 10000 }).catch(() => problems.push(`${t}: no fingerboard`));
  if (await page.$(".slot[aria-hidden=false] .fb-mark.right, .slot[aria-hidden=false] .opt.right")) problems.push(`${t}: an answer shows before tapping`);
  await shot(page, t);
  if (!v.startsWith("teach")) {
    if (v === "vn-name") await answer(page, t);
    else await page.evaluate(() => document.querySelectorAll(".slot[aria-hidden=false] .fb-cell")[9]?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await sleep(500);
    if (!(await page.$(".slot[aria-hidden=false] .explain"))) problems.push(`${t}: no explanation after answering`);
    if (v !== "vn-name" && !(await page.$(".slot[aria-hidden=false] .fb-mark.right"))) problems.push(`${t}: the right spot isn't shown`);
    if (!(await page.$(".slot[aria-hidden=false] .recall-note"))) problems.push(`${t}: no memory note`);
    await shot(page, `${t}-answered`);
  } else if (!(await page.$(".slot[aria-hidden=false] .fb-mark.show"))) problems.push(`${t}: no spots shown`);
  for (const h of [915, 720]) {
    await page.setViewport({ width: 412, height: h, deviceScaleFactor: 2 }); await sleep(250);
    const s = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight > b.clientHeight + 2; });
    if (s) problems.push(`${t}: needs scrolling at ${h} px`);
    const ox = await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length);
    if (ox) problems.push(`${t}: ${ox} elements run off the screen at ${h} px`);
  }
  if (v === "teach-vn-key") await shot(page, `${t}-720`);
  await ctx.close();
}
});

// 4g2. 🔢 sudoku, full and small: fits, gives reasons, stays as it was left when opened from the shelf at the edge
for (const [size, tiles] of [["sudoku9-3", 81], ["sudoku-2", 36]]) await section(`🔢 ${size} and the shelf`, async () => {
  const S = ".slot[aria-hidden=false] ";
  const { page, ctx } = await open(`?only=game&variant=${size}`, size);
  const say = (what) => problems.push(`${size}: ${what}`);
  const press = (label) => page.evaluate((s, l) => { const b = [...document.querySelectorAll(`${s}.sd-keys button`)].find((x) => x.textContent.trim() === l); b?.click(); return !!b; }, S, label);
  const click = (sel, i = 0) => page.evaluate((s, k) => document.querySelectorAll(s)[k]?.click(), S + sel, i);
  const faces = () => page.evaluate((s) => [...document.querySelectorAll(`${s}.sd-face`)].map((x) => x.textContent || ".").join("|"), S);
  const fits = async (when) => {
    for (const [width, height] of [[412, 915], [360, 740]]) {
      await page.setViewport({ width, height, deviceScaleFactor: 2 }); await sleep(250);
      const bad = await page.evaluate((s) => { const b = document.querySelector(`${s}.card-body`); return b.scrollHeight > b.clientHeight + 2 || [...b.querySelectorAll("h2, p, button, .gm-board")].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight); }); }, S);
      if (bad) say(`doesn't fit ${width}×${height} ${when}`);
    }
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await sleep(200);
  };
  if ((await page.$$(`${S}.sd-tile`)).length !== tiles) say(`not ${tiles} tiles`);
  await fits("at first");
  // two pencil marks and a step, then away and back through the shelf: all still there
  await click(".sd-tile.mine", 3); await press("Pencil"); await sleep(80);
  for (const k of [1, 4]) { await click(".sd-pad button", k); await sleep(80); }
  await press("Pencil"); await sleep(80); await press("Step"); await sleep(300);
  if (!(await page.$eval(`${S}.gm-say`, (e) => e.textContent.trim()))) say("a step without a reason");
  await fits("with a step shown");
  await shot(page, size);
  const before = await faces();
  await click('.act[aria-label^="Pin"]'); await sleep(500);
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector(".sh-handle", { timeout: 8000 }).catch(() => say("no shelf after pinning")); await sleep(900);
  await page.focus(".sh-handle"); await page.keyboard.press("Enter"); await sleep(400);
  if (!(await page.$(".sh-room .now"))) say("the shelf doesn't open by key");
  await shot(page, `${size}-shelf`);
  await page.goBack({ waitUntil: "load", timeout: 1500 }).catch(() => {}); await sleep(300);
  if (await page.$(".sh-room") || !(await page.$(".sh-handle"))) say("Back doesn't just close the shelf");
  await page.focus(".sh-handle"); await page.keyboard.press("Enter"); await sleep(400);
  await page.keyboard.press("Enter"); await sleep(1400);
  if (await page.$(".sh-room")) say("the shelf stays open after choosing");
  const over = await page.evaluate((s) => { const h = document.querySelector(".sh-handle").getBoundingClientRect(); return [...document.querySelectorAll(`${s}.sd-tile`)].some((t) => { const r = t.getBoundingClientRect(); return r.left < h.right - 2 && r.bottom > h.top && r.top < h.bottom; }); }, S);
  if (over) say("the shelf's handle lies over the board");
  if ((await faces()) !== before) say("not as it was left, after opening it from the shelf");
  // steps alone finish it; then it can be unpinned, and an empty shelf is gone
  for (let i = 0; i < 160 && !(await page.$(`${S}.sd-after`)); i++) { await press("Step"); await sleep(25); }
  if (!(await page.$(`${S}.sd-unpin`))) say("steps alone don't finish it, or no Unpin at the end");
  await sleep(2500); await fits("at the end"); await shot(page, `${size}-done`);
  await click(".sd-unpin"); await sleep(400);
  if (await page.$(".sh-handle")) say("the shelf is still there with nothing on it");
  await click('button[aria-label="Source and credits"]'); await sleep(250);
  if (!/exactly one answer/.test(await page.$eval(".sheet", (e) => e.textContent).catch(() => ""))) say("the ⓘ sheet doesn't say who made it");
  await ctx.close();
});

// 4g3. 🧮 maths: fits before and after an answer, says why, and a round takes sums from the pad
await section("🧮 maths", async () => {
  const S = ".slot[aria-hidden=false] ";
  for (const v of ["sprint", "x11", "sq5", "ask-sq5", "speed", "interest", "mixture", "work", "estimate"]) {
    const t = `maths-${v}`, { page, ctx } = await open(`?only=maths&variant=${v}`, t);
    const fits = async (when) => {
      for (const [width, height] of [[360, 740], [412, 915]]) {
        await page.setViewport({ width, height, deviceScaleFactor: 2 }); await sleep(250);
        const bad = await page.evaluate((s) => { const b = document.querySelector(`${s}.card-body`); return b.scrollHeight > b.clientHeight + 2 || [...b.querySelectorAll("h2, p, button, svg")].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1); }); }, S);
        if (bad) problems.push(`${t}: doesn't fit ${width}×${height} ${when}`);
      }
    };
    const click = (sel) => page.evaluate((s) => { const b = document.querySelector(s); b?.click(); return !!b; }, S + sel);
    await fits("at first");
    if (await page.$(`${S}.mx-options button`)) {
      await answer(page, t, ".mx-options button", 1); await sleep(400);
      if (!(await page.$(`${S}.mx-options .right`)) || !(await page.$(`${S}.mx-answer li`))) problems.push(`${t}: no right answer or no way shown`);
    } else for (let i = 0; i < (v === "sprint" ? 1 : 8) && (await click(".mx-go, .mx-next")); i++) { await sleep(350); if (i === 1) await fits("after two taps"); }
    const press = (k) => page.evaluate((s, k) => document.querySelector(`${s}[data-k="${k}"]`)?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })), S, k);
    const now = () => page.evaluate((s) => ({ how: document.querySelector(`${s}.mx-verdict`)?.className.replace("mx-verdict", "").trim(), typed: document.querySelector(`${s}.mx-typed`)?.textContent, sum: document.querySelector(`${s}.mx-sum`)?.textContent, says: document.querySelector(`${s}.mx-says`)?.textContent.trim() }), S);
    if (v === "sprint") {
      await sleep(400);
      if (!(await page.$(`${S}.mx-play`))) problems.push(`${t}: no round after Start`);
      // a 9, and "is this it?": right or wrong, it has to say so, and after a wrong one the sum stays
      const { sum } = await now();
      await press("9"); await press("="); await sleep(60);
      let n = await now();
      if (n.how === "wrong" ? n.sum !== sum || !n.says : n.how !== "right") problems.push(`${t}: a number is not judged (${JSON.stringify(n)})`);
      if (n.how === "right") await sleep(900);
      const q = (await now()).sum;
      await press("skip"); await sleep(900); n = await now();
      if (n.how !== "shown" || n.sum !== q || !/\d/.test(n.typed)) problems.push(`${t}: Skip doesn't show the answer long enough`);
      await sleep(1300);
      if ((await now()).sum === q) problems.push(`${t}: no next sum after Skip`);
    } else if (await page.$(`${S}.mx-pad`)) {
      await press("skip"); await sleep(300); const n = await now(); await sleep(2500);
      if (n.how !== "shown" || !/\d/.test(n.typed) || (await now()).typed !== n.typed) problems.push(`${t}: "Show me" doesn't stay`);
      await fits("with the answer shown");
      await click(".mx-go"); await sleep(200);
      if ((await now()).how) problems.push(`${t}: no next number after "Show me"`);
    }
    await fits("at the end"); await shot(page, t); await ctx.close();
  }
});

// 4h. ✏️ games: "Show me a step" says why, and steps alone finish the board; illusions: nothing given away
// before the answer, then the finding, a slider and the article. Both fit from 915 px down to 360×740
await section("✏️ puzzles and 👁️ illusions", async () => {
for (const [kind, v] of [["game", "crowns-2"], ["game", "line-2"], ["game", "suns-2"], ["game", "mines-2"], ["game", "pictures-2"], ["game", "cages-2"], ["game", "bridges-2"], ["game", "bowls-2"], ["illusion", "ponzo"], ["illusion", "ebbinghaus"], ["illusion", "checker"]]) {
  const t = `${kind}-${v}`, S = ".slot[aria-hidden=false]";
  const { page, ctx } = await open(`?only=${kind}&variant=${v}`, t);
  const fits = async (when) => {
    for (const [width, height] of [[412, 915], [360, 740]]) {
      await page.setViewport({ width, height, deviceScaleFactor: 2 }); await sleep(250);
      const bad = await page.evaluate((s) => { const b = document.querySelector(`${s} .card-body`); return b.scrollHeight > b.clientHeight + 2 || [...b.querySelectorAll("h2, p, button, input, .gm-board, .il-stage")].some((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }); }, S);
      if (bad) problems.push(`${t}: doesn't fit ${width}×${height} ${when}`);
    }
  };
  const press = (last) => page.evaluate((s, l) => { const b = [...document.querySelectorAll(`${s} .gm-keys button, ${s} .il-keys button`)].at(l ? -1 : 0); b?.click(); return b?.textContent; }, S, last);
  if (kind === "illusion" && (await page.$(`${S} .il-why`))) problems.push(`${t}: explained before the answer`);
  await fits("at first");
  if (kind === "game") {
    // a move by hand, on every kind of board (cages once took none at all): after it there is something to undo
    const hand = await page.evaluate(async (s, v) => {
      const q = (x) => document.querySelectorAll(`${s} ${x}`), wait = () => new Promise((f) => setTimeout(f, 60)), can = () => !q(".gm-keys button")[0].disabled;
      const key = (el, k) => el?.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
      if (/^cages/.test(v)) { q(".gm-cells button")[0].click(); await wait(); q(".cg-pad button")[0].click(); }
      else if (/^(line|bowls)/.test(v)) for (const k of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) { if (!can()) { key(q(".gm-board [tabindex], .gm-board[tabindex]")[0], k); await wait(); } }
      else for (const b of q(".su-sq:not(.given), .gm-cells button, .br-keys button")) { if (can()) break; b.click(); await wait(); }
      await wait();
      const did = can(); if (did) q(".gm-keys button")[0].click();
      await wait();
      return did && !can();
    }, S, v);
    if (!hand) problems.push(`${t}: a move by hand does nothing, or can't be undone`);
  }
  await press(kind === "game");
  await sleep(500);
  if (!(await page.$eval(`${S} ${kind === "game" ? ".gm-say" : ".il-why"}`, (e) => e.textContent.trim()).catch(() => ""))) problems.push(`${t}: no reason given`);
  if (kind === "illusion" && !(await page.$(`${S} .il-slide input`) && await page.$(`${S} a[href*="wikipedia.org/wiki/"]`))) problems.push(`${t}: no slider or no article`);
  if (kind === "game") {
    let label = "";
    for (let i = 0; i < 80 && label !== "One more"; i++) { label = await page.$eval(`${S} .gm-keys button:last-child`, (e) => e.textContent); if (label !== "One more") await press(true); await sleep(30); }
    if (label !== "One more") problems.push(`${t}: steps alone don't finish it`);
    await sleep(2500);
  }
  await fits("at the end");
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await sleep(250);
  await shot(page, t);
  await page.click(`${S} button[aria-label="Source and credits"]`).catch(() => {});
  await sleep(200);
  if (!(kind === "game" ? /exactly one answer|no wrong move/ : /Written by Claude/).test(await page.$eval(".sheet", (e) => e.textContent).catch(() => ""))) problems.push(`${t}: the ⓘ sheet doesn't say who made it`);
  await ctx.close();
}
});

await section("🔭 space", async () => {
  const S = ".slot[aria-hidden=false] .space";
  for (const v of ["near", "far"]) {
    const { page, ctx } = await open(`?only=space&variant=${v}`, `space-${v}`);
    await page.waitForFunction((s) => document.querySelector(`${s} .sp-pic img`)?.complete, { timeout: 15000 }, S).catch(() => problems.push(`space-${v}: no picture`));
    for (const [width, height] of [[360, 740], [412, 915]]) {
      await page.setViewport({ width, height, deviceScaleFactor: 2 }); await sleep(250);
      if (await page.evaluate((s) => { const b = document.querySelector(s).closest(".card-body"); return b.scrollHeight > b.clientHeight + 2 || document.querySelector(s).scrollWidth > innerWidth; }, S)) problems.push(`space-${v}: doesn't fit ${width}×${height}`);
    }
    const says = () => page.$eval(`${S} .sp-way p`, (e) => e.textContent);
    const first = await says();
    await page.focus(`${S} input[type=range]`);
    await page.keyboard.press("End"); await sleep(150);
    if (!/^Today/.test(await says()) || /^Today/.test(first)) problems.push(`space-${v}: the light doesn't arrive`);
    await page.click(`${S} .sp-pic`); await sleep(400);
    const credit = await page.$eval(".zoom-credit", (e) => ({ text: e.textContent, cut: e.scrollWidth > e.clientWidth + 1 })).catch(() => null);
    const onCard = await page.$eval(`${S} .sp-credit`, (e) => e.textContent);
    if (!credit?.text.includes(onCard) || !/ESA|European Space Agency/.test(onCard) || credit.cut) problems.push(`space-${v}: the picture's credit isn't whole`);
    await shot(page, `space-${v}-zoom`);
    await ctx.close();
  }
});

await section("🖼️ paintings and 📍 places", async () => {
// 4j. look and place: the picture loads, a touch goes into the painting and out again, both maps take an answer
{
  const paintings = JSON.parse(readFileSync(new URL("../public/packs/look.json", import.meta.url))).paintings;
  const places = JSON.parse(readFileSync(new URL("../public/packs/places.json", import.meta.url))).places;
  const longest = (list) => [...list].sort((a, b) => b.text.length - a.text.length)[0].id;
  const fits = async (page, t) => {
    for (const [w, h] of [[360, 740], [412, 915]]) {
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 }); await sleep(300);
      const bad = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .card-body"); return b.scrollHeight > b.clientHeight + 2 || [...b.querySelectorAll("h2, p, button, img")].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }); });
      if (bad) problems.push(`${t}: doesn't fit ${w}×${h}`);
    }
  };
  const loads = (page, t, sel) => page.waitForFunction((s) => { const i = document.querySelector(`.slot[aria-hidden=false] ${s}`); return i?.complete && i.naturalWidth > 0; }, { timeout: 25000 }, sel).catch(() => problems.push(`${t}: the picture didn't load`));
  for (const v of [longest(paintings), "india"]) {
    const t = `look-${v}`;
    const { page, ctx } = await open(`?only=look&variant=${v}`, t);
    await loads(page, t, ".lk-pic img");
    await fits(page, t);
    await shot(page, t);
    await page.click(".slot[aria-hidden=false] .lk-pic");
    await sleep(700);
    if (!(await page.$(".zoom .zoom-credit"))) problems.push(`${t}: a touch doesn't open the painting`);
    await shot(page, `${t}-zoom`);
    await page.click(".zoom-close").catch(() => {});
    await sleep(700);
    if (await page.$(".zoom")) problems.push(`${t}: the close button doesn't close it`);
    await ctx.close();
  }
  for (const map of ["world", "india"]) {
    const t = `place-${map}`;
    const { page, ctx } = await open(`?only=place&variant=${longest(places.filter((p) => p.map === map))}`, t);
    await loads(page, t, ".pl-photo img");
    await fits(page, t);
    if (await page.$(".slot[aria-hidden=false] .pl-told")) problems.push(`${t}: the answer shows before a tap`);
    await shot(page, t);
    for (let i = 0; i < (map === "world" ? 2 : 1); i++) { await page.click(".slot[aria-hidden=false] .pl-map"); await sleep(900); }
    if (!(await page.$(".slot[aria-hidden=false] .pl-told .pl-where b"))) problems.push(`${t}: no distance after answering`);
    await fits(page, t);
    await shot(page, `${t}-answered`);
    await ctx.close();
  }
}
});

await section("pages", async () => {
// 5. pages
for (const [hash, name] of [["#/settings", "settings"], ["#/credits", "credits"], ["#/saved", "saved"]]) {
  const { page, ctx } = await open(hash, name);
  await shot(page, `page-${name}`);
  if (name === "settings") {
    await sleep(500);
    const ok = await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.includes("Export my activity")));
    if (!ok) problems.push("settings: no Export my activity button");
    const lang = await page.evaluate(() => !!document.querySelector('[role=radiogroup][aria-label="Explanations"]'));
    if (!lang) problems.push("settings: no Explanations (English / Hinglish) choice");
  }
  await ctx.close();
}
});

await browser.close();
server.kill();
console.log(problems.length ? `PROBLEMS:\n- ${problems.join("\n- ")}` : "No problems found.");
console.log(`Screenshots in ${OUT}`);
process.exit(problems.length ? 1 : 0);
