import React from "react";
import { SUN, sunTap } from "./suns.js";

const RAYS = Array.from({ length: 16 }, (_, i) => {
  const [a, w, r] = [(i / 16) * 360, i % 2 ? 4.2 : 6.4, i % 2 ? 35 : 43];
  return <path key={i} d={`M${-w} -24L0 ${-r}L${w} -24Z`} transform={`rotate(${a})`} />;
});

export function Glyph({ value }) {
  return value === SUN
    ? <svg viewBox="-50 -50 100 100" className="su-sun" aria-hidden="true"><circle r="21" />{RAYS}</svg>
    : <svg viewBox="-50 -50 100 100" className="su-moon" aria-hidden="true"><path d="M10 -33A33 33 0 1 0 30 17A27 27 0 0 1 10 -33Z" /></svg>;
}

/** Every square is dusk until you make it day or night. */
export default function Suns({ board, cells, done, look, bad, last, onPlay }) {
  const n = board.n;
  const far = (i) => (last == null ? 0 : Math.hypot((i % n) - (last % n), Math.floor(i / n) - Math.floor(last / n)));
  return (
    <div className={`gm-board su-board ${done ? "whole" : ""}`} data-nolike="" role="grid" aria-label="Suns and moons board">
      {cells.map((x, i) => (
        <button key={i} className={`su-sq ${x ? (x === SUN ? "day" : "night") : "dusk"} ${board.given[i] ? "given" : ""} ${bad?.includes(i) ? "bad" : ""} ${look?.includes(i) ? "look" : ""}`}
          style={{ "--late": `${Math.round(far(i) * 80)}ms` }} onClick={() => !done && onPlay(sunTap(board, cells, i), { at: i })}
          aria-label={`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${x ? (x === SUN ? "sun" : "moon") : "empty"}`}>
          {x ? <Glyph value={x} /> : null}
        </button>
      ))}
      {board.signs.map(([a, b, same]) => {
        const flat = b - a === 1;
        const [x, y] = flat ? [(a % n) + 1, Math.floor(a / n) + 0.5] : [(a % n) + 0.5, Math.floor(a / n) + 1];
        return <span key={`${a}-${b}`} className={`su-sign ${bad?.includes(a) && bad?.includes(b) ? "bad" : ""}`} style={{ left: `${(x / n) * 100}%`, top: `${(y / n) * 100}%` }}>{same ? "=" : "×"}</span>;
      })}
    </div>
  );
}
