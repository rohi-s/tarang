import { useEffect, useRef, useState } from "react";
import { playSeq, isMuted } from "../../audio/engine.js";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback, TeachRating } from "../../components/MemoryBits.jsx";
import { T } from "../../strings.js";
import { ladder, listenAt, singersOf } from "./make.js";
import "../../assets/fonts/verse.css";
import "./song.css";

const BPM = 150;
// Labels of old records, one flat colour each; a film always has the same one.
const LABELS = ["#7a1f2b", "#1d3f6e", "#1c5240", "#5b2a63", "#7a3a12", "#20474f"];
const labelOf = (song) => LABELS[[...song.film].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % LABELS.length];

/** 🎞️ A raag inside a film song. */
export default function SongCard(props) {
  return props.card.data.type === "song-shelf" ? <Shelf {...props} /> : <Guess {...props} />;
}

/** Plays the raag up and down; `at` is the note sounding now, -1 when silent. */
function useLadder(rungs, active) {
  const [at, setAt] = useState(-1);
  const group = useRef(null), timers = useRef([]);
  const stop = () => { group.current?.stop(); group.current = null; timers.current.forEach(clearTimeout); timers.current = []; setAt(-1); };
  useEffect(() => { if (!active) stop(); }, [active]);
  useEffect(() => stop, []);
  const toggle = () => {
    if (group.current) return stop();
    if (isMuted() || !rungs) return;
    act("hear");
    group.current = playSeq(rungs.seq, { bpm: BPM, onDone: stop });
    let beats = 0;
    rungs.seq.forEach(([, b], i) => { timers.current.push(setTimeout(() => setAt(i), 60 + (beats * 60000) / BPM)); beats += b; });
  };
  return { at, toggle };
}

const DOT = { 1: "\u0307", [-1]: "\u0323" };
/** The raag's notes at the height they sound: up, and down again. */
function Contour({ rungs, at }) {
  const all = rungs.notes.map((n) => n.semis), low = Math.min(...all), high = Math.max(...all);
  const say = (down) => rungs.notes.filter((n) => n.down === down).map((n) => n.s).join(" ");
  return (
    <div className="song-contour" role="img" aria-label={`Going up: ${say(false)}. Coming down: ${say(true)}.`}>
      {rungs.notes.map((n, i) => (
        <span key={i} className={i === at ? "on" : ""} style={{ left: `${((i + 0.5) / rungs.notes.length) * 100}%`, "--h": (n.semis - low) / (high - low) }}>{(n.s + (DOT[Math.sign(n.oct)] || "")).normalize("NFC")}</span>
      ))}
    </div>
  );
}

function Hear({ play, muted }) {
  return muted ? <p className="song-muted">{T.soundOffHint}</p> : <button className="song-hear" onClick={play.toggle}>{play.at >= 0 ? "Stop" : "Hear the raag"}</button>;
}

function Guess({ card, state, active }) {
  const d = card.data, song = d.item;
  const [picked, setPicked] = useState(null);
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const rungs = ladder(d.raag, state.settings.sa);
  const play = useLadder(rungs, active);
  const done = picked !== null, right = picked === d.answer;
  const choose = (i) => { if (done) return; setPicked(i); setFb(answerCard(card, i === d.answer, shownAt)); };
  const name = d.options[d.answer];
  const again = card.again ? "You missed this one earlier." : card.check ? "From a few cards ago." : card.review ? "Do you still remember this one?" : null;
  return (
    <div className={`song-guess${done ? " done" : ""}`}>
      <div className={`song-disc${play.at >= 0 ? " turning" : ""}`} aria-hidden="true"><i /></div>
      <div className="song-label" style={{ "--label-colour": labelOf(song) }}>
        <p className="song-title" lang="hi" style={{ "--k": song.hi.length > 26 ? 0.088 : song.hi.length > 17 ? 0.1 : 0.118 }}>{song.hi}</p>
        <i className="song-hole" aria-hidden="true" />
        <p className="song-film">{song.film}{song.year ? `, ${song.year}` : ""}</p>
        <p className="song-singers">{singersOf(song)}</p>
      </div>
      {done ? (
        <div className="song-answer">
          <h2><span lang="hi">{d.raagHi}</span> <small>{right ? `Yes, ${name}` : `It’s ${name}, not ${d.options[picked]}`}</small></h2>
          {rungs && <Contour rungs={rungs} at={play.at} />}
          {d.alike.length > 0 && <p className="song-alike">Also in {name}: {d.alike.map((s, i) => <span lang="hi" key={s.id}>{s.hi}{i < d.alike.length - 1 ? ", " : ""}</span>)}</p>}
          <div className="song-do">
            {rungs && <Hear play={play} muted={state.settings.muted} />}
            <a className="song-find" href={listenAt(song)} target="_blank" rel="noreferrer">Find it on YouTube</a>
          </div>
          <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />
        </div>
      ) : (
        <div className="song-ask">
          {again && <p className="song-again">{again}</p>}
          <p className="song-question">Which raag is {song.title} in?</p>
          <div className="song-options">{d.options.map((o, i) => <button key={o} onClick={() => choose(i)}>{o}</button>)}</div>
        </div>
      )}
    </div>
  );
}

// The hour a raag belongs to gives its card one flat colour.
const HOURS = [[/dawn/i, "#45263f"], [/^(late )?morning/i, "#5a3a10"], [/midday|afternoon/i, "#6b2b1a"], [/evening/i, "#4b1b35"], [/night/i, "#14234a"]];
const hourOf = (time) => HOURS.find(([re]) => re.test(time || ""))?.[1] || "#1d3d37";

function Shelf({ card, state, active }) {
  const d = card.data;
  const rungs = ladder(d.raag, state.settings.sa);
  const play = useLadder(rungs, active);
  return (
    <div className="song-shelf" style={{ "--hour": hourOf(d.time) }}>
      <header>
        <h2><span lang="hi">{d.raagHi}</span> <small>{d.name}</small></h2>
        {d.mood && <p className="song-mood">{d.mood}. {d.time}.</p>}
      </header>
      {rungs && <div><Contour rungs={rungs} at={play.at} /><Hear play={play} muted={state.settings.muted} /></div>}
      <div>
      <ul>
        {d.songs.map((s) => (
          <li key={s.id}>
            <a href={listenAt(s)} target="_blank" rel="noreferrer" aria-label={`${s.title}, find it on YouTube`}>
              <i className={`song-disc${play.at >= 0 ? " turning" : ""}`} style={{ "--label-colour": labelOf(s) }} aria-hidden="true"><i /></i>
              <span><b lang="hi">{s.hi}</b><small>{s.film}{s.year ? `, ${s.year}` : ""}. {singersOf(s)}</small></span>
            </a>
          </li>
        ))}
      </ul>
      <p className="song-hint">Tap a song to find it on YouTube.</p>
      </div>
      <TeachRating card={card} />
    </div>
  );
}
