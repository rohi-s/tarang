// Memory: what you can actually recall, not just what was on your screen. Pure functions over
// stats.memory = { [topic]: entry }, tested in Node.
//
// entry = { level, met, last, due, days: ["2026-12-14", …], lapses, learnedAt?, slipped?, prev? }
//   level 0: met (a teach card showed it), not recalled yet
//   level 1: remembered once (sure)
//   level 2+: learned ✓ (remembered on two different days); every next day-apart recall spaces the
//             next check further: 3, 7, 16, 35, 90 days
// - A level goes up at most once a day: remembering twice in one sitting proves less than once
//   tomorrow.
// - A right answer you weren't sure of ("Was a guess", or a slow answer) doesn't raise the level; it
//   comes back in the same sitting and the next day.
// - A wrong answer drops two levels; if it had been learned, it's marked "slipped" (needs review).
// - The last answer can be re-rated ("Knew it" / "Was a guess") because `prev` keeps the entry before it.

export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35, 90]; // next check after reaching this level
export const MAX_LEVEL = INTERVAL_DAYS.length - 1;
export const SURE_MS = 8000; // a right answer faster than this counts as sure unless you say otherwise
const DAY = 86400000;
const MISS_AGAIN = 20 * 3600000; // a missed or unsure item is due again the next day

/** Local calendar day, e.g. "2026-12-14". */
export function dayOf(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const isLearned = (e) => !!e && e.level >= 2;

/** The entry for a topic, also for progress made before memory existed (answered right → met). */
export function entryOf(stats, topic) {
  const e = stats?.memory?.[topic];
  if (e) return e;
  const t = stats?.topics?.[topic];
  return t ? { level: 0, met: t.last || 0, last: t.last || 0, due: 0, days: [], lapses: 0 } : null;
}

/** A teach card showed these topics: met, not learned. Already-known topics are left as they are. */
export function meet(stats, topics, now = Date.now()) {
  const memory = { ...(stats.memory || {}) };
  for (const t of topics || []) {
    if (!memory[t]) memory[t] = { level: 0, met: now, last: now, due: now + MISS_AGAIN, days: [], lapses: 0 };
  }
  return { ...stats, memory };
}

/** One recall attempt on a topic. sure: answered confidently (or fast). */
export function recallEntry(e, { correct, sure }, now = Date.now()) {
  const base = e || { level: 0, met: now, last: 0, due: 0, days: [], lapses: 0 };
  const today = dayOf(now);
  const { prev, ...plain } = base;
  void prev;
  const next = { ...plain, last: now, prev: plain };
  if (!correct) {
    next.level = Math.max(0, base.level - 2);
    next.lapses = (base.lapses || 0) + 1;
    next.due = now + MISS_AGAIN;
    if (isLearned(base)) next.slipped = true;
    return next;
  }
  if (!sure) {
    next.level = base.level; // a guess proves nothing new
    next.due = now + MISS_AGAIN;
    return next;
  }
  const already = base.days?.includes(today);
  next.days = already ? base.days : [...(base.days || []), today].slice(-12);
  next.level = already ? Math.max(1, base.level) : Math.min(MAX_LEVEL, base.level + 1);
  next.due = now + INTERVAL_DAYS[Math.max(1, next.level)] * DAY;
  if (isLearned(next) && !isLearned(base)) { next.learnedAt = next.learnedAt || now; next.slipped = false; }
  if (isLearned(next)) next.slipped = false;
  return next;
}

/** Record a recall for the card's topics. */
export function recall(stats, topics, opts, now = Date.now()) {
  const memory = { ...(stats.memory || {}) };
  for (const t of topics || []) memory[t] = recallEntry(entryOf(stats, t), opts, now);
  return { ...stats, memory };
}

/** Change how sure the last answer was (it was right): redo it from the entry before it. */
export function rerate(stats, topics, sure, now = Date.now()) {
  const memory = { ...(stats.memory || {}) };
  for (const t of topics || []) {
    const e = memory[t];
    if (e?.prev) memory[t] = recallEntry(e.prev, { correct: true, sure }, e.last || now);
  }
  return { ...stats, memory };
}

/** Where a topic stands, for the card and the summary. */
export function status(e, now = Date.now()) {
  if (!e) return "new";
  if (e.slipped) return "slipped";
  if (e.level >= 1 && e.due && e.due <= now && now - e.due > DAY) return isLearned(e) ? "fading" : "review";
  if (isLearned(e)) return "learned";
  return e.level === 1 ? "once" : "met";
}

/** Topics due for a review now (most overdue first), optionally only some families ("sign:", "key:"). */
export function dueReviews(stats, now = Date.now(), prefixes = null) {
  const out = [];
  for (const [t, e] of Object.entries(stats.memory || {})) {
    if (!e.due || e.due > now) continue;
    if (prefixes && !prefixes.some((p) => t.startsWith(p))) continue;
    out.push([t, now - e.due]);
  }
  return out.sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

const days = (ms) => Math.round(ms / DAY);

/** A short personal line after an answer: what this answer did to your memory of it. */
export function recallNote(before, after, { correct, sure }) {
  if (!after) return "";
  if (!correct) return isLearned(before) ? "This one slipped. It's back on your review list." : "It'll come back in a few cards, and tomorrow.";
  if (!sure) return "Right, but a guess doesn't count yet. It comes back in a few cards and tomorrow.";
  if (isLearned(after) && !isLearned(before)) return `✓ Learned: you remembered this on two different days. Next check in ${days(after.due - after.last)} days.`;
  if (before && before.days?.includes(dayOf(after.last)) && after.level === before.level) return "Right again. The check that counts next is tomorrow.";
  if (isLearned(after)) return `✓ Still there. Next check in ${days(after.due - after.last)} days.`;
  return "Remembered! It comes back tomorrow, to make it stick.";
}

/**
 * Before you rate a right answer yourself, how the app counted it (from the time taken), so neither
 * "Knew it" nor "Was a guess" looks already tapped.
 */
export function autoRateNote(ms, sure) {
  const s = Math.max(1, Math.round(ms / 1000));
  return sure
    ? `Quick answer (${s} s), so it counts as known. Only a guess? Tap "Was a guess".`
    : `You took ${s} s, so it counts as a guess for now. Knew it anyway? Tap "Knew it".`;
}

/** The learner's week, for the 🌱 card: counts by family and the trickiest topics. */
export function weekSummary(stats, now = Date.now(), groupOf = (t) => t.split(":")[0]) {
  const since = now - 7 * DAY;
  const out = { met: 0, learned: 0, once: 0, review: 0, slipped: 0, total: 0, groups: {}, tricky: [], learnedTopics: [] };
  for (const [t, e] of Object.entries(stats.memory || {})) {
    const st = status(e, now);
    const g = groupOf(t);
    const grp = (out.groups[g] ||= { met: 0, learned: 0, once: 0 });
    out.total++;
    if (e.met >= since) { out.met++; grp.met++; }
    if (e.learnedAt >= since && isLearned(e)) { out.learned++; grp.learned++; out.learnedTopics.push(t); }
    if (st === "once" && e.last >= since) { out.once++; grp.once++; }
    if (st === "review" || st === "fading") out.review++;
    if (st === "slipped") out.slipped++;
    if (e.lapses >= 2 && e.last >= since) out.tricky.push([t, e.lapses]);
  }
  out.tricky = out.tricky.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
  return out;
}
