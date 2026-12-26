// The activity log: how long each card (or page) was really on screen, and what was done there.
// Pure (no browser APIs), so the rules are tested in Node; src/activity/tracker.js drives it.
//
// It stays on the phone (IndexedDB), is never sent anywhere, and can be exported from Settings or
// pulled over USB (scripts/pull-activity.mjs) to study what holds attention and tune the feed.
//
// One record per card view:
//   { key, t (start), end, card: describeCard(card), ms (on screen, app in front),
//     idleMs (part of ms with no touch and no sound for over IDLE_AFTER), acts: {…}, skipped }
// acts: counters (like, save, info, touches, link, hear, slow, again, soundOn, keep, seek, play, pause),
// listenMs (music actually playing, even with the screen off), answers: [{ ok, ms }], puzzle: outcome.

export const IDLE_AFTER = 60000; // no touch and no sound this long: still on screen, but idle
export const SKIP_MS = 2000; // swiped on within 2 s
export const MAX_GAP = 5000; // a longer gap between ticks means the phone slept: not counted

const short = (s, n = 80) => (typeof s === "string" ? s.slice(0, n) : undefined);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false));

/** What a card was, compactly: enough to tell later which kinds and topics held attention. */
export function describeCard(card) {
  const d = card?.data || {};
  const base = { kind: card?.kind, again: !!card?.again, check: !!card?.check, standIn: !!card?.standIn, review: !!card?.review };
  switch (card?.kind) {
    case "learn":
    case "sign":
    case "ear":
    case "violin":
      return clean({ ...base, type: d.type, teach: !!d.teach, label: d.label, topics: d.topics || d.followUp?.topics,
        what: short(d.title || d.prompt), gloss: d.gloss });
    case "joke":
      return clean({ ...base, id: d.item?.id, type: d.item?.kind, lang: d.item?.lang, naughty: d.item?.naughty });
    case "poem":
      return clean({ ...base, id: d.item?.id, lang: d.item?.lang, poet: d.item?.poet });
    case "clip":
      return clean({ ...base, id: d.item?.id, type: d.item?.from, cat: d.item?.region || d.item?.cat, title: short(d.item?.title) });
    case "puzzle":
      return clean({ ...base, id: d.row?.[0], rating: d.row?.[3], themes: d.row?.[4] });
    case "listen":
      return clean({ ...base, track: d.track?.id, title: short(d.track?.title), region: d.track?.region, painting: d.painting?.id });
    case "spark":
      return clean({ ...base, type: d.item?.type, id: short(d.item?.id, 100), cat: d.item?.cat || d.item?.section || d.item?.group, topics: d.topics });
    case "space": case "look": case "place": case "song": case "tale": case "game": case "illusion":
      return clean({ ...base, id: d.item?.id, type: d.type || d.item?.type, cat: d.item?.region || d.item?.map || d.item?.from || d.raag, title: short(d.item?.title || d.item?.name) });
    case "maths":
      return clean({ ...base, type: d.type, id: d.item?.id, topics: d.topics, what: short(d.q || d.text || d.title) });
    case "play":
      return clean({ ...base, type: d.instrument });
    case "make":
      return clean({ ...base, type: d.variant, taal: d.taal, raag: d.raag });
    case "page":
      return clean({ kind: "page", page: d.page });
    default:
      return clean({ ...base, minutes: d.minutes });
  }
}

export function startView(card, now, key, extra = {}) {
  return { key, t: now, card: describeCard(card), ms: 0, idleMs: 0, last: now, acts: {}, ...extra };
}

/** Count the time since the last tick, if the app was in front. */
export function tickView(view, now, { visible = true, lastInput = now, sound = false } = {}) {
  const dt = now - view.last;
  const next = { ...view, last: now };
  if (!visible || dt <= 0 || dt > MAX_GAP) return next;
  next.ms = view.ms + dt;
  if (!sound && now - lastInput > IDLE_AFTER) next.idleMs = view.idleMs + dt;
  return next;
}

/** Note something done on this card. */
export function addAct(view, type, value, now) {
  const acts = { ...view.acts };
  if (type === "answer") acts.answers = [...(acts.answers || []), { ok: !!value, ms: now - view.t }];
  else if (type === "listenMs") acts.listenMs = Math.round((acts.listenMs || 0) + value);
  else if (type === "puzzle") acts.puzzle = value;
  else acts[type] = (acts[type] || 0) + 1;
  return { ...view, acts };
}

/** The record to store (it can be stored again later, under the same key, as the view goes on). */
export function viewRecord(view, now) {
  const { last, ...rest } = view;
  void last;
  return { ...rest, end: now, ms: Math.round(view.ms), idleMs: Math.round(view.idleMs), skipped: view.ms < SKIP_MS && !Object.keys(view.acts).length };
}

const bump = (o, k, f) => { o[k] = f(o[k] || { views: 0, ms: 0, skips: 0, answers: 0, right: 0, likes: 0, saves: 0, listenMs: 0 }); };

/** Totals by kind, by card type and by topic: what held attention, what got skipped, what was right. */
export function summarize(records) {
  const byKind = {}, byType = {}, byTopic = {};
  const days = new Set();
  let ms = 0;
  for (const r of records) {
    if (!r?.card) continue;
    days.add(new Date(r.t).toISOString().slice(0, 10));
    ms += r.ms || 0;
    const add = (x) => ({
      views: x.views + 1, ms: x.ms + (r.ms || 0), skips: x.skips + (r.skipped ? 1 : 0),
      answers: x.answers + (r.acts?.answers?.length || 0), right: x.right + (r.acts?.answers?.filter((a) => a.ok).length || 0),
      likes: x.likes + (r.acts?.like || 0), saves: x.saves + (r.acts?.save || 0), listenMs: x.listenMs + (r.acts?.listenMs || 0),
    });
    const c = r.card;
    bump(byKind, c.page ? `page:${c.page}` : c.kind, add);
    if (c.type) bump(byType, `${c.kind}:${c.type}`, add);
    for (const t of c.topics || []) bump(byTopic, t, add);
  }
  return { views: records.length, days: days.size, ms, byKind, byType, byTopic };
}
