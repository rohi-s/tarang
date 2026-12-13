import React, { useState } from "react";

/** 🌿 The "nice session" card: no streaks, no guilt, just an honest nudge. */
export default function BreakCard({ card, onNext }) {
  const [bye, setBye] = useState(false);
  return (
    <div className="break">
      <p className="big">Nice session ✨</p>
      <p className="body">You've been here about {card.data.minutes} minutes. Keep going, or go play the violin for real?</p>
      {bye ? (
        <p className="body">Enjoy your practice. Tarang will be here later. 🎻</p>
      ) : (
        <div className="row-btns">
          <button className="btn" onClick={() => setBye(true)}>🎻 Go play</button>
          <button className="btn ghost" onClick={onNext}>Keep going ↓</button>
        </div>
      )}
    </div>
  );
}
