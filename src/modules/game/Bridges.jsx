import React, { useEffect, useMemo, useRef, useState } from "react";
import { partsOf, bridgesAt, bridgeTap } from "./bridges.js";
import { petal } from "./shapes.js";
import { SLIP } from "../../lib/touch.js";
import "./bridges.css";

const TURN = 137.5; // degrees from one leaf to the next, so that no two notches look alike
const PAD = "M0 0L40 -8.500A41 41 0 1 0 40 8.500Z";
const ring = (k, d, turn = 0) => Array.from({ length: k }, (_, i) => <path key={i} d={d} transform={`rotate(${turn + (360 / k) * i})`} />);

function Lotus({ whole }) {
  return (
    <g className="br-lotus">
      {whole && <g className="br-outer">{ring(10, petal(20, 63, 13, 0.6), 18)}</g>}
      <g className="br-petals">{ring(10, petal(14, 47, 12, 0.6))}</g>
      <circle r="24" className="br-heart" />
    </g>
  );
}

/** A pond of lotus leaves. A leaf with all its bridges opens its flower. */
export default function Bridges({ board, cells, done, look, news, bad, last, onPlay, onSay, onSwipe }) {
  const { w, h, leaves, ways } = board;
  const { at, cross } = partsOf(board);
  const has = bridgesAt(board, cells);
  const [press, setPress] = useState(null); // { leaf, way, x, y }
  const box = useRef(null);
  const touch = useRef(null);
  const mid = (k) => [leaves[k][0] * 100 + 50, leaves[k][1] * 100 + 50];

  const spot = (e) => { const b = box.current.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * w * 100, ((e.clientY - b.top) / b.height) * h * 100]; };
  const leafAt = ([x, y]) => leaves.findIndex((_, k) => Math.hypot(mid(k)[0] - x, mid(k)[1] - y) < 56);
  const wayAt = ([x, y]) => {
    let best = null;
    ways.forEach(([a, b], e) => {
      const [[ax, ay], [bx, by]] = [mid(a), mid(b)];
      const off = ay === by ? Math.abs(y - ay) : Math.abs(x - ax);
      if (off > 48 || (ay === by ? x < ax || x > bx : y < ay || y > by)) return;
      // where two ways cross, the one that has a bridge comes first
      const far = off - (cells[e] > 0 ? 20 : 0);
      if (!best || far < best.far) best = { e, far };
    });
    return best ? best.e : -1;
  };
  const tap = (e) => {
    const { cells: next, no } = bridgeTap(board, cells, e);
    if (no) onSay(no); else onPlay(next, { at: e });
  };
  const stop = () => { touch.current = null; setPress(null); };
  const down = (e) => {
    if (e.button > 0) return;
    if (done) return;
    const p = spot(e);
    const leaf = leafAt(p);
    const way = leaf >= 0 ? -1 : wayAt(p);
    if (leaf < 0 && way < 0) return;
    touch.current = { leaf, way, x: e.clientX, y: e.clientY };
    if (leaf >= 0 && e.pointerType !== "touch") e.currentTarget.setPointerCapture?.(e.pointerId);
    setPress({ leaf, way });
  };
  const move = (e) => {
    const t = touch.current;
    if (!t) return;
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
    if (t.leaf < 0) { if (Math.hypot(dx, dy) > SLIP) stop(); return; }
    const [x, y] = spot(e);
    const [mx, my] = mid(t.leaf);
    let way = -1;
    if (Math.max(Math.abs(x - mx), Math.abs(y - my)) > 50) {
      t.moved = true;
      const flat = Math.abs(x - mx) > Math.abs(y - my);
      way = at[t.leaf].find((k) => { const [ox, oy] = mid(ways[k][0] === t.leaf ? ways[k][1] : ways[k][0]); return flat ? oy === my && (ox - mx) * (x - mx) > 0 : ox === mx && (oy - my) * (y - my) > 0; }) ?? -1;
    }
    t.way = way;
    setPress({ leaf: t.leaf, way, x, y });
  };
  const up = (e) => {
    const t = touch.current;
    stop();
    if (!t) return;
    if (t.way >= 0) { tap(t.way); return; }
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
    if (Math.abs(dy) > 60 && Math.abs(dy) > 1.4 * Math.abs(dx)) onSwipe(dy < 0 ? 1 : -1);
  };
  // a finger that starts on a leaf draws; anywhere else a swipe belongs to the feed
  useEffect(() => {
    const hold = (e) => { if (touch.current?.leaf >= 0) e.preventDefault(); };
    const b = box.current;
    b.addEventListener("touchmove", hold, { passive: false });
    return () => b.removeEventListener("touchmove", hold);
  }, []);

  const [lx, ly] = last == null || !ways[last] ? [w * 50, h * 50] : mid(ways[last][0]);
  const late = (x, y) => ({ "--late": `${Math.round(Math.hypot(x - lx, y - ly) * 0.9)}ms` });
  // small leaves fill the open water when the pond is whole
  const small = useMemo(() => {
    const under = new Set(leaves.map(([x, y]) => y * w + x));
    ways.forEach(([a, b], e) => {
      if (!(board.solution[e] > 0)) return;
      const [[ax, ay], [bx, by]] = [leaves[a], leaves[b]];
      for (let x = ax; x <= bx; x++) for (let y = ay; y <= by; y++) under.add(y * w + x);
    });
    return Array.from({ length: w * h }, (_, i) => i).filter((i) => !under.has(i)).map((i) => ({ x: (i % w) * 100 + 50 + ((i * 37) % 23) - 11, y: Math.floor(i / w) * 100 + 50 + ((i * 53) % 23) - 11, s: 0.3 + ((i * 29) % 7) / 22, a: i * TURN }));
  }, [board]); // eslint-disable-line react-hooks/exhaustive-deps

  const line = (e, shift = 0, cut = 34) => {
    const [[ax, ay], [bx, by]] = [mid(ways[e][0]), mid(ways[e][1])];
    return ay === by ? `M${ax + cut} ${ay + shift}H${bx - cut}` : `M${ax + shift} ${ay + cut}V${by - cut}`;
  };
  const way = press?.way ?? -1;
  return (
    <div className="gm-board br-board" ref={box} data-nolike="" style={{ "--w": w, "--h": h }} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={stop}>
      <svg viewBox={`0 0 ${w * 100} ${h * 100}`} aria-hidden="true">
        {done && small.map((p) => <g key={`${p.x}-${p.y}`} transform={`translate(${p.x} ${p.y}) rotate(${p.a}) scale(${p.s})`}><path d={PAD} className="br-small" style={late(p.x, p.y)} /></g>)}
        {way >= 0 && <path d={line(way)} className={`br-aim ${!(cells[way] > 0) && cross[way].some((f) => cells[f] > 0) ? "no" : ""}`} />}
        {press?.leaf >= 0 && press.way < 0 && press.x != null && <path d={`M${mid(press.leaf)}L${press.x} ${press.y}`} className="br-loose" />}
        {ways.map((_, e) => {
          const x = cells[e];
          if (x < 0 && !done) { const [[ax, ay], [bx, by]] = [mid(ways[e][0]), mid(ways[e][1])]; return <path key={e} className="br-none" d="M-11 -11L11 11M11 -11L-11 11" transform={`translate(${(ax + bx) / 2} ${(ay + by) / 2})`} />; }
          if (!(x > 0)) return null;
          return <g key={e} className={`br-bridge ${news?.includes(e) && !done ? "new" : ""}`}>{(x === 1 ? [0] : [-12, 12]).map((s) => <React.Fragment key={s}><path d={line(e, s)} className="rail" /><path d={line(e, s)} className="plank" /></React.Fragment>)}</g>;
        })}
        {leaves.map(([, , n], k) => {
          const full = has[k] === n;
          return (
            <g key={k} transform={`translate(${mid(k)})`} className={`br-leaf ${full ? "full" : ""} ${press?.leaf === k ? "held" : ""} ${bad?.includes(k) ? "bad" : ""}`} style={late(...mid(k))}>
              <path d={PAD} className="br-pad" transform={`rotate(${k * TURN})`} />
              <path d="M0 0H-31M0 0L-15 -27M0 0L-15 27M0 0L16 -26M0 0L16 26" className="br-veins" transform={`rotate(${k * TURN})`} />
              {full ? <Lotus whole={done} /> : <circle r="24" className="br-plain" />}
              <text dy="0.36em">{n}</text>
              {(look?.includes(k) || bad?.includes(k)) && <circle r="51" className="br-ring" />}
            </g>
          );
        })}
      </svg>
      <div className="br-keys">
        {ways.map(([a, b], e) => {
          const [[ax, ay], [bx, by]] = [mid(a), mid(b)];
          return <button key={e} tabIndex={done ? -1 : 0} style={{ left: `${(Math.min(ax, bx) - (ax === bx ? 40 : 0)) / w}%`, top: `${(Math.min(ay, by) - (ay === by ? 40 : 0)) / h}%`, width: `${(ax === bx ? 80 : bx - ax) / w}%`, height: `${(ay === by ? 80 : by - ay) / h}%` }}
            onClick={(ev) => { if (!ev.detail && !done) tap(e); }} aria-label={`From the ${leaves[a][2]} in row ${leaves[a][1] + 1}, column ${leaves[a][0] + 1}, ${ay === by ? "right" : "down"} to the ${leaves[b][2]}: ${cells[e] > 0 ? cells[e] : "no"} ${cells[e] === 1 ? "bridge" : "bridges"}`} />;
        })}
      </div>
    </div>
  );
}
