import React from "react";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** 🌱 What you've learned this week: growth only, no streaks. Numbers come from lib/memory.js. */
export default function YouCard({ card }) {
  const d = card.data;
  const headline = d.learned
    ? `You learned ${plural(d.learned, "thing")} ✓ this week`
    : d.met
      ? `You met ${plural(d.met, "new thing")} this week`
      : "Your week so far";
  return (
    <div className="you">
      <p className="kicker">🌱 What you've learned</p>
      <h2 className="prompt">{headline}</h2>
      {d.learnedList.length > 0 && <p className="you-learned">✓ {d.learnedList.join(" · ")}</p>}

      {d.groups.length > 0 && (
        <ul className="you-groups">
          {d.groups.map((g) => (
            <li key={g.id}>
              <b>{g.label}</b>
              <span>
                {[g.learned && `${g.learned} learned ✓`, g.once && `${g.once} remembered once`, g.met && `${g.met} new`].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}

      <ul className="facts">
        {d.once > 0 && <li>{plural(d.once, "thing")} remembered once: each comes back on another day to become learned ✓.</li>}
        {!d.learned && <li>Learned ✓ means you remembered it on two different days, so the first ones show up after tomorrow's checks.</li>}
        {d.review > 0 && <li>{plural(d.review, "thing")} due for a refresher: they'll come up in the next cards.</li>}
        {d.tricky.length > 0 && <li>Still tricky: {d.tricky.join(", ")}. They come back a little more often.</li>}
        {d.chess && <li>Puzzle level: {d.chess.from} → {d.chess.to} ({plural(d.chess.puzzles, "puzzle")} this week).</li>}
      </ul>
      <p className="swipe-hint">↑ Keep going</p>
    </div>
  );
}
