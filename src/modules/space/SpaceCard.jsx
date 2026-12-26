import React, { useMemo, useState } from "react";
import { act } from "../../activity/tracker.js";
import Zoom from "../../components/Zoom.jsx";
import { big, eveningMonth, journey, startOf, whenItSetOut } from "./make.js";
import "./space.css";

const SNAP = 0.025;

/** 🔭 A picture from space, and the way its light came: drag the light along the line. */
export default function SpaceCard({ card }) {
  const it = card.data.item;
  const [at, setAt] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [broken, setBroken] = useState(false);
  const now = new Date().getFullYear();
  const stops = useMemo(() => journey(it.ly, now), [it, now]);
  const start = useMemo(() => whenItSetOut(it.ly, now), [it, now]);

  const move = (v) => {
    const stop = stops.find((s) => Math.abs(s.at - v) < SNAP);
    setAt(stop ? stop.at : v > 0.98 ? 1 : v < 0.01 ? 0 : v);
  };
  const stop = stops.find((s) => s.at === at);
  const left = Number((it.ly * (1 - at)).toPrecision(2)) || 0; // no more exact than the distance itself
  let when, what;
  if (at === 0) {
    when = startOf(it.ly, now);
    what = `This light sets out${!start ? "." : start.id === "earth" ? ", at about the time the Earth forms." : `. On Earth, ${start.text}.`} Move it along its way.`;
  } else if (at === 1) { when = "Today"; what = "The light arrives, and you see it."; }
  else if (stop) { when = stop.when; what = `${stop.text[0].toUpperCase()}${stop.text.slice(1)}. The light has ${big(left)} light years to go.`; }
  else { when = startOf(left, now); what = `The light has ${big(left)} light years to go.`; }

  const month = it.ra != null && it.dec > -62 && it.ly < 1e8 ? eveningMonth(it.ra) : null;
  return (
    <div className="space">
      <button className="sp-pic" aria-label={`${it.title}: look closer`} onClick={() => { act("zoom"); setZoom(true); }}>
        {broken ? <span>The picture needs a connection.</span> : <img src={it.img} alt={it.title} onError={() => setBroken(true)} />}
      </button>
      <p className="sp-credit">{it.credit}</p>
      <h2>{it.title}</h2>
      <div className="sp-way">
        <p aria-live="polite"><b>{when}</b> {what}</p>
        <div className="sp-line" style={{ "--at": at }}>
          <i className="done" />
          {stops.map((s) => <i key={s.id} className="stop" style={{ left: `${s.at * 100}%` }} />)}
          <i className="light" />
          <input type="range" min="0" max="1" step="0.001" value={at} aria-label="The light on its way to you" aria-valuetext={`${when}. ${what}`}
            onPointerDown={() => act("play")} onChange={(e) => move(+e.target.value)} />
        </div>
        <div className="sp-ends"><span>{big(it.ly)} light years away</span><span>you</span></div>
      </div>
      <p className="sp-text">{it.text}</p>
      <p className="sp-sky">{it.from === "Webb" ? "Webb telescope, in infrared light." : "Hubble telescope."}{month ? ` This part of the sky stands highest on ${month} evenings.` : ""}</p>
      {zoom && <Zoom src={it.img} big={it.big} alt={it.title} credit={it.credit} onClose={() => setZoom(false)} />}
    </div>
  );
}
