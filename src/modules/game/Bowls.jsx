import React, { useEffect, useMemo, useRef, useState } from "react";
import { N, noteOf, nameOf, slide, bowlsMove, moveBetween } from "./bowls.js";
import { getState } from "../../store.js";
import { saMidi, midiToHz } from "../../lib/music.js";
import { getCtx, isMuted, out, track } from "../../audio/engine.js";
import { playKalimba } from "../../audio/instruments.js";
import "./bowls.css";

const FAR = 24; // px: a swipe is one as soon as the finger has gone this far
const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
// the water, from deep blue to the gold of the high Sa: every step lighter than the one before
const WATER = ["#1d3f86", "#23649e", "#1f8693", "#2f9f7a", "#7db254", "#c3bf48", "#eab545", "#ffd76a"];

/** A china bowl from above. The higher its note, the smaller it is and the less water it holds. */
function Bowl({ p, x }) {
  const top = p.steps.length;
  const t = (x - 1) / (top - 1);
  const r = 46 - 9 * t;
  const shade = Math.round(t * (WATER.length - 1));
  return (
    <>
      <circle r={r} className="bw-china" />
      <circle r={r - 4.5} className="bw-band" />
      <circle r={r - 11} className="bw-wall" />
      <circle r={r - 14} fill={WATER[shade]} />
      <text dy="0.35em" className={shade > 3 ? "dark" : ""}>{noteOf(p, x)}</text>
    </>
  );
}

/** Jal tarang: slide the bowls; two alike become the next note of the raag. */
export default function Bowls({ board, cells, done, fresh, look, onPlay, onSay }) {
  const box = useRef(null);
  const touch = useRef(null);
  const before = useRef(null);
  const [rung, setRung] = useState(null); // { x, n } the bowl you struck at the end
  const move = useMemo(() => moveBetween(board, before.current, cells), [cells]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (i) => [(i % N) * 100 + 50, Math.floor(i / N) * 100 + 50];

  const ring = (notes, gap = 0.09, wait = 0) => {
    if (isMuted() || !notes.length) return;
    const base = saMidi(getState().settings.sa);
    const all = getCtx().createGain();
    all.connect(out());
    const free = track({ stop: () => all.disconnect() }); // leaving the card or muting stops it
    const now = getCtx().currentTime + 0.02 + wait;
    notes.forEach((x, k) => playKalimba(all, midiToHz(base + board.steps[x - 1]), now + k * gap, 0.5));
    setTimeout(() => { free(); all.disconnect(); }, (wait + notes.length * gap + 2.2) * 1000);
  };
  useEffect(() => {
    before.current = cells;
    if (!move) return;
    ring(move.joins.map((j) => j.x).sort((a, b) => a - b));
    if (move.joins.length) navigator.vibrate?.(8);
    if (done) ring(board.steps.map((_, k) => k + 1), 0.2, 0.7);
    else if (move.gone.length) onSay("Nothing could move, so the lowest bowls have been taken away. Just go on.");
  }, [cells]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (way) => {
    const m = bowlsMove(board, cells, way);
    if (m) onPlay(m.cells, { at: m.joins[0]?.at ?? m.fresh });
  };
  const down = (e) => { touch.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); };
  const drag = (e) => {
    const t = touch.current;
    if (!t) return;
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < FAR) return;
    touch.current = null;
    go(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
  };
  const end = () => { touch.current = null; };

  if (done) {
    // set out as they are played: in a half circle around you, the low Sa on the left
    const k = board.steps.length;
    const place = (i) => { const t = i / (k - 1), a = Math.PI * (1.06 - 1.12 * (t - 0.032 * Math.sin(2 * Math.PI * t))); return [200 + 156 * Math.cos(a), 290 - 236 * Math.sin(a)]; };
    return (
      <div className="gm-board bw-board set" data-nolike="">
        <svg viewBox="0 0 400 400" aria-hidden="true">
          {board.steps.map((_, i) => (
            <g key={i} transform={`translate(${place(i)})`}>
              {rung?.x === i + 1 && <circle key={rung.n} r="40" className="bw-ripple" />}
              <g className="bw-in" style={{ "--late": `${500 + i * 200}ms` }}><g transform="scale(0.9)"><Bowl p={board} x={i + 1} /></g></g>
            </g>
          ))}
        </svg>
        {board.steps.map((_, i) => (
          <button key={i} className="bw-strike" style={{ left: `${place(i)[0] / 4}%`, top: `${place(i)[1] / 4}%` }} aria-label={nameOf(board, i + 1)} onPointerDown={() => { setRung({ x: i + 1, n: Date.now() }); ring([i + 1]); }} />
        ))}
      </div>
    );
  }
  const tiles = cells.slice(0, N * N);
  const joined = new Map((move?.joins || []).map((j) => [j.at, j.x]));
  const from = new Map((move?.moves || []).filter((m) => !joined.has(m.to)).map((m) => [m.to, m.from]));
  const shift = (a, b) => ({ "--dx": `${at(a)[0] - at(b)[0]}px`, "--dy": `${at(a)[1] - at(b)[1]}px` });
  return (
    <div className="gm-board bw-board" ref={box} data-nolike="" tabIndex="0" role="application" aria-label={`Bowls, four by four. ${[0, 1, 2, 3].map((r) => tiles.slice(r * 4, r * 4 + 4).map((x) => (x ? nameOf(board, x) : "empty")).join(", ")).join("; ")}. Arrow keys slide them.`}
      onPointerDown={down} onPointerMove={drag} onPointerUp={end} onPointerCancel={end} onKeyDown={(e) => { if (KEYS[e.key]) { e.preventDefault(); go(KEYS[e.key]); } }}>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        {tiles.map((_, i) => <circle key={i} cx={at(i)[0]} cy={at(i)[1]} r="40" className="bw-spot" />)}
        <g key={cells[N * N]}>
          {(move?.moves || []).filter((m) => joined.has(m.to)).map((m) => <g key={`j${m.from}`} transform={`translate(${at(m.to)})`}><g className="bw-slide bw-gone" style={shift(m.from, m.to)}><Bowl p={board} x={m.x} /></g></g>)}
          {tiles.map((x, i) => (x ? (
            <g key={i} transform={`translate(${at(i)})`}>
              {joined.has(i) && <circle r="40" className="bw-ripple" />}
              <g className={!move ? "" : joined.has(i) ? "bw-new" : move.fresh === i ? "bw-come" : "bw-slide"} style={from.has(i) ? shift(from.get(i), i) : undefined}><Bowl p={board} x={x} /></g>
              {look?.includes(i) && <circle r="48" className="bw-look" />}
            </g>
          ) : null))}
        </g>
      </svg>
    </div>
  );
}
