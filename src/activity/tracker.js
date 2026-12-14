// Drives the activity log (rules in src/lib/activity.js): one view at a time, timed while the app is
// in front, saved to IndexedDB on this phone (never sent anywhere). Snapshots are saved under the
// view's key every 20 s and when the app goes to the background, so a view survives Android killing
// the app; later saves of the same view replace the earlier ones.
import { startView, tickView, addAct, viewRecord } from "../lib/activity.js";

const DB = "tarang-activity";
const STORE = "views";
const KEEP_DAYS = 400;

let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("t", "t");
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbp;
}
const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
const store = async (mode) => (await db()).transaction(STORE, mode).objectStore(STORE);

const put = (rec) => store("readwrite").then((s) => req(s.put(rec))).catch(() => {});
export const allViews = () => store("readonly").then((s) => req(s.getAll())).catch(() => []);
export const countViews = () => store("readonly").then((s) => req(s.count())).catch(() => 0);
export const clearViews = () => store("readwrite").then((s) => req(s.clear())).catch(() => {});

async function prune() {
  const s = await store("readwrite");
  const old = await req(s.index("t").getAllKeys(IDBKeyRange.upperBound(Date.now() - KEEP_DAYS * 86400000)));
  for (const k of old) s.delete(k);
}

let view = null;
let card = null; // the feed card under the current view (to resume it after a page or the background)
let page = null;
let lastInput = Date.now();
let listening = 0;
let lastSave = 0;
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const visible = () => document.visibilityState === "visible";

function tick() {
  if (!view) return;
  view = tickView(view, Date.now(), { visible: visible(), lastInput, sound: listening > 0 });
}
function save() {
  if (!view) return;
  tick();
  lastSave = Date.now();
  put(viewRecord(view, Date.now()));
}
function open(c) {
  if (view) save();
  view = c ? startView(c, Date.now(), uid()) : null;
}

/** The feed's card on screen changed (or a stand-in was replaced). */
export function showCard(c) {
  card = c;
  if (!page) open(c);
}
/** A page (settings, saved, credits) opened over the feed, or closed (null). */
export function showPage(name) {
  if (name === page) return;
  page = name || null;
  open(page ? { kind: "page", data: { page } } : card);
}
/** Something done on the card on screen: see acts in lib/activity.js. */
export function act(type, value = 1) {
  if (view) view = addAct(view, type, value, Date.now());
}
/** Music playing counts as attention even without touches (and with the screen off). */
export function setListening(on) { listening = Math.max(0, listening + (on ? 1 : -1)); }

if (typeof window !== "undefined" && "indexedDB" in window) {
  const note = () => { lastInput = Date.now(); };
  for (const ev of ["pointerdown", "keydown", "wheel", "touchmove"]) window.addEventListener(ev, note, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!visible()) save();
    else if (view) { view = { ...view, last: Date.now() }; lastInput = Date.now(); }
  });
  window.addEventListener("pagehide", save);
  setInterval(() => { tick(); if (Date.now() - lastSave > 20000) save(); }, 1000);
  setTimeout(() => prune().catch(() => {}), 10000);
}
