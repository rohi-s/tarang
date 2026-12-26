// The drawings. Each gets: v (what the eye set), t (how far the trick is taken apart, 0…1) and see (answered yet?).
// Everything is drawn from geometry.js; the colours come from the illusion's own few (list.js) as currentColor and --a, --b.
import React from "react";
import * as G from "./geometry.js";

const L = ({ p, ...rest }) => <line x1={p[0]} y1={p[1]} x2={p[2]} y2={p[3]} {...rest} />;
const { lerp } = G;

function MullerLyer({ v, t, see }) {
  const line = (len, y, outward, cls) => {
    const [a, b] = [G.FIN.mid - len / 2, G.FIN.mid + len / 2];
    return (
      <g className={cls}>
        {[[a, -1], [b, 1]].map(([x, side]) => G.fins(x, y, outward, side, t).map((q, i) => <L key={`${side}${i}`} p={[x, y, ...q]} stroke="var(--a)" strokeWidth="7" strokeLinecap="round" />))}
        <L p={[a, y, b, y]} stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      </g>
    );
  };
  const [a, b] = [G.FIN.mid - G.FIN.upper / 2, G.FIN.mid + G.FIN.upper / 2];
  return (
    <>
      {see && [a, b].map((x) => <L key={x} p={[x, 78, x, 304]} className="il-rule" />)}
      {line(G.FIN.upper, G.FIN.y[0], true)}
      {line(v, G.FIN.y[1], false)}
    </>
  );
}

function Ebbinghaus({ v, t, see }) {
  const { left, right, r, big, small } = G.EBB;
  const gone = { opacity: 1 - Math.max(0, t - 0.35) / 0.65 };
  return (
    <>
      <g fill="var(--b)" style={gone}>
        {G.around(left, big, t * 120).map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={c.r} />)}
        {G.around(right, small, t * 120).map((c, i) => <circle key={i} cx={c.x} cy={c.y} r={c.r} />)}
      </g>
      {see && [-r, r].map((d) => <L key={d} p={[left[0], left[1] + d, right[0] + 44, right[1] + d]} className="il-rule" />)}
      <circle cx={left[0]} cy={left[1]} r={r} fill="var(--a)" />
      <circle cx={right[0]} cy={right[1]} r={v} fill="var(--a)" />
    </>
  );
}

function Ponzo({ t, see }) {
  const { top, foot, half, bar, upper, lower, thick } = G.RAIL;
  const y = lerp(upper, lower - thick, t);
  return (
    <>
      <g stroke="var(--b)" strokeLinecap="round">
        {G.sleepers().map((s) => { const h = G.railHalf(s) * 1.22; return <L key={s} p={[200 - h, s, 200 + h, s]} strokeWidth={Math.min(10, Math.max(1.5, h * 0.07))} opacity="0.55" />; })}
        <L p={[200, top, 200 - half, foot]} strokeWidth="6" />
        <L p={[200, top, 200 + half, foot]} strokeWidth="6" />
      </g>
      {see && [-bar / 2, bar / 2].map((d) => <L key={d} p={[200 + d, upper - 26, 200 + d, lower + 30]} className="il-rule" />)}
      <rect x={200 - bar / 2} y={lower - thick / 2} width={bar} height={thick} fill="var(--a)" />
      <g className="il-grab"><rect x={200 - bar / 2 - 20} y={y - 28} width={bar + 40} height="56" fill="transparent" /><rect x={200 - bar / 2} y={y - thick / 2} width={bar} height={thick} fill="#ffe08a" /></g>
    </>
  );
}

function CafeWall({ t, see }) {
  const { left, right, top, rows, row, mortar } = G.CAFE;
  const h = rows * (row + mortar) - mortar;
  return (
    <>
      <rect x={left} y={top - mortar} width={right - left} height={h + 2 * mortar} fill="#8f8880" />
      {Array.from({ length: rows }, (_, r) => <rect key={r} x={left} y={top + r * (row + mortar)} width={right - left} height={row} fill="currentColor" />)}
      {G.cafeTiles(lerp(0.5, -0.5, t)).map((q) => <rect key={`${q.x}-${q.y}`} x={q.x} y={q.y} width={q.w} height={q.h} fill="#1c1512" />)}
      {see && [3, 6].map((r) => <L key={r} p={[4, G.cafeMortar(r), 396, G.cafeMortar(r)]} stroke="var(--a)" strokeWidth="3" />)}
    </>
  );
}

function Hering({ t }) {
  return (
    <>
      <g stroke="var(--b)" strokeWidth="2.4">{G.heringRays(t).map((p, i) => <L key={i} p={p} />)}</g>
      {G.HERING.x.map((x) => <L key={x} p={[x, 8, x, 372]} stroke="var(--a)" strokeWidth="6" />)}
    </>
  );
}

function Checker({ t }) {
  const { n, stand, A, B, v: V } = G.CHECK;
  const grey = (k) => `rgb(${k} ${k} ${k})`;
  const cells = Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]);
  const board = G.poly([G.onBoard(0, 0), G.onBoard(n, 0), G.onBoard(n, n), G.onBoard(0, n)]);
  const [cx, cy] = G.onBoard(...stand);
  // the shadow runs over the board from the foot of the cylinder
  const w = 1.02;
  const far = [stand[0] - 5, stand[1] + 5.3];
  const side = [0.73 * w, 0.68 * w];
  const shade = G.poly([G.onBoard(stand[0] + side[0], stand[1] + side[1]), G.onBoard(far[0] + side[0], far[1] + side[1]), G.onBoard(far[0] - side[0], far[1] - side[1]), G.onBoard(stand[0] - side[0], stand[1] - side[1])]);
  const same = grey(G.greyOf(B, true));
  const mid = ([u, v]) => G.onBoard(u + 0.5, v + 0.5);
  const [ax, ay] = mid(A);
  const [bx, by] = mid(B);
  // the copy of A comes to lie over half of B
  const go = [(bx - ax + V[0] * 0.5) * t, (by - ay + V[1] * 0.5) * t];
  const a = G.square(...A);
  const deep = [0, 22];
  return (
    <>
      <defs>
        <clipPath id="ck-board"><path d={board} /></clipPath>
        <filter id="ck-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <linearGradient id="ck-round"><stop offset="0" stopColor="#2c7a55" /><stop offset="0.62" stopColor="#58b583" /><stop offset="1" stopColor="#7fd3a3" /></linearGradient>
      </defs>
      <path d={G.poly([G.onBoard(0, n), G.onBoard(n, n), [G.onBoard(n, n)[0] + deep[0], G.onBoard(n, n)[1] + deep[1]], [G.onBoard(0, n)[0] + deep[0], G.onBoard(0, n)[1] + deep[1]]])} fill="#5d6468" />
      <path d={G.poly([G.onBoard(n, 0), G.onBoard(n, n), [G.onBoard(n, n)[0], G.onBoard(n, n)[1] + 22], [G.onBoard(n, 0)[0], G.onBoard(n, 0)[1] + 22]])} fill="#858c90" />
      {cells.map((c) => <path key={c.join()} d={G.poly(G.square(...c))} fill={grey(G.greyOf(c, false))} />)}
      <g clipPath="url(#ck-board)"><path d={shade} fill="#000" fillOpacity={G.CHECK.shade} filter="url(#ck-soft)" /></g>
      <path d={G.poly(G.square(...B))} fill={same} />
      <text x={bx} y={by + 6} className="il-letter" opacity={Math.max(0, 1 - t * 1.6)}>B</text>
      <path d={`M${cx - 39} ${cy}v-112h78v112a39 17 0 0 1 -78 0Z`} fill="url(#ck-round)" />
      <ellipse cx={cx} cy={cy - 112} rx="39" ry="17" fill="#93dcb3" />
      <text x={ax} y={ay + 6} className="il-letter">A</text>
      <g className="il-grab" transform={`translate(${go[0]} ${go[1]})`}>
        <circle cx={ax} cy={ay} r="30" fill="transparent" />
        <path d={G.poly(a)} fill={same} />
        {t < 0.03 && <text x={ax} y={ay + 6} className="il-letter">A</text>}
      </g>
    </>
  );
}

function Poggendorff({ v, t, see }) {
  const { x, y, start, end } = G.POG;
  return (
    <>
      <L p={[...start, x[0], G.pogY(x[0])]} stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      {see && <L p={[...start, end, G.pogY(end)]} stroke="var(--a)" strokeWidth="6" strokeLinecap="round" />}
      {see && <L p={[...start, x[0], G.pogY(x[0])]} stroke="currentColor" strokeWidth="6" strokeLinecap="round" />}
      <L p={[x[1], G.pogY(x[1]) - v, end, G.pogY(end) - v]} stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      <rect x={x[0]} y={y[0]} width={x[1] - x[0]} height={y[1] - y[0]} fill="var(--b)" opacity={1 - t * 0.82} />
    </>
  );
}

function Kanizsa({ t }) {
  const c = G.kanCorners();
  const inward = [90, 210, 330];
  // the open corners of a second triangle, standing on its head behind the first
  const tips = [90, 210, 330].map((d) => [G.at(...G.KAN.mid, G.KAN.far * 0.98, d), d]);
  return (
    <>
      <g fill="currentColor">{c.map((p, i) => <path key={i} d={G.pie(p, G.KAN.r, inward[i] + 180 * t)} />)}</g>
      <g stroke="var(--b)" strokeWidth="5" fill="none" strokeLinejoin="miter" opacity={1 - t}>
        {tips.map(([p, d]) => { const [a, b] = [G.at(...p, 66, d + 150), G.at(...p, 66, d - 150)]; return <path key={d} d={`M${a[0]} ${a[1]}L${p[0]} ${p[1]}L${b[0]} ${b[1]}`} />; })}
      </g>
    </>
  );
}

function Grid({ t }) {
  const n = 8;
  const gap = 47;
  const o = [200 - ((n - 1) * gap) / 2, 190 - ((n - 1) * gap) / 2];
  const rows = [...Array(n).keys()];
  const half = lerp(192, 22, t); // a window that closes on one crossing
  const m = [o[0] + 3 * gap, o[1] + 3 * gap];
  const w = { x: lerp(8, m[0] - 22, t), y: lerp(-2, m[1] - 22, t), s: 2 * half };
  return (
    <>
      <defs><clipPath id="gr-window"><rect x={w.x} y={w.y} width={w.s} height={w.s} rx="3" /></clipPath></defs>
      <g clipPath="url(#gr-window)">
        <rect width="400" height="380" fill="#000" />
        <g stroke="#7d7d7d" strokeWidth="9">
          {rows.map((k) => <L key={`v${k}`} p={[o[0] + k * gap, -5, o[0] + k * gap, 385]} />)}
          {rows.map((k) => <L key={`h${k}`} p={[-5, o[1] + k * gap, 405, o[1] + k * gap]} />)}
        </g>
        {rows.flatMap((r) => rows.map((c) => <circle key={`${r}${c}`} cx={o[0] + c * gap} cy={o[1] + r * gap} r="6.8" fill="#fff" />))}
      </g>
    </>
  );
}

function Contrast({ t }) {
  return (
    <>
      <defs><linearGradient id="co-ground"><stop offset="0" stopColor="#161616" /><stop offset="1" stopColor="#ececec" /></linearGradient></defs>
      <rect x="0" y="40" width="400" height="300" fill="url(#co-ground)" />
      {t > 0 && <rect x="-1" y="38" width="402" height={2 + 151 * t} fill="var(--ground)" />}
      {t > 0 && <rect x="-1" y={340 - 151 * t} width="402" height={2 + 151 * t} fill="var(--ground)" />}
      <rect x="44" y="162" width="312" height="56" fill="#808080" />
    </>
  );
}

function Zollner({ t }) {
  const { long, short } = G.zollner(lerp(28, 152, t));
  return (
    <>
      <g stroke="var(--b)" strokeWidth="3.4" strokeLinecap="round">{short.map((p, i) => <L key={i} p={p} />)}</g>
      <g stroke="currentColor" strokeWidth="5" strokeLinecap="round">{long.map((p, i) => <L key={i} p={p} />)}</g>
    </>
  );
}

function White({ t }) {
  const { stripes, h, top, w } = G.WHITE;
  return (
    <>
      {Array.from({ length: stripes }, (_, k) => <rect key={k} x="24" y={top + k * h} width="352" height={h + 0.4} fill={k % 2 ? "#fff" : "#000"} />)}
      {G.whiteBars(t).map((b) => <rect key={`${b.side}${b.row}`} x={b.x} y={b.y - 0.2} width={w} height={h + 0.4} fill="#808080" />)}
    </>
  );
}

function Track({ mid, grab }) {
  const { r, half } = G.JAS;
  return (
    <g className={grab ? "il-grab" : ""}>
      <path d={G.ringPiece(mid, r, half)} fill={grab ? "var(--a)" : "var(--b)"} />
      {[r[0] + 18, r[1] - 18].map((x) => <path key={x} d={G.arc(mid, x, half)} fill="none" stroke="#5a2f12" strokeOpacity="0.55" strokeWidth="7" />)}
    </g>
  );
}
function Jastrow({ t }) {
  const { upper, lower } = G.JAS;
  return (
    <>
      <Track mid={lower} />
      <Track mid={[lerp(upper[0], lower[0], t), lerp(upper[1], lower[1], t)]} grab />
    </>
  );
}

function Table({ mid, turn = 0 }) {
  const top = G.tableTop(mid, turn);
  const thick = 11;
  const down = (p, d) => [p[0], p[1] + d];
  // the front: the edges seen from below, and legs under the three nearest corners
  const low = [...top].sort((a, b) => b[1] - a[1]);
  const order = [...top].sort((a, b) => a[0] - b[0]);
  const [leftmost, rightmost] = [order[0], order[3]];
  const front = low[0];
  const leg = (p) => <path key={p.join()} d={`M${p[0] - 5} ${p[1] + 4}h10l-2 74h-6Z`} />;
  return (
    <g>
      <g fill="#7b4a22">{[leftmost, rightmost, front].map((p) => leg([p === leftmost ? p[0] + 6 : p === rightmost ? p[0] - 6 : p[0], p[1]]))}</g>
      <path d={G.poly([leftmost, front, down(front, thick), down(leftmost, thick)])} fill="#a86a34" />
      <path d={G.poly([front, rightmost, down(rightmost, thick), down(front, thick)])} fill="#93592a" />
      <path d={G.poly(top)} fill="var(--b)" />
    </g>
  );
}
function Tables({ t }) {
  const { left, right, turn } = G.TABLE;
  const mid = [lerp(left[0], right[0], t), lerp(left[1], right[1], t) - 46 * Math.sin(Math.PI * t)];
  return (
    <>
      <Table mid={left} />
      <Table mid={right} turn={turn} />
      {t > 0 && <path d={G.poly(G.tableTop(mid, turn * t))} fill="var(--a)" fillOpacity="0.82" stroke="#fff" strokeWidth="2.5" />}
    </>
  );
}

function Fraser({ t, see }) {
  return (
    <>
      <circle cx="200" cy="190" r="190" fill="var(--b)" />
      {G.fraser(lerp(19, 0, t)).map((s, i) => <L key={i} p={s.line} stroke={s.dark ? "#12100e" : "#fdf9ee"} strokeWidth={s.w} strokeLinecap="round" />)}
      {see && <circle cx="200" cy="190" r={G.FRASER.rings[3]} fill="none" stroke="var(--a)" strokeWidth="2.5" />}
    </>
  );
}

export const SCENES = {
  "muller-lyer": MullerLyer, ebbinghaus: Ebbinghaus, ponzo: Ponzo, "cafe-wall": CafeWall, hering: Hering, checker: Checker, poggendorff: Poggendorff,
  kanizsa: Kanizsa, grid: Grid, contrast: Contrast, zollner: Zollner, white: White, jastrow: Jastrow, tables: Tables, fraser: Fraser,
};
