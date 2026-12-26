// 👂 The ear training screen: which question comes next in one sitting. Pure (tested in Node). The questions
// themselves are the feed's (gen.js), so what you learn here and there is one memory.
//
// Unlike the feed it stays with one exercise, asks one thing after another, and brings a mistake back after two
// others, as a teacher would.
import { pickWeighted } from "../../lib/rng.js";
import { entryOf } from "../../lib/memory.js";
import { isMastered } from "../../lib/mastery.js";
import { SWARA_NAMES, SWARA_LONG, saMidi } from "../../lib/music.js";
import { genEarSwara, genEarKomal, genEarPhrase, genEarInterval, genEarMajMin, genEarRaag, genEarTaal, swaraPool, KOMAL_PAIRS } from "./gen.js";

export const EXERCISES = [
  { id: "swara", label: "Swaras", pad: true, chooses: true },
  { id: "phrase", label: "Phrases", pad: true, chooses: true },
  { id: "komal", label: "Komal or shuddha", pad: true },
  { id: "sing", label: "Play or sing it", chooses: true },
  { id: "interval", label: "Intervals" },
  { id: "chord", label: "Major or minor" },
  { id: "raag", label: "Raags" },
  { id: "taal", label: "Taals" },
];
export const exerciseById = (id) => EXERCISES.find((x) => x.id === id) || EXERCISES[0];

export const newSitting = () => ({ asked: 0, right: 0, back: [], last: null, len: 3, row: 0 });
const BACK_AFTER = 2; // other questions in between
const LONGEST = 7;

/** The swaras in play: your own choice, or those that opened as you learned (gen.js). Always with Sa. */
export function poolFor(stats, chosen) {
  const own = (chosen || []).filter((i) => i > 0 && i < 12);
  return own.length ? [0, ...own].sort((a, b) => a - b) : swaraPool(stats);
}

const forceOf = (d) => d.force || null;

/** Practise more what isn't known yet, and don't ask the same thing twice running. */
function pickSwara(rng, pool, stats, last) {
  return pickWeighted(rng, pool.filter((i) => i !== 0), (i) => {
    const t = stats.topics?.[`ear-sw:${SWARA_NAMES[i]}`];
    const w = isMastered(stats, `ear-sw:${SWARA_NAMES[i]}`) ? 0.6 : 1.2 + (t?.wrong ? 0.4 : 0);
    return last === i ? w * 0.15 : w;
  }) ?? 7;
}

/**
 * The next question: the feed's card data, plus `force` (to ask it again) and `intro` when this swara is new to you.
 * @param {{ ex: string, stats: object, sa: string, swaras?: number[]|null, sitting: object }} o
 */
export function nextQuestion(rng, { ex, stats, sa, swaras = null, sitting }) {
  const ctx = { stats, sa };
  const i = sitting.back.findIndex((b) => b.at <= sitting.asked);
  const force = i >= 0 ? sitting.back[i].force : null;
  const again = !!force;
  const pool = poolFor(stats, swaras);
  switch (ex) {
    case "phrase": {
      const d = genEarPhrase(rng, { ...ctx, pool, len: force?.phrase?.length || sitting.len, force });
      return { ...d, force: { phrase: d.phrase }, again };
    }
    case "komal": {
      const f = force || { pair: pickWeighted(rng, KOMAL_PAIRS, (p) => (p.id === sitting.last ? 0.3 : 1)).id, which: rng() < 0.5 ? "shuddha" : "other" };
      const p = KOMAL_PAIRS.find((x) => x.id === f.pair);
      return { ...genEarKomal(rng, { ...ctx, force: f }), force: f, key: p.id, again, keys: [p.shuddha, p.other], swara: p[f.which] };
    }
    case "interval": { const d = genEarInterval(rng, { ...ctx, force }); return { ...d, force: { n: +d.topics[0].split(":")[1] }, again }; }
    case "chord": { const d = genEarMajMin(rng, { ...ctx, force }); return { ...d, force: { q: d.answer ? "minor" : "major" }, again }; }
    case "raag": { const d = genEarRaag(rng, { ...ctx, force }); return { ...d, force: { raag: d.topics[0].split(":")[1] }, again }; }
    case "taal": { const d = genEarTaal(rng, { ...ctx, force }); return { ...d, force: { taal: d.topics[0].split(":")[1] }, again }; }
    case "sing": {
      const s = force?.sing ?? pickSwara(rng, pool, { topics: {} }, sitting.last);
      return { type: "sing", swara: s, key: s, force: { sing: s }, again, name: SWARA_LONG[s], play: { seq: [[saMidi(sa), 1.5], [saMidi(sa) + s, 2.5]], bpm: 72 }, topics: [] };
    }
    default: {
      const s = force ? SWARA_NAMES.indexOf(force.swara) : pickSwara(rng, pool, stats, sitting.last);
      const f = { swara: SWARA_NAMES[s] };
      const d = genEarSwara(rng, { ...ctx, force: f });
      return { ...d, force: f, key: s, again, keys: pool.filter((x) => x !== 0), swara: s, intro: !entryOf(stats, d.topics[0]) };
    }
  }
}

/** The sitting after an answer: a mistake comes back after two others, phrases grow and shrink with how it goes. */
export function afterAnswer(sitting, q, correct) {
  const asked = sitting.asked + 1;
  const same = (b) => JSON.stringify(b.force) === JSON.stringify(forceOf(q));
  const back = sitting.back.filter((b) => !same(b));
  if (!correct && forceOf(q)) back.push({ force: q.force, at: asked + BACK_AFTER });
  const row = correct ? sitting.row + 1 : 0;
  let len = sitting.len;
  if (q.type === "ear-phrase") {
    if (!correct) len = Math.max(3, len - 1);
    else if (row >= 3 && !q.again) return { asked, right: sitting.right + 1, back, last: q.key ?? null, len: Math.min(LONGEST, len + 1), row: 0 };
  }
  return { asked, right: sitting.right + (correct ? 1 : 0), back, last: q.key ?? null, len, row };
}

/** How well a swara is known by ear, 0 to 1, or null before the first answer. */
export function known(stats, i) {
  const t = stats.topics?.[`ear-sw:${SWARA_NAMES[i]}`];
  const all = t ? t.right + t.wrong : 0;
  return all ? t.right / Math.max(4, all) : null;
}
