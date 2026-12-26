import React, { useState } from "react";
import { dispatch } from "../../store.js";
import { reactJoke } from "./pick.js";
import { act } from "../../activity/tracker.js";
import { sizeFor } from "../spark/make.js";
import "./joke.css";

const REACTIONS = [["lol", "😂", "Haha"], ["ok", "🙂", "Okay"], ["meh", "😐", "Meh"]];

/** 😂 A joke by Claude: the setup, tap for the punchline, then how it landed (tunes which kinds come). */
export default function JokeCard({ card, state }) {
  const j = card.data.item;
  const [shown, setShown] = useState(false);
  const size = sizeFor(`${j.setup}${j.punch}`); // both in one size, so that nothing jumps
  const mine = state.jokes?.rated?.[j.id];
  const reveal = () => {
    setShown(true);
    act("punchline");
    if (!state.jokes?.rated?.[j.id]) dispatch((s) => ({ ...s, jokes: reactJoke(s.jokes, j, "seen") }));
  };
  const react = (r) => {
    act("joke", r);
    dispatch((s) => ({ ...s, jokes: reactJoke(s.jokes, j, r) }));
  };
  return (
    <div className="joke">
      {j.naughty && <p className="joke-by">A bit naughty</p>}
      <p className={`joke-setup ${size}`}>{j.setup}</p>
      {!shown ? <button onClick={reveal}>And then?</button> : (
        <>
          <p className={`joke-punch ${size}`}>{j.punch}</p>
          <div className="joke-react" role="group" aria-label="How was it?">
            {REACTIONS.map(([r, emo, label]) => (
              <button key={r} className={mine === r ? "on" : ""} aria-pressed={mine === r} onClick={() => react(r)}>{emo} {label}</button>
            ))}
          </div>
          {mine && mine !== "seen" && <p className="joke-noted">{mine === "lol" ? "More like this one, then." : mine === "meh" ? "Fewer like this one, then." : "Noted."}</p>}
        </>
      )}
    </div>
  );
}
