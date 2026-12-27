import React, { useMemo, useState } from "react";
import { dispatch } from "../../store.js";
import { readCard, rateTeach } from "../../lib/state.js";
import { act } from "../../activity/tracker.js";
import { useHinglish } from "../../components/Hinglish.jsx";
import { inr, measure } from "./num.js";
import { frame } from "./figure.js";
import { press } from "./progress.js";
import T from "./Num.jsx";
import Figure from "./Figure.jsx";
import Pad, { Go } from "./Pad.jsx";
import Verdict from "./Verdict.jsx";

const solved = ({ q, a }) => (q.includes("?") ? q.replace("?", inr(a)) : `${q} = ${inr(a)}`);
const EMPTY = { typed: "", how: null, slips: 0 }; // how: see Verdict.jsx

/**
 * A shortcut: shown by doing it, one tap at a time, then two or three numbers to try. Only once it was gone through to
 * the end is it "read", and its quick check comes a few cards later; stopped half way, it is as if it never came.
 */
export default function Trick({ card, state, active }) {
  const d = card.data, last = d.body.length - 1;
  const [at, setAt] = useState(0); // the step; one past the last: trying it
  const [tries, setTries] = useState([]); // { ok } for each number tried
  const [typed, setTyped] = useState(EMPTY);
  const lang = useHinglish(card, state);
  const box = useMemo(() => frame(d.figs), [d]);
  const whole = { ...card, data: { ...d, deck: "maths", followUp: d.ask } };

  const go = (to) => {
    act("step");
    if (to > last && at === last) dispatch((s) => readCard(s, whole));
    setAt(to);
  };
  const t = d.tries[tries.length], done = at > last && !t;
  // judged, right or shown: it stays there, with the way to it, until you go on yourself
  const settled = typed.how === "right" || typed.how === "shown";
  const goOn = () => {
    const ok = typed.how === "right" && typed.slips === 0, all = [...tries, { ok }];
    act("try", ok);
    // all right at the first go: the check may wait a little longer
    if (all.length === d.tries.length) dispatch((s) => rateTeach(s, whole, all.every((x) => x.ok)));
    setTries(all);
    setTyped(EMPTY);
  };
  const key = (k) => {
    if (!t || settled || (k === "=" && typed.how === "wrong")) return;
    if (k === "skip") { setTyped({ ...typed, typed: "", how: "shown" }); return; }
    const p = press(typed.typed, k, t.a, typed.how === "wrong");
    setTyped({ typed: p.typed, how: p.right ? "right" : p.wrong ? "wrong" : null, slips: typed.slips + (p.wrong ? 1 : 0) });
  };

  if (at > last) {
    return (
      <div className={`mx mx-trick ${done ? "done" : "trying"}`} data-nolike>
        <h2 className="mx-name"><T>{d.title}</T></h2>
        <p className="mx-rule"><T>{d.rule}</T></p>
        {done ? (
          <>
            <ul className="mx-done">{d.tries.map((x, i) => <li key={i}><p><b><T>{x.text ? measure(x.a, x.unit) : solved(x)}</T></b></p>{x.way.map((w) => <p className="mx-way" key={w}><T>{w}</T></p>)}</li>)}</ul>
            <p className="mx-later">One like these comes back in a few cards.</p>
            <Go wait={700} onGo={() => { setAt(0); setTries([]); }} active={active}>Show it again</Go>
          </>
        ) : (
          <>
            <div className="mx-play">
              <p className="mx-before">{`${tries.length + 1} of ${d.tries.length}`}</p>
              {t.text ? <p className="mx-ask"><T>{t.text}</T></p> : <p className="mx-sum" style={{ "--long": t.q.length }}><T>{t.q}</T></p>}
              <Verdict typed={typed.typed} answer={t.a} how={typed.how} slips={typed.slips} />
              <p className="mx-way">{settled && t.way.map((w, i) => <span key={i} className="mx-line"><T>{w}</T></span>)}</p>
            </div>
            {settled ? <Go tall wait={450} onGo={goOn} active={active}>{tries.length + 1 < d.tries.length ? "Next one" : "Done"}</Go> : <Pad onKey={key} skip="Show me" active={active} />}
          </>
        )}
      </div>
    );
  }
  return (
    <div className="mx mx-trick steps">
      <h2 className="mx-name"><T>{d.title}</T></h2>
      {d.text ? <p className="mx-ask"><T>{d.text}</T></p> : <p className="mx-sum" style={{ "--long": d.q.length }}><T>{d.q}</T></p>}
      <Figure fig={d.figs[at]} box={box} label={d.body[at]} />
      <p className="mx-say" aria-live="polite" lang={lang.hi ? "hi-Latn" : "en"}><T>{lang.body(d)[at]}</T></p>
      <div className="mx-steps">
        {at > 0 ? <button onClick={() => go(at - 1)}>Back</button> : <button onClick={lang.toggle} aria-pressed={lang.hi}>{lang.hi ? "In English" : "Hinglish mein"}</button>}
        <button className="mx-next" onClick={() => go(at + 1)}>{at < last ? "Next" : "Try it"}</button>
      </div>
    </div>
  );
}
