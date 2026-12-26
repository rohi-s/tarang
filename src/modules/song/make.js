// 🎞️ Which song card next, from public/packs/songs.json (scripts/build-songs-pack.mjs). Two kinds:
//   guess  a film song people know: which raag is it in? The raag's notes come with the answer.
//   shelf  a raag with its notes and three songs that share it; a few cards later, a guess on one of the three.
// What there is to remember is one song for a raag, so the topic is the song (song:<id>). Pure (tested in Node).
import { pick, shuffle } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";
import { parseSwara, swaraMidi, saMidi } from "../../lib/music.js";
import { RAAGS } from "../../data/raags.js";

export const REVIEW_PREFIXES = ["song"];

const TABLE = Object.fromEntries(RAAGS.map((r) => [r.id, r]));
const SHORT = { darbari: "Darbari", todi: "Todi" }; // "Darbari Kanada", "Todi (Miyan ki Todi)"
/** A raag's name as an answer reads it. */
export const raagName = (id, pack) => SHORT[id] || TABLE[id]?.name || pack?.names?.[id] || id;

// Raags that share so much that a song can pass for either: never offered as a wrong answer to each other.
const NEAR = [
  ["bhimpalasi", "dhani", "kafi", "pilu"], ["bageshri", "kafi", "bahar"], ["khamaj", "desh", "tilak-kamod", "jaijaivanti"], ["bhairavi", "asavari", "malkauns"], ["asavari", "darbari"],
  ["bhairav", "ahir-bhairav"], ["yaman", "hameer", "kedar", "bihag"], ["kirwani", "charukesi", "pilu"], ["pahadi", "bhoopali", "pilu", "khamaj"], ["bahar", "miyan-ki-malhar", "darbari"],
  ["brindavani-sarang", "gaud-sarang", "miyan-ki-malhar"], ["dhani", "malkauns"], ["gaud-sarang", "bihag", "hameer", "kedar"], ["sohni", "lalit"], ["shivaranjani", "bhoopali"],
];
export const areNear = (a, b) => NEAR.some((g) => g.includes(a) && g.includes(b));

/**
 * The raag's way up and down as notes, for the eye and for playSeq: `{ notes: [{ s, oct, semis, down }], seq }`, or null
 * for a raag the app has no scale for.
 */
export function ladder(id, sa = "D") {
  const r = TABLE[id];
  if (!r) return null;
  const read = (text, down) => text.trim().split(/\s+/).map((tok) => { const p = parseSwara(tok); return { s: tok.replace(/[',]/g, ""), oct: p.oct, semis: p.idx + 12 * p.oct, down, midi: swaraMidi(p.idx, p.oct, sa) }; });
  const up = read(r.aroh, false), down = read(r.avroh, true);
  const notes = [...up, ...down];
  return { notes, seq: notes.map((n, i) => [n.midi, i === up.length - 1 || i === notes.length - 1 ? 2 : 1]) };
}

/** Where to hear it: a search on YouTube, opened there. */
export const listenAt = (song) => `https://www.youtube.com/results?search_query=${encodeURIComponent([song.title, song.film, song.singers[0]].filter(Boolean).join(" "))}`;

const people = (names) => (names.length > 2 ? `${names.slice(0, 2).join(", ")} and others` : names.join(" and "));
/** "Lata Mangeshkar and Mukesh", never a long list. */
export const singersOf = (song) => people(song.singers);

/** A question about one song. */
export function guessCard(rng, song, pack) {
  const raags = [...new Set(pack.songs.map((s) => s.raag))];
  const others = shuffle(rng, raags.filter((r) => r !== song.raag && !areNear(r, song.raag)));
  // two of the three from the raags the app teaches: those are the ones worth telling apart
  const known = others.filter((r) => TABLE[r]).slice(0, 2);
  const ids = shuffle(rng, [song.raag, ...known, ...others.filter((r) => !known.includes(r)).slice(0, 3 - known.length)]);
  const alike = shuffle(rng, pack.songs.filter((s) => s.raag === song.raag && s.id !== song.id)).sort((a, b) => !!a.quiet - !!b.quiet).slice(0, 2);
  const name = raagName(song.raag, pack);
  return {
    type: "song-guess", label: "Which raag", deck: "song", item: song, raag: song.raag, raagHi: pack.hi?.[song.raag],
    prompt: "Which raag is this song in?", options: ids.map((r) => raagName(r, pack)), answer: ids.indexOf(song.raag), alike,
    explain: `${song.title} is in ${name}.`, topics: [`song:${song.id}`], qkey: `song:${song.id}`,
  };
}

/** The raags with three songs or more. */
export const shelves = (pack) => {
  const per = {};
  for (const s of pack.songs) (per[s.raag] ||= []).push(s);
  return Object.entries(per).filter(([, list]) => list.length >= 3).map(([raag, songs]) => ({ id: `raag-${raag}`, raag, songs }));
};

export function shelfCard(rng, shelf, pack) {
  const known = shuffle(rng, shelf.songs.filter((s) => !s.quiet)), rest = shuffle(rng, shelf.songs.filter((s) => s.quiet));
  // from different films, as far as they go round
  const songs = [];
  for (const s of [...known, ...rest]) if (songs.length < 3 && !songs.some((x) => x.film === s.film)) songs.push(s);
  for (const s of [...known, ...rest]) if (songs.length < 3 && !songs.includes(s)) songs.push(s);
  const r = TABLE[shelf.raag];
  return {
    type: "song-shelf", teach: true, label: "Songs in a raag", deck: "song", item: { id: shelf.id }, raag: shelf.raag, name: raagName(shelf.raag, pack), raagHi: pack.hi?.[shelf.raag],
    title: `${raagName(shelf.raag, pack)} in three songs`, songs, time: r?.time.replace(/\s*\(.*?\)/, ""), mood: r?.mood, followUp: guessCard(rng, songs.find((s) => !s.quiet) || songs[0], pack),
  };
}

/** only (?variant=): "guess", "shelf", a raag ("yaman": its shelf), a song's id, or "guess-<raag>". */
export function makeSong(rng, ctx = {}, pack, only) {
  if (!pack?.songs?.length) return null;
  const known = pack.songs.filter((s) => !s.quiet), all = shelves(pack);
  if (only) {
    const one = pack.songs.find((s) => s.id === only), shelf = all.find((s) => s.raag === only), of = known.filter((s) => `guess-${s.raag}` === only);
    if (one) return guessCard(rng, one, pack);
    if (shelf) return shelfCard(rng, shelf, pack);
    if (of.length) return guessCard(rng, pick(rng, of), pack);
  }
  if (only === "shelf" || (only !== "guess" && rng() < 0.35)) return shelfCard(rng, pick(rng, fresh(all, "song", ctx)), pack);
  return guessCard(rng, pick(rng, fresh(known, "song", ctx)), pack);
}

/** A song that is due again (lib/memory.js), asked once more; null when it left the pack. */
export function reviewSong(rng, topic, pack) {
  const song = pack?.songs?.find((s) => `song:${s.id}` === topic);
  return song ? guessCard(rng, song, pack) : null;
}
