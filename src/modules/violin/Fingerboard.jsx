import React from "react";

// A violin fingerboard in first position, drawn upright as the player sees it looking down the neck:
// the nut at the top, the G string on the left, an "open" row above the nut, then one row per half
// step (evenly spaced for clarity, as in Violin Sheet). Each cell is a tap target as wide as the gap
// between strings. The SVG scales to whatever height the card can spare (see violin.css).

const COL = 64; // one string's column
const TOP = 26; // string names
const OPEN = 40; // the open-string row, above the nut
const ROW = 40; // one half step
const ROWS = 7; // semis 1..7 (first position)
const W = COL * 4;
const H = TOP + OPEN + ROW * ROWS + 6;

const cx = (s) => s * COL + COL / 2;
const cy = (semis) => (semis === 0 ? TOP + OPEN / 2 : TOP + OPEN + (semis - 0.5) * ROW);

/** A pill-shaped mark with a short label (a note name, "?", a finger number badge). */
function Mark({ s, semis, tone, text, finger }) {
  const t = String(text ?? "");
  const w = Math.min(COL - 6, Math.max(30, 12 + t.length * (t.length > 4 ? 6.4 : 8.5)));
  const x = cx(s), y = cy(semis);
  return (
    <g className={`fb-mark ${tone}`} aria-hidden="true">
      <rect x={x - w / 2} y={y - 14} width={w} height={28} rx={14} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={t.length > 4 ? 11 : 14}>{t}</text>
      {finger != null && (
        <g className="fb-finger">
          <circle cx={x + w / 2 - 3} cy={y - 13} r={8.5} />
          <text x={x + w / 2 - 3} y={y - 9.5} textAnchor="middle" fontSize={10}>{finger === 0 ? "o" : finger}</text>
        </g>
      )}
    </g>
  );
}

/**
 * @param {object} p
 * @param {{midi:number,name:string}[]} p.strings low → high (drawn left → right)
 * @param {number[]} [p.tapes] semis where beginner tapes go
 * @param {{string:number,semis:number,tone:string,text?:string,finger?:number}[]} [p.marks]
 * @param {(s:number, semis:number) => void} [p.onTap] when set, every cell is a button
 * @param {(s:number, semis:number) => string} [p.labelFor] each button's aria-label
 */
export default function Fingerboard({ strings, tapes = [], marks = [], onTap, labelFor }) {
  return (
    <svg data-keep className="fb" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Violin fingerboard, first position">
      {/* the wood */}
      <rect className="fb-wood" x={6} y={TOP + OPEN} width={W - 12} height={ROW * ROWS + 6} rx={8} />
      {/* half-step lines (no frets on a violin: just a faint guide) and the tapes */}
      {Array.from({ length: ROWS - 1 }, (_, i) => (
        <line key={i} className="fb-step" x1={10} x2={W - 10} y1={TOP + OPEN + (i + 1) * ROW} y2={TOP + OPEN + (i + 1) * ROW} />
      ))}
      {tapes.map((t) => <line key={`t${t}`} className="fb-tape" x1={8} x2={W - 8} y1={cy(t)} y2={cy(t)} />)}
      {/* the nut */}
      <rect className="fb-nut" x={4} y={TOP + OPEN - 4} width={W - 8} height={6} rx={2} />
      {/* strings (G thickest) and their names */}
      {strings.map((st, s) => (
        <g key={s}>
          <line className="fb-string" x1={cx(s)} x2={cx(s)} y1={TOP + 8} y2={H} strokeWidth={2.4 - s * 0.45} />
          <text className="fb-name" x={cx(s)} y={17} textAnchor="middle">{st.name}</text>
        </g>
      ))}
      {!marks.some((m) => m.string === 0 && m.semis === 0) && <text className="fb-open" x={2} y={cy(0) + 4}>open</text>}
      {/* tap targets */}
      {onTap && strings.map((_, s) => Array.from({ length: ROWS + 1 }, (_, semis) => (
        <rect key={`${s}-${semis}`} className="fb-cell" role="button" tabIndex={0}
          aria-label={labelFor ? labelFor(s, semis) : undefined}
          x={s * COL} y={semis === 0 ? TOP : TOP + OPEN + (semis - 1) * ROW} width={COL} height={semis === 0 ? OPEN : ROW}
          onClick={() => onTap(s, semis)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(s, semis); } }} />
      )))}
      {marks.map((m, i) => <Mark key={i} s={m.string} semis={m.semis} tone={m.tone} text={m.text} finger={m.finger} />)}
    </svg>
  );
}
