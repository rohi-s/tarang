// Headless phone-size check: builds nothing, serves dist/ with `vite preview`, drives Firefox headless
// at 412×915 and screenshots every card kind. Never plays sound on the speakers: Firefox gets no
// audio server (PULSE_SERVER points nowhere), its volume scale is 0, and the app starts muted.
//
//   npm run build && npm run check:ui [-- out-dir]
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const OUT = process.argv[2] || "/tmp/tarang-shots";
const PORT = Number(process.env.PORT) || 5181; // another one when two checkouts are checked at once
const BASE = `http://127.0.0.1:${PORT}/`;
mkdirSync(OUT, { recursive: true });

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

// 2. every learn question type: before and after answering
for (const t of ["swara-western", "keysig", "scale", "thaat", "transpose", "staff-note", "raag"]) {
  const { page, ctx } = await open(`?only=learn&learn=${t}`, `learn-${t}`);
  await shot(page, `learn-${t}`);
  const clicked = await page.evaluate(() => { const b = document.querySelector(".slot[aria-hidden=false] .opt"); b?.click(); return !!b; });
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

// 4. listen (muted = look), spark, play and make (muted = a "turn sound on" card, then sound on: the UI
// only, the output is silenced)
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
    // muted, a sound-only card shows itself with a "Turn sound on" button
    const locked = await page.$(".slot[aria-hidden=false] .needs-sound");
    if (!locked) problems.push(`${name}: muted, there's no "needs sound" card`);
    if (name === "glide") await shot(page, "needs-sound");
  }
  if (name !== "spark") {
    if (soundOnly && name.startsWith("make")) await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .needs-sound .btn")][0]?.click());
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
    await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .opt")?.click());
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
    } else await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .opt")?.click());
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

// 4d2. ✨ Spark pack cards: a hook, an unusual article (reveal), guess the year, which instrument
for (const v of ["hook", "unusual", "year", "instrument"]) {
  const t = `spark-${v}`;
  const { page, ctx } = await open(`?only=spark&variant=${v}`, t);
  await page.waitForFunction((v) => document.querySelector(`.slot[aria-hidden=false] .spark.${v === "hook" ? "dyk" : v}`), { timeout: 15000 }, v).catch(() => problems.push(`${t}: no ${v} card`));
  if (v === "year" || v === "instrument") {
    const loaded = await page.waitForFunction(() => document.querySelector(".slot[aria-hidden=false] img.spark-img")?.complete, { timeout: 15000 }).then(() => true, () => false);
    if (!loaded) problems.push(`${t}: the picture didn't load`);
  }
  await shot(page, t);
  if (v === "unusual") await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .spark .btn")].find((b) => /What is it/.test(b.textContent))?.click());
  if (v === "year" || v === "instrument") await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .opt")?.click());
  await sleep(500);
  if (v === "unusual" && !(await page.$(".slot[aria-hidden=false] .reveal h3"))) problems.push(`${t}: "What is it?" showed nothing`);
  if ((v === "year" || v === "instrument") && !(await page.$(".slot[aria-hidden=false] .explain"))) problems.push(`${t}: answering showed nothing`);
  if (v === "instrument" && !(await page.$(".slot[aria-hidden=false] .recall-note"))) problems.push(`${t}: no memory note`);
  if (v !== "hook") await shot(page, `${t}-answered`);
  // real phones show less than 915 px (Chrome's bars, a shorter screen): the answered card must still fit
  if (v === "year" || v === "instrument") {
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

// 4e. 😂 a joke: setup, tap for the punchline, react; clean by default (no naughty label)
{
  const { page, ctx } = await open("?only=joke", "joke");
  const kind = await activeKind(page);
  if (kind !== "joke") problems.push(`joke: the card is "${kind}"`);
  const kicker = await page.$eval(".slot[aria-hidden=false] .joke .kicker", (e) => e.textContent).catch(() => "");
  if (!/by Claude/.test(kicker)) problems.push(`joke: not labelled "by Claude" (${kicker})`);
  if (/naughty/.test(kicker)) problems.push("joke: a naughty joke with the Clean setting");
  await shot(page, "joke");
  await page.evaluate(() => [...document.querySelectorAll(".slot[aria-hidden=false] .joke .btn")].find((b) => /punchline/.test(b.textContent))?.click());
  await sleep(500);
  if (!(await page.$(".slot[aria-hidden=false] .joke-punch"))) problems.push("joke: no punchline after tapping");
  await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .joke-react .chip-btn")?.click());
  await sleep(700); // the store writes to localStorage 250 ms after a change
  const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("tarang.state.v1")).jokes.rated));
  if (!saved.includes("lol")) problems.push(`joke: the reaction wasn't saved (${saved})`);
  await shot(page, "joke-revealed");
  await ctx.close();
}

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

// 4g. 🎻 violin: board fits (also at 720 px), no answer before a tap, explanation + memory note after
for (const v of ["vn-find", "vn-name", "vn-hear", "teach-vn-string", "teach-vn-key"]) {
  const t = `violin-${v}`;
  const { page, ctx } = await open(`?only=violin&variant=${v}`, t);
  if (v === "vn-hear") { await page.click('button[aria-label="Sound on"]').catch(() => {}); await sleep(1500); }
  await page.waitForSelector(".slot[aria-hidden=false] .violin svg.fb", { timeout: 10000 }).catch(() => problems.push(`${t}: no fingerboard`));
  if (await page.$(".slot[aria-hidden=false] .fb-mark.right, .slot[aria-hidden=false] .opt.right")) problems.push(`${t}: an answer shows before tapping`);
  await shot(page, t);
  if (!v.startsWith("teach")) {
    if (v === "vn-name") await page.evaluate(() => document.querySelector(".slot[aria-hidden=false] .opt")?.click());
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

await browser.close();
server.kill();
console.log(problems.length ? `PROBLEMS:\n- ${problems.join("\n- ")}` : "No problems found.");
console.log(`Screenshots in ${OUT}`);
process.exit(problems.length ? 1 : 0);
