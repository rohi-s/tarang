// Outlines for the boards. Pure: numbers in, SVG path text out.

const f = (x) => Math.round(x * 10) / 10;

/** The corner points around a set of squares, clockwise, straight runs merged. Holes come as loops of their own. */
export function outline(n, has) {
  const from = new Map();
  const add = (x, y, dx, dy) => { const k = `${x},${y}`; from.set(k, [...(from.get(k) || []), { x, y, dx, dy }]); };
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!has(r, c)) continue;
    if (!has(r - 1, c)) add(c, r, 1, 0);
    if (!has(r, c + 1)) add(c + 1, r, 0, 1);
    if (!has(r + 1, c)) add(c + 1, r + 1, -1, 0);
    if (!has(r, c - 1)) add(c, r + 1, 0, -1);
  }
  const loops = [];
  while (from.size) {
    let e = [...from.values()][0][0];
    const loop = [];
    for (;;) {
      const k = `${e.x},${e.y}`;
      const here = from.get(k)?.filter((x) => x !== e) || [];
      if (here.length) from.set(k, here); else from.delete(k);
      loop.push(e);
      const next = from.get(`${e.x + e.dx},${e.y + e.dy}`);
      if (!next) break;
      // where two squares only touch at a corner, keep to the same one (turn right)
      e = next.find((x) => x.dx === -e.dy && x.dy === e.dx) || next[0];
    }
    loops.push(loop.filter((x, i) => { const p = loop.at(i - 1); return p.dx !== x.dx || p.dy !== x.dy; }));
  }
  return loops;
}

/** That outline as a path: `size` per square, drawn `inset` inside its edge, corners rounded by `round`. */
export function stonePath(n, has, { size = 100, inset = 5, round = 14 } = {}) {
  return outline(n, has).map((loop) => {
    const pts = loop.map((e, i) => {
      const p = loop.at(i - 1); // the edge that arrives here
      return { x: e.x * size + inset * (-p.dy - e.dy), y: e.y * size + inset * (p.dx + e.dx), in: p, out: e };
    });
    return pts.map((v, i) => {
      const [a, b] = [pts.at(i - 1), pts[(i + 1) % pts.length]];
      const ra = Math.min(round, Math.hypot(v.x - a.x, v.y - a.y) / 2);
      const rb = Math.min(round, Math.hypot(v.x - b.x, v.y - b.y) / 2);
      return `${i ? "L" : "M"}${f(v.x - v.in.dx * ra)} ${f(v.y - v.in.dy * ra)}Q${f(v.x)} ${f(v.y)} ${f(v.x + v.out.dx * rb)} ${f(v.y + v.out.dy * rb)}`;
    }).join("") + "Z";
  }).join("");
}

/** A line through the middles of squares, its turns rounded like a thread laid by hand. */
export function threadPath(n, squares, { size = 100, round = 44 } = {}) {
  const pts = squares.map((i) => [((i % n) + 0.5) * size, (Math.floor(i / n) + 0.5) * size]);
  let d = "";
  pts.forEach(([x, y], i) => {
    if (!i) { d = `M${x} ${y}`; return; }
    const next = pts[i + 1];
    const [px, py] = pts[i - 1];
    const turn = next && (next[0] - x) * (y - py) !== (next[1] - y) * (x - px);
    if (!turn) { d += `L${x} ${y}`; return; }
    const at = (qx, qy) => `${f(x + ((qx - x) / size) * round)} ${f(y + ((qy - y) / size) * round)}`;
    d += `L${at(px, py)}Q${x} ${y} ${at(next[0], next[1])}`;
  });
  return d;
}

/** A closed petal from the middle outwards: length, width, and how far out it is widest (0…1). */
export const petal = (from, to, width, belly = 0.55) => {
  const m = from + (to - from) * belly;
  return `M0 ${-from}C${width} ${-m} ${width * 0.7} ${-(to - (to - from) * 0.12)} 0 ${-to}C${-width * 0.7} ${-(to - (to - from) * 0.12)} ${-width} ${-m} 0 ${-from}Z`;
};
