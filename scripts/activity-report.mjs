// A readable summary of an activity export (Settings → Export my activity, or pull-activity.mjs).
//   node scripts/activity-report.mjs activity/tarang-activity-2026-12-20.json
import { readFileSync } from "node:fs";
import { summarize } from "../src/lib/activity.js";

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/activity-report.mjs <export.json>"); process.exit(1); }
const { views } = JSON.parse(readFileSync(file, "utf8"));
const s = summarize(views);
const min = (ms) => (ms / 60000).toFixed(1);
const table = (title, obj, n = 15) => {
  console.log(`\n${title}`);
  console.log("  name".padEnd(34) + "views  min   avg s  skip%  right/ans  likes  listen min");
  for (const [k, v] of Object.entries(obj).sort((a, b) => b[1].ms - a[1].ms).slice(0, n)) {
    console.log(`  ${k.slice(0, 31).padEnd(32)}${String(v.views).padStart(5)}  ${min(v.ms).padStart(5)} ${(v.ms / v.views / 1000).toFixed(1).padStart(6)}  ${String(Math.round((100 * v.skips) / v.views)).padStart(4)}%  ${`${v.right}/${v.answers}`.padStart(9)}  ${String(v.likes).padStart(5)}  ${min(v.listenMs).padStart(10)}`);
  }
};
console.log(`${s.views} views over ${s.days} days, ${min(s.ms)} min on screen`);
table("By kind", s.byKind);
table("By card type", s.byType);
table("By topic", s.byTopic, 25);
