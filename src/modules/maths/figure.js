// What the shortcuts are explained with: pieces of cloth laid out on a table of 160 × 104 units, numbers beside them, a
// thread with stitches for jumps, and a measuring tape. Plain data from one step to the next (Figure.jsx draws it); a
// piece keeps its id, so it is seen to move. Pure.
//
// The narrow strips are drawn wider than they are, or their numbers would not fit; what counts stands on them.
export const W = 160, H = 104;

/** A piece of cloth. tone: blue, brick, white, or gone (only its outline is left). */
export const cloth = (id, x, y, w, h, tone, t = "", size = 9) => ({ id, x, y, w, h, tone, t: String(t), size });
/** A number or a word, centred on x, y. tone: ink, soft or hot. */
export const mark = (id, x, y, t, size = 8, tone = "ink") => ({ id, x, y, t: String(t), size, tone, text: true });
/** A thread with stops on it and jumps between them: stops [[x, text]], hops [[from stop, to stop, text]]. */
export const thread = (y, stops, hops) => ({ y, stops: stops.map(([x, t]) => ({ x, t: String(t) })), hops: hops.map(([a, b, t]) => ({ a, b, t: String(t) })) });
/** A piece of measuring tape, true to scale. pins: [[at, text, "up" | "down", tone]], spans: [[from, to, text]] above it. */
export const tape = (y, from, to, { each = 10, minor = 1, pins = [], spans = [] } = {}) => ({
  y, from, to, each, minor, pins: pins.map(([at, t, side = "down", tone = "ink"]) => ({ at, t: String(t), side, tone })), spans: spans.map(([a, b, t]) => ({ a, b, t: String(t) })),
});
export const TAPE = { x0: 8, x1: 152 };
export const onTape = (tp, v) => TAPE.x0 + ((v - tp.from) / (tp.to - tp.from)) * (TAPE.x1 - TAPE.x0);

export const fig = (items, more = {}) => ({ items, ...more });

/** About how wide a text is, in the same units (measured from the typeface, a little on the safe side). */
export function wide(t, size) {
  let w = 0;
  for (const c of String(t).replace(/_(\d+)\/(\d+)/g, (_, a, b) => "·".repeat(a.length + b.length + 1))) w += /[0-9]/.test(c) ? 0.63 : /[,.:;' il()|]/.test(c) ? 0.31 : /[·]/.test(c) ? 0.42 : /[mwMW%₹]/.test(c) ? 0.9 : 0.6;
  return w * size;
}

/** The part of the table that a shortcut's pictures use, all steps together: nothing shifts when the next one comes. */
export function frame(figs) {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  const take = (x0, y0, x1, y1) => { l = Math.min(l, x0); t = Math.min(t, y0); r = Math.max(r, x1); b = Math.max(b, y1); };
  for (const f of figs) {
    for (const i of f.items) {
      if (!i.text) take(i.x, i.y, i.x + i.w, i.y + i.h);
      else if (i.t) take(i.x - wide(i.t, i.size) / 2, i.y - i.size * 0.6, i.x + wide(i.t, i.size) / 2, i.y + i.size * 0.6);
    }
    if (f.tape) take(0, f.tape.y - (f.tape.spans.length ? 20 : f.tape.pins.some((p) => p.side === "up") ? 17 : 1), W, f.tape.y + (f.tape.pins.some((p) => p.side !== "up") ? 35 : 18));
    if (f.thread) take(0, f.thread.y - 38, W, f.thread.y + 18);
  }
  // not closer than this, or a small picture would shout
  const w = Math.max(104, r - l + 4), x = (l + r - w) / 2;
  return { x, y: t - 2, w, h: b - t + 4 };
}

/**
 * n² as cloth: n = m + k. A square with two strips k wide; one strip moves to the other side, and m × (m + 2k) is left
 * with a small k × k corner.
 */
export function squareFig(n, k, moved, { inside = "", corner = "" } = {}) {
  const m = n - k, M = 58, s = 15, x = moved ? 24 : 34, y = 17;
  return fig([
    cloth("main", x, y, M, M, "blue", inside, 10),
    cloth("side", x + M, y, s, M, "blue"),
    moved ? cloth("foot", x + M + s, y, s, M, "brick") : cloth("foot", x, y + M, M, s, "brick"),
    cloth("corner", x + M, y + M, s, s, "white", corner, 7),
    mark("left", x - 10, y + (moved ? M / 2 : (M + s) / 2), moved ? m : n, 9),
    mark("top", x + (moved ? M + 2 * s : M + s) / 2, y - 8, moved ? m + 2 * k : n, 9),
  ]);
}
