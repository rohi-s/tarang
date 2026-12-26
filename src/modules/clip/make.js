// 🎬 Clip cards from public/packs/clips.json (scripts/build-clips-pack.mjs). Pure (tested in Node).
// Two sources: free-licensed performance videos on Wikimedia Commons, and a short list of videos from
// official YouTube channels (loaded only when the user taps, from youtube-nocookie, no sign-in).
import { pick, pickWeighted } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

// Commons leans a little ahead: it's where the instruments and Indian classical pieces are.
const SOURCES = [["commons", 1.2], ["youtube", 1]];
const BOOST = { raag: 2, bhajan: 2, old: 2, desi: 1.2, classical: 1.5, live: 1, pop: 0.4, rock: 0.4 };
const boost = (x) => BOOST[x.cat] ?? (x.region === "india" ? 1.5 : 1);

/** A video's own title in two parts: "Raag Darbari | Kala Ramnath | Music of India" → the piece, and who and what else. */
export function titleParts(title) {
  const parts = title.split(/\s*[|｜]+\s*|\s+#\S+/).map((p) => p.trim()).filter((p) => p && !/^(music of india|#.*)$/i.test(p));
  if (parts.length > 1 && /^coke studio/i.test(parts[0])) parts.push(parts.shift()); // the series after the song
  return { main: parts[0] || title, more: parts.slice(1).join(" · ") };
}

/**
 * One clip. ctx: { recent: Set of ids }. only (from ?variant=): "commons", "youtube", a region/category
 * ("india", "world", "raag", "bhajan", "old", "desi", "live", "classical", "pop", "rock") or one clip's id ("c:123", "y:abc").
 */
export function makeClip(rng, ctx, pack, only) {
  if (!pack) return null;
  const all = [...(pack.commons || []), ...(pack.youtube || [])];
  if (only && /^[cy]:/.test(only)) {
    const item = all.find((x) => x.id === only);
    return item ? { item } : null;
  }
  const fits = (x) => !only || x.from === only || x.region === only || x.cat === only;
  const isNew = (x) => fits(x) && !ctx?.recent?.has(x.id);
  let pools = SOURCES.map(([src, w]) => [src, w, all.filter((x) => x.from === src && isNew(x))]).filter(([, , l]) => l.length);
  if (!pools.length) pools = SOURCES.map(([src, w]) => [src, w, all.filter((x) => x.from === src && fits(x))]).filter(([, , l]) => l.length);
  const pool = pickWeighted(rng, pools, ([, w]) => w)?.[2];
  if (!pool) return null;
  const next = fresh(pool, "clip", ctx || {});
  return { item: pickWeighted(rng, next, boost) || pick(rng, next), deck: "clip" };
}

/** "3:05" from seconds. */
export const clipLength = (s = 0) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

/** The privacy-enhanced embed (no cookies until play, no sign-in), started on tap. */
export const embedUrl = (id) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0`;

/** Which file to stream: the 240p one when the phone asks to save data or the network is slow. */
export function pickVideo(item, connection) {
  const slow = connection && (connection.saveData || /(^|-)2g$|^3g$/.test(connection.effectiveType || ""));
  return slow && item.low ? item.low : item.src;
}
