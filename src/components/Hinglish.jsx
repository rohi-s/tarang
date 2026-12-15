import React, { useState } from "react";
import { act } from "../activity/tracker.js";

/**
 * Hinglish (Roman script) for a card's explanation, when its data has `hi`. Starts from the setting
 * (Settings → Explanations); the chip flips just this card.
 */
export function useHinglish(card, state) {
  const has = !!card.data?.hi;
  const [on, setOn] = useState(!!state.settings.hinglish);
  const hi = has && on;
  return {
    has, hi,
    toggle: () => { act(on ? "english" : "hinglish"); setOn(!on); },
    body: (d) => (hi && d.hi.body) || d.body,
    explain: (d) => (hi && d.hi.explain) || d.explain,
  };
}

export function LangChip({ lang }) {
  if (!lang.has) return null;
  return (
    <button className="chip-btn lang-chip" aria-pressed={lang.hi} onClick={lang.toggle}>
      {lang.hi ? "In English" : "Hinglish mein samjhao"}
    </button>
  );
}
