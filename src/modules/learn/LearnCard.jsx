import React, { useEffect, useRef, useState } from "react";
import { playSeq, isMuted } from "../../audio/engine.js";
import Staff from "../../components/Staff.jsx";
import { T } from "../../strings.js";
import { TAALS } from "../../data/taals.js";
import { saMidi, midiToHz } from "../../lib/music.js";
import { playTheka } from "../../audio/instruments.js";
import { GRID_STROKES, thekaCols } from "../make/patterns.js";
import { thekaRows } from "./teach.js";
import RaagPath from "./RaagPath.jsx";
import TaalWheel from "./TaalWheel.jsx";
import "./learn.css";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback, TeachRating, KnownBadge } from "../../components/MemoryBits.jsx";
import { useHinglish, LangChip } from "../../components/Hinglish.jsx";

/** A taal's theka by vibhag, with its marks (× 2 0 3): saved cards from before the wheel. */
function Theka({ id }) {
  return (
    <div className="theka">
      {thekaRows(TAALS[id]).map((v, i) => (
        <div key={i} className="vibhag"><span className="mark">{v.mark}</span>{v.bols.map((b, j) => <span key={j} className="bol">{b}</span>)}</div>
      ))}
    </div>
  );
}

function SargamRows({ rows }) {
  return rows.map((r, i) => (
    <div key={i} className="sargam-block">
      {r.title && <p className="row-title">{r.title}</p>}
      <div className="sargam-row">{r.cells.map((x, j) => <span key={j} className="sw"><b>{x.s}</b><small>{x.w}</small></span>)}</div>
    </div>
  ));
}

/** 💡 A teach card: a small piece of theory, with a quick check on it a few cards later. */
function TeachView({ card, state, active }) {
  const d = card.data;
  const [playing, setPlaying] = useState(false);
  const group = useRef(null);
  const lang = useHinglish(card, state);
  const muted = state.settings.muted;
  const [now, setNow] = useState(-1); // the note or matra that sounds
  const beat = useRef(null);
  const follow = (at) => { // at: when each one starts, in ms
    const t0 = performance.now();
    const tick = () => {
      const i = at.findLastIndex((ms) => performance.now() - t0 >= ms);
      setNow(i);
      if (i < at.length - 1) beat.current = setTimeout(tick, Math.max(10, at[i + 1] - (performance.now() - t0)));
    };
    tick();
  };
  const stop = () => { clearTimeout(beat.current); setNow(-1); group.current?.stop(); group.current = null; setPlaying(false); };
  useEffect(() => { if (!active) stop(); }, [active]);
  useEffect(() => stop, []);
  const hear = () => {
    if (playing) return stop();
    if (isMuted()) return;
    act("hear");
    if (taal) {
      const cols = thekaCols(taal);
      group.current = playTheka(cols, GRID_STROKES.map((x) => x.id), midiToHz(saMidi(state.settings.sa)), 96, { onDone: stop });
      follow(Array.from({ length: cols.length * 2 }, (_, i) => 80 + i * (60000 / 96)));
    } else {
      group.current = playSeq(d.sound.seq, { bpm: d.sound.bpm, onDone: stop });
      let ms = 60;
      follow(d.sound.seq.map(([, beats]) => { const at = ms; ms += (beats * 60000) / d.sound.bpm; return at; }));
    }
    setPlaying(true);
  };
  const taal = d.wheel || d.theka;
  const canHear = d.sound || (taal && TAALS[taal].bols.every((b) => b.strokes.length === 1));
  return (
    <div className="learn teach">
      <p className="kicker">💡 Learn <KnownBadge card={card} state={state} /></p>
      <h2 className="prompt">{d.title}</h2>
      {d.raag && <RaagPath raag={d.raag} sa={state.settings.sa} now={now} />}
      {d.wheel && <TaalWheel id={d.wheel} now={now < 0 ? -1 : now % TAALS[d.wheel].matras} />}
      {d.staff && <Staff keySig={d.staff.keySig} notes={d.staff.notes} />}
      {d.sargam && <SargamRows rows={[{ cells: d.sargam }]} />}
      {d.sargamRows && <SargamRows rows={d.sargamRows} />}
      <ul className="facts">{lang.body(d).map((l, i) => <li key={i}>{l}</li>)}</ul>
      <LangChip lang={lang} />
      {d.theka && <Theka id={d.theka} />}
      {canHear && !muted && <button className="btn ghost" onClick={hear}>{playing ? T.stop : taal ? "▶ Hear the theka" : T.hear}</button>}
      {canHear && muted && <p className="hint">{T.soundOffHint}</p>}
      <TeachRating card={card} />
    </div>
  );
}

/** 🎻 Learn: a question with options; the answer and its "why" appear after you choose. */
export default function LearnCard(props) {
  return props.card.data.teach ? <TeachView {...props} /> : <Question {...props} />;
}

function Question({ card, state, active }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const lang = useHinglish(card, state);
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
    act("hear");
    setPlaying(what);
  };

  const choose = (i) => {
    if (done) return;
    setPicked(i);
    setFb(answerCard(card, i === d.answer, shownAt));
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
      {card.check && <p className="again">Quick check on something from a few cards ago.</p>}
      {card.review && <p className="again">Review: do you still remember this one?</p>}
      <h2 className="prompt">{d.prompt}</h2>

      {d.staff && <Staff keySig={d.staff.keySig} notes={d.staff.notes} />}
      {d.sargam && (
        <div className="sargam-row">
          {d.sargam.map((x, i) => <span key={i} className="sw"><b>{x.s}</b><small>{x.w}</small></span>)}
        </div>
      )}
      {d.theka && <TaalWheel id={d.theka} hidden={!done} />}
      {d.sargamRows && <SargamRows rows={d.sargamRows} />}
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
          <b>{right ? "Yes! " : "Not quite. "}</b>{lang.explain(d)}
        </div>
      )}
      {done && <LangChip lang={lang} />}
      {done && <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />}
      {done && <p className="swipe-hint">↑ {T.swipe}</p>}
    </div>
  );
}
