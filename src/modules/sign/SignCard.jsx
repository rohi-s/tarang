import React, { useEffect, useRef, useState } from "react";
import { T } from "../../strings.js";
import { videoPath } from "./gen.js";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback, TeachRating, KnownBadge } from "../../components/MemoryBits.jsx";

/**
 * Loads a Signbank video as a whole file (fetch → blob), so the service worker can keep it for offline
 * use. A <video src> would ask for byte ranges, which aren't cached.
 */
function useBlobUrls(ids) {
  const [urls, setUrls] = useState(null);
  const [failed, setFailed] = useState(false);
  const key = ids.join(",");
  useEffect(() => {
    let alive = true;
    const made = [];
    Promise.all(ids.map((id) => fetch(new URL(videoPath(id), document.baseURI)).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.blob();
    })))
      .then((blobs) => {
        if (!alive) return;
        for (const b of blobs) made.push(URL.createObjectURL(b));
        setUrls(made);
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { urls, failed };
}

/**
 * The sign video: silent, looping, plays only while its card is on screen. With several ids (a word
 * being fingerspelled) it plays them one after another, rests a moment, and starts again.
 */
function SignVideo({ ids, active, label }) {
  const { urls, failed } = useBlobUrls(ids);
  const ref = useRef(null);
  const [slow, setSlow] = useState(false);
  const [i, setI] = useState(0);
  const multi = ids.length > 1;

  useEffect(() => {
    const v = ref.current;
    if (!v || !urls) return;
    v.playbackRate = slow ? 0.5 : 1;
    if (active) v.play().catch(() => {});
    else v.pause();
  }, [active, urls, i, slow]);
  useEffect(() => { if (!active) setI(0); }, [active]);

  const ended = () => {
    if (!multi) return;
    if (i < ids.length - 1) setI(i + 1);
    else setTimeout(() => setI(0), 900); // a short rest between repeats of the word
  };
  const again = () => { const v = ref.current; if (!v) return; act("again"); if (multi) setI(0); v.currentTime = 0; v.play().catch(() => {}); };

  return (
    <div className="sign-video">
      <div className="sv-frame">
        {urls ? (
          <video ref={ref} key={multi ? i : 0} src={urls[i]} muted playsInline loop={!multi} preload="auto"
            onEnded={ended} aria-label={label} data-nolike />
        ) : (
          <div className="sv-wait">{failed ? "The video didn't load. Check the connection and swipe back later." : "Loading the sign…"}</div>
        )}
      </div>
      {multi && <div className="sv-dots" aria-hidden>{ids.map((_, j) => <span key={j} className={j === i ? "on" : ""} />)}</div>}
      <div className="sv-controls">
        <button className="btn ghost small" onClick={again}>↺ Again</button>
        <button className={`btn ghost small ${slow ? "on" : ""}`} aria-pressed={slow} onClick={() => { if (!slow) act("slow"); setSlow(!slow); }}>0.5× slow</button>
      </div>
    </div>
  );
}

const idsOf = (d) => d.videos || [d.video];

function Teach({ card, state, active }) {
  const d = card.data;
  return (
    <div className="learn teach sign">
      <p className="kicker">🤟 {d.type === "teach-letter" ? "Fingerspelling" : "New sign"} <KnownBadge card={card} state={state} /></p>
      <h2 className="prompt">{d.title}</h2>
      <SignVideo ids={idsOf(d)} active={active} label={`ASL video: ${d.title}`} />
      <ul className="facts">{d.body.map((l, i) => <li key={i}>{l}</li>)}</ul>
      <TeachRating card={card} />
    </div>
  );
}

function Question({ card, state, active }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const done = picked !== null;
  const right = done && picked === d.answer;
  const choose = (i) => {
    if (done) return;
    setPicked(i);
    setFb(answerCard(card, i === d.answer, shownAt));
  };
  const optClass = (i) => (!done ? "opt" : i === d.answer ? "opt right" : i === picked ? "opt wrong" : "opt dim");
  const long = d.options.some((o) => o.length > 14);
  return (
    <div className="learn sign">
      {card.again && <p className="again">You missed this one earlier. Try again?</p>}
      {card.check && <p className="again">Quick check on a sign from a few cards ago.</p>}
      {card.review && <p className="again">Review: do you still remember this one?</p>}
      <h2 className="prompt">{d.prompt}</h2>
      <SignVideo ids={idsOf(d)} active={active} label="ASL video" />
      <div className={`opts ${long ? "" : "grid"}`}>
        {d.options.map((o, i) => <button key={i} className={optClass(i)} onClick={() => choose(i)}>{o}</button>)}
      </div>
      {done && (
        <div className={`explain ${right ? "yes" : "no"}`} role="status">
          <b>{right ? "Yes! " : "Not quite. "}</b>{d.explain}
        </div>
      )}
      {done && <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />}
      {done && <p className="swipe-hint">↑ {T.swipe}</p>}
    </div>
  );
}

/** 🤟 Sign: ASL signs from ASL Signbank, new-sign cards and quick checks. Silent by nature. */
export default function SignCard(props) {
  return props.card.data.teach ? <Teach {...props} /> : <Question {...props} />;
}
