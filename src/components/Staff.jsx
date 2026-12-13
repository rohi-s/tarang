import React from "react";
import { keySigList } from "../lib/music.js";
import { staffPos, ledgerLines, printedAccidentals } from "../lib/staff.js";

// A small treble staff: clef, key signature, whole-note heads with accidentals, optional labels.
// Geometry: 10 units between lines; pos 0 = bottom line (E4). Clef glyph from Noto Music at 4.8
// spaces with its baseline 0.6 space under the bottom line (Violin Sheet's measurements).
const GAP = 10;
const TOP = 34;
const BOTTOM = TOP + 4 * GAP;
const y = (pos) => BOTTOM - pos * (GAP / 2);
const GLYPH = { "#": "♯", b: "♭", n: "♮", x: "𝄪", bb: "𝄫" };

export default function Staff({ keySig = "C", notes = [], title, tapIndex, onTap, marks = {}, width = 340 }) {
  const sig = keySigList(keySig);
  const sigEnd = 46 + sig.length * 9;
  const n = notes.length;
  const startX = sigEnd + (n ? 18 : 0);
  const step = n > 1 ? Math.min(46, (width - startX - 20) / (n - 1)) : 0;
  const accs = printedAccidentals(notes.map((x) => x.name), keySig);
  const hasLabels = notes.some((x) => x.label);
  const height = BOTTOM + (hasLabels ? 46 : 26);
  const xs = notes.map((_, i) => (n === 1 ? Math.max(startX + 10, width / 2) : startX + i * step));

  return (
    <figure className="staff">
      {title && <figcaption>{title}</figcaption>}
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={notes.length ? `Staff with ${notes.map((x) => x.label || x.name).join(" ")}` : `Key signature`}>
        {[0, 1, 2, 3, 4].map((i) => <line key={i} x1="4" x2={width - 4} y1={TOP + i * GAP} y2={TOP + i * GAP} className="st-line" />)}
        <text x="8" y={BOTTOM + GAP * 0.6} className="st-clef">𝄞</text>
        {sig.map((k, i) => (
          <text key={i} x={44 + i * 9} y={y(k.pos) + (k.acc === "#" ? 5 : 3)} className="st-acc">{GLYPH[k.acc]}</text>
        ))}
        {notes.map((note, i) => {
          const pos = staffPos(note.name);
          const x = xs[i];
          const cls = ["st-note", marks[i] || "", onTap ? "tappable" : "", tapIndex === i ? "picked" : ""].join(" ");
          return (
            <g key={i} className={cls} onClick={onTap ? () => onTap(i) : undefined} data-nolike={onTap ? "" : undefined}>
              {onTap && <rect x={x - 18} y="0" width="36" height={height} fill="transparent" />}
              {ledgerLines(pos).map((lp) => <line key={lp} x1={x - 11} x2={x + 11} y1={y(lp)} y2={y(lp)} className="st-line" />)}
              {accs[i] && <text x={x - 22} y={y(pos) + (accs[i] === "#" || accs[i] === "n" ? 5 : 3)} className="st-acc">{GLYPH[accs[i]]}</text>}
              <ellipse cx={x} cy={y(pos)} rx="7.2" ry="5" transform={`rotate(-20 ${x} ${y(pos)})`} className="st-head" />
              <ellipse cx={x} cy={y(pos)} rx="3.6" ry="2.2" transform={`rotate(-50 ${x} ${y(pos)})`} className="st-hole" />
              {note.label && <text x={x} y={BOTTOM + 34} className="st-label">{note.label}</text>}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
