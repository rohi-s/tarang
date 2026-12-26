// ✨ Spark cards from the built pack (public/packs/spark.json, scripts/build-spark-pack.mjs) and today's
// Wikipedia feed. Pure (tested in Node). Every fact and picture is copied from Wikipedia or Commons
// with a link back; the questions only ask about what the source says (the year a Commons gallery
// gives a picture, the instrument an article is about).
import { pick, pickWeighted, sample, shuffle } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

/** The stretch of time on the ruler: the age of photography, or longer for older pictures. */
export const yearRange = (item) => (item.year < 1840 ? [1600, 2000] : [1840, 2000]);

/** How far off a guess was, in words. */
export function yearNote(guess, year) {
  const off = Math.abs(year - guess);
  if (off === 0) return "Exactly right.";
  return `You were ${off} year${off > 1 ? "s" : ""} ${guess < year ? "early" : "late"}${off <= 5 ? ", as good as right" : ""}.`;
}

/** How large the words of a fact are set: the fewer, the larger (classes in spark.css). */
export const sizeFor = (text) => (text.length < 60 ? "xl" : text.length < 110 ? "l" : text.length < 165 ? "m" : text.length < 235 ? "s" : "");

// Flat poster colours, dark enough for cream letters (all above 7:1).
const GROUNDS = { music: "#5a2340", science: "#0f4a4d", dark: "#2b2a33", history: "#6a3410", weird: "#1f3d70" };
const MORE = ["#7a2418", "#2f4a1e", "#4b2a6b", "#5c4208", "#143f5c", "#6b1f3a"];
/** The colour of a fact: by its subject, always the same for the same one. */
export function groundFor(it) {
  if (GROUNDS[it.cat]) return GROUNDS[it.cat];
  return MORE[[...(it.section || it.title || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % MORE.length];
}

/** "Which instrument is this?": the right name and three from the same family. */
export function instrumentQuestion(rng, item, all) {
  const same = all.filter((x) => x.id !== item.id && x.group === item.group);
  const others = all.filter((x) => x.id !== item.id && x.group !== item.group);
  const wrong = [...sample(rng, same, Math.min(3, same.length)), ...sample(rng, others, Math.max(0, 3 - same.length))].map((x) => x.name);
  const options = shuffle(rng, [item.name, ...wrong]);
  return { options, answer: options.indexOf(item.name) };
}

const instrumentCard = (rng, item, all) => ({
  item: { ...item, type: "instrument" }, qkey: `inst:${item.id}`, topics: [`inst:${item.id.slice(2)}`],
  ...instrumentQuestion(rng, item, all),
});

// how often each kind of Spark card comes (today's feed counts only when it has loaded)
const KINDS = [["hook", 3], ["unusual", 2.5], ["year", 1.5], ["instrument", 1.5], ["dyk", 1], ["potd", 0.8]];

/**
 * One Spark card. ctx: { recent: Set of ids, naughty: adult items allowed }.
 * pack = spark.json (or null), daily = today's feed items (or null).
 */
export function makeSpark(rng, ctx, pack, daily, only) {
  const ok = (x) => !ctx.recent?.has(x.id) && (ctx.naughty || !x.adult) && !(x.teaser && x.teaser.length < 12);
  const pools = {
    hook: pack?.hooks || [], unusual: pack?.unusual || [], year: pack?.years || [], instrument: pack?.instruments || [],
    dyk: (daily || []).filter((x) => x.type === "dyk"), potd: (daily || []).filter((x) => x.type === "potd"),
  };
  const kinds = KINDS.filter(([k]) => (!only || k === only) && pools[k].some(ok));
  const kind = pickWeighted(rng, kinds, ([, w]) => w)?.[0];
  if (!kind) return null;
  const item = pick(rng, fresh(pools[kind].filter(ok), "spark", ctx));
  const deck = "spark";
  if (kind === "year") return { item: { ...item, type: "year" }, deck, qkey: `yr:${item.id}` };
  if (kind === "instrument") return { ...instrumentCard(rng, item, pools.instrument), deck };
  if (kind === "hook" || kind === "unusual") return { item: { ...item, type: kind }, deck };
  return { item, deck };
}

export const REVIEW_PREFIXES = ["inst:"];
/** A due instrument comes back as the same question. */
export function reviewSpark(rng, topic, pack) {
  const id = `i:${topic.slice(5)}`;
  const item = pack?.instruments?.find((x) => x.id === id);
  return item ? instrumentCard(rng, item, pack.instruments) : null;
}
