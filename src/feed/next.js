// Makes the next card: the pure engine (lib/feed.js) picks a kind, the module makes its data.
import { MODULES } from "../modules/index.js";
import { pickKind, breakDue } from "../lib/feed.js";
import { dueMissed } from "../lib/mastery.js";
import { makeRng } from "../lib/rng.js";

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
  const history = sofar.map((c) => c.kind).filter((k) => k !== "break");
  const recent = new Set(sofar.slice(-40).flatMap((c) => [c.data?.row?.[0], c.data?.item?.id, c.data?.track?.id, c.data?.painting?.id]).filter(Boolean));
  const ctx = { sa: settings.sa, stats, muted: settings.muted, chessRating: chess?.rating, recent };

  // ?only=puzzle shows one kind, ?learn=scale one question type (checks and screenshots)
  const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : new URLSearchParams();
  const only = q.get("only");
  if (q.get("learn")) ctx.only = q.get("learn");
  let kinds = MODULES.filter((m) => m.ready() && (!only || m.id === only)).map((m) => ({ id: m.id, sound: m.sound }));
  for (let tries = 0; tries < 6 && kinds.length; tries++) {
    const kind = pickKind(rng, { kinds, mood: settings.mood, likes: kindLikes, seen: kindSeen, muted: settings.muted, history });
    if (!kind) break;
    if (kind === "learn") {
      // a question you missed comes back, unless it's already in the feed just now
      const due = dueMissed(stats);
      if (due && !sofar.slice(-12).some((c) => c.data?.qkey === due.card.data.qkey)) {
        return { ...due.card, id: uid(), again: true };
      }
    }
    const data = MODULES.find((m) => m.id === kind).make(rng, ctx);
    if (data) return { id: uid(), kind, data };
    kinds = kinds.filter((k) => k.id !== kind);
  }
  // nothing wanted is ready yet (e.g. ?only=puzzle before the pack arrives): a stand-in learn card
  return { id: uid(), kind: "learn", data: MODULES[0].make(rng, ctx), standIn: !!only };
}
