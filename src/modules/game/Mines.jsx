import React, { useEffect, useMemo, useRef, useState } from "react";
import { OPEN, MARK, fieldOf, near, minesTap, minesLeft } from "./mines.js";
import { contour, loopsPath } from "./contour.js";
import { stonePath } from "./shapes.js";
import "./mines.css";

const HOLD = 320; // ms
const HORNS = Array.from({ length: 8 }, (_, i) => i * 45);

const Buoy = () => (
  <g className="mn-buoy">
    <ellipse cx="50" cy="75" rx="37" ry="9" className="mn-ripple" />
    <g transform="rotate(9 50 70)">
      <path d="M43 24h14l9 34H34Z" className="mn-cone" />
      <path d="M40.400 34h19.200l2.900 11H37.500Z" className="mn-band" />
      <path d="M21 57h58q-5 19-29 19T21 57Z" className="mn-cone" />
      <circle cx="50" cy="18" r="8" className="mn-lamp" />
    </g>
  </g>
);
const Ball = () => (
  <g className="mn-ball">
    {HORNS.map((a) => <path key={a} d="M-4 -19V-31H4V-19Z" transform={`rotate(${a})`} />)}
    <circle r="22" />
    <path d="M-12 -7A14 14 0 0 1 -4 -14" className="mn-shine" />
  </g>
);
const BURST = Array.from({ length: 18 }, (_, i) => { const [a, r] = [(i / 18) * 2 * Math.PI, i % 2 ? 33 : 47]; return `${i ? "L" : "M"}${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`; }).join("") + "Z";

/** The rose of a chart: the four winds large, the four between them small, and a ring of degrees. */
const Rose = () => (
  <g className="mn-rose">
    <circle r="118" /><circle r="104" />
    {Array.from({ length: 36 }, (_, i) => <path key={i} d={`M0 -118V${i % 9 ? -109 : -98}`} transform={`rotate(${i * 10})`} />)}
    {[45, 135, 225, 315, 0, 90, 180, 270].map((a, i) => {
      const [r, w] = i < 4 ? [66, 13] : [98, 17];
      return <g key={a} transform={`rotate(${a})`}><path d={`M0 0L${-w} ${-w}L0 ${-r}Z`} className="light" /><path d={`M0 0L${w} ${-w}L0 ${-r}Z`} className="dark" /></g>;
    })}
    <path d="M-8 -126V-144L8 -126V-144" className="mn-north" />
  </g>
);

/** The sea, not yet sounded, over a clean chart. Opening squares draws the chart; the last one draws the depths. */
export default function Mines({ board, cells, done, look, news, bad, last, onPlay, onSay }) {
  const { w, h, mines } = board;
  const { mine, num } = fieldOf(board);
  const size = Math.max(w, h);
  const [mode, setMode] = useState(false); // a tap marks instead of opening
  const [press, setPress] = useState(-1);
  const box = useRef(null);
  const touch = useRef(null);
  useEffect(() => () => clearTimeout(touch.current?.timer), []);
  const mid = (i) => [(i % w) * 100 + 50, Math.floor(i / w) * 100 + 50];

  const shut = done ? () => false : (i) => cells[i] !== OPEN;
  const sea = useMemo(() => stonePath(size, (r, c) => r >= 0 && c >= 0 && r < h && c < w && shut(r * w + c), { inset: 1, round: 24 }), [cells, done]); // eslint-disable-line react-hooks/exhaustive-deps
  const seams = useMemo(() => {
    let d = "";
    for (let i = 0; i < w * h; i++) {
      if (!shut(i)) continue;
      const [x, y] = [(i % w) * 100, Math.floor(i / w) * 100];
      if (i % w < w - 1 && shut(i + 1)) d += `M${x + 100} ${y + 14}v72`;
      if (i + w < w * h && shut(i + w)) d += `M${x + 14} ${y + 100}h72`;
    }
    return d;
  }, [cells, done]); // eslint-disable-line react-hooks/exhaustive-deps

  // the finished chart: shallow water around every mine, and the rose where the sea is widest
  const chart = useMemo(() => {
    if (!done) return null;
    const at = mines.map(mid);
    const f = (x, y) => at.reduce((a, [mx, my]) => a + Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / 9000), 0);
    const area = [-120, -120, w * 100 + 120, h * 100 + 120];
    const clear = num.flatMap((x, i) => (!x && !mine[i] && i % w && i % w < w - 1 && i >= w && i < w * (h - 1) ? [i] : []));
    const wide = (i) => Math.min(...at.map(([x, y]) => Math.hypot(x - mid(i)[0], y - mid(i)[1])));
    const levels = [0.12, 0.36, 0.7];
    // a sounding stands only where no line runs through it
    const free = (i) => {
      const [x, y] = mid(i);
      const v = [[-22, -22], [22, -22], [22, 22], [-22, 22], [0, 0]].map(([a, b]) => f(x + a, y + b));
      return levels.every((l) => v.every((q) => q > l) || v.every((q) => q < l));
    };
    return { depths: levels.map((level) => loopsPath(contour(f, level, area, 20))), rose: clear.sort((a, b) => wide(b) - wide(a))[0], hide: num.flatMap((_, i) => (free(i) ? [] : [i])) };
  }, [done, board]); // eslint-disable-line react-hooks/exhaustive-deps
  const hidden = new Set(chart ? [chart.rose, ...near(w, h)[chart.rose], ...chart.hide] : []);

  const act = (i, mark) => {
    const { cells: next, hit, no } = minesTap(board, cells, i, mark);
    if (next !== cells) onPlay(next, { at: i, hint: hit.length });
    if (hit.length) onSay(hit.length === 1 ? "That was a mine. You can go on: it stays in view, and counts like a step shown to you." : `${hit.length} mines went off: a mark was wrong. You can go on.`);
    else if (no) onSay(no);
  };
  const at = (e) => {
    const b = box.current.getBoundingClientRect();
    const [c, r] = [Math.floor(((e.clientX - b.left) / b.width) * w), Math.floor(((e.clientY - b.top) / b.height) * h)];
    return r >= 0 && c >= 0 && r < h && c < w ? r * w + c : -1;
  };
  const stop = () => { clearTimeout(touch.current?.timer); touch.current = null; setPress(-1); };
  const down = (e) => {
    const i = at(e);
    if (done || i < 0 || e.button > 0) return;
    clearTimeout(touch.current?.timer);
    setPress(i);
    touch.current = { i, x: e.clientX, y: e.clientY, timer: cells[i] === OPEN ? 0 : setTimeout(() => { navigator.vibrate?.(14); setPress(-1); touch.current = null; act(i, cells[i] === MARK || !mode); }, HOLD) };
  };
  const move = (e) => { const t = touch.current; if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 14) stop(); };
  const up = () => { const t = touch.current; stop(); if (t) act(t.i, mode); };

  const left = minesLeft(board, cells);
  // a finger on a number shows which squares it speaks of
  const reach = press >= 0 && cells[press] === OPEN && num[press] ? near(w, h)[press].filter((j) => !cells[j]) : press >= 0 && cells[press] !== OPEN ? [press] : [];
  const far = (i) => (last == null ? 0 : Math.hypot((i % w) - (last % w), Math.floor(i / w) - Math.floor(last / w)));
  const name = (i) => (cells[i] === MARK ? "marked as a mine" : cells[i] !== OPEN ? "covered" : mine[i] ? "a mine that went off" : num[i] ? String(num[i]) : "clear");
  return (
    <>
      <div className="gm-board mn-board" ref={box} data-nolike="" style={{ "--w": w, "--h": h }} onContextMenu={(e) => e.preventDefault()}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop} onPointerLeave={stop}>
        <svg viewBox={`0 0 ${w * 100} ${h * 100}`} aria-hidden="true">
          <defs><clipPath id="mn-clip"><rect width={w * 100} height={h * 100} rx="24" /></clipPath></defs>
          <rect className="mn-paper" width={w * 100} height={h * 100} rx="24" />
          {chart && <g clipPath="url(#mn-clip)" className="mn-depths">{chart.depths.map((d, i) => <path key={i} d={d} className={`mn-d${i}`} />)}</g>}
          {!done && <g clipPath="url(#mn-clip)">{cells.map((x, i) => (x === OPEN && (num[i] || mine[i]) ? <rect key={i} className={mine[i] ? "mn-hit" : `mn-tint${Math.min(3, num[i])}`} x={(i % w) * 100} y={Math.floor(i / w) * 100} width="100" height="100" /> : null))}</g>}
          {cells.map((x, i) => (x === OPEN && !mine[i] && num[i] && !hidden.has(i) ? <text key={i} x={mid(i)[0]} y={mid(i)[1]} dy="0.35em" className={`mn-num mn-n${num[i]} ${bad?.includes(i) ? "bad" : ""}`}>{num[i]}</text> : null))}
          {chart && <g transform={`translate(${mid(chart.rose)})`}><Rose /></g>}
          {sea && <path d={sea} className="mn-sea" />}
          <path d={seams} className="mn-seams" />
          {reach.map((i) => <rect key={i} className="mn-press" x={(i % w) * 100 + 6} y={Math.floor(i / w) * 100 + 6} width="88" height="88" rx="16" />)}
          {!done && news?.filter((i) => cells[i] === OPEN && num[i]).map((i) => <circle key={i} className="mn-new" cx={mid(i)[0]} cy={mid(i)[1]} r="42" />)}
          {(done ? mines : cells.flatMap((x, i) => (x === MARK || (x === OPEN && mine[i]) ? [i] : []))).map((i) => {
            const hit = cells[i] === OPEN;
            return (
              <g key={i} transform={`translate(${mid(i)})`} style={{ "--late": `${Math.round(far(i) * 70)}ms` }}>
                {hit && <path d={BURST} className="mn-burst" />}
                {done || hit ? <Ball /> : <g transform="translate(-50 -50)"><Buoy /></g>}
                {bad?.includes(i) && <circle r="44" className="mn-ring" />}
              </g>
            );
          })}
          {look?.map((i) => <rect key={i} className="mn-look" x={(i % w) * 100 + 5} y={Math.floor(i / w) * 100 + 5} width="90" height="90" rx="18" />)}
        </svg>
        <div className="gm-cells" role="grid" aria-label="Mines board" style={{ "--n": w }}>
          {cells.map((x, i) => (
            <button key={i} onClick={(e) => { if (!e.detail && !done) act(i, mode); }} onKeyDown={(e) => { if (e.key === "f" && !done) act(i, true); }} aria-label={`Row ${Math.floor(i / w) + 1}, column ${(i % w) + 1}, ${name(i)}`} />
          ))}
        </div>
      </div>
      <div className="mn-mode" role="group" aria-label="What a tap does">
        <button aria-pressed={!mode} onClick={() => setMode(false)} aria-label="Tap opens"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="16" y="16" width="68" height="68" rx="14" className="mn-hole" /><text x="50" y="50" dy="0.35em">1</text></svg></button>
        <button aria-pressed={mode} onClick={() => setMode(true)} aria-label={`Tap marks mines, ${left} left`}><svg viewBox="14 8 72 80" aria-hidden="true"><Buoy /></svg><span>{left}</span></button>
      </div>
    </>
  );
}
