import React, { useState } from "react";
import { useShownAt, answerCard, RecallFeedback } from "../../components/MemoryBits.jsx";
import { size } from "./num.js";
import T from "./Num.jsx";
import { Mark } from "./Verdict.jsx";

/**
 * One question, four options on pieces of tape as long as their numbers. Also the quick check on a shortcut. An answer
 * moves nothing: the pieces stay where they are, marked right or wrong, and the way to it comes in below them.
 */
export default function Quick({ card, state, active }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const [fb, setFb] = useState(null);
  const [took, setTook] = useState(0);
  const shownAt = useShownAt(active);
  const done = picked !== null, right = picked === d.answer, most = Math.max(...d.values.map(size));
  const choose = (i) => {
    if (done) return;
    const ms = Date.now() - shownAt.current;
    setPicked(i);
    setTook(Math.max(1, Math.round(ms / 1000)));
    // these are worked out, so a right answer that took its time is still a right one: the clock is only told
    const start = { current: Date.now() - Math.min(ms, 4000) };
    setFb({ ...answerCard(card, i === d.answer, start), ms: null });
  };
  const again = card.again ? "You missed this one earlier." : card.check ? "From a few cards ago." : card.review ? "Do you still have this one?" : null;
  const time = `${took} ${took === 1 ? "second" : "seconds"}`;
  const long = (i) => `${34 + 62 * Math.sqrt(size(d.values[i]) / most)}%`;
  return (
    <div className={`mx mx-quick ${done ? "done" : ""}`}>
      <div className="mx-question">
        {again && <p className="mx-again">{again}</p>}
        {d.text ? <h2 className={`mx-ask ${d.text.length < 130 ? "short" : ""}`}><T>{d.text}</T></h2> : <h2 className="mx-sum" style={{ "--long": d.q.length }}><T>{d.q}</T></h2>}
      </div>
      <div className="mx-options">
        {d.options.map((o, i) => {
          const how = !done ? "" : i === d.answer ? "right" : i === picked ? "wrong" : "rest";
          return (
            <button key={o} className={how} disabled={done} onClick={() => choose(i)}>
              <span className="mx-tape mx-piece" style={{ width: long(i) }}><b><T>{o}</T></b></span>
              {(how === "right" || how === "wrong") && <Mark right={how === "right"} />}
            </button>
          );
        })}
      </div>
      {done && (
        <div className="mx-answer" role="status">
          <h3>{right ? `Right, in ${time}` : <>It is <T>{d.options[d.answer]}</T></>}</h3>
          <ol>{d.way.map((w) => <li key={w}><T>{w}</T></li>)}</ol>
          {d.rule && <p className="mx-rule"><T>{d.rule}</T></p>}
          {!right && <p className="mx-took">You took {time}.</p>}
          <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />
        </div>
      )}
    </div>
  );
}
