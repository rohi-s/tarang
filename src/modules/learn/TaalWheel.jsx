import React from "react";
import { TAALS, isVibhagStart, vibhagOf } from "../../data/taals.js";

const C = 160, R = 112, OUT = 143;
const at = (i, n, r) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
const arc = (from, to, n, r) => {
  const [x1, y1] = at(from, n, r), [x2, y2] = at(to, n, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${(to - from) / n > 0.5 ? 1 : 0} 1 ${x2} ${y2}`;
};
/** A bol in its circle: several strokes in one matra (DhaGe, TiRaKiTa) stand in two lines. */
const halves = (bol) => {
  const parts = bol.match(/[A-Z][a-z]*/g) || [bol];
  const half = Math.ceil(parts.length / 2);
  return parts.length > 1 ? [parts.slice(0, half).join(""), parts.slice(half).join("")] : [bol];
};

/**
 * A taal as what it is, a circle: matra 1 at the top, clockwise. Around it an arc for each vibhag: solid where you clap,
 * dotted where you wave (khali). now: the matra that sounds, or -1. hidden: don't say how many matras there are.
 */
export default function TaalWheel({ id, now = -1, hidden = false }) {
  const t = TAALS[id];
  const n = t.matras;
  const size = Math.min(23, (Math.PI * R) / n - 1.5);
  return (
    <svg className="taal-wheel" viewBox="0 0 320 320" role="img" aria-label={`Theka, from matra 1: ${t.bols.map((b) => b.label).join(" ")}`}>
      {t.vibhags.map((len, v) => {
        const from = t.vibhags.slice(0, v).reduce((a, b) => a + b, 0);
        const [mx, my] = at(from, n, OUT + 1);
        return (
          <g key={v}>
            <path className={`tw-arc ${t.marks[v] === "0" ? "khali" : ""}`} d={arc(from + (15 / OUT) * (n / (2 * Math.PI)), from + len - (15 / OUT) * (n / (2 * Math.PI)), n, OUT)} />
            <text className="tw-mark" x={mx} y={my}>{t.marks[v]}</text>
          </g>
        );
      })}
      {t.bols.map((b, i) => {
        const [x, y] = at(i, n, R);
        const parts = halves(b.label);
        return (
          <g key={i} className={`tw-bol ${isVibhagStart(t, i) ? "start" : ""} ${t.marks[vibhagOf(t, i)] === "0" ? "khali" : ""} ${now === i ? "now" : ""}`}>
            <circle cx={x} cy={y} r={size} />
            {parts.map((p, k) => <text key={k} x={x} y={y + (k - (parts.length - 1) / 2) * 11} style={{ fontSize: parts.length > 1 ? 11 : Math.min(15, (size * 1.9) / Math.max(2.4, p.length * 0.62)) }}>{p}</text>)}
          </g>
        );
      })}
      <text className="tw-count" x={C} y={C - 6}>{now >= 0 ? now + 1 : hidden ? "?" : n}</text>
      <text className="tw-word" x={C} y={C + 28}>{now >= 0 ? "matra" : "matras"}</text>
    </svg>
  );
}
