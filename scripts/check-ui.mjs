// Headless phone-size check: builds nothing, serves dist/ with `vite preview`, drives Firefox headless
// at 412×915 and screenshots every card kind. Never plays sound on the speakers: Firefox gets no
// audio server (PULSE_SERVER points nowhere), its volume scale is 0, and the app starts muted.
//
//   npm run build && npm run check:ui [-- out-dir]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const OUT = process.argv[2] || "/tmp/tarang-shots";
const PORT = 5181;
const BASE = `http://127.0.0.1:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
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

async function open(path, name) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => problems.push(`${name}: page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${name}: console: ${m.text()}`); });
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForSelector(".card", { timeout: 15000 });
  await sleep(1200);
  return { page, ctx };
}

const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const activeKind = (page) => page.evaluate(() => {
  const el = document.querySelector(".feed");
  const i = Math.round(el.scrollTop / el.clientHeight);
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
  await shot(page, `learn-${t}-answered`);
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

// 4. listen (muted = look), spark, play (muted, then sound on: the UI only, the output is silenced)
for (const [q, name] of [["?only=listen", "listen"], ["?only=spark", "spark"], ["?only=play", "play"]]) {
  const { page, ctx } = await open(q, name);
  await sleep(name === "spark" ? 3500 : 1500);
  if (name === "listen") {
    const loaded = await page.waitForFunction(() => document.querySelector(".slot[aria-hidden=false] img.painting")?.complete, { timeout: 15000 }).then(() => true, () => false);
    if (!loaded) problems.push("listen: the painting didn't load");
  }
  await shot(page, name);
  if (name === "play" || name === "listen") {
    await page.click('button[aria-label="Sound on"]');
    await sleep(800);
    const kind = await activeKind(page);
    if (kind !== name) problems.push(`${name}: after Sound on the card is "${kind}"`);
  }
  if (name === "listen") await shot(page, "listen-sound-on");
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

// 5. pages
for (const [hash, name] of [["#/settings", "settings"], ["#/credits", "credits"], ["#/saved", "saved"]]) {
  const { page, ctx } = await open(hash, name);
  await shot(page, `page-${name}`);
  await ctx.close();
}

await browser.close();
server.kill();
console.log(problems.length ? `PROBLEMS:\n- ${problems.join("\n- ")}` : "No problems found.");
console.log(`Screenshots in ${OUT}`);
process.exit(problems.length ? 1 : 0);
