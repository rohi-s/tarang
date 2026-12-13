import React, { useEffect, useRef, useState } from "react";
import { dispatch } from "../../store.js";
import { answer } from "../../lib/state.js";
import { playSeq, isMuted } from "../../audio/engine.js";
import Staff from "../../components/Staff.jsx";
import { T } from "../../strings.js";

/** 🎻 Learn: a question with options; the answer and its "why" appear after you choose. */
export default function LearnCard({ card, state, active }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const [playing, setPlaying] = useState(null);
  const group = useRef(null);
  const muted = state.settings.muted;
  const done = picked !== null;
  const right = done && picked === d.answer;

  const stop = () => { group.current?.stop(); group.current = null; setPlaying(null); };
  useEffect(() => { if (!active) stop(); }, [active]);
  useEffect(() => stop, []);

  const play = (what, seq, bpm) => {
    stop();
    if (isMuted()) return;
    group.current = playSeq(seq, { bpm, onDone: () => setPlaying(null) });
    setPlaying(what);
  };

  const choose = (i) => {
    if (done) return;
    setPicked(i);
    dispatch((s) => answer(s, card, i === d.answer));
  };

  const optClass = (i) => {
    if (!done) return "opt";
    if (i === d.answer) return "opt right";
    if (i === picked) return "opt wrong";
    return "opt dim";
  };
  const long = d.options.some((o) => o.length > 14);

  return (
    <div className="learn">
      {card.again && <p className="again">You missed this one earlier. Try again?</p>}
      <h2 className="prompt">{d.prompt}</h2>

      {d.staff && <Staff keySig={d.staff.keySig} notes={d.staff.notes} />}
      {d.sargam && (
        <div className="sargam-row">
          {d.sargam.map((x, i) => <span key={i} className="sw"><b>{x.s}</b><small>{x.w}</small></span>)}
        </div>
      )}
      {d.staffRows && d.staffRows.map((row, ri) => (
        <Staff key={ri} title={row.title} keySig={row.keySig} notes={row.notes}
          onTap={row.tap && !done ? choose : undefined} tapIndex={row.tap ? picked : undefined}
          marks={row.tap && done ? { [d.answer]: "right", ...(picked !== d.answer ? { [picked]: "wrong" } : {}) } : {}} />
      ))}

      {d.sound && !muted && !d.tones && (
        <button className="btn ghost" onClick={() => (playing ? stop() : play("q", d.sound.seq, d.sound.bpm))}>{playing ? T.stop : T.hear}</button>
      )}
      {d.sound && muted && !d.needsSound && <p className="hint">{T.soundOffHint}</p>}

      {d.tones ? (
        <>
          <button className="btn ghost" onClick={() => (playing === "phrase" ? stop() : play("phrase", d.sound.seq, d.sound.bpm))}>
            {playing === "phrase" ? T.stop : "▶ Play the phrase"}
          </button>
          <div className="tones">
            {d.tones.map((m, i) => (
              <div key={i} className="tone">
                <button className="btn ghost" onClick={() => play(`t${i}`, [[m, 2]], 60)} aria-label={`Hear tone ${i + 1}`}>▶ Tone {i + 1}</button>
                <button className={optClass(i)} onClick={() => choose(i)}>This is Sa</button>
              </div>
            ))}
          </div>
        </>
      ) : d.tapOnly ? (
        <div className="opts row">
          {d.options.map((o, i) => <button key={i} className={optClass(i)} onClick={() => choose(i)}>{o}</button>)}
        </div>
      ) : (
        <div className={`opts ${long ? "" : "grid"}`}>
          {d.options.map((o, i) => <button key={i} className={optClass(i)} onClick={() => choose(i)}>{o}</button>)}
        </div>
      )}

      {done && (
        <div className={`explain ${right ? "yes" : "no"}`} role="status">
          <b>{right ? "Yes! " : "Not quite. "}</b>{d.explain}
        </div>
      )}
      {done && <p className="swipe-hint">↑ {T.swipe}</p>}
    </div>
  );
}
