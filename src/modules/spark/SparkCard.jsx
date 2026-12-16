import React, { useState } from "react";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback } from "../../components/MemoryBits.jsx";
import { yearNote } from "./make.js";
import { T } from "../../strings.js";

const CAT = { music: "🎵 Music", science: "🔬 Science", dark: "💀 Dark", history: "🏛️ History", weird: "🌀 Weird" };

const Pic = ({ img, alt, className = "spark-img" }) => (img ? <img className={className} src={img.src} alt={alt} loading="lazy" /> : null);
const ReadMore = ({ href, label = "Read on Wikipedia ↗" }) => <a className="btn ghost" href={href} target="_blank" rel="noreferrer" onClick={() => act("link")}>{label}</a>;

/** ✨ Spark: real facts and pictures from Wikipedia and Commons (see make.js). */
export default function SparkCard(props) {
  const it = props.card.data.item;
  if (it.type === "potd") {
    return (
      <div className="spark potd">
        <p className="kicker">Wikimedia picture of the day</p>
        <img className="potd-img" src={it.imgSrc} alt={it.title} loading="lazy" />
        <p className="body">{it.title}</p>
        <p className="credit-line">{it.artist} · {it.licence}</p>
      </div>
    );
  }
  if (it.type === "dyk" || it.type === "hook") {
    return (
      <div className="spark dyk">
        <p className="kicker">Did you know{it.cat ? ` · ${CAT[it.cat]}` : ""}</p>
        <p className="big">{it.text}</p>
        <ReadMore href={it.url || `https://en.m.wikipedia.org/wiki/${encodeURIComponent(it.title.replace(/ /g, "_"))}`} />
      </div>
    );
  }
  if (it.type === "unusual") return <Unusual it={it} />;
  if (it.type === "year") return <Year {...props} />;
  if (it.type === "instrument") return <Instrument {...props} />;
  return null;
}

/** A teaser from Wikipedia's "unusual articles" list; tap to see what it's about. */
function Unusual({ it }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="spark unusual">
      <p className="kicker">Strange but true · {it.section}</p>
      <p className="big">“{it.teaser}”</p>
      {!open ? (
        <button className="btn" onClick={() => { setOpen(true); act("reveal"); }}>What is it?</button>
      ) : (
        <div className="reveal">
          <Pic img={it.img} alt={it.title} />
          <h3>{it.title}</h3>
          <p className="body">{it.extract}</p>
          <ReadMore href={it.url} />
        </div>
      )}
    </div>
  );
}

const optClass = (done, i, answer, picked) => (!done ? "opt" : i === answer ? "opt right" : i === picked ? "opt wrong" : "opt dim");

/** Guess the decade of a dated historical picture (the year its Commons gallery gives). */
function Year({ card }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const done = picked !== null;
  const choose = (i) => { if (done) return; setPicked(i); act("answer", i === d.answer); };
  return (
    <div className="spark year">
      <p className="kicker">Guess the year</p>
      <Pic img={d.item.img} alt="A historical picture" className="spark-img tall" />
      <h2 className="prompt">When is this from?</h2>
      <div className="opts grid">{d.options.map((o, i) => <button key={i} className={optClass(done, i, d.answer, picked)} onClick={() => choose(i)}>{o}</button>)}</div>
      {done && (
        <div className={`explain ${picked === d.answer ? "yes" : "no"}`} role="status">
          <b>{yearNote(d.decades[picked], d.item.year)}</b> {d.item.caption}
        </div>
      )}
      {done && <p className="swipe-hint">↑ {T.swipe}</p>}
    </div>
  );
}

/** Which instrument is this? (a memory topic: it comes back on later days until it's learned) */
function Instrument({ card, state, active }) {
  const d = card.data;
  const [picked, setPicked] = useState(null);
  const [fb, setFb] = useState(null);
  const shownAt = useShownAt(active);
  const done = picked !== null;
  const choose = (i) => { if (done) return; setPicked(i); setFb(answerCard(card, i === d.answer, shownAt)); };
  return (
    <div className="spark instrument learn">
      {card.again && <p className="again">You missed this one earlier. Try again?</p>}
      {card.review && <p className="again">Review: do you still remember this one?</p>}
      <p className="kicker">Which instrument?</p>
      <Pic img={d.item.img} alt="A musical instrument" className="spark-img tall" />
      <div className="opts grid">{d.options.map((o, i) => <button key={i} className={optClass(done, i, d.answer, picked)} onClick={() => choose(i)}>{o}</button>)}</div>
      {done && (
        <div className={`explain ${picked === d.answer ? "yes" : "no"}`} role="status">
          <b>{picked === d.answer ? "Yes! " : `It's the ${d.item.name}. `}</b>{d.item.extract}
        </div>
      )}
      {done && <RecallFeedback card={card} state={state} fb={fb} setFb={setFb} />}
    </div>
  );
}
