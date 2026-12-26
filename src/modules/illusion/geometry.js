// The drawings of the illusions as numbers, on a stage of 400 by 380. Pure, so the tests can hold them to what the
// cards claim: the two lines really are equal, the two greys really are the same grey.

export const lerp = (a, b, t) => a + (b - a) * t;
const rad = (deg) => (deg * Math.PI) / 180;
export const at = (x, y, r, deg) => [x + r * Math.cos(rad(deg)), y + r * Math.sin(rad(deg))];
const f = (x) => Math.round(x * 100) / 100;
export const poly = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}Z`;

// ---------------- Müller-Lyer ----------------
export const FIN = { upper: 170, len: 40, y: [120, 262], mid: 200 };
/** Ends of the fins at one end of a line. `turn`: 0 = as drawn, 0.5 = straight across, 1 = the other way round. */
export function fins(x, y, outward, side, turn) {
  const open = lerp(42, 138, turn); // angle from the direction the line leaves its end
  const a = outward ? open : 180 - open;
  return [a, -a].map((d) => at(x, y, FIN.len, side > 0 ? d : 180 - d));
}

// ---------------- Ebbinghaus ----------------
export const EBB = { r: 25, left: [118, 190], right: [312, 190], big: { r: 36, far: 72, n: 6 }, small: { r: 9, far: 42, n: 9 } };
export const around = ([x, y], { r, far, n }, out = 0) => Array.from({ length: n }, (_, i) => { const [a, b] = at(x, y, far + out, (i * 360) / n - 90); return { x: a, y: b, r }; });

// ---------------- Ponzo ----------------
export const RAIL = { top: 34, foot: 362, half: 150, bar: 96, upper: 116, lower: 284, thick: 13 };
/** Half the distance between the rails at height y. */
export const railHalf = (y) => (RAIL.half * (y - RAIL.top)) / (RAIL.foot - RAIL.top);
/** Sleepers, evenly spaced on the ground: closer and closer towards the horizon. */
export const sleepers = () => Array.from({ length: 15 }, (_, k) => RAIL.top + (RAIL.foot - RAIL.top) / (1.06 + k * 0.42)).filter((y) => railHalf(y) > 9);

// ---------------- café wall ----------------
export const CAFE = { tile: 44, row: 34, rows: 9, mortar: 3, left: 24, right: 376, top: 28 };
/** The dark tiles: every other row is shifted by `shift` tiles. */
export function cafeTiles(shift) {
  const out = [];
  for (let r = 0; r < CAFE.rows; r++) {
    const y = CAFE.top + r * (CAFE.row + CAFE.mortar);
    const off = (r % 2 ? shift : 0) * CAFE.tile;
    for (let x = CAFE.left - 4 * CAFE.tile + off; x < CAFE.right; x += 2 * CAFE.tile) {
      const [a, b] = [Math.max(CAFE.left, x), Math.min(CAFE.right, x + CAFE.tile)];
      if (b > a) out.push({ x: f(a), y, w: f(b - a), h: CAFE.row });
    }
  }
  return out;
}
export const cafeMortar = (r) => CAFE.top + r * (CAFE.row + CAFE.mortar) - CAFE.mortar / 2;

// ---------------- Hering ----------------
export const HERING = { mid: [200, 190], x: [152, 248], rays: 22 };
/** Rays through the middle; `shut` folds them together like a fan, onto the level line. */
export const heringRays = (shut) => Array.from({ length: HERING.rays }, (_, i) => {
  const d = lerp(-90 + ((i + 0.5) * 180) / HERING.rays, 0, shut);
  const [a, b] = [at(...HERING.mid, 420, d), at(...HERING.mid, 420, d + 180)];
  return [...a, ...b];
});

// ---------------- checker shadow ----------------
export const CHECK = { o: [186, 128], u: [41, 13], v: [-34, 27], n: 5, light: 200, dark: 120, shade: 0.4, A: [0, 1], B: [2, 2], stand: [3.75, 1.15] };
export const onBoard = (u, v) => [CHECK.o[0] + u * CHECK.u[0] + v * CHECK.v[0], CHECK.o[1] + u * CHECK.u[1] + v * CHECK.v[1]];
export const square = (u, v) => [onBoard(u, v), onBoard(u + 1, v), onBoard(u + 1, v + 1), onBoard(u, v + 1)];
export const isLight = ([u, v]) => (u + v) % 2 === 0;
/** The grey a square really has on the screen, in or out of the shadow. */
export const greyOf = (cell, inShadow) => Math.round((isLight(cell) ? CHECK.light : CHECK.dark) * (inShadow ? 1 - CHECK.shade : 1));

// ---------------- Poggendorff ----------------
export const POG = { x: [150, 250], y: [30, 350], slope: -1, start: [60, 326], end: 320 };
/** The hidden line, as y at x; the piece on the right lies as much higher as the eye put it. */
export const pogY = (x) => POG.start[1] + POG.slope * (x - POG.start[0]);

// ---------------- Kanizsa ----------------
export const KAN = { mid: [200, 214], far: 138, r: 50 };
export const kanCorners = () => [-90, 30, 150].map((d) => at(...KAN.mid, KAN.far, d));
/** A disc with a slice missing, the slice looking at `towards` degrees. */
export function pie([x, y], r, towards, open = 60) {
  const [a, b] = [at(x, y, r, towards + open / 2), at(x, y, r, towards - open / 2)];
  return `M${f(x)} ${f(y)}L${f(a[0])} ${f(a[1])}A${r} ${r} 0 1 1 ${f(b[0])} ${f(b[1])}Z`;
}

// ---------------- Zöllner ----------------
export const ZOL = { lines: 7, gap: 46, step: 19, stroke: 26 };
/** Long lines at 45 degrees; the short strokes lean from them by `lean` degrees, one way and the other in turn. */
export function zollner(lean) {
  const long = [];
  const short = [];
  for (let k = 0; k < ZOL.lines; k++) {
    const off = (k - (ZOL.lines - 1) / 2) * ZOL.gap;
    const [x, y] = [200 + off * Math.SQRT1_2, 190 + off * Math.SQRT1_2];
    const half = 178 - Math.abs(off) * 0.62;
    long.push([...at(x, y, half, -45), ...at(x, y, half, 135)]);
    for (let d = -half + 14; d <= half - 14; d += ZOL.step) {
      const [cx, cy] = at(x, y, d, -45);
      const a = -45 + (k % 2 ? lean : -lean);
      short.push([...at(cx, cy, ZOL.stroke / 2, a), ...at(cx, cy, ZOL.stroke / 2, a + 180)]);
    }
  }
  return { long, short };
}

// ---------------- White ----------------
export const WHITE = { stripes: 11, h: 30, top: 25, w: 74, left: 78, right: 248 };
/** Grey pieces: on the left in place of black stripes, on the right in place of white ones. `slide` brings them together. */
export const whiteBars = (slide) => Array.from({ length: 6 }, (_, k) => k).flatMap((k) => {
  const x = [lerp(WHITE.left, 163, slide), lerp(WHITE.right, 163, slide)];
  return [{ side: 0, x: x[0], y: WHITE.top + (2 + k) * WHITE.h, row: 2 + k }, { side: 1, x: x[1], y: WHITE.top + (2 + k) * WHITE.h, row: 2 + k }];
}).filter((b) => b.row % 2 === b.side);

// ---------------- Jastrow ----------------
export const JAS = { r: [210, 292], half: 29, upper: [200, 344], lower: [200, 448] };
export function ringPiece([x, y], [r1, r2], half) {
  const [a, b, c, d] = [at(x, y, r2, -90 - half), at(x, y, r2, -90 + half), at(x, y, r1, -90 + half), at(x, y, r1, -90 - half)];
  return `M${f(a[0])} ${f(a[1])}A${r2} ${r2} 0 0 1 ${f(b[0])} ${f(b[1])}L${f(c[0])} ${f(c[1])}A${r1} ${r1} 0 0 0 ${f(d[0])} ${f(d[1])}Z`;
}
export const arc = ([x, y], r, half) => { const [a, b] = [at(x, y, r, -90 - half), at(x, y, r, -90 + half)]; return `M${f(a[0])} ${f(a[1])}A${r} ${r} 0 0 1 ${f(b[0])} ${f(b[1])}`; };

// ---------------- Shepard's tables ----------------
export const TABLE = { long: 150, short: 82, dir: [-64, 6], turn: 62, left: [104, 150], right: [285, 172] };
/** The four corners of a table top around `mid`, turned by `turn` degrees. The shape itself never changes. */
export function tableTop(mid, turn = 0) {
  const a = at(0, 0, TABLE.long / 2, TABLE.dir[0] + turn);
  const b = at(0, 0, TABLE.short / 2, TABLE.dir[1] + turn);
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [mid[0] + i * a[0] + j * b[0], mid[1] + i * a[1] + j * b[1]]);
}

// ---------------- Fraser ----------------
export const FRASER = { mid: [200, 190], rings: [34, 54, 76, 100, 125, 151, 177], n: 28 };
/** Short strokes along circles, dark and light in turn, each leaning by `lean` degrees. */
export const fraser = (lean) => FRASER.rings.flatMap((r, k) => Array.from({ length: FRASER.n * 2 }, (_, i) => {
  const a = (i * 180) / FRASER.n + k * 3;
  const [x, y] = at(...FRASER.mid, r, a);
  const half = ((Math.PI * r) / FRASER.n) * 0.8;
  return { line: [...at(x, y, half, a + 90 + lean), ...at(x, y, half, a - 90 + lean)], dark: i % 2 === 0, w: 2 + r * 0.036 };
}));
