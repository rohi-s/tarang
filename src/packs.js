// Content packs, loaded once in the background. A module is "ready" when its pack has arrived.
import { loadSpark } from "./modules/spark/fetch.js";

export const packs = { chess: null, listen: null, spark: null, sparkPack: null, asl: null, clips: null, poems: null, space: null, songs: null, tales: null, look: null, places: null };
const listeners = new Set();
export const onPacks = (f) => { listeners.add(f); return () => listeners.delete(f); };
const done = () => listeners.forEach((f) => f());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = (path) => fetch(new URL(path, document.baseURI)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

/** Tries a few times (a flaky connection shouldn't switch a card kind off for the whole session). */
async function retry(load, tries = 4) {
  for (let i = 0; ; i++) {
    try { return await load(); }
    catch (e) { if (i >= tries - 1) throw e; await sleep(2000 * 2 ** i); }
  }
}

export function loadPacks() {
  const warn = (what) => (e) => console.warn(`Tarang: ${what} didn't load`, e);
  retry(() => get("packs/chess.json")).then((j) => { packs.chess = j; done(); }).catch(warn("chess puzzles"));
  retry(() => get("packs/listen.json")).then((j) => { packs.listen = j; done(); }).catch(warn("music and paintings"));
  retry(() => get("packs/asl.json")).then((j) => { packs.asl = j; done(); }).catch(warn("ASL signs"));
  retry(() => get("packs/spark.json")).then((j) => { packs.sparkPack = j; done(); }).catch(warn("facts and pictures"));
  retry(() => get("packs/poems.json")).then((j) => { packs.poems = j; done(); }).catch(warn("poems"));
  retry(() => get("packs/songs.json")).then((j) => { packs.songs = j; done(); }).catch(warn("film songs"));
  retry(() => get("packs/tales.json")).then((j) => { packs.tales = j; done(); }).catch(warn("tales"));
  retry(() => get("packs/clips.json")).then((j) => { packs.clips = j; done(); }).catch(warn("music clips"));
  retry(() => get("packs/space.json")).then((j) => { packs.space = j; done(); }).catch(warn("space pictures"));
  retry(() => get("packs/look.json")).then((j) => { packs.look = j; done(); }).catch(warn("paintings to look at"));
  retry(() => get("packs/places.json")).then((j) => { packs.places = j; done(); }).catch(warn("places"));
  retry(() => loadSpark(), 2).then((items) => { packs.spark = items; done(); }).catch(warn("Wikipedia feeds"));
}
