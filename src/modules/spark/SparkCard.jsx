import React from "react";

/** ✨ Spark: "Did you know…" and the picture of the day (more kinds of real facts are planned). */
export default function SparkCard({ card }) {
  const it = card.data.item;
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
  if (it.type === "dyk") {
    return (
      <div className="spark dyk">
        <p className="kicker">Did you know</p>
        <p className="big">{it.text}</p>
        <a className="btn ghost" href={it.url} target="_blank" rel="noreferrer">Read on Wikipedia ↗</a>
      </div>
    );
  }
  return null;
}
