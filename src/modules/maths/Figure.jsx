import React from "react";
import { W, TAPE, onTape } from "./figure.js";
import { Ts } from "./Num.jsx";

const TAPE_H = 17;

/** A piece of measuring tape, true to scale: every value on it stands where it belongs. */
function Tape({ tape }) {
  const { y, from, to, each, minor, pins, spans } = tape, x = (v) => onTape(tape, v);
  const ticks = [];
  for (let i = 0; from + i * minor <= to + 1e-9; i++) ticks.push(from + i * minor);
  const named = (v) => Math.abs(v / each - Math.round(v / each)) < 1e-9;
  return (
    <g>
      <rect className="fg-tape" x={TAPE.x0 - 5} y={y} width={TAPE.x1 - TAPE.x0 + 10} height={TAPE_H} />
      {ticks.map((v) => <line key={v} className="fg-tick" x1={x(v)} x2={x(v)} y1={y} y2={y + (named(v) ? 5.5 : 3)} />)}
      {ticks.filter(named).map((v) => <text key={v} className="fg-on-tape" x={x(v)} y={y + TAPE_H - 5.6} fontSize="6.4">{v}</text>)}
      {spans.map((s, i) => (
        <g key={i}>
          <path className="fg-stitch" d={`M${x(s.a)} ${y - 5}H${x(s.b)}`} />
          <path className="fg-end" d={`M${x(s.a)} ${y - 9}v8M${x(s.b)} ${y - 9}v8`} />
          <text className="fg-text hot" x={(x(s.a) + x(s.b)) / 2} y={y - 13} fontSize="10">{s.t}</text>
        </g>
      ))}
      {pins.map((p, i) => {
        const up = p.side === "up", tip = up ? y - 1 : y + TAPE_H + 1, w = Math.max(4, p.t.length * 5), cx = Math.max(w / 2 + 1, Math.min(W - w / 2 - 1, x(p.at)));
        return (
          <g key={i} className={p.tone}>
            <path className="fg-pin" d={up ? `M${x(p.at)} ${tip}l-2.6 -5h5.2z` : `M${x(p.at)} ${tip}l-2.6 5h5.2z`} />
            <text className={`fg-text ${p.tone}`} x={cx} y={up ? tip - 10 : tip + 11.5} fontSize="8.5"><Ts>{p.t}</Ts></text>
          </g>
        );
      })}
    </g>
  );
}

/** A thread with stops, and a stitched jump for each part that is added. */
function Thread({ thread }) {
  const { y, stops, hops } = thread;
  return (
    <g>
      <path className="fg-thread" d={`M6 ${y}H${W - 6}`} />
      {hops.map((h, i) => {
        const a = stops[h.a].x, b = stops[h.b].x, up = Math.min(26, 10 + (b - a) * 0.22);
        return (
          <g key={i}>
            <path className="fg-stitch" d={`M${a} ${y - 2}Q${(a + b) / 2} ${y - 2 * up} ${b} ${y - 2}`} />
            <text className="fg-text hot" x={(a + b) / 2} y={y - up - 6.5} fontSize="8.5">{h.t}</text>
          </g>
        );
      })}
      {stops.map((s, i) => <g key={i}><circle className="fg-knot" cx={s.x} cy={y} r="2.4" /><text className="fg-text ink" x={s.x} y={y + 12} fontSize="8.5">{s.t}</text></g>)}
    </g>
  );
}

/** One picture of a shortcut (figure.js). A piece that is there before and after is seen to move. box: frame() of all its pictures. */
export default function Figure({ fig, box, label }) {
  const pieces = fig.items.filter((i) => !i.text), texts = fig.items.filter((i) => i.text && i.t);
  return (
    <svg className="fg" viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} role="img" aria-label={label}>
      {pieces.map((p) => (
        <g key={p.id} className="fg-move" style={{ transform: `translate(${p.x}px, ${p.y}px)` }}>
          <rect className={`fg-cloth ${p.tone}`} style={{ width: `${p.w}px`, height: `${p.h}px` }} width={p.w} height={p.h} />
          {p.tone !== "gone" && p.w > 24 && p.h > 24 && <rect className={`fg-seam ${p.tone}`} x="2.2" y="2.2" style={{ width: `${p.w - 4.4}px`, height: `${p.h - 4.4}px` }} width={p.w - 4.4} height={p.h - 4.4} />}
          {p.t && <text className={`fg-text on-${p.tone}`} x={p.w / 2} y={p.h / 2} fontSize={p.size}><Ts>{p.t}</Ts></text>}
        </g>
      ))}
      {fig.tape && <Tape tape={fig.tape} />}
      {fig.thread && <Thread thread={fig.thread} />}
      {texts.map((t) => (
        <g key={t.id} className="fg-move" style={{ transform: `translate(${t.x}px, ${t.y}px)` }}><text className={`fg-text ${t.tone}`} fontSize={t.size}><Ts>{t.t}</Ts></text></g>
      ))}
    </svg>
  );
}
