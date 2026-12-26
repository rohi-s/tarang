// Makes the next card: the pure engine (lib/feed.js) picks a kind, the module makes its data.
import { MODULES, belongs } from "../modules/index.js";
import { pickKind, breakDue } from "../lib/feed.js";
import { dueMissed } from "../lib/mastery.js";
import { makeRng } from "../lib/rng.js";
import { dueReviews } from "../lib/memory.js";
import { youDue, makeYou } from "../modules/you/summary.js";
import { packs } from "../packs.js";

/**
 * One kind only? From the address (?only=puzzle&variant=…, ?learn=scale: checks and pictures) or your choice in the
 * app (settings.only, components/Choose.jsx). { kind, variant, url }, or null for the mix.
 */
export function onlyOf(settings) {
  const q = new URLSearchParams(typeof location !== "undefined" ? location.search : "");
  const kind = q.get("only");
  const variant = q.get("learn") || q.get("variant");
  if (kind || variant) return { kind, variant, url: true };
  const own = settings.only;
  return own && MODULES.some((m) => m.id === own.kind) ? { kind: own.kind, variant: own.variant || null } : null;
}

let counter = 0;
const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** What a module makes, or null when it stumbles: one bad item must not leave the whole feed empty. */
function made(make) {
  try {
    return make();
  } catch (e) {
    console.error("a card could not be made:", e);
    return null;
  }
}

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
  const only = onlyOf(settings);
  // 🌱 what you've learned: at most once a day, a few cards into a session, when there's something to say
  if (only?.kind === "you" || (!only && youDue(state, sofar, now))) {
    return { id: uid(), kind: "you", data: makeYou(state, now, packs.asl) };
  }
  const history = sofar.map((c) => c.kind).filter((k) => k !== "break" && k !== "you");
  const recent = new Set(sofar.slice(-40).flatMap((c) => [c.data?.row?.[0], c.data?.item?.id, c.data?.track?.id, c.data?.painting?.id, c.data?.qkey, c.data?.followUp?.qkey]).filter(Boolean));
  const ctx = { sa: settings.sa, stats, met: state.met, muted: settings.muted, chessRating: chess?.rating, recent, jokes: state.jokes, games: state.game, pins: state.pins, naughty: settings.jokes === "naughty", tuning: settings.tuning };

  if (only?.variant) ctx.variant = only.variant;
  let kinds = MODULES.filter((m) => m.ready() && (!only?.kind || m.id === only.kind)).map((m) => ({ id: m.id, sound: m.sound }));
  for (let tries = 0; tries < 6 && kinds.length; tries++) {
    const kind = pickKind(rng, { kinds, mood: settings.mood, likes: kindLikes, seen: kindSeen, muted: settings.muted, history });
    if (!kind) break;
    // a question you missed comes back (on a Learn turn, or a turn of its own kind), unless it's
    // already in the feed just now
    // (one kind only: just what belongs to it; and never when the address asks for one card type)
    const due = !(only?.url && only.variant) && dueMissed(stats, (c) => !only?.kind || belongs(only, c));
    if (due && (kind === "learn" || kind === due.card.kind)) {
      // (with one kind only there are fewer different questions, so it may come back sooner)
      if (!sofar.slice(only ? -4 : -12).some((c) => c.data?.qkey === due.card.data.qkey)) {
        // a missed question comes back "again"; a teach card's follow-up is a "quick check"
        return { ...due.card, id: uid(), again: !due.card.check, check: !!due.card.check };
      }
    }
    // a topic due for a review (spaced over days) comes back as a quiz on exactly that topic
    const mod = MODULES.find((m) => m.id === kind);
    if (mod.review && !ctx.variant && rng() < 0.7) {
      const recentTopics = new Set(sofar.slice(-15).flatMap((c) => c.data?.topics || c.data?.followUp?.topics || []));
      const topic = dueReviews(stats, now, mod.reviewPrefixes).find((t) => !recentTopics.has(t));
      const data = topic && made(() => mod.review(rng, ctx, topic));
      if (data) return { id: uid(), kind, data, review: true };
    }
    const data = made(() => mod.make(rng, ctx));
    if (data) return { id: uid(), kind, data };
    kinds = kinds.filter((k) => k.id !== kind);
  }
  // nothing wanted is ready yet (e.g. ?only=puzzle before the pack arrives): a stand-in learn card
  const learn = (variant) => made(() => MODULES[0].make(rng, { ...ctx, variant }));
  return { id: uid(), kind: "learn", data: learn(only?.kind === "learn" || !only?.kind ? ctx.variant : null) || learn(null), standIn: !!only };
}
