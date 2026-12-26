import React, { useEffect, useReducer, useRef } from "react";
import { dispatch, getState } from "../../store.js";
import { act } from "../../activity/tracker.js";
import { makeRng } from "../../lib/rng.js";
import { inr } from "./num.js";
import { ROUND_MS, newRound, nextSum, tally, press, outcome, compare, finishRound } from "./progress.js";
import T from "./Num.jsx";
import Pad from "./Pad.jsx";

const SECONDS = ROUND_MS / 1000;
const every = (n, step) => Array.from({ length: Math.floor(n / step) }, (_, i) => (i + 1) * step);
const solved = ({ q, a }) => (q.includes("?") ? q.replace("?", inr(a)) : `${q} = ${inr(a)}`);
const secs = (ms) => `${Math.max(1, Math.round(ms / 1000))} s`;

/** The tape that is the time: its free end is 0, and what still hangs in the picture is what is left. */
function TimeTape({ running, round }) {
  return (
    <div className="mx-time" role="img" aria-label="Sixty seconds, as a measuring tape">
      <div key={round} className={`mx-tape mx-left ${running ? "pull" : ""}`} style={{ "--n": SECONDS, animationDuration: `${ROUND_MS}ms` }}>
        {every(SECONDS - 1, 5).map((s) => <b key={s} className={s <= 10 ? "low" : ""} style={{ right: `${(s / SECONDS) * 100}%` }}>{s}</b>)}
      </div>
    </div>
  );
}

/** This round and your best, both measured on the same tape. */
function ScoreTape({ n, best }) {
  const long = Math.max(20, Math.ceil((Math.max(n, best || 0) + 3) / 5) * 5), step = long > 40 ? 10 : 5;
  return (
    <div className="mx-score" role="img" aria-label={best ? `${n} this time, ${best} at your best before` : `${n} this time`}>
      <div className="mx-tape mx-right" style={{ "--n": Math.max(1, n), width: `${(n / long) * 100}%` }}>
        {every(n, step).filter((s) => s < n - step * 0.3).map((s) => <b key={s} style={{ left: `${(s / n) * 100}%` }}>{s}</b>)}
      </div>
      {best > 0 && <span className="mx-chalk" style={{ left: `${(best / long) * 100}%` }}><i />{best}</span>}
    </div>
  );
}

/** Rapid fire: it waits for a tap, then sixty seconds of sums. Swiping away ends it, and nothing is counted. */
export default function Sprint({ card, state, active }) {
  // phase: ready, run, end. In a ref, because taps come faster than pictures.
  const g = useRef({ phase: card.data.result ? "end" : "ready", result: card.data.result || null, no: 0 });
  const [, draw] = useReducer((x) => x + 1, 0);
  const clock = useRef(0);
  const { phase, round, sum, typed, wrong, result, before } = g.current;

  const stop = () => { clearTimeout(clock.current); if (g.current.phase === "run") { g.current = { phase: "ready", no: g.current.no + 1 }; draw(); } };
  useEffect(() => { if (!active) stop(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden") stop(); };
    document.addEventListener("visibilitychange", f);
    return () => { document.removeEventListener("visibilitychange", f); clearTimeout(clock.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const next = (r) => { const s = nextSum(r.rng, r); Object.assign(g.current, { round: r, sum: s, typed: "", wrong: false, slips: 0, at: performance.now() }); };
  const start = () => {
    clearTimeout(clock.current);
    act("sprint");
    g.current = { phase: "run", no: g.current.no + 1, before: null };
    next({ ...newRound(getState().maths), rng: makeRng((Date.now() ^ (Math.random() * 2 ** 31)) >>> 0) });
    clock.current = setTimeout(end, ROUND_MS);
    draw();
  };
  const end = () => {
    const { round: r, no } = g.current, out = outcome(r);
    const res = { ...out, said: compare(out, getState().maths.best), best: getState().maths.best?.n || 0 };
    dispatch((s) => finishRound(s, r));
    card.data = { ...card.data, result: res };
    g.current = { phase: "end", no, result: res };
    draw();
  };
  const key = (k) => {
    const n = g.current;
    if (n.phase !== "run") return;
    const ms = performance.now() - n.at, log = (how) => { const r = tally(n.round, n.sum, how); n.before = { q: n.sum.q, a: n.sum.a, skipped: how.skipped }; next({ ...r, rng: n.round.rng }); };
    if (k === "skip") log({ ms, slips: n.slips, skipped: true });
    else {
      const p = press(n.typed, k, n.sum.a);
      if (p.right) log({ ms, slips: n.slips });
      else Object.assign(n, { typed: p.typed, wrong: p.wrong, slips: n.slips + (p.wrong ? 1 : 0) });
    }
    draw();
  };

  if (phase === "end") {
    return (
      <div className="mx mx-sprint end" data-nolike>
        <div className="mx-result">
          <p className="mx-huge">{result.n}<span>right in a minute</span></p>
          {result.n > 0 && <ScoreTape n={result.n} best={result.best} />}
          <p className="mx-said">{result.said}</p>
        </div>
        {result.slow.length > 0 && (
          <div className="mx-slow">
            <h3>{result.slow.length > 1 ? "These took longest" : "This took longest"}</h3>
            <ul>{result.slow.map((s) => (
              <li key={s.q}>
                <p><b><T>{solved(s)}</T></b><small>{s.skipped ? "skipped" : secs(s.ms)}</small></p>
                {s.way && <p className="mx-way"><T>{s.way}</T></p>}
              </li>
            ))}</ul>
          </div>
        )}
        <button className="mx-pocket mx-go" onClick={start}>Again</button>
      </div>
    );
  }
  const running = phase === "run", best = state.maths.best;
  const showing = running ? (typed ? inr(Number(typed)) : "") : "";
  return (
    <div className={`mx mx-sprint ${phase}`} data-nolike={running || undefined}>
      <TimeTape running={running} round={g.current.no} />
      {running ? (
        <div className="mx-play">
          <p className={`mx-before ${before?.skipped ? "skipped" : ""}`} aria-hidden="true">{before && <T>{solved(before)}</T>}</p>
          <p className="mx-sum" style={{ "--long": sum.q.length }} aria-live="polite"><T>{sum.q}</T></p>
          <p className={`mx-typed ${wrong ? "wrong" : ""}`}>{showing || "\u200b"}</p>
        </div>
      ) : (
        <div className="mx-intro">
          <h2>Sixty seconds of sums</h2>
          <p>A right answer is taken as soon as it is complete. The sums follow your pace.</p>
          {best && <p className="mx-best">Your best is {best.n}.</p>}
        </div>
      )}
      {running ? <Pad onKey={key} active={active} /> : <button className="mx-pocket mx-go tall" onClick={start}>Start</button>}
    </div>
  );
}
