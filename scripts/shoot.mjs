// Pictures of chosen cards, quickly: a phone-size, silent, headless Firefox against dist/.
//
//   npm run build && node scripts/shoot.mjs <out-dir> <name>=<query> [<name>=<query>…] [--tap <css selector>]
//   node scripts/shoot.mjs /tmp/x poem="?only=poem&variant=hi" --tap ".btn"
//
// --tap: taps the first match on the card in front and takes a second picture; --run: runs JavaScript in the page after
// that, and takes a third. SIZE=360x740 for another phone. PORT and DIST as in check-ui.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer-core";

const [out, ...rest] = process.argv.slice(2);
const flag = (name) => { const at = rest.indexOf(name); return at >= 0 ? rest.splice(at, 2)[1] : null; };
const tap = flag("--tap"), run = flag("--run");
const [width, height] = (process.env.SIZE || "412x915").split("x").map(Number);
const PORT = Number(process.env.PORT) || 5182;
mkdirSync(out, { recursive: true });
const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort", ...(process.env.DIST ? ["--outDir", process.env.DIST] : [])], { stdio: ["ignore", "pipe", "inherit"], detached: true });
await new Promise((r) => { server.stdout.on("data", (b) => String(b).includes(String(PORT)) && r()); setTimeout(r, 6000); });
const browser = await puppeteer.launch({
  browser: "firefox", executablePath: process.env.FIREFOX || "/usr/bin/firefox", headless: true,
  env: { ...process.env, PULSE_SERVER: "unix:/nonexistent/pulse", PIPEWIRE_REMOTE: "/nonexistent" },
  extraPrefsFirefox: { "media.volume_scale": "0.0", "media.autoplay.default": 0 },
});
let bad = 0;
try {
  for (const arg of rest) {
    const [name, query] = [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)];
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => { bad++; console.log(`${name}: page error: ${e.message}`); });
    page.on("console", (m) => { if (m.type() === "error") { bad++; console.log(`${name}: console: ${m.text()}`); } });
    await page.goto(`http://127.0.0.1:${PORT}/${query}&silent`, { waitUntil: "load" });
    await page.waitForSelector(".card", { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 3500)); // packs and pictures
    await page.screenshot({ path: `${out}/${name}.png` });
    const said = await page.evaluate(() => {
      const slot = document.querySelector(".slot[aria-hidden=false]");
      const b = slot.querySelector(".card-body");
      const wide = [...slot.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).length;
      return `${slot.querySelector(".card").className.replace("card kind-", "")}${b.scrollHeight > b.clientHeight + 2 ? ", SCROLLS" : ""}${wide ? `, ${wide} elements TOO WIDE` : ""}`;
    });
    console.log(`${name}: ${said}`);
    if (tap) {
      const hit = await page.evaluate((s) => { const b = document.querySelector(`.slot[aria-hidden=false] ${s}`); b?.click(); return !!b; }, tap);
      if (!hit) console.log(`${name}: nothing to tap at ${tap}`);
      await new Promise((r) => setTimeout(r, 900));
      await page.screenshot({ path: `${out}/${name}-tapped.png` });
    }
    if (run) {
      await page.evaluate(run);
      await new Promise((r) => setTimeout(r, 900));
      await page.screenshot({ path: `${out}/${name}-run.png` });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  process.kill(-server.pid);
}
process.exit(bad ? 1 : 0);
