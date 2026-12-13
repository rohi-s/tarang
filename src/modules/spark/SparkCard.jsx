import React from "react";

/** ✨ Spark: born on this day (makers and discoverers), "Did you know…", picture of the day. */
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
  return (
    <div className="spark born">
      <p className="kicker">Born on this day{it.day ? `, ${it.day}` : ""} · {it.year}</p>
      {it.img && <img className="portrait" src={it.img.src} alt={it.name} loading="lazy" />}
      <h2 className="name">{it.name}</h2>
      <p className="desc">{it.desc}</p>
      <p className="body">{it.extract}</p>
      <a className="btn ghost" href={it.url} target="_blank" rel="noreferrer">Read on Wikipedia ↗</a>
      <p className="credit-line">Text: Wikipedia, CC BY-SA 4.0{it.img ? ` · Photo: ${it.img.artist || "Wikimedia Commons"}, ${it.img.licence}` : ""}</p>
    </div>
  );
}
