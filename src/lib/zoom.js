// Going into a picture and out again (components/Zoom.jsx): where it lies on the screen, as { x, y, w, h } in pixels.
// Pure (tested in Node). `whole` is the picture at home: all of it, as large as fits.

/** The whole picture in the middle of a room of W × H. */
export function home(W, H, ratio) {
  const w = Math.min(W, H * ratio);
  const h = w / ratio;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** Keeps the picture in view: a side longer than the room covers it, a shorter one is centred. */
export function clamp(r, W, H) {
  const at = (pos, size, room) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, pos)));
  return { ...r, x: at(r.x, r.w, W), y: at(r.y, r.h, H) };
}

/** The picture `k` times as large, with the point (px, py) staying where it is. */
export const scaled = (r, k, px, py) => ({ x: px - (px - r.x) * k, y: py - (py - r.y) * k, w: r.w * k, h: r.h * k });

/** How far in one can go with a file of `px` pixels across: about one of its pixels to one of the page; 4 to 10 times. */
export const maxScale = (whole, px) => Math.max(4, Math.min(10, px / whole.w));

/**
 * Which of the larger files to have now: none while the picture is whole (-1), the first as soon as somebody goes in, and
 * the next (often several times the download) only when the one that's there would be stretched to twice its size or has
 * nothing more to show. shown: the picture's width on the page; ratio: the screen's pixels to one of the page; have:
 * { i, px } of the best file that has arrived.
 */
export function fileFor(scale, shown, ratio, have) {
  if (scale <= 1) return -1;
  return have && shown > have.px * Math.min(0.9, 2 / Math.min(ratio, 2.5)) ? have.i + 1 : have?.i ?? 0;
}

/** A step in, for a tap at (px, py): `k` times as large, or what it takes to fill the room (up to 3.2 times). */
export function stepIn(whole, W, H, px, py, k, max) {
  const fill = Math.max(W / whole.w, H / whole.h);
  const by = Math.min(max, Math.max(k, Math.min(fill, 3.2)));
  // a tap beside a narrow picture goes in at its nearest edge
  const x = Math.max(whole.x, Math.min(whole.x + whole.w, px));
  const y = Math.max(whole.y, Math.min(whole.y + whole.h, py));
  const r = scaled(whole, by, x, y);
  // what was tapped comes towards the middle
  return clamp({ ...r, x: r.x + (W / 2 - x) * 0.6, y: r.y + (H / 2 - y) * 0.6 }, W, H);
}

/** Two fingers that went from a and b to a2 and b2: the picture stays under them. start: where it was at a and b. */
export function pinch(start, whole, max, a, b, a2, b2) {
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) || 1;
  const was = start.w / whole.w;
  const k = Math.max(0.6, Math.min(max * 1.15, (was * d(a2, b2)) / d(a, b))) / was;
  const [m, m2] = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2 }];
  const r = scaled(start, k, m.x, m.y);
  return { ...r, x: r.x + m2.x - m.x, y: r.y + m2.y - m.y };
}
