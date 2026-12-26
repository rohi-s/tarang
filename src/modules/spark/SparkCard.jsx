import React, { useState } from "react";
import { act } from "../../activity/tracker.js";
import { useShownAt, answerCard, RecallFeedback } from "../../components/MemoryBits.jsx";
import Fact from "./Fact.jsx";
import Year from "./Year.jsx";
import "./spark.css";

const Pic = ({ img, alt, className = "spark-img" }) => (img ? <img className={className} src={img.src} alt={alt} loading="lazy" /> : null);
/** ✨ Spark: real facts and pictures from Wikipedia and Commons (see make.js). */
export default function SparkCard(props) {
  const it = props.card.data.item;
  if (it.type === "potd") {
    return (
      <div className="spark potd">
        <img className="potd-img" src={it.imgSrc} alt={it.title} loading="lazy" />
        <p className="body">{it.title}</p>
        <p className="credit-line">{it.artist} · {it.licence}</p>
      </div>
    );
  }
  if (it.type === "dyk" || it.type === "hook" || it.type === "unusual") return <Fact it={it} />;
  if (it.type === "year") return <Year {...props} />;
  if (it.type === "instrument") return <Instrument {...props} />;
  return null;
}

const optClass = (done, i, answer, picked) => (!done ? "opt" : i === answer ? "opt right" : i === picked ? "opt wrong" : "opt dim");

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
      <h2 className="prompt">Which instrument is this?</h2>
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
