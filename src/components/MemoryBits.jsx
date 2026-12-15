import React, { useEffect, useRef, useState } from "react";
import { dispatch, getState } from "../store.js";
import { answer, rateRecall, rateTeach } from "../lib/state.js";
import { entryOf, recallNote, status, autoRateNote, SURE_MS } from "../lib/memory.js";
import { act } from "../activity/tracker.js";

/** When this card last came on screen (to time answers). */
export function useShownAt(active) {
  const at = useRef(Date.now());
  useEffect(() => { if (active) at.current = Date.now(); }, [active]);
  return at;
}

/**
 * Answer a quiz card: record it (with how long it took) and keep what memory looked like before,
 * for the note under the explanation. Returns the feedback object for <RecallFeedback>.
 */
export function answerCard(card, correct, shownAt) {
  const topic = card.data?.topics?.[0];
  const before = topic ? entryOf(getState().stats, topic) : null;
  const ms = Date.now() - shownAt.current;
  act("answer", correct);
  dispatch((s) => answer(s, card, correct, Math.random, { ms }));
  // rated: false until you tap a chip yourself (the automatic call is explained, not pre-selected)
  return { before, correct, sure: correct && ms < SURE_MS, ms, rated: false };
}

/** Under the explanation: what this answer did to your memory, and "Knew it" / "Was a guess". */
export function RecallFeedback({ card, state, fb, setFb }) {
  const topic = card.data?.topics?.[0];
  if (!topic || !fb) return null;
  const after = entryOf(state.stats, topic);
  const note = recallNote(fb.before, after, fb);
  const rate = (sure) => {
    if (fb.rated && sure === fb.sure) return;
    act(sure ? "knew" : "guessed");
    if (sure !== fb.sure) dispatch((s) => rateRecall(s, card, sure));
    setFb({ ...fb, sure, rated: true });
  };
  const on = (sure) => fb.rated && fb.sure === sure;
  return (
    <div className="recall">
      {fb.correct && (
        <div className="recall-rate" role="group" aria-label="How sure were you?">
          <button className={`chip-btn ${on(true) ? "on" : ""}`} aria-pressed={on(true)} onClick={() => rate(true)}>Knew it</button>
          <button className={`chip-btn ${on(false) ? "on" : ""}`} aria-pressed={on(false)} onClick={() => rate(false)}>Was a guess</button>
        </div>
      )}
      {fb.correct && !fb.rated && fb.ms != null && <p className="recall-note auto">{autoRateNote(fb.ms, fb.sure)}</p>}
      {note && <p className="recall-note">{note}</p>}
    </div>
  );
}

/** Under a teach card: "Got it" / "Not sure yet" (moves its quick check later or sooner). */
export function TeachRating({ card }) {
  const [rated, setRated] = useState(null);
  if (!card.data?.followUp?.qkey) return null;
  const rate = (sure) => {
    setRated(sure);
    act(sure ? "teachSure" : "teachUnsure");
    dispatch((s) => rateTeach(s, card, sure));
  };
  return (
    <div className="teach-rate">
      {rated === null ? (
        <>
          <button className="chip-btn" onClick={() => rate(true)}>👍 Got it</button>
          <button className="chip-btn" onClick={() => rate(false)}>🤔 Not sure yet</button>
        </>
      ) : (
        <p className="recall-note">{rated ? "Okay. A quick check comes in a few cards; it counts as learned once you remember it on two different days." : "No problem: it comes back sooner, in a few cards."}</p>
      )}
    </div>
  );
}

/** "✓ You know this" / "remembered once" next to a teach card's kicker, from its follow-up topic. */
export function KnownBadge({ card, state }) {
  const topic = card.data?.followUp?.topics?.[0];
  const st = topic ? status(entryOf(state.stats, topic)) : "new";
  if (st === "learned") return <span className="known">✓ you know this one</span>;
  if (st === "once" || st === "review") return <span className="known soft">remembered once</span>;
  if (st === "slipped" || st === "fading") return <span className="known soft">time for a refresher</span>;
  return null;
}
