import React, { useCallback, useEffect, useRef, useState } from "react";
import { dispatch, getState } from "../store.js";
import { practised, setSetting } from "../lib/state.js";
import { meet } from "../lib/memory.js";
import { makeRng } from "../lib/rng.js";
import { playSeq, isMuted, stopAll } from "../audio/engine.js";
import { playTheka } from "../audio/instruments.js";
import { useTanpura } from "../audio/useTanpura.js";
import { useMicPitch } from "../audio/useMicPitch.js";
import { saMidi, midiToHz, SWARA_LONG, swaraToWestern, pretty } from "../lib/music.js";
import { centsOff } from "../lib/pitch.js";
import { GRID_STROKES, thekaCols } from "../modules/make/patterns.js";
import { EXERCISES, exerciseById, newSitting, nextQuestion, afterAnswer, poolFor, known } from "../modules/ear/practice.js";
import { act } from "../activity/tracker.js";
import "./ear-practice.css";

const NEXT_MS = 1000; // after a right answer
const IN_TUNE = 25, HOLD_MS = 700; // cents either side, and how long, for "Play or sing it"
const NATURAL = [0, 2, 4, 5, 7, 9, 11], ALTERED = [[1, 2], [3, 4], [6, 8], [8, 10], [10, 12]]; // [swara, column]
const SHORT = ["Sa", "Re", "Re", "Ga", "Ga", "Ma", "Ma", "Pa", "Dha", "Dha", "Ni", "Ni"];
const ASK = {
  swara: "Which swara is it?", komal: "Which of the two is it?", phrase: "Tap the phrase you hear", interval: "Which interval is it?",
  chord: "Major or minor?", raag: "Which raag is it?", taal: "Which taal is it?",
};
const DRONE = new Set(["swara", "komal", "phrase", "raag"]);

// One octave of a string, Sa at the open end: a swara lies where a finger would stop it, closer together going up.
const xOf = (semis) => 22 + 316 * 2 * (1 - 2 ** (-semis / 12));

/** The string, with what was asked and what you answered at their places on it. */
function StringView({ pool, right, wrong, notes, target, live, held }) {
  return (
    <svg className="ep-string" viewBox="0 0 360 92" role="img" aria-label={right != null ? `${SWARA_LONG[right % 12]} on the string` : "One octave of a string"}>
      <line x1="22" y1="50" x2="338" y2="50" />
      {[0, 12].map((i) => <g key={i} className="end"><line x1={xOf(i)} y1="38" x2={xOf(i)} y2="62" /><text x={xOf(i)} y="82">Sa</text></g>)}
      {pool.filter((i) => i).map((i) => <circle key={i} className="spot" cx={xOf(i)} cy="50" r="2.6" />)}
      {target != null && <><circle className="target" cx={xOf(target)} cy="50" r="15" />
        <circle className="held" cx={xOf(target)} cy="50" r="15" pathLength="1" strokeDasharray={`${held} 1`} transform={`rotate(-90 ${xOf(target)} 50)`} /></>}
      {live != null && <circle className={`live ${held ? "in" : ""}`} cx={Math.max(8, Math.min(352, xOf(live)))} cy="50" r="7" />}
      {notes?.map((i, k) => <circle key={k} className={`note ${k === notes.length - 1 ? "now" : ""}`} cx={xOf(i)} cy="50" r={k === notes.length - 1 ? 9 : 6} />)}
      {wrong != null && <g className="wrong"><circle cx={xOf(wrong)} cy="50" r="8" /><text x={xOf(wrong)} y="82">{SHORT[wrong]}</text></g>}
      {right != null && <g className="right"><circle cx={xOf(right)} cy="50" r="10" /><text x={xOf(right)} y="26">{SWARA_LONG[right]}</text></g>}
    </svg>
  );
}

/** The twelve swaras, always in the same place, komal and tivra above. */
function Pad({ sa, stats, open, right, wrong, glow, chosen, onKey }) {
  const key = (i, col) => {
    const k = known(stats, i);
    const usable = open.has(i);
    const cls = ["ep-key", ALTERED.some(([a]) => a === i) ? "alt" : "", i === right ? "right" : "", i === wrong ? "wrong" : "", i === glow ? "glow" : "", chosen?.has(i) ? "chosen" : ""].filter(Boolean).join(" ");
    return (
      <button key={i} className={cls} style={{ gridColumn: `${col} / span 2` }} disabled={!usable} aria-pressed={chosen ? chosen.has(i) : undefined}
        aria-label={`${SWARA_LONG[i]}${k != null ? `, ${Math.round(k * 100)} % known by ear` : ""}`} onClick={() => onKey(i)}>
        {SWARA_LONG[i].includes(" ") && <small>{SWARA_LONG[i].split(" ")[0]}</small>}
        <b>{SHORT[i]}</b>
        <span className="w">{pretty(swaraToWestern(i, sa))}</span>
        {k != null && i !== 0 && <i className="known-bar" style={{ transform: `scaleX(${k})` }} />}
      </button>
    );
  };
  return (
    <div className="ep-pad">
      <div className="ep-row">{ALTERED.map(([i, c]) => key(i, c))}</div>
      <div className="ep-row">{NATURAL.map((i, n) => key(i, n * 2 + 1))}</div>
    </div>
  );
}

/** 👂 Ear training: one question after another, on one screen. */
export default function EarPractice({ state }) {
  const { sa, muted } = state.settings;
  const ex = exerciseById(state.ear.ex);
  const [step, setPhase] = useState("idle"); // idle · choose · intro · ask · right · wrong
  const [asked, setQ] = useState(null);
  // just after a switch the question on hand still belongs to the exercise before: wait for the next
  const q = asked?.ex === ex.id ? asked : null;
  const phase = q || step === "idle" || step === "choose" ? step : "wait";
  const [picked, setPicked] = useState(null);
  const [taps, setTaps] = useState([0]);
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState(null);
  const sitting = useRef(newSitting());
  const rng = useRef(makeRng(Date.now() >>> 0));
  const sound = useRef(null);
  const timer = useRef(0);
  const heardAt = useRef(0);
  const saHz = midiToHz(saMidi(sa));
  const started = phase !== "idle" && phase !== "choose";
  const drone = useTanpura({ sa, active: started && DRONE.has(ex.id), muted, volume: 0.09 });
  const pool = poolFor(state.stats, ex.chooses ? state.ear.swaras : null);
  const setEar = (patch) => dispatch((s) => ({ ...s, ear: { ...s.ear, ...patch } }));

  const hush = useCallback(() => { clearTimeout(timer.current); sound.current?.stop(); sound.current = null; setPlaying(false); }, []);
  const play = useCallback((what, onDone) => {
    sound.current?.stop();
    if (isMuted()) return;
    const done = () => { sound.current = null; setPlaying(false); onDone?.(); };
    if (what.theka) {
      const cols = thekaCols(what.theka);
      sound.current = playTheka(cols, GRID_STROKES.map((x) => x.id), midiToHz(saMidi(getState().settings.sa)), what.bpm, { rounds: cols.length <= 8 ? 3 : 2, onDone: done });
    } else sound.current = playSeq(what.seq, { bpm: what.bpm, onDone: done });
    setPlaying(!!sound.current);
  }, []);

  const ask = useCallback(() => {
    hush();
    const s = getState();
    const next = nextQuestion(rng.current, { ex: s.ear.ex, stats: s.stats, sa: s.settings.sa, swaras: s.ear.swaras, sitting: sitting.current });
    setQ({ ...next, ex: s.ear.ex }); setPicked(null); setTaps([0]);
    setPhase(next.intro ? "intro" : "ask");
    heardAt.current = 0;
    timer.current = setTimeout(() => play(next.play, () => { heardAt.current ||= Date.now(); }), 250);
  }, [hush, play]);

  const begin = () => {
    if (muted) dispatch((s) => setSetting(s, "muted", false));
    // the engine learns of it with the next render
    setTimeout(ask, muted ? 60 : 0);
  };
  const stop = useCallback((to = "idle") => { hush(); setPhase(to); setQ(null); }, [hush]);

  // another exercise begins at once when one was running
  const choose = (id) => {
    if (id === ex.id) return;
    act("exercise");
    setEar({ ex: id });
    sitting.current = newSitting();
    if (started) setTimeout(ask, 0); else stop();
  };

  useEffect(() => { if (started && DRONE.has(ex.id) && state.ear.drone && !muted) drone.start(); }, [started, ex.id, state.ear.drone, muted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (muted && started) stop(); }, [muted]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden") { stop(); stopAll(); } };
    document.addEventListener("visibilitychange", f);
    return () => { document.removeEventListener("visibilitychange", f); hush(); };
  }, [stop, hush]);

  const settle = (choice, correct) => {
    const ms = heardAt.current ? Date.now() - heardAt.current : 0;
    act("answer", correct);
    sitting.current = afterAnswer(sitting.current, q, correct);
    dispatch((s) => practised(s, q.topics, correct, { ms }));
    setPicked(choice);
    setPhase(correct ? "right" : "wrong");
    // names worth a look stay until you go on
    if (correct && !["raag", "taal"].includes(ex.id)) { clearTimeout(timer.current); timer.current = setTimeout(ask, NEXT_MS); }
    if (!correct && q.swara != null) play({ seq: [[saMidi(sa), 0.8], [saMidi(sa) + choice, 1.3], [null, 0.5], [saMidi(sa), 0.8], [saMidi(sa) + q.swara, 1.8]], bpm: 80 });
  };
  const note = (i, beats = 1) => play({ seq: [[saMidi(sa) + i, beats]], bpm: 80 });

  const onKey = (i) => {
    if (phase === "choose") {
      if (i === 0) return;
      const d = new Set(draft);
      if (d.has(i)) d.delete(i); else d.add(i);
      setDraft(d);
      if (!muted) play({ seq: [[saMidi(sa), 0.7], [saMidi(sa) + i, 1.2]], bpm: 90 });
      return;
    }
    if (phase === "intro") { if (i === q.swara) { act("answer", true); setPhase("ask"); hush(); timer.current = setTimeout(ask, 500); dispatch((s) => ({ ...s, stats: meet(s.stats, q.topics, Date.now()) })); } else note(i); return; }
    if (phase !== "ask") { note(i); return; }
    if (ex.id === "phrase") {
      const next = [...taps, i];
      setTaps(next);
      note(i, 0.8);
      if (next.length === q.phrase.length) settle(next, next.every((x, k) => x === q.phrase[k]));
      return;
    }
    if (i === 0) { note(0, 1.5); return; } // Sa is the reference, never the answer
    settle(i, i === q.swara);
  };

  // ---------------- play or sing it ----------------
  const singing = ex.id === "sing" && (phase === "ask" || phase === "right");
  const mic = useMicPitch(singing && !playing);
  const [held, setHeld] = useState(0);
  const inSince = useRef(0);
  const off = mic.hz && q?.swara != null ? centsOff(mic.hz, saHz, q.swara) : null;
  useEffect(() => {
    if (!singing || phase !== "ask") { inSince.current = 0; setHeld(0); return; }
    const now = Date.now();
    if (off == null || Math.abs(off) > IN_TUNE) { inSince.current = 0; setHeld(0); return; }
    inSince.current ||= now;
    const h = Math.min(1, (now - inSince.current) / HOLD_MS);
    setHeld(h);
    if (h >= 1) settle(q.swara, true);
  }, [mic.at]); // eslint-disable-line react-hooks/exhaustive-deps

  const tab = useRef(null);
  useEffect(() => { tab.current?.scrollIntoView({ inline: "center", block: "nearest" }); }, [ex.id]);

  const usesPad = ex.pad || phase === "choose";
  const open = phase === "choose" ? new Set(NATURAL.concat(ALTERED.map(([i]) => i)))
    : phase === "ask" || phase === "intro" ? new Set([0, ...(q?.keys || pool)])
      : started ? new Set([0, ...(q?.keys || pool)]) : new Set(pool);
  const done = phase === "right" || phase === "wrong";
  const wrongKey = phase === "wrong" && q?.swara != null ? picked : null;
  const s = sitting.current;

  let head = "", sub = "";
  if (phase === "idle") { head = s.asked ? `${s.right} of ${s.asked} right` : ex.label; sub = s.asked ? "Go on whenever you like." : ABOUT[ex.id]; }
  else if (phase === "wait") head = ex.label;
  else if (phase === "choose") { head = "Which swaras?"; sub = "Tap the ones to train. Two or more make it worth guessing."; }
  else if (phase === "intro") { head = `New: ${SWARA_LONG[q.swara]}`; sub = "Hear it against Sa, then tap it."; }
  else if (phase === "ask") {
    head = ex.id === "sing" ? `Play ${SWARA_LONG[q.swara]}` : ASK[ex.id];
    sub = ex.id === "sing" ? singLine(mic, off, playing) : q.again ? "Once more, this one was missed before." : q.hint || "";
  } else if (phase === "right") { head = ex.id === "sing" ? `In tune: ${SWARA_LONG[q.swara]}` : `Yes, ${answerOf(q)}`; sub = ["raag", "taal", "interval"].includes(ex.id) ? q.explain : ""; }
  else { head = `It was ${answerOf(q)}`; sub = q.swara != null ? `You tapped ${SWARA_LONG[picked]}. Here are both.` : ex.id === "phrase" ? `You tapped ${picked.map((i) => SWARA_LONG[i]).join(", ")}.` : q.explain; }

  return (
    <div className="ep">
      <header className="ep-top">
        <a className="ep-back" href="#/" aria-label="Back to the feed"><svg viewBox="0 0 24 24" aria-hidden><path d="M15 5l-7 7 7 7" /></svg></a>
        <nav className="ep-kinds" aria-label="Exercise">
          {EXERCISES.map((e) => <button key={e.id} ref={e.id === ex.id ? tab : null} className={e.id === ex.id ? "on" : ""} aria-current={e.id === ex.id || undefined} onClick={() => choose(e.id)}>{e.label}</button>)}
        </nav>
      </header>

      <section className="ep-say" aria-live="polite">
        <h1>{head}</h1>
        <p>{sub.split(/ (?=Aroh: )| · (?=Avroh: )/).map((line, i) => <span key={i}>{line}</span>)}</p>
        {ex.id === "phrase" && q && (
          <ol className="ep-phrase" aria-label="Your answer">
            {q.phrase.map((x, k) => {
              const v = done ? picked[k] : taps[k];
              return <li key={k} className={done ? (v === x ? "right" : "wrong") : v != null ? "in" : ""}>{v != null ? SHORT[v] : ""}{done && v !== x && <small>{SHORT[x]}</small>}</li>;
            })}
          </ol>
        )}
      </section>

      {(usesPad || ex.id === "sing") && (
        <StringView pool={phase === "choose" ? [...(draft || [])] : q?.keys || pool} right={done && q.swara != null && ex.id !== "phrase" ? q.swara : phase === "intro" ? q.swara : null} wrong={wrongKey}
          notes={ex.id === "phrase" && phase === "ask" ? taps : null} target={ex.id === "sing" && phase === "ask" ? q.swara : null}
          live={ex.id === "sing" && phase === "ask" && off != null ? q.swara + off / 100 : null} held={held} />
      )}

      <div className="ep-act">
        {phase === "idle" && <button className="ep-main" onClick={begin}>{muted ? "Turn the sound on and start" : s.asked ? "Go on" : "Start"}</button>}
        {phase === "idle" && ex.chooses && <button onClick={() => { setDraft(new Set(pool.filter((i) => i))); setPhase("choose"); }}>Choose the swaras</button>}
        {phase === "choose" && <>
          <button className="ep-main" disabled={!draft?.size} onClick={() => { setEar({ swaras: [...draft].sort((a, b) => a - b) }); sitting.current = newSitting(); setPhase("idle"); }}>Train these</button>
          <button onClick={() => { setEar({ swaras: null }); sitting.current = newSitting(); setPhase("idle"); }}>Open them as I learn</button>
        </>}
        {(phase === "ask" || phase === "intro") && <>
          <button onClick={() => (playing ? hush() : play(q.play, () => { heardAt.current ||= Date.now(); }))}>{playing ? "Stop" : "Hear it again"}</button>
          {ex.id === "sing" && <button onClick={ask}>Another one</button>}
          {ex.id === "phrase" && taps.length > 1 && <button onClick={() => setTaps(taps.slice(0, -1))}>Undo</button>}
        </>}
        {phase === "wrong" && <>
          <button className="ep-main" onClick={ask}>Next</button>
          {ex.id === "phrase" && <button onClick={() => play({ ...q.play, seq: picked.map((x, k) => [saMidi(sa) + x, q.play.seq[k][1]]) })}>Yours</button>}
          <button onClick={() => play(q.play)}>{ex.id === "phrase" ? "The phrase" : "Hear it again"}</button>
        </>}
        {phase === "right" && ["raag", "taal"].includes(ex.id) && <button className="ep-main" onClick={ask}>Next</button>}
      </div>

      {usesPad ? (
        <Pad sa={sa} stats={state.stats} open={open} right={done && q.swara != null ? q.swara : null} wrong={wrongKey} glow={phase === "intro" ? q.swara : null}
          chosen={phase === "choose" ? draft : null} onKey={onKey} />
      ) : started && q?.options ? (
        <div className={`ep-options ${q.options.length > 4 ? "many" : ""}`}>
          {q.options.map((o, i) => (
            <button key={o} className={!done ? "" : i === q.answer ? "right" : i === picked ? "wrong" : "dim"}
              onClick={() => (done ? q.compare && play({ seq: Array.isArray(q.compare[i]) ? (ex.id === "chord" ? [[q.compare[i], 2]] : q.compare[i].map((m) => [m, 1.2])) : [[q.compare[i], 1.5]], bpm: 80 }) : settle(i, i === q.answer))}>{o}</button>
          ))}
        </div>
      ) : <div className="ep-options" />}

      <footer className="ep-foot">
        <span>{started && s.asked ? `${s.right} of ${s.asked} right` : `Sa is ${pretty(sa)}`}</span>
        {started && DRONE.has(ex.id) && <button aria-pressed={drone.on} onClick={() => { setEar({ drone: !drone.on }); drone.toggle(); }}>Tanpura {drone.on ? "on" : "off"}</button>}
        {started && <button onClick={() => stop()}>Pause</button>}
      </footer>
    </div>
  );
}

const ABOUT = {
  swara: "You hear Sa, then one swara, and tap which it was. New ones join as you learn.",
  phrase: "A short phrase from Sa. Tap it back, note by note. It grows as you get better.",
  komal: "The same swara, shuddha or komal. A semitone is all the difference.",
  sing: "You are given a swara and play it on the violin or sing it, in any octave. The phone shows how close you are.",
  interval: "Two notes, one after the other. How far apart are they?",
  chord: "Three notes, one by one and together.",
  raag: "Going up, then coming down. Which raag moves like that?",
  taal: "A theka on the tabla. Count from one strong Dha to the next.",
};

const answerOf = (q) => (q.type === "ear-phrase" ? q.phrase.map((i) => SHORT[i]).join(" ") : q.swara != null ? SWARA_LONG[q.swara] : q.options[q.answer].replace(/^(Major|Minor)$/, (x) => x.toLowerCase()));

function singLine(mic, off, playing) {
  if (mic.error) return mic.error;
  if (playing) return "Listen first.";
  if (!mic.on) return "The microphone is starting.";
  if (off == null) return "Listening. Any octave will do.";
  const c = Math.round(Math.abs(off));
  if (c <= 8) return "Right on it. Hold it.";
  return `${c} cents ${off > 0 ? "high" : "low"}${c <= IN_TUNE ? ", good. Hold it." : c > 80 ? ", that is another swara." : "."}`;
}
