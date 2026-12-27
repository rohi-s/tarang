import React, { useEffect, useMemo, useRef, useState } from "react";
import { STITCH, KNOT, partsOf, bare, settledRuns, drawRun } from "./pictures.js";
import { THREADS, CLOTHS } from "./pictures-list.js";
import Switch from "./Switch.jsx";
import "./pictures.css";

const REST = 170; // ms: a finger that rests this long draws up and down too
const DRAG = 18; // px: less than that is a finger that slipped, not a line
const CROSS = "M16 16L84 84M84 16L16 84";

/** Counted thread on cloth: a stitch is a cross. The numbers stand on the hem; at the end every stitch takes its own colour. */
export default function Pictures({ board, cells, done, look, bad, last, onPlay }) {
  const { w, h, rows, cols, art, cloth } = board;
  const { lines } = partsOf(board);
  const [mode, setMode] = useState(STITCH);
  const [draw, setDraw] = useState(null); // { from, to, value, on }
  const box = useRef(null);
  const touch = useRef(null);
  // room for the numbers, in the units of the drawing (a square is 100)
  const left = Math.max(...rows.map((r) => r.map((x) => (x > 9 ? 68 : 46)).reduce((a, x) => a + x, 0))) + 40;
  const top = Math.max(...cols.map((c) => c.length)) * 58 + 26;
  const [W, H] = [left + w * 100, top + h * 100];
  const out = useMemo(() => bare(board, cells), [board, cells]);

  const at = (e, clamp) => {
    const b = box.current.getBoundingClientRect();
    let [c, r] = [Math.floor((((e.clientX - b.left) / b.width) * W - left) / 100), Math.floor((((e.clientY - b.top) / b.height) * H - top) / 100)];
    if (clamp) { c = Math.max(0, Math.min(w - 1, c)); r = Math.max(0, Math.min(h - 1, r)); }
    return r >= 0 && c >= 0 && r < h && c < w ? r * w + c : -1;
  };
  const stop = () => { clearTimeout(touch.current?.timer); touch.current = null; setDraw(null); };
  const down = (e) => {
    const i = at(e);
    if (done || i < 0 || e.button > 0) return;
    clearTimeout(touch.current?.timer);
    const value = cells[i] === mode ? 0 : cells[i] ? 0 : mode;
    const t = { from: i, to: i, base: cells, value, axis: null, any: e.pointerType === "mouse", x: e.clientX, y: e.clientY };
    t.timer = setTimeout(() => { t.any = true; navigator.vibrate?.(8); setDraw((d) => d && { ...d, on: true }); }, REST);
    touch.current = t;
    if (e.pointerType !== "touch") e.currentTarget.setPointerCapture?.(e.pointerId);
    setDraw({ from: i, to: i, value, on: false });
  };
  const move = (e) => {
    const t = touch.current;
    if (!t) return;
    const i = at(e, true);
    if (i === t.to || (!t.axis && !t.any && Math.hypot(e.clientX - t.x, e.clientY - t.y) < DRAG)) return;
    const [dr, dc] = [Math.floor(i / w) - Math.floor(t.from / w), (i % w) - (t.from % w)];
    // the first way it goes is the way it stays: along a row, or along a column
    if (!t.axis) { if (!t.any && !dc) return; t.axis = Math.abs(dc) >= Math.abs(dr) ? "row" : "col"; }
    const to = t.axis === "row" ? Math.floor(t.from / w) * w + (i % w) : Math.floor(i / w) * w + (t.from % w);
    if (to === t.to) return;
    t.to = to;
    setDraw({ from: t.from, to, value: t.value, on: true });
    onPlay(drawRun(board, t.base, t.from, to, t.value), { at: to, more: t.moved });
    t.moved = true;
  };
  const up = () => {
    const t = touch.current;
    stop();
    if (t && !t.moved) onPlay(drawRun(board, t.base, t.from, t.from, t.value), { at: t.from });
  };
  // the feed keeps its swipes, except while a line is being drawn
  useEffect(() => {
    const hold = (e) => { const t = touch.current; if (t && (t.any || t.axis)) e.preventDefault(); };
    const b = box.current;
    b.addEventListener("touchmove", hold, { passive: false });
    return () => { b.removeEventListener("touchmove", hold); clearTimeout(touch.current?.timer); };
  }, []);

  const mid = (i) => [(i % w) * 100 + 50, Math.floor(i / w) * 100 + 50];
  const far = (i) => (last == null ? 0 : Math.hypot((i % w) - (last % w), Math.floor(i / w) - Math.floor(last / w)));
  const [r0, c0] = draw ? [Math.floor(draw.to / w), draw.to % w] : [-1, -1];
  const count = draw && draw.value && draw.from !== draw.to ? Math.abs((draw.to % w) - (draw.from % w)) + Math.abs(Math.floor(draw.to / w) - Math.floor(draw.from / w)) + 1 : 0;
  const grid = (every) => {
    let d = "";
    for (let c = 1; c < w; c++) if (c % 5 === 0 === every) d += `M${c * 100} 0V${h * 100}`;
    for (let r = 1; r < h; r++) if (r % 5 === 0 === every) d += `M0 ${r * 100}H${w * 100}`;
    return d;
  };
  // when it is done the cloth grows over the place of the numbers
  const big = Math.min(W / (w * 100 + 60), H / (h * 100 + 60));
  const move1 = done ? `translate(${(W - w * 100 * big) / 2}px, ${(H - h * 100 * big) / 2}px) scale(${big})` : `translate(${left}px, ${top}px) scale(1)`;
  const numbers = (line) => {
    const set = settledRuns(line, cells);
    const [row, on] = [line.kind === "row", line.kind === "row" ? line.at === r0 : line.at === c0];
    let x = left - 32;
    return (line.runs.length ? line.runs : [0]).map((_, k, l) => {
      const j = l.length - 1 - k;
      const n = l[j];
      const cls = `pc-num ${set[j] || !n ? "set" : ""} ${on ? "on" : ""}`;
      if (!row) return <text key={k} className={cls} x={left + line.at * 100 + 50} y={top - 26 - k * 58}>{n}</text>;
      const here = x;
      x -= n > 9 ? 68 : 46;
      return <text key={k} className={`${cls} row`} x={here} y={top + line.at * 100 + 69}>{n}</text>;
    });
  };
  return (
    <>
      <div className="gm-board pc-board" ref={box} data-nolike="" style={{ "--W": W, "--H": H, "--w": w }} onContextMenu={(e) => e.preventDefault()}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop}>
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {!done && lines.map((l) => <g key={`${l.kind}${l.at}`}>{numbers(l)}</g>)}
          <g className="pc-cloth" style={{ transform: move1 }}>
            <rect x="-14" y="-14" width={w * 100 + 28} height={h * 100 + 28} rx="10" className="pc-ground" style={{ fill: done ? CLOTHS[cloth] : CLOTHS.plain }} />
            {!done && <path d={grid(false)} className="pc-grid" />}
            {!done && <path d={grid(true)} className="pc-grid five" />}
            {!done && r0 >= 0 && <path className="pc-aim" d={`M0 ${r0 * 100}h${w * 100}v100H0ZM${c0 * 100} 0h100v${h * 100}h-100Z`} />}
            {!done && look && <rect className="pc-look" x={Math.min(...look.map((i) => i % w)) * 100 - 4} y={Math.floor(look[0] / w) * 100 - 4} width={(new Set(look.map((i) => i % w)).size) * 100 + 8} height={(new Set(look.map((i) => Math.floor(i / w))).size) * 100 + 8} rx="12" />}
            {!done && bad && <rect className="pc-bad" x={(bad[0] % w) * 100 - 2} y={Math.floor(bad[0] / w) * 100 - 2} width={bad[1] - bad[0] === 1 ? w * 100 + 4 : 104} height={bad[1] - bad[0] === 1 ? 104 : h * 100 + 4} rx="10" />}
            {cells.map((x, i) => {
              if (x === STITCH) {
                const colour = done ? THREADS[art[Math.floor(i / w)][i % w]] : undefined;
                return (
                  <g key={i} className="pc-stitch" transform={`translate(${mid(i)[0] - 50} ${mid(i)[1] - 50})`} style={{ stroke: colour, fill: colour, "--late": `${Math.round(far(i) * 70)}ms` }}>
                    <rect x="2" y="2" width="96" height="96" rx="8" /><path d={CROSS} />
                  </g>
                );
              }
              if (done || (x !== KNOT && !out.has(i))) return null;
              return <circle key={i} className={`pc-knot ${x === KNOT ? "" : "by"}`} cx={mid(i)[0]} cy={mid(i)[1]} r={x === KNOT ? 11 : 7} />;
            })}
            {draw && !draw.on && <g className={`pc-ghost ${draw.value === STITCH ? "" : "less"}`} transform={`translate(${mid(draw.from)[0] - 50} ${mid(draw.from)[1] - 50})`}>{draw.value === KNOT ? <circle cx="50" cy="50" r="16" /> : <path d={CROSS} />}</g>}
            {count > 1 && <g className="pc-count" transform={`translate(${Math.min(w * 100 - 60, Math.max(60, mid(draw.to)[0]))} ${mid(draw.to)[1] - 190 < -top + 70 ? mid(draw.to)[1] + 200 : mid(draw.to)[1] - 190})`}><circle r="70" /><text dy="0.35em">{count}</text></g>}
          </g>
        </svg>
        <div className="gm-cells pc-cells" role="grid" aria-label="Cloth" style={{ "--n": w, left: `${(left / W) * 100}%`, top: `${(top / H) * 100}%` }}>
          {cells.map((x, i) => (
            <button key={i} onClick={(e) => { if (!e.detail && !done) onPlay(drawRun(board, cells, i, i, cells[i] ? 0 : mode), { at: i }); }} aria-label={`Row ${Math.floor(i / w) + 1}, column ${(i % w) + 1}, ${x === STITCH ? "stitched" : x === KNOT ? "ruled out" : "empty"}`} />
          ))}
        </div>
        <p className="pc-read">{rows.map((r, i) => `Row ${i + 1}: ${r.join(" ") || 0}. `)}{cols.map((c, i) => `Column ${i + 1}: ${c.join(" ") || 0}. `)}</p>
      </div>
      <Switch value={mode} onChange={setMode} options={[
        { value: STITCH, label: "Tap stitches", icon: <svg viewBox="0 0 100 100" aria-hidden="true" className="pc-icon"><path d={CROSS} /></svg> },
        { value: KNOT, label: "Tap rules out", icon: <svg viewBox="0 0 100 100" aria-hidden="true" className="pc-icon"><circle cx="50" cy="50" r="13" /></svg> },
      ]} />
    </>
  );
}
