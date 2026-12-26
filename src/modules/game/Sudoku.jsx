import React, { useMemo, useState } from "react";
import { geo } from "./sudoku.js";
import { petal } from "./shapes.js";
import { makeRng, pick, randInt } from "../../lib/rng.js";

const NAGARI = ["", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
export const numeral = (d, nagari) => (d ? (nagari ? NAGARI[d] : String(d)) : "");

const ring = (k, d, className, turn = 0) => Array.from({ length: k }, (_, i) => <path key={`${className}${i}`} className={className} d={d} transform={`rotate(${turn + (360 / k) * i})`} />);

/** The flower on the other side of the tiles, in the manner of Jaipur's blue pottery. Another one for every board. */
function Flower({ id, seed }) {
  const rng = makeRng(seed);
  const k = pick(rng, [6, 8, 8, 10]);
  const w = 400 / k;
  const corner = randInt(rng, 2);
  return (
    <symbol id={id} viewBox="0 0 600 600">
      <rect width="600" height="600" className="fl-ground" />
      <g transform="translate(300 300)">
        {ring(k, petal(120, 268, w * 0.62, 0.5), "fl-leaf", 180 / k)}
        {ring(k, petal(40, 214, w * 1.05, 0.62), "fl-petal")}
        {ring(k, petal(52, 176, w * 0.55, 0.62), "fl-heart")}
        {ring(k * 2, petal(30, 84, 260 / k / 2, 0.6), "fl-inner")}
        <circle r="37" className="fl-eye" />
        {Array.from({ length: k }, (_, i) => <circle key={i} className="fl-seed" r="4.5" cx={23 * Math.cos((i / k) * 2 * Math.PI)} cy={23 * Math.sin((i / k) * 2 * Math.PI)} />)}
        <circle r="6" className="fl-seed" />
        {Array.from({ length: k }, (_, i) => { const a = ((i + 0.5) / k) * 2 * Math.PI - Math.PI / 2; return <circle key={`b${i}`} className="fl-bud" r="9" cx={284 * Math.cos(a)} cy={284 * Math.sin(a)} />; })}
      </g>
      {[[0, 0, 135], [600, 0, 225], [600, 600, 315], [0, 600, 45]].map(([x, y, a]) => (
        <g key={a} transform={`translate(${x} ${y}) rotate(${a})`}>
          {[-34, 0, 34].map((t) => <path key={t} className={corner ? "fl-petal" : "fl-leaf"} d={petal(26, t ? 128 : 150, 28)} transform={`rotate(${t})`} />)}
          {[-17, 17].map((t) => <path key={t} className="fl-heart" d={petal(24, 92, 13)} transform={`rotate(${t})`} />)}
          <circle r="30" className="fl-eye" />
        </g>
      ))}
    </symbol>
  );
}

/** White glazed tiles with cobalt numbers. Tap a tile, then a number. When all is in place the tiles turn over. */
export default function Sudoku({ item, board, cells, notes, done, fresh, look, off, bad, last, nagari, sel, setSel, onDigit, onErase, onPencil }) {
  const [back, setBack] = useState(false); // turned over again, to look at the numbers
  const { n, h, boxOf, peers, digits } = geo(board.n);
  const id = `flower-${item.id}`;
  const flower = useMemo(() => <Flower id={id} seed={parseInt(item.id.split("-").at(-1), 36) || 1} />, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const same = sel != null && cells[sel];
  const sees = !done && sel != null && n === 9 ? peers[sel] : null;
  const row = (i) => Math.floor(i / n), col = (i) => i % n;
  const key = (e) => {
    const d = Number(e.key);
    if (d >= 1 && d <= n && sel != null) onDigit(d);
    if (e.key === "Backspace" || e.key === "Delete") onErase();
    if (e.key === "p") onPencil();
    const to = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (to && sel != null && sel + to >= 0 && sel + to < n * n) { e.preventDefault(); setSel(sel + to); }
  };
  const far = (i) => (last == null ? 0 : Math.hypot(col(i) - col(last), row(i) - row(last)));
  const size = 600 / n;
  return (
    <div className={`gm-board sd-board ${done && !back ? "turned" : ""} ${fresh ? "fresh" : ""}`} data-nolike="" onKeyDown={key}>
      {done && <svg className="sd-defs" aria-hidden="true"><defs>{flower}</defs></svg>}
      {cells.map((x, i) => {
        const cls = ["sd-tile", board.given[i] ? "given" : "mine", !done && sel === i ? "sel" : "", !done && same && x === same && sel !== i ? "same" : "", sees?.includes(i) ? "sees" : "", bad?.includes(i) ? "bad" : "", look?.includes(i) ? "look" : "", off?.includes(i) ? "off" : ""].filter(Boolean).join(" ");
        const pencilled = !x && notes?.[i] ? digits.filter((d) => (notes[i] >> d) & 1) : null;
        return (
          <button key={i} className={cls} style={{ gridRow: row(i) + 1 + Math.floor(row(i) / h), gridColumn: col(i) + 1 + Math.floor(col(i) / 3), "--late": `${Math.round(far(i) * (n === 9 ? 65 : 95))}ms` }}
            onClick={() => (done ? setBack(!back) : setSel(sel === i ? null : i))}
            aria-pressed={!done && sel === i} aria-label={`Row ${row(i) + 1}, column ${col(i) + 1}, ${x || (pencilled ? `pencilled ${pencilled.join(" ")}` : "empty")}`}>
            <span className="sd-face">{pencilled ? <span className="sd-notes" aria-hidden="true">{pencilled.map((d) => <i key={d} className={d === same ? "same" : ""} style={{ gridArea: `${Math.ceil(d / 3)} / ${((d - 1) % 3) + 1}` }}>{numeral(d, nagari)}</i>)}</span> : numeral(x, nagari)}</span>
            {done && <span className="sd-back"><svg viewBox={`${col(i) * size} ${row(i) * size} ${size} ${size}`} aria-hidden="true"><use href={`#${id}`} width="600" height="600" /></svg></span>}
          </button>
        );
      })}
    </div>
  );
}
