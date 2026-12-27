import React, { useMemo, useRef } from "react";
import { STONES, CROWN, DOT, ruledOut, crownTap } from "./crowns.js";
import { stonePath } from "./shapes.js";

export const CROWN_PATH = "M25 66L17 35Q28 47 36 48Q46 42 50 23Q54 42 64 48Q72 47 83 35L75 66Q50 60 25 66ZM26 73Q50 67 74 73L73 80Q50 74 27 80Z";
const DRAG = 18; // px sideways, from where it is a line of squares and not a tap
const TIPS = [[17, 31], [50, 18], [83, 31]];

function Crown({ i, n, className = "", late }) {
  return (
    <g transform={`translate(${(i % n) * 100} ${Math.floor(i / n) * 100})`}>
      <g className={`cr-crown ${className}`} style={{ "--late": `${late}ms` }}>
        <path d={CROWN_PATH} />
        {TIPS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.5" />)}
      </g>
    </g>
  );
}

/** Polished stones laid side by side, one for each region. Tap: ruled out, then a crown. Drag sideways to rule out many. */
export default function Crowns({ board, cells, done, look, news, bad, last, onPlay }) {
  const { n, regions, colours } = board;
  const stones = useMemo(() => Array.from({ length: n }, (_, g) => ({
    colour: STONES[colours[g]],
    d: stonePath(n, (r, c) => r >= 0 && c >= 0 && r < n && c < n && regions[r * n + c] === g, { inset: 4, round: 20 }),
  })), [board]); // eslint-disable-line react-hooks/exhaustive-deps
  const seams = useMemo(() => {
    let d = "";
    regions.forEach((g, i) => {
      const [r, c] = [Math.floor(i / n), i % n];
      if (c < n - 1 && regions[i + 1] === g) d += `M${(c + 1) * 100} ${r * 100 + 12}v76`;
      if (r < n - 1 && regions[i + n] === g) d += `M${c * 100 + 12} ${(r + 1) * 100}h76`;
    });
    return d;
  }, [board]); // eslint-disable-line react-hooks/exhaustive-deps
  const out = ruledOut(board, cells);
  const drag = useRef(null);
  const box = useRef(null);

  const at = (e) => {
    const b = box.current.getBoundingClientRect();
    const [c, r] = [Math.floor(((e.clientX - b.left) / b.width) * n), Math.floor(((e.clientY - b.top) / b.height) * n)];
    return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1;
  };
  // sideways only: up and down belongs to the feed (touch-action: pan-y)
  const down = (e) => { drag.current = done ? null : { from: at(e), x: e.clientX, cells, on: false }; };
  const move = (e) => {
    const d = drag.current;
    if (!d || !e.buttons) return;
    const i = at(e);
    // near the edge of a square a slipping finger is soon in the next one: that is still a tap
    if (i < 0 || (!d.on && (i === d.from || Math.abs(e.clientX - d.x) < DRAG))) return;
    const mark = d.on ? [i] : [d.from, i];
    const next = [...d.cells];
    mark.forEach((x) => { if (!next[x] && !out.has(x)) next[x] = DOT; });
    if (next.some((x, k) => x !== d.cells[k])) onPlay(next, { at: i, more: d.on });
    d.cells = next;
    d.on = true;
  };
  const end = () => { const d = drag.current; drag.current = null; if (d?.on) { drag.current = { was: true }; setTimeout(() => { drag.current = null; }, 60); } };
  const tap = (i) => { if (done || drag.current?.was) return; drag.current = null; onPlay(crownTap(board, cells, i), { at: i }); };

  const far = (i) => (last == null ? 0 : Math.hypot((i % n) - (last % n), Math.floor(i / n) - Math.floor(last / n)));
  return (
    <div className="gm-board cr-board" ref={box} data-nolike="" style={{ "--n": n }}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={() => { drag.current = null; }}>
      <svg viewBox={`-4 -4 ${n * 100 + 8} ${n * 100 + 8}`} aria-hidden="true">
        {stones.map((s) => <path key={s.colour} d={s.d} className={`cr-stone st-${s.colour}`} />)}
        <path d={seams} className="cr-seams" />
        {done && stones.map((s) => <path key={s.colour} d={s.d} className="cr-gold" pathLength="1" />)}
        {look?.length > 0 && <path className="cr-look" d={stonePath(n, (r, c) => r >= 0 && c >= 0 && r < n && c < n && look.includes(r * n + c), { inset: 10, round: 16 })} />}
        {cells.map((x, i) => {
          const ink = `on-${STONES[colours[regions[i]]]}`;
          if (x === CROWN) return <Crown key={i} i={i} n={n} late={far(i) * 90} className={`${ink} ${bad?.includes(i) ? "bad" : ""}`} />;
          if (done || (x !== DOT && !out.has(i))) return null;
          return <circle key={i} className={`cr-dot ${ink} ${x === DOT ? "mine" : ""}`} cx={(i % n) * 100 + 50} cy={Math.floor(i / n) * 100 + 50} r={x !== DOT ? 5 : news?.includes(i) ? 18 : 9} />;
        })}
        {bad?.map((i) => <circle key={i} className="cr-ring" cx={(i % n) * 100 + 50} cy={Math.floor(i / n) * 100 + 50} r="42" />)}
      </svg>
      <div className="gm-cells" role="grid" aria-label="Crowns board">
        {cells.map((x, i) => (
          <button key={i} onClick={() => tap(i)} aria-label={`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${STONES[colours[regions[i]]]}${x === CROWN ? ", crown" : x === DOT || out.has(i) ? ", ruled out" : ""}`} />
        ))}
      </div>
    </div>
  );
}
