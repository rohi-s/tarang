import React from "react";
import { parseSwara, swaraToWestern, pretty } from "../../lib/music.js";
import { pathOf } from "./path.js";

const W = 364, TOP = 26, BOTTOM = 158;

/**
 * A raag as the way it goes: up through its aroh, down through its avroh, every swara at its height. Where the way
 * turns back or leaves a swara out, one sees it. now: the note that sounds (index in aroh + avroh), or -1.
 */
export default function RaagPath({ raag, sa, now = -1 }) {
  const { steps, turn, joined, low, high } = pathOf(raag);
  const gap = (W - 34) / (steps.length - 1);
  const r = Math.min(14, gap * 0.56);
  const x = (i) => 17 + i * gap;
  const y = (h) => BOTTOM - ((h - low) / (high - low)) * (BOTTOM - TOP);
  const lit = now < 0 ? -1 : now <= turn ? now : now - joined;
  return (
    <figure className="raag-path">
      <svg viewBox={`0 0 ${W} 200`} role="img" aria-label={`Aroh ${raag.aroh}. Avroh ${raag.avroh}.`}>
        {[0, 12].map((h) => <line key={h} className="rp-sa" x1="0" x2={W} y1={y(h)} y2={y(h)} />)}
        <text className="rp-way" x="2" y="13">Aroh</text>
        <text className="rp-way end" x={W - 2} y="13">Avroh</text>
        <polyline className="rp-line" points={steps.map((s, i) => `${x(i)},${y(s.h)}`).join(" ")} />
        {steps.map((s, i) => (
          <g key={i} className={`rp-note ${s.role} ${s.altered ? "altered" : ""} ${lit === i ? "now" : ""}`}>
            <circle cx={x(i)} cy={y(s.h)} r={r} />
            <text x={x(i)} y={y(s.h)} style={{ fontSize: r * 1.06 }}>{s.name}</text>
            <text className="rp-west" x={x(i)} y="190">{pretty(swaraToWestern(parseSwara(s.name).idx, sa))}</text>
          </g>
        ))}
      </svg>
      <figcaption>
        {raag.vadi && <span className="vadi">vadi</span>}
        {raag.samvadi && <span className="samvadi">samvadi</span>}
        {steps.some((s) => s.altered) && <span className="altered">komal or tivra</span>}
      </figcaption>
    </figure>
  );
}
