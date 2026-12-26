// ✨ Spark cards from the built pack (public/packs/spark.json, scripts/build-spark-pack.mjs) and today's
// Wikipedia feed. Pure (tested in Node). Every fact and picture is copied from Wikipedia or Commons
// with a link back; the questions only ask about what the source says (the year a Commons gallery
// gives a picture, the instrument an article is about).
import { pick, pickWeighted, sample, shuffle } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";

const decade = (y) => Math.floor(y / 10) * 10;
export const decadeLabel = (d) => `${d}s`;

/** "Guess the year": the right decade and three others near it (never in the future, never twice). */
export function yearQuestion(rng, item) {
  const right = decade(item.year);
  const offsets = shuffle(rng, [-4, -3, -2, -1, 1, 2, 3, 4, 5]);
  const wrong = [];
  for (const o of offsets) {
    const d = right + o * 10;
    if (d <= 2000 && d >= 1000 && wrong.length < 3) wrong.push(d);
  }
  const options = shuffle(rng, [right, ...wrong]);
  return { options: options.map(decadeLabel), decades: options, answer: options.indexOf(right) };
}

/** How far off a decade guess was, in words. */
export function yearNote(guessDecade, year) {
  const off = Math.abs(decade(year) - guessDecade) / 10;
  if (off === 0) return `Yes: ${year}.`;
  return `It's from ${year}: you were ${off} decade${off > 1 ? "s" : ""} ${guessDecade < decade(year) ? "early" : "late"}.`;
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
  const ok = (x) => !ctx.recent?.has(x.id) && (ctx.naughty || !x.adult);
  const pools = {
    hook: pack?.hooks || [], unusual: pack?.unusual || [], year: pack?.years || [], instrument: pack?.instruments || [],
    dyk: (daily || []).filter((x) => x.type === "dyk"), potd: (daily || []).filter((x) => x.type === "potd"),
  };
  const kinds = KINDS.filter(([k]) => (!only || k === only) && pools[k].some(ok));
  const kind = pickWeighted(rng, kinds, ([, w]) => w)?.[0];
  if (!kind) return null;
  const item = pick(rng, fresh(pools[kind].filter(ok), "spark", ctx));
  const deck = "spark";
  if (kind === "year") return { item: { ...item, type: "year" }, deck, qkey: `yr:${item.id}`, ...yearQuestion(rng, item) };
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
