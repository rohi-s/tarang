import React from "react";
import { dispatch } from "../store.js";
import { setSetting } from "../lib/state.js";
import { SA_CHOICES, pretty, swaraToWestern, SWARA_LONG } from "../lib/music.js";
import { T } from "../strings.js";

export default function Settings({ state }) {
  const sa = state.settings.sa;
  const topics = state.stats.topics;
  const known = Object.keys(topics).length;
  return (
    <div className="page-body">
      <a className="back" href="#/">{T.back}</a>
      <h1>Settings</h1>

      <h2>Your Sa</h2>
      <p className="muted">Every card uses it: sargam names, Western spellings, the keyboard and the tanpura. Scale and key questions also mix in other keys, easy ones first.</p>
      <div className="sa-grid" role="radiogroup" aria-label="Sa">
        {SA_CHOICES.map((x) => (
          <button key={x} role="radio" aria-checked={sa === x} className={sa === x ? "on" : ""} onClick={() => dispatch((s) => setSetting(s, "sa", x))}>{pretty(x)}</button>
        ))}
      </div>
      <p className="muted small">With Sa = {pretty(sa)}: {[0, 2, 4, 5, 7, 9, 11].map((i) => `${SWARA_LONG[i]} ${pretty(swaraToWestern(i, sa))}`).join(" · ")}</p>

      <h2>Your progress</h2>
      <p className="muted">{state.stats.seen} {state.stats.seen === 1 ? "card" : "cards"} seen · {known} music {known === 1 ? "topic" : "topics"} practised · chess puzzles solved: {state.chess?.solved || 0} (puzzle level {state.chess?.rating || 1000}) · {state.saves.length} saved</p>
      <p className="muted small">Everything stays on this phone. No account, no tracking.</p>
    </div>
  );
}
