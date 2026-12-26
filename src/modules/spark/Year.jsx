import React, { useState } from "react";
import { act } from "../../activity/tracker.js";
import { yearNote, yearRange } from "./make.js";

/** Guess the year: move the ruler's needle to where you think the picture belongs, then see where it does. */
export default function Year({ card }) {
  const it = card.data.item;
  const [from, to] = yearRange(it);
  const [guess, setGuess] = useState(Math.round((from + to) / 2));
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);
  const x = (y) => `${((y - from) / (to - from)) * 100}%`;
  const step = to - from > 250 ? 50 : 10;
  const ticks = [];
  for (let y = from; y <= to; y += step) ticks.push(y);
  const check = () => { setDone(true); act("answer", Math.abs(guess - it.year) <= 10); };
  return (
    <div className="yr">
      <img className="yr-pic" src={it.img.src} alt="A historical picture" />
      <div className="yr-panel">
        <p className="yr-big" aria-live="polite">{done ? it.year : touched ? guess : "Which year?"}</p>
        <div className={`yr-ruler ${done ? "done" : ""}`}>
          {ticks.map((y) => <i key={y} style={{ left: x(y) }} className={y % (step * 5) === 0 || y === from ? "long" : ""}>{(y % (step * 5) === 0) && <b>{y}</b>}</i>)}
          {done && <span className="gap" style={{ left: x(Math.min(guess, it.year)), width: `${(Math.abs(guess - it.year) / (to - from)) * 100}%` }} />}
          {(touched || done) && <span className="needle" style={{ left: x(guess) }} />}
          {done && <span className="true" style={{ left: x(it.year) }} />}
          {!done && <input type="range" min={from} max={to} value={guess} aria-label="Year" onPointerDown={() => setTouched(true)} onChange={(e) => { setTouched(true); setGuess(+e.target.value); }} />}
        </div>
        {done ? <p className="yr-said"><b>{yearNote(guess, it.year)}</b> {it.caption}</p>
          : <button className="yr-btn" disabled={!touched} onClick={check}>{touched ? "That's my guess" : "Move along the ruler"}</button>}
      </div>
    </div>
  );
}
