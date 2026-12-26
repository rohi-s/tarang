// Makes the next card: the pure engine (lib/feed.js) picks a kind, the module makes its data.
import { MODULES } from "../modules/index.js";
import { pickKind, breakDue } from "../lib/feed.js";
import { dueMissed } from "../lib/mastery.js";
import { makeRng } from "../lib/rng.js";
import { dueReviews } from "../lib/memory.js";
import { youDue, makeYou } from "../modules/you/summary.js";
import { packs } from "../packs.js";

let counter = 0;
const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * @param {object} state app state
 * @param {object[]} sofar cards already in the feed this session
 * @param {{ start: number, breaks: number }} session
 */
export function nextCard(state, sofar, session, now = Date.now()) {
  if (breakDue(now - session.start, session.breaks)) {
    session.breaks += 1;
    return { id: uid(), kind: "break", data: { minutes: Math.round((now - session.start) / 60000) } };
  }
  const rng = makeRng((now ^ (counter * 2654435761)) >>> 0);
  const { settings, kindLikes, kindSeen, stats, chess } = state;
  const q0 = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  // 🌱 what you've learned: at most once a day, a few cards into a session, when there's something to say
  if (q0.get("only") === "you" || (!q0.get("only") && youDue(state, sofar, now))) {
    return { id: uid(), kind: "you", data: makeYou(state, now, packs.asl) };
  }
  const history = sofar.map((c) => c.kind).filter((k) => k !== "break" && k !== "you");
  const recent = new Set(sofar.slice(-40).flatMap((c) => [c.data?.row?.[0], c.data?.item?.id, c.data?.track?.id, c.data?.painting?.id, c.data?.qkey, c.data?.followUp?.qkey]).filter(Boolean));
  const ctx = { sa: settings.sa, stats, met: state.met, muted: settings.muted, chessRating: chess?.rating, recent, jokes: state.jokes, games: state.game, naughty: settings.jokes === "naughty", tuning: settings.tuning };

  // ?only=puzzle shows one kind, ?learn=scale one question type (checks and screenshots)
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  const only = q.get("only");
  if (q.get("learn")) ctx.only = q.get("learn");
  if (q.get("variant")) ctx.variant = q.get("variant"); // e.g. ?only=play&variant=kalimba
  let kinds = MODULES.filter((m) => m.ready() && (!only || m.id === only)).map((m) => ({ id: m.id, sound: m.sound }));
  for (let tries = 0; tries < 6 && kinds.length; tries++) {
    const kind = pickKind(rng, { kinds, mood: settings.mood, likes: kindLikes, seen: kindSeen, muted: settings.muted, history });
    if (!kind) break;
    // a question you missed comes back (on a Learn turn, or a turn of its own kind), unless it's
    // already in the feed just now
    // (not when the URL asks for one card type: ?learn= / ?variant=)
    const due = !ctx.only && !ctx.variant && dueMissed(stats);
    if (due && (kind === "learn" || kind === due.card.kind) && !(only && due.card.kind !== only)) {
      if (!sofar.slice(-12).some((c) => c.data?.qkey === due.card.data.qkey)) {
        // a missed question comes back "again"; a teach card's follow-up is a "quick check"
        return { ...due.card, id: uid(), again: !due.card.check, check: !!due.card.check };
      }
    }
    // a topic due for a review (spaced over days) comes back as a quiz on exactly that topic
    const mod = MODULES.find((m) => m.id === kind);
    if (mod.review && !ctx.only && !ctx.variant && rng() < 0.7) {
      const recentTopics = new Set(sofar.slice(-15).flatMap((c) => c.data?.topics || c.data?.followUp?.topics || []));
      const topic = dueReviews(stats, now, mod.reviewPrefixes).find((t) => !recentTopics.has(t));
      const data = topic && mod.review(rng, ctx, topic);
      if (data) return { id: uid(), kind, data, review: true };
    }
    const data = mod.make(rng, ctx);
    if (data) return { id: uid(), kind, data };
    kinds = kinds.filter((k) => k.id !== kind);
  }
  // nothing wanted is ready yet (e.g. ?only=puzzle before the pack arrives): a stand-in learn card
  return { id: uid(), kind: "learn", data: MODULES[0].make(rng, ctx), standIn: !!only };
}
