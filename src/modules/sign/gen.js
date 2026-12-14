// 🤟 Sign cards (ASL): new signs, "what does this sign mean?", letters and fingerspelling.
// Pure. The data and videos come from Sign Practice (scripts/import-signs.mjs); every video is an
// ASL Signbank entry. Like Sign Practice, nothing here describes how a sign is made: the video is the
// reference, and the text only gives the meaning (English, Hindi) and the lesson it belongs to.
//
// Progress follows Sign Practice's lesson order: you meet a sign on a "new sign" card, and only signs
// you've met are quizzed. Letters work the same way; fingerspelling starts once 8 letters are met and
// only uses words made of met letters.
import { pick, pickWeighted, sample, shuffle } from "../../lib/rng.js";
import { entryOf } from "../../lib/memory.js";

export const entryUrl = (glossId) => `https://aslsignbank.com/dictionary/gloss/${glossId}.html`;
export const videoPath = (glossId) => `media/asl/${glossId}.mp4`;

const topicOf = (s) => `sign:${s.id}`;
const letterTopic = (L) => `letter:${L}`;

/** Met: seen on a teach card or answered before, or a check on it is waiting in the queue. */
export function met(stats, topic) {
  return !!entryOf(stats, topic) || !!stats?.missed?.some((m) => m.card.data?.topics?.includes(topic));
}

export const REVIEW_PREFIXES = ["sign:", "letter:"];
/** A review quiz for a due topic ("sign:hello", "letter:A"), or null. */
export function reviewSign(rng, asl, topic) {
  const [kind, id] = topic.split(":");
  if (kind === "sign") { const s = asl.signs.find((x) => x.id === id); return s ? watchCard(rng, asl, s) : null; }
  if (kind === "letter") { const l = asl.letters.find((x) => x.letter === id); return l ? letterCard(rng, asl, l) : null; }
  return null;
}

/** Weight for quizzing a met topic: missed ones more, well-known ones less. */
function need(stats, topic) {
  const t = stats?.topics?.[topic];
  if (!t) return 1.4; // met on a teach card, not yet answered
  const total = t.right + t.wrong;
  return Math.max(0.15, 1 + t.wrong * 0.7 - t.right * 0.2) * (total ? 1 : 1.4);
}

const withAnswer = (rng, correct, wrong) => {
  const options = shuffle(rng, [correct, ...wrong.slice(0, 3)]);
  return { options, answer: options.indexOf(correct) };
};

function watchCard(rng, asl, s) {
  const sameLesson = asl.signs.filter((x) => x.lesson === s.lesson && x.en !== s.en);
  const pool = sameLesson.length >= 3 ? sameLesson : asl.signs.filter((x) => x.en !== s.en);
  const wrong = sample(rng, [...new Map(pool.map((x) => [x.en, x])).values()], 3).map((x) => x.en);
  const lesson = asl.lessons[s.lesson]?.title;
  return {
    type: "sign-watch", qkey: `sg:${s.id}`, topics: [topicOf(s)], label: "ASL",
    prompt: "What does this sign mean?",
    video: s.sb, gloss: s.idGloss,
    ...withAnswer(rng, s.en, wrong),
    explain: `${s.gloss}: ${s.en} (Hindi: ${s.hi}).${lesson ? ` From the lesson "${lesson}".` : ""}`,
  };
}

function teachSign(rng, asl, s) {
  const lesson = asl.lessons[s.lesson]?.title;
  return {
    type: "teach-sign", teach: true, label: "ASL",
    title: `New sign: ${s.en}`,
    video: s.sb, gloss: s.idGloss,
    body: [
      `${s.gloss} means "${s.en}". In Hindi: ${s.hi}.`,
      ...(lesson ? [`From the lesson "${lesson}".`] : []),
      "Watch it a few times (try 0.5×), then copy it with your own hands.",
    ],
    followUp: watchCard(rng, asl, s),
  };
}

function letterCard(rng, asl, l) {
  const wrong = sample(rng, asl.letters.filter((x) => x.letter !== l.letter), 3).map((x) => x.letter);
  return {
    type: "sign-letter", qkey: `sl:${l.letter}`, topics: [letterTopic(l.letter)], label: "ASL letters",
    prompt: "Which letter is this?",
    video: l.sb, gloss: l.idGloss,
    ...withAnswer(rng, l.letter, wrong),
    explain: `That's ${l.letter} in the ASL manual alphabet (Signbank: ${l.idGloss}).`,
  };
}

function teachLetter(rng, asl, l) {
  return {
    type: "teach-letter", teach: true, label: "ASL letters",
    title: `Fingerspelling: ${l.letter}`,
    video: l.sb, gloss: l.idGloss,
    body: [`The letter ${l.letter} in the ASL manual alphabet.`, "Fingerspelling spells out names and words that have no sign of their own."],
    followUp: letterCard(rng, asl, l),
  };
}

function spellCard(rng, asl, word, metLetters) {
  const byLetter = new Map(asl.letters.map((l) => [l.letter, l]));
  const ok = (w) => [...w].every((c) => metLetters.has(c));
  const same = asl.words.filter((w) => w !== word && ok(w) && Math.abs(w.length - word.length) <= 1);
  if (same.length < 3) return null;
  return {
    type: "sign-spell", qkey: `sp:${word}`, topics: ["spelling"], label: "ASL fingerspelling",
    prompt: "Which word is being fingerspelled?",
    videos: [...word].map((c) => byLetter.get(c).sb), glosses: [...word].map((c) => byLetter.get(c).idGloss),
    ...withAnswer(rng, word, sample(rng, same, 3)),
    explain: `${[...word].join("-")} spells ${word}.`,
  };
}

/**
 * One sign card's data. ctx = { stats, recent }. `only` (for checks): a card type.
 * Order of preference: a quick quiz on what you've met, a new sign when there's room to learn,
 * letters and spelling now and then.
 */
export function makeSign(rng, ctx, asl, only) {
  const stats = ctx.stats;
  const signs = asl.signs.filter((s) => s.lesson != null).sort((a, b) => a.lesson - b.lesson);
  const metSigns = signs.filter((s) => met(stats, topicOf(s)));
  const fresh = signs.filter((s) => !met(stats, topicOf(s)));
  const metLetters = new Set(asl.letters.filter((l) => met(stats, letterTopic(l.letter))).map((l) => l.letter));
  const freshLetters = asl.letters.filter((l) => !metLetters.has(l.letter));
  const recent = ctx.recent || new Set();

  const make = {
    "teach-sign": () => { const s = fresh.find((x) => !recent.has(`sg:${x.id}`)); return s && teachSign(rng, asl, s); },
    "sign-watch": () => {
      const pool = metSigns.filter((s) => !recent.has(`sg:${s.id}`));
      return pool.length >= 2 && watchCard(rng, asl, pickWeighted(rng, pool, (s) => need(stats, topicOf(s))));
    },
    "teach-letter": () => { const l = freshLetters.find((x) => !recent.has(`sl:${x.letter}`)); return l && teachLetter(rng, asl, l); },
    "sign-letter": () => {
      const pool = asl.letters.filter((l) => metLetters.has(l.letter));
      return pool.length >= 4 && letterCard(rng, asl, pickWeighted(rng, pool, (l) => need(stats, letterTopic(l.letter))));
    },
    "sign-spell": () => {
      if (metLetters.size < 8) return null;
      const words = asl.words.filter((w) => w.length <= 6 && [...w].every((c) => metLetters.has(c)));
      return words.length >= 4 && spellCard(rng, asl, pick(rng, words), metLetters);
    },
  };
  if (only) return make[only]?.() || null;

  // more new signs while few are known; more quizzes as the known set grows
  const knownShare = metSigns.length / Math.max(1, signs.length);
  const weights = [
    ["teach-sign", fresh.length ? (metSigns.length < 6 ? 3 : 1.2) : 0],
    ["sign-watch", metSigns.length >= 2 ? 1.5 + knownShare * 2 : 0],
    ["teach-letter", freshLetters.length ? (metLetters.size < 6 ? 0.9 : 0.4) : 0],
    ["sign-letter", metLetters.size >= 4 ? 0.7 : 0],
    ["sign-spell", metLetters.size >= 8 ? 0.6 : 0],
  ].filter(([, w]) => w > 0);
  for (let tries = 0; tries < 6 && weights.length; tries++) {
    const [type] = pickWeighted(rng, weights, (x) => x[1]);
    const data = make[type]();
    if (data) return data;
    weights.splice(weights.findIndex((x) => x[0] === type), 1);
  }
  return null;
}
