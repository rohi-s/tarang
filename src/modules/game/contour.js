// Lines of equal height, as on a map or a sea chart (marching squares). Pure.

const f1 = (x) => Math.round(x * 10) / 10;

/** Closed loops around everything where f(x, y) > level, looked at every `step` from (x0, y0) to (x1, y1); outside counts as low. */
export function contour(f, level, [x0, y0, x1, y1], step) {
  const w = Math.round((x1 - x0) / step) + 1;
  const h = Math.round((y1 - y0) / step) + 1;
  const v = Array.from({ length: w * h }, (_, k) => {
    const [i, j] = [k % w, Math.floor(k / w)];
    return i && j && i < w - 1 && j < h - 1 ? f(x0 + i * step, y0 + j * step) - level : Math.min(-1e-6, f(x0 + i * step, y0 + j * step) - level);
  });
  const go = new Map(); // from one crossing to the next, high ground on the right
  const spot = new Map();
  const cross = (a, b) => {
    const [p, q] = a < b ? [a, b] : [b, a];
    const key = p * 2 + (q - p === 1 ? 0 : 1);
    if (!spot.has(key)) {
      const t = v[p] / (v[p] - v[q]);
      const at = (k) => [x0 + (k % w) * step, y0 + Math.floor(k / w) * step];
      const [[ax, ay], [bx, by]] = [at(p), at(q)];
      spot.set(key, [ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
    return key;
  };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const c = [j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i]; // clockwise
    const up = c.map((k) => v[k] > 0);
    const [out, into] = [[], []];
    for (let s = 0; s < 4; s++) {
      const [a, b] = [s, (s + 1) % 4];
      if (up[a] === up[b]) continue;
      (up[a] ? out : into).push([s, cross(c[a], c[b])]);
    }
    if (out.length === 1) go.set(out[0][1], into[0][1]);
    else if (out.length === 2) {
      // two corners high, opposite each other: joined when the middle is high
      const mid = (v[c[0]] + v[c[1]] + v[c[2]] + v[c[3]]) / 4 > 0;
      for (const [s, key] of out) go.set(key, into.find(([t]) => t === (s + (mid ? 1 : 3)) % 4)[1]);
    }
  }
  const loops = [];
  while (go.size) {
    const first = go.keys().next().value;
    const loop = [];
    for (let k = first; go.has(k);) { loop.push(spot.get(k)); const n = go.get(k); go.delete(k); k = n; }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

export const loopsPath = (loops) => loops.map((l) => `M${l.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`).join("");
