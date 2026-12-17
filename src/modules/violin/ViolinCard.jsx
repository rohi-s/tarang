import React, { useEffect, useRef, useState } from "react";
import { playSeq, isMuted } from "../../audio/engine.js";
import { T } from "../../strings.js";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback, TeachRating, KnownBadge } from "../../components/MemoryBits.jsx";
import { useHinglish, LangChip } from "../../components/Hinglish.jsx";
import Fingerboard from "./Fingerboard.jsx";
import "./violin.css";

/** Plays a [midi, beats] sequence (bowed voice) and remembers which button started it. */
function usePlayer(active) {
  const [playing, setPlaying] = useState(null);
  const group = useRef(null);
  const stop = () => { group.current?.stop(); group.current = null; setPlaying(null); };
  useEffect(() => { if (!active) stop(); }, [active]);
  useEffect(() => stop, []);
  const play = (what, sound, onDone) => {
    stop();
    if (!sound || isMuted()) return;
    act("hear");
    group.current = playSeq(sound.seq, { bpm: sound.bpm || 80, onDone: () => { group.current = null; setPlaying(null); onDone?.(); } });
    if (group.current) setPlaying(what);
  };
  return { playing, play, stop };
}

const same = (a, s, semis) => a.string === s && a.semis === semis;
const OCT = { "-1": "lower", 1: "upper", 2: "high" };
/** "F♯ (Ga)", with the octave when it matters: "E (upper Sa)", and "E (middle Sa)" when you were asked
 * for upper Sa, so a tap in the wrong octave says why it's wrong. */
const noteText = (c, target) => {
  const w = OCT[c.oct] || (target && target.swara === c.swara && target.oct !== c.oct ? "middle" : "");
  return `${c.western} (${w ? `${w} ${c.swara}` : c.swara})`;
};

/** 🎻 Violin: where a swara sits on the fingerboard, in first position, in many keys. */
export default function ViolinCard(props) {
  const d = props.card.data;
  return d.teach || d.type?.startsWith("teach") ? <TeachView {...props} /> : <Question {...props} />;
}

function Kicker({ d, card, state }) {
  return <p className="kicker">🎻 Violin · {d.keyText}{card && state ? <> <KnownBadge card={card} state={state} /></> : null}</p>;
}

/** 💡 One string in this key: its swaras lit up, then a quick check a few cards later. */
function TeachView({ card, state, active }) {
  const d = card.data;
  const lang = useHinglish(card, state);
  const { playing, play, stop } = usePlayer(active);
  const marks = (d.show || []).map((x) => ({ string: x.string, semis: x.semis, tone: "show", text: x.label, finger: d.board?.[x.string]?.[x.semis]?.finger }));
  return (
    <div className="violin teach learn">
      <Kicker d={d} card={card} state={state} />
      <h2 className="prompt">{d.title}</h2>
      <ul className="facts">{lang.body(d).map((l, i) => <li key={i}>{l}</li>)}</ul>
      <Fingerboard strings={d.strings} tapes={d.tapes} marks={marks} />
      <div className="vn-row">
        <LangChip lang={lang} />
        {d.play && <button className="btn ghost small" onClick={() => (playing ? stop() : play("teach", d.play))}>{playing ? T.stop : T.hear}</button>}
      </div>
      <TeachRating card={card} />
    </div>
  );
}

function Question({ card, state, active }) {
  const d = card.data;
  const muted = state.settings.muted;
  const hear = d.type === "vn-hear";
  const named = d.type === "vn-name";
  const [picked, setPicked] = useState(null); // a spot {string, semis} (find/hear) or an option index (name)
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const lang = useHinglish(card, state);
  const { playing, play, stop } = usePlayer(active);
  const heard = useRef(false);
  const done = picked !== null;
  const right = done && (named ? picked === d.answer : d.answers.some((a) => same(a, picked.string, picked.semis)));
  const target = named ? d.board[d.spot.string][d.spot.semis] : d.board[d.answers[0].string][d.answers[0].semis];

  // vn-hear: plays once by itself shortly after the card comes on screen; the answer is timed from
  // when the sound first ends, not from when the card appeared
  const playQ = () => play("q", d.play, () => { if (!heard.current) { heard.current = true; shownAt.current = Date.now(); } });
  const auto = useRef(false);
  useEffect(() => {
    if (!hear || !active || muted || auto.current) return;
    const t = setTimeout(() => { auto.current = true; playQ(); }, 600);
    return () => clearTimeout(t);
  }, [active, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  const judge = (choice, correct) => {
    stop();
    setPicked(choice);
    setFb(answerCard(card, correct, shownAt));
    // then let them hear where it is
    setTimeout(() => play("note", { seq: [[target.midi, 1.6]], bpm: 80 }), 120);
  };
  const tap = (s, semis) => { if (!done) judge({ string: s, semis }, d.answers.some((a) => same(a, s, semis))); };
  const choose = (i) => { if (!done) judge(i, i === d.answer); };

  // what the board shows
  const marks = [];
  if (named) {
    const c = d.board[d.spot.string][d.spot.semis];
    marks.push(done
      ? { ...d.spot, tone: right ? "right" : "wrong", text: c.western, finger: c.finger }
      : { ...d.spot, tone: "lit", text: "?" });
  } else if (done) {
    if (!right) marks.push({ ...picked, tone: "wrong", text: d.board[picked.string][picked.semis].western });
    for (const a of d.answers) { const c = d.board[a.string][a.semis]; marks.push({ ...a, tone: "right", text: c.western, finger: c.finger }); }
  }
  const labelFor = (s, semis) => {
    const name = `${d.strings[s].name} string`;
    if (!done) return `${name}, ${semis ? `spot ${semis}` : "open"}`;
    const c = d.board[s][semis];
    return `${name}, ${c.fingerText} (${noteText(c)})`;
  };
  const wrongCell = done && !named && !right ? d.board[picked.string][picked.semis] : null;
  const sa = d.board.flat().find((c) => c.swara === "Sa" && c.oct === 0); // for the Sa button

  return (
    <div className="violin learn">
      {card.again && <p className="again">You missed this one earlier. Try again?</p>}
      {card.check && <p className="again">Quick check on something from a few cards ago.</p>}
      {card.review && <p className="again">Review: do you still remember this one?</p>}
      <Kicker d={d} />
      <h2 className="prompt">{d.prompt}{d.type === "vn-find" && d.showWestern && d.note?.western ? <span className="vn-western"> {d.note.western}</span> : null}</h2>
      {hear && (
        <div className="vn-row">
          <button className="btn ghost small" onClick={() => (playing === "q" ? stop() : playQ())}>{playing === "q" ? T.stop : heard.current ? "↺ Play again" : "▶ Play"}</button>
          {sa && <button className="btn ghost small" onClick={() => play("sa", { seq: [[sa.midi, 1.6]], bpm: 70 })}>Sa</button>}
        </div>
      )}

      <Fingerboard strings={d.strings} tapes={d.tapes} marks={marks} onTap={named || done ? undefined : tap} labelFor={labelFor} />

      {named && (
        <div className="opts grid">
          {d.options.map((o, i) => (
            <button key={i} className={!done ? "opt" : i === d.answer ? "opt right" : i === picked ? "opt wrong" : "opt dim"} onClick={() => choose(i)}>{o}</button>
          ))}
        </div>
      )}

      {done && (
        <div className={`explain ${right ? "yes" : "no"}`} role="status">
          <b>{right ? "Yes! " : wrongCell ? `That's ${noteText(wrongCell, d.note)}. ` : "Not quite. "}</b>
          {lang.explain(d)}
        </div>
      )}
      {done && (
        <div className="vn-row">
          <LangChip lang={lang} />
          {wrongCell && <button className={`chip-btn ${playing === "mine" ? "on" : ""}`} onClick={() => play("mine", { seq: [[wrongCell.midi, 1.4]], bpm: 80 })}>▶ Yours</button>}
          <button className={`chip-btn ${playing === "note" ? "on" : ""}`} onClick={() => play("note", { seq: [[target.midi, 1.6]], bpm: 80 })}>▶ {target.western}</button>
        </div>
      )}
      {done && <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />}
    </div>
  );
}
