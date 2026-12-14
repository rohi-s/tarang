// Copies the activity log from the installed app on the phone (USB debugging on) to activity/ on
// this laptop (gitignored: it's personal). Reads only Tarang's own page; nothing is changed.
//
//   node scripts/pull-activity.mjs            → activity/tarang-activity-YYYY-MM-DD.json
//   node scripts/activity-report.mjs activity/tarang-activity-YYYY-MM-DD.json
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const puppeteer = require("puppeteer-core");
const PORT = 9334;
const APP = "https://rohi-s.github.io/tarang/";

execFileSync("adb", ["forward", `tcp:${PORT}`, "localabstract:chrome_devtools_remote"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms) => Promise.race([p, sleep(ms).then(() => null)]);
let browser;
try {
  browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${PORT}`, defaultViewport: null, protocolTimeout: 30000 });
  const pages = (await browser.pages()).filter((p) => p.url().startsWith(APP));
  let data = null;
  // the installed app's page first; any open Tarang tab shares the same storage
  for (const p of pages) {
    const got = await within(p.evaluate(() => new Promise((resolve) => {
      const r = indexedDB.open("tarang-activity");
      r.onsuccess = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("views")) return resolve({ standalone: matchMedia("(display-mode: standalone)").matches, views: [] });
        const q = db.transaction("views").objectStore("views").getAll();
        q.onsuccess = () => resolve({ standalone: matchMedia("(display-mode: standalone)").matches, views: q.result });
      };
      r.onerror = () => resolve(null);
    })), 8000);
    if (got && (!data || got.standalone)) data = got;
    if (got?.standalone) break;
  }
  if (!data) throw new Error("Open Tarang on the phone (the installed app) and try again.");
  mkdirSync("activity", { recursive: true });
  const file = `activity/tarang-activity-${new Date().toISOString().slice(0, 10)}.json`;
  writeFileSync(file, JSON.stringify({ app: "tarang", kind: "activity", version: 1, exported: new Date().toISOString(), views: data.views }));
  console.log(`${data.views.length} views → ${file}`);
} finally {
  browser?.disconnect();
  try { execFileSync("adb", ["forward", "--remove", `tcp:${PORT}`]); } catch { /* */ }
}
