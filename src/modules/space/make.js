// 🔭 Space: a picture from the Hubble or Webb telescope, and the way its light came. Pure (tested in Node).
//
// The line under the picture is the light's whole way, drawn to scale: it set out at one end and arrives at the
// other today. Somewhere on that way it was when the Taj Mahal was begun, or when the dinosaurs died out. The events
// and their dates are in events.js, each with its source; everything else on the line is computed.
import { pick } from "../../lib/rng.js";
import { fresh } from "../../lib/deck.js";
import { EVENTS } from "./events.js";

/** A space card's data. only (?variant=): "near" (inside the Milky Way), "far" (beyond it), or one picture's id. */
export function makeSpace(rng, ctx = {}, pack, only) {
  let items = pack?.items || [];
  if (only) {
    const one = items.find((x) => x.id === only);
    if (one) return { item: one };
    items = items.filter((x) => (only === "near" ? x.ly < EDGE : x.ly >= EDGE));
  }
  return items.length ? { item: pick(rng, fresh(items, "space", ctx)), deck: "space" } : null;
}
const EDGE = 100000; // light years: what is nearer than this belongs to our own galaxy

/** 5000 → "5,000", 31000000 → "31 million", 13400000000 → "13.4 billion". Never more digits than are known. */
export function big(n) {
  const r = n >= 1e4 ? Number(n.toPrecision(3)) : Math.round(n);
  const two = (x) => String(Number(x.toPrecision(3)));
  if (r >= 1e9) return `${two(r / 1e9)} billion`;
  if (r >= 1e6) return `${two(r / 1e6)} million`;
  return r.toLocaleString("en-US");
}

/** The year `ago` years back, as people say it. */
export function yearOf(ago, now) {
  const y = now - ago;
  if (ago >= 12000) return `${big(ago)} years ago`;
  return y > 0 ? (y < 1000 ? `${y} CE` : String(y)) : `${1 - y} BCE`;
}

/** When the light set out, as roughly as the distance is known: "Around 6000 BCE", "30 million years ago", "2001". */
export function startOf(ly, now) {
  if (ly >= 12000) return `${big(ly)} years ago`;
  const y = Math.round(now - ly);
  if (ly < 100) return String(y);
  const step = ly < 1000 ? 10 : ly < 3000 ? 50 : 100;
  return y > 0 ? `Around ${Math.round(y / step) * step || 1}${y < 1000 ? " CE" : ""}` : `Around ${Math.round((1 - y) / step) * step || 1} BCE`;
}

/**
 * The events the light passed on its way, at most `max` and never two on top of each other.
 * at: 0 where it set out … 1 here, today. left: light years still to go then.
 */
export function journey(ly, now = new Date().getFullYear(), max = 5) {
  const all = EVENTS.map((e) => ({ ...e, ago: e.ago ?? now - e.year })).filter((e) => e.ago < ly * 0.985 && e.ago > ly * 0.02)
    .map((e) => ({ ...e, left: e.ago, at: 1 - e.ago / ly, when: e.said || yearOf(e.ago, now) }));
  // the best known first (those on the last stretch later: there is little room there); each keeps a finger's width of
  // the line for itself
  const worth = (e) => e.weight * (e.at > 0.95 ? 0.6 : 1);
  const out = [];
  for (const e of [...all].sort((a, b) => worth(b) - worth(a) || a.at - b.at)) {
    if (out.length < max && out.every((o) => Math.abs(o.at - e.at) >= 0.13)) out.push(e);
  }
  return out.sort((a, b) => a.at - b.at);
}

/** What was going on when the light set out: the last event before it, or null when nothing is near enough. */
export function whenItSetOut(ly, now = new Date().getFullYear()) {
  const near = EVENTS.map((e) => ({ ...e, ago: e.ago ?? now - e.year })).filter((e) => Math.abs(Math.log(e.ago / ly)) < 0.12)
    .sort((a, b) => Math.abs(Math.log(a.ago / ly)) - Math.abs(Math.log(b.ago / ly)) || b.weight - a.weight);
  return near[0] || null;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The month in which this part of the sky is highest at nine in the evening. ra: right ascension in degrees. */
export function eveningMonth(ra) {
  // at the March equinox the sky at 9 pm shows right ascension 9 h at its highest, and moves on 2 h a month
  const days = ((((ra / 15 - 9) / 24) * 365.25) % 365.25 + 365.25) % 365.25;
  return MONTHS[new Date(Date.UTC(2025, 2, 21 + Math.round(days))).getUTCMonth()];
}
