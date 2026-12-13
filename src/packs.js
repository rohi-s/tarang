// Content packs, loaded once in the background. A module is "ready" when its pack has arrived.
import { loadSpark } from "./modules/spark/fetch.js";

export const packs = { chess: null, listen: null, spark: null };
const listeners = new Set();
export const onPacks = (f) => { listeners.add(f); return () => listeners.delete(f); };
const done = () => listeners.forEach((f) => f());

const get = (path) => fetch(new URL(path, document.baseURI)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

export function loadPacks() {
  get("packs/chess.json").then((j) => { packs.chess = j; done(); }).catch(() => {});
  get("packs/listen.json").then((j) => { packs.listen = j; done(); }).catch(() => {});
  loadSpark().then((items) => { packs.spark = items; done(); }).catch(() => {});
}
