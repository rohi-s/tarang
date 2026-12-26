// The shelf at the left edge: pinned cards first (what you are in the middle of), then the saved ones. Pure.
export const SAVED_ON_SHELF = 30;

/** [{ card, pinned }], each card once. */
export function shelfOf({ pins = [], saves = [] }) {
  const has = new Set(pins.map((p) => p.card.id));
  return [...pins.map((p) => ({ card: p.card, pinned: true })), ...saves.filter((s) => !has.has(s.card.id)).slice(0, SAVED_ON_SHELF).map((s) => ({ card: s.card, pinned: false }))];
}

export const TRAVEL = 50; // px of finger for one card on
const MAGNET = 0.2; // how much a card near the middle is pulled into it: at 0 it slips, at 1 it jumps

/** Where the list stands after the finger moved dy px from `from`: in cards, not beyond the ends (a little give there). */
export function drag(from, dy, n) {
  const at = from - dy / TRAVEL, end = n - 1;
  const give = (x) => 0.45 * (1 - 1 / (1 + x));
  return at < 0 ? -give(-at) : at > end ? end + give(at - end) : at;
}
export const nearest = (at, n) => Math.max(0, Math.min(n - 1, Math.round(at)));
/** What is drawn: the list leans towards the card nearest the middle. */
export const settle = (at, n) => at + (nearest(at, n) - at) * MAGNET;
/** How far card i is from the edge and from the middle, in px, and how large: a shallow bow, most open in the middle. */
export function bow(i, at) {
  const d = i - at, a = Math.abs(d);
  const near = Math.max(0, 1 - a);
  return { x: 16 - 3.2 * d * d, y: d * 60 + Math.sign(d) * 12 * Math.min(1, a), size: 44 + 20 * near, fade: Math.max(0, Math.min(1, 4.2 - a)), near };
}
