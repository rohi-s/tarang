import React, { useEffect, useRef, useState } from "react";
import Zoom from "../../components/Zoom.jsx";
import { act } from "../../activity/tracker.js";
import { atWidth, labelOf } from "./make.js";
import "./look.css";

/**
 * A painting on a wall of its own colour, as large as the card allows, with a few sentences on what there is to see.
 * Touch it to go in: a tap brings that spot closer, two taps go right up to it, two fingers pinch (components/Zoom.jsx).
 */
export default function LookCard({ card, active }) {
  const p = card.data.item;
  const img = useRef(null);
  const frame = useRef(null);
  const [zoom, setZoom] = useState(null); // how it was opened, while it's open
  const [failed, setFailed] = useState(false);

  const open = (how) => {
    if (failed || !img.current?.complete || zoom) return;
    act("zoom");
    const { x, y, width: w, height: h } = img.current.getBoundingClientRect();
    setZoom({ rect: { x, y, w, h }, ...how });
  };

  // two fingers are ours; one moving up or down is the feed's (touch-action: pan-y)
  const fingers = useRef(new Map());
  useEffect(() => {
    const el = frame.current;
    const two = (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); };
    el.addEventListener("touchstart", two, { passive: false });
    el.addEventListener("touchmove", two, { passive: false });
    return () => { el.removeEventListener("touchstart", two); el.removeEventListener("touchmove", two); };
  }, []);
  const down = (e) => {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 2) open({ pointers: new Map(fingers.current) });
  };
  const move = (e) => { if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const up = (e) => fingers.current.delete(e.pointerId);
  useEffect(() => { if (!active) { fingers.current.clear(); setZoom(null); } }, [active]);

  return (
    <div className="look" style={{ "--wall": p.wall }}>
      <div className="lk-frame" ref={frame} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {failed ? <p className="lk-failed">The painting didn't load. It needs a connection the first time.</p> : (
          <button className="lk-pic" aria-label={`Look closer at ${p.title}`} style={{ "--ratio": p.w / p.h }}
            onClick={(e) => open(e.detail ? { point: { x: e.clientX, y: e.clientY } } : {})}>
            <img ref={img} src={atWidth(p, 960)} alt={`${p.title}${p.artist ? `, by ${p.artist}` : ""}`} width={p.w} height={p.h} draggable="false" onError={() => setFailed(true)} />
          </button>
        )}
      </div>
      <div className="lk-words">
        <h2>{p.title}</h2>
        <p className="lk-label">{labelOf(p)}</p>
        <p className="lk-text">{p.text}</p>
      </div>
      {zoom && (
        <Zoom src={atWidth(p, 960)} big={p.w > 1920 ? [atWidth(p, 1920), atWidth(p, 3840)] : p.w > 960 ? atWidth(p, 1920) : undefined}
          alt={p.title} credit={`${p.title}${p.artist ? `, ${p.artist}` : ""}. ${p.by ? `Photograph: ${p.by}, ` : ""}${p.licence}`} from={zoom} onClose={() => setZoom(null)} />
      )}
    </div>
  );
}
