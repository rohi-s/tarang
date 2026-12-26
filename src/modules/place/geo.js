// The map's arithmetic, pure (tested in Node). Points on the map are Mercator, measured in degrees: x runs east from the
// middle meridian LON0, y runs down from the equator. The world is centred on 11° E, so that Russia isn't cut in two.
export const LON0 = 11;
const RAD = Math.PI / 180;

/** Longitude, latitude → map point. */
export function project([lon, lat]) {
  const x = ((lon - LON0 + 540) % 360) - 180;
  const y = -Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2)) / RAD;
  return [x, y];
}

/** Map point → longitude, latitude. */
export function unproject([x, y]) {
  const lat = (2 * Math.atan(Math.exp(-y * RAD)) - Math.PI / 2) / RAD;
  return [((x + LON0 + 540) % 360) - 180, lat];
}

/** Kilometres between two [lon, lat] along the surface of the earth. */
export function distanceKm(a, b) {
  const [dLat, dLon] = [(b[1] - a[1]) * RAD, (b[0] - a[0]) * RAD];
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// what each map shows when it opens, in map points
export const FRAMES = {
  world: { x0: -169, x1: 180, y0: -124, y1: 68 }, // 77° N to 55° S
  india: { x0: 55.4, x1: 88, y0: -41, y1: -6.2 }, // Kutch to Arunachal, Ladakh to Great Nicobar
};

/** The view that shows a whole frame in a box of w × h pixels: { cx, cy, k } (centre, pixels per degree). */
export function viewOf(frame, w, h) {
  return { cx: (frame.x0 + frame.x1) / 2, cy: (frame.y0 + frame.y1) / 2, k: Math.min(w / (frame.x1 - frame.x0), h / (frame.y1 - frame.y0)) };
}

/** Keeps a view inside the frame: no more empty sea around the world than there has to be. */
export function keepInside(view, frame, w, h) {
  const fit = (c, lo, hi, size) => (hi - lo <= size ? (lo + hi) / 2 : Math.max(lo + size / 2, Math.min(hi - size / 2, c)));
  return { ...view, cx: fit(view.cx, frame.x0, frame.x1, w / view.k), cy: fit(view.cy, frame.y0, frame.y1, h / view.k) };
}

/** Pixel in the box ↔ map point. */
export const toPoint = (view, w, h, [px, py]) => [view.cx + (px - w / 2) / view.k, view.cy + (py - h / 2) / view.k];
export const toPixel = (view, w, h, [x, y]) => [(x - view.cx) * view.k + w / 2, (y - view.cy) * view.k + h / 2];

/** The view for the answer: both points in sight with room around them, never closer than `kMax`. */
export function viewOfBoth(a, b, frame, w, h, kMax, pad = 44) {
  const base = viewOf(frame, w, h);
  const [dx, dy] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
  const k = Math.min(kMax, Math.max(base.k, Math.min((w - 2 * pad) / Math.max(dx, 0.01), (h - 2 * pad) / Math.max(dy, 0.01))));
  return keepInside({ cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, k }, frame, w, h);
}
