import React, { useMemo, useRef } from "react";
import { drawTo, openSides, nextStop } from "./line.js";
import { threadPath } from "./shapes.js";

const KEYS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/** An earth floor with rows of dots, and one line of rice flour between them: a kolam in the making. */
export default function Line({ board, cells, done, look, onPlay, onSay, onSwipe }) {
  const { n, stops, walls } = board;
  const S = n * 100;
  const near = useMemo(() => openSides(board), [board]);
  const svg = useRef(null);
  const drag = useRef(null);
  const line = useRef(cells);
  line.current = cells;

  const at = (e) => {
    const b = svg.current.getBoundingClientRect();
    const [c, r] = [Math.floor(((e.clientX - b.left) / b.width) * n), Math.floor(((e.clientY - b.top) / b.height) * n)];
    return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1;
  };
  const go = (to, more) => {
    const { drawn, no } = drawTo(board, line.current, to, near);
    const moved = drawn !== line.current;
    line.current = drawn;
    if (moved) onPlay(drawn, { at: to, more });
    if (no) onSay(no);
    return moved;
  };
  const down = (e) => {
    if (done) { drag.current = { x: e.clientX, y: e.clientY, away: true }; return; }
    const i = at(e);
    const on = line.current.includes(i);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, pick: on ? i : -1, last: i, more: false };
    // beside the end of the line it goes on at once; anywhere else the finger may be swiping past
    if (!on) { if (go(i, false)) drag.current.more = true; else drag.current.away = true; }
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || d.away) return;
    const i = at(e);
    if (i < 0 || i === d.last) return;
    d.last = i;
    if (d.pick >= 0) { if (go(d.pick, d.more)) d.more = true; d.pick = -1; }
    if (go(i, d.more)) d.more = true;
  };
  const up = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    // a tap on the line takes it back to there
    if (d.pick >= 0 && !d.away) { go(d.pick, false); return; }
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (d.away && Math.abs(dy) > 50 && Math.abs(dy) > 1.4 * Math.abs(dx)) onSwipe(dy < 0 ? 1 : -1);
  };
  const key = (e) => {
    const k = KEYS[e.key];
    if (!k || done) return;
    e.preventDefault();
    const h = line.current.at(-1);
    const [r, c] = [Math.floor(h / n) + k[0], (h % n) + k[1]];
    if (r >= 0 && c >= 0 && r < n && c < n) go(r * n + c, false);
  };

  const mid = (i) => [((i % n) + 0.5) * 100, (Math.floor(i / n) + 0.5) * 100];
  const d = threadPath(n, cells);
  const head = cells.at(-1);
  const next = nextStop(board, cells);
  const dots = [];
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) dots.push([c * 100, r * 100]);
  const inner = dots.filter(([x, y]) => x && y && x < S && y < S);

  if (done) {
    // the same line, opened out like folded paper: a kolam of four quarters that share their middle row and column
    const k = n / (2 * n - 1);
    const axis = (S - 50) * k;
    const quarter = (
      <>
        <path className="ln-thread" d={d} />
        {inner.map(([x, y]) => <circle key={`${x}-${y}`} className="ln-dot" cx={x} cy={y} r="9" />)}
        {[cells[0], head].map((i) => <circle key={i} className="ln-dot" cx={mid(i)[0]} cy={mid(i)[1]} r="16" />)}
      </>
    );
    const half = (
      <>
        <g transform={`scale(${k})`}>{quarter}</g>
        <g className="ln-open-x"><g transform={`translate(${2 * axis} 0) scale(${-k} ${k})`}>{quarter}</g></g>
      </>
    );
    return (
      <div className="gm-board ln-board won" data-nolike="">
        <svg ref={svg} viewBox={`0 0 ${S} ${S}`} style={{ "--half": `${axis}px`, "--from": 1 / k }} role="img" aria-label="Your line, mirrored into a kolam" onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
          <g className="ln-whole">
            {half}
            <g className="ln-open-y"><g transform={`translate(0 ${2 * axis}) scale(1 -1)`}>{half}</g></g>
          </g>
        </svg>
      </div>
    );
  }
  return (
    <div className="gm-board ln-board" data-nolike="">
      <svg ref={svg} viewBox={`0 0 ${S} ${S}`} tabIndex="0" role="application" aria-label={`Board of ${n} by ${n} squares. ${cells.length} of ${n * n} on the line. Next number: ${Math.min(next, stops.length)}. Arrow keys draw.`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} onKeyDown={key}>
        {Array.from({ length: n * n }, (_, i) => (
          <rect key={i} className={`ln-sq ${cells.includes(i) ? "on" : ""} ${look?.includes(i) ? "look" : ""}`} x={(i % n) * 100 + 5} y={Math.floor(i / n) * 100 + 5} width="90" height="90" rx="12" />
        ))}
        {dots.map(([x, y]) => <circle key={`${x}-${y}`} className="ln-pulli" cx={x} cy={y} r="4.5" />)}
        {walls.map(([a, b]) => {
          const [x, y] = [Math.max(a % n, b % n) * 100, Math.max(Math.floor(a / n), Math.floor(b / n)) * 100];
          return <path key={`${a}-${b}`} className="ln-wall" d={Math.abs(a - b) === 1 ? `M${x} ${y}v100` : `M${x} ${y}h100`} />;
        })}
        <path className="ln-thread" d={d} />
        <circle className="ln-halo" cx={mid(head)[0]} cy={mid(head)[1]} r="41" />
        {!stops.includes(head) && <circle className="ln-head" cx={mid(head)[0]} cy={mid(head)[1]} r="22" />}
        {stops.map((i, k) => (
          <g key={i} className={`ln-stop ${k + 1 < next ? "past" : ""}`}>
            <circle cx={mid(i)[0]} cy={mid(i)[1]} r="29" />
            <text x={mid(i)[0]} y={mid(i)[1]} dy="0.36em">{k + 1}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
