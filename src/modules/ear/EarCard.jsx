import React, { useEffect, useRef, useState } from "react";
import { playSeq, isMuted } from "../../audio/engine.js";
import { playTheka } from "../../audio/instruments.js";
import { useTanpura } from "../../audio/useTanpura.js";
import { saMidi, midiToHz, SWARA_LONG } from "../../lib/music.js";
import { GRID_STROKES, thekaCols } from "../make/patterns.js";
import { T } from "../../strings.js";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback, TeachRating, KnownBadge } from "../../components/MemoryBits.jsx";
import { useHinglish, LangChip } from "../../components/Hinglish.jsx";

// The drone is on unless you turn it off; that choice lasts for the session.
let droneWanted = true;

/** Plays the card's sound (a note sequence or a theka) and tracks whether it's playing. */
function usePlayer(active, sa) {
  const [playing, setPlaying] = useState(null);
  const group = useRef(null);
  const stop = () => { group.current?.stop(); group.current = null; setPlaying(null); };
  useEffect(() => { if (!active) stop(); }, [active]);
  useEffect(() => stop, []);
  const play = (what, sound, onDone) => {
    stop();
    if (isMuted()) return;
    act("hear");
    const done = () => { group.current = null; setPlaying(null); onDone?.(); };
    if (sound.theka) {
      const cols = thekaCols(sound.theka);
      group.current = playTheka(cols, GRID_STROKES.map((x) => x.id), midiToHz(saMidi(sa)), sound.bpm, { rounds: cols.length <= 8 ? 3 : 2, onDone: done });
    } else {
      group.current = playSeq(sound.seq, { bpm: sound.bpm, onDone: done });
    }
    if (group.current) setPlaying(what);
  };
  return { playing, play, stop };
}

/** Plays once by itself shortly after the card comes on screen (not again if you come back to it). */
function useAutoPlay(active, muted, go) {
  const played = useRef(false);
  useEffect(() => {
    if (!active || muted || played.current) return;
    const t = setTimeout(() => { played.current = true; go(); }, 600);
    return () => clearTimeout(t);
  }, [active, muted]);
}

function Drone({ d, state, active }) {
  const muted = state.settings.muted;
  const tanpura = useTanpura({ sa: state.settings.sa, active, muted, volume: 0.09 });
  useEffect(() => { if (active && !muted && d.drone && droneWanted) tanpura.start(); }, [active, muted]);
  if (!d.drone) return null;
  const toggle = () => { droneWanted = !tanpura.on; act(droneWanted ? "droneOn" : "droneOff"); tanpura.toggle(); };
  return <button className={`chip-btn ${tanpura.on ? "on" : ""}`} aria-pressed={tanpura.on} onClick={toggle}>Tanpura {tanpura.on ? "on" : "off"}</button>;
}

/** 💡 Hear a swara (or a komal pair) before you're asked about it. */
function TeachView({ card, state, active }) {
  const d = card.data;
  const muted = state.settings.muted;
  const { playing, play, stop } = usePlayer(active, state.settings.sa);
  const lang = useHinglish(card, state);
  useAutoPlay(active, muted, () => play("teach", d.play));
  return (
    <div className="learn teach ear">
      <p className="kicker">💡 Ear <KnownBadge card={card} state={state} /></p>
      <h2 className="prompt">{d.title}</h2>
      <ul className="facts">{lang.body(d).map((l, i) => <li key={i}>{l}</li>)}</ul>
      <LangChip lang={lang} />
      <div className="ear-controls">
        <button className="btn ghost" onClick={() => (playing ? stop() : play("teach", d.play))}>{playing ? T.stop : "▶ Hear it"}</button>
        <Drone d={d} state={state} active={active} />
      </div>
      <TeachRating card={card} />
    </div>
  );
}

/** 👂 Ear: hear something, then say what it was. */
export default function EarCard(props) {
  return props.card.data.teach ? <TeachView {...props} /> : <Question {...props} />;
}

function Question({ card, state, active }) {
  const d = card.data;
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const [picked, setPicked] = useState(null);
  const [taps, setTaps] = useState([0]); // phrase: Sa is given
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const lang = useHinglish(card, state);
  const { playing, play, stop } = usePlayer(active, sa);
  const heard = useRef(false);
  const done = picked !== null;
  const right = done && (d.type === "ear-phrase" ? picked.every((x, i) => x === d.phrase[i]) : picked === d.answer);

  // time the answer from when the sound first finishes, not from when the card appeared
  const playQ = () => play("q", d.play, () => { if (!heard.current) { heard.current = true; shownAt.current = Date.now(); } });
  useAutoPlay(active, muted, playQ);

  const judge = (choice, correct) => {
    stop();
    setPicked(choice);
    setFb(answerCard(card, correct, shownAt));
  };
  const choose = (i) => { if (!done) judge(i, i === d.answer); };
  const tap = (idx) => {
    if (done || taps.length >= d.phrase.length) return;
    const next = [...taps, idx];
    setTaps(next);
    play(`n${next.length}`, { seq: [[saMidi(sa) + idx, 1]], bpm: 100 });
    if (next.length === d.phrase.length) judge(next, next.every((x, i) => x === d.phrase[i]));
  };

  const optClass = (i) => (!done ? "opt" : i === d.answer ? "opt right" : i === picked ? "opt wrong" : "opt dim");
  const compareSeq = (c) => (Array.isArray(c) ? (d.type === "ear-majmin" ? [[c, 2]] : c.map((m) => [m, 1.2])) : [[saMidi(sa), 1], [c, 1.6]]);

  return (
    <div className="learn ear">
      {card.again && <p className="again">You missed this one earlier. Try again?</p>}
      {card.check && <p className="again">Quick check on something from a few cards ago.</p>}
      {card.review && <p className="again">Review: do you still remember this one?</p>}
      <h2 className="prompt">{d.prompt}</h2>
      {d.hint && !done && <p className="hint">{d.hint}</p>}

      <div className="ear-controls">
        <button className="btn ghost" onClick={() => (playing === "q" ? stop() : playQ())}>{playing === "q" ? T.stop : heard.current ? "↺ Again" : "▶ Play"}</button>
        {d.saRef && <button className="btn ghost" onClick={() => play("sa", { seq: [[saMidi(sa), 2]], bpm: 70 })}>Sa</button>}
        <Drone d={d} state={state} active={active} />
      </div>

      {d.type === "ear-phrase" ? (
        <>
          <div className="phrase-slots" aria-label="Your answer">
            {d.phrase.map((x, i) => {
              const v = done ? picked[i] : taps[i];
              const cls = done ? (v === x ? "right" : "wrong") : v != null ? "filled" : "";
              return <span key={i} className={`slot ${cls}`}>{v != null ? SWARA_LONG[v] : "?"}</span>;
            })}
          </div>
          {!done && (
            <>
              <div className="opts grid ear-pool">
                {d.pool.map((p) => <button key={p.idx} className="opt" onClick={() => tap(p.idx)}>{p.long}</button>)}
              </div>
              {taps.length > 1 && <button className="chip-btn" onClick={() => setTaps(taps.slice(0, -1))}>⌫ Undo</button>}
            </>
          )}
        </>
      ) : (
        <div className={`opts ${d.options.some((o) => o.length > 14) ? "" : "grid"}`}>
          {d.options.map((o, i) => <button key={i} className={optClass(i)} onClick={() => choose(i)}>{o}</button>)}
        </div>
      )}

      {done && (
        <div className={`explain ${right ? "yes" : "no"}`} role="status">
          <b>{right ? "Yes! " : "Not quite. "}</b>{lang.explain(d)}
        </div>
      )}
      {done && <LangChip lang={lang} />}
      {done && d.type === "ear-phrase" && !right && (
        <div className="compare">
          <span className="hint">Compare:</span>
          <button className={`chip-btn ${playing === "mine" ? "on" : ""}`} onClick={() => play("mine", { ...d.play, seq: picked.map((x, k) => [saMidi(sa) + x, d.play.seq[k][1]]) })}>▶ Yours</button>
          <button className={`chip-btn ${playing === "real" ? "on" : ""}`} onClick={() => play("real", d.play)}>▶ The phrase</button>
        </div>
      )}
      {done && d.compare && (
        <div className="compare">
          <span className="hint">Compare:</span>
          {d.compare.map((c, i) => (
            <button key={i} className={`chip-btn ${playing === `c${i}` ? "on" : ""}`} onClick={() => play(`c${i}`, { seq: compareSeq(c), bpm: 80 })}>▶ {d.options[i].replace(" (shuddha)", "")}</button>
          ))}
        </div>
      )}
      {done && <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />}
      {done && <p className="swipe-hint">↑ {T.swipe}</p>}
    </div>
  );
}

