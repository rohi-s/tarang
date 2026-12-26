import React, { useEffect, useRef, useState } from "react";
import { act } from "../../activity/tracker.js";
import { illusionById, verdict } from "./list.js";
import { SCENES } from "./scenes.jsx";
import { RAIL, CHECK, JAS, onBoard } from "./geometry.js";
import "./illusion.css";

// pieces that can be taken hold of, and the way they go (in the drawing's own units)
const middle = ([u, v]) => onBoard(u + 0.5, v + 0.5);
const WAY = {
  ponzo: [0, RAIL.lower - RAIL.thick - RAIL.upper],
  jastrow: [0, JAS.lower[1] - JAS.upper[1]],
  checker: [middle(CHECK.B)[0] - middle(CHECK.A)[0] + CHECK.v[0] / 2, middle(CHECK.B)[1] - middle(CHECK.A)[1] + CHECK.v[1] / 2],
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** 👁 An illusion: first an honest question to the eye, then the finger takes the trick apart. */
export default function IllusionCard({ card }) {
  const it = illusionById(card.data.item.id);
  // kept on the card, so it is as you left it when you swipe back
  const kept = card.data.at || {};
  const [st, setSt] = useState({ v: kept.v ?? card.data.start, t: kept.t ?? 0, said: kept.said ?? null });
  const { v, t, said } = st;
  const see = said != null;
  const put = (patch) => setSt((s) => { const n = { ...s, ...patch }; card.data.at = n; return n; });
  const drag = useRef(null);
  const stage = useRef(null);
  // touch-action has no effect on a shape inside an SVG (Chromium), so while a piece is held the feed is held back here
  useEffect(() => {
    const hold = (e) => { if (drag.current?.way) e.preventDefault(); };
    const el = stage.current;
    el?.addEventListener("touchmove", hold, { passive: false });
    return () => el?.removeEventListener("touchmove", hold);
  }, []);
  if (!it) return null;

  const setting = it.set && !see; // the slider belongs to the eye first, and to the tool after
  const [min, max] = setting ? [it.set.min, it.set.max] : [0, 1];
  const value = setting ? v : t;
  const slide = (x) => put(setting ? { v: clamp(x, min, max) } : { t: clamp(x, 0, 1) });
  const answer = (i) => { act("answer", it.set ? Math.abs(it.set.off(v)) < 0.02 : i === it.truth); put({ said: i }); };

  // the whole picture can be pushed sideways; up and down stays with the feed, except on a piece you take hold of
  const down = (e) => {
    if (!setting && !see) return;
    const b = e.currentTarget.getBoundingClientRect();
    const scale = 400 / Math.min(b.width, (b.height * 400) / 380);
    const way = see && e.target.closest(".il-grab") && WAY[it.id];
    drag.current = { x: e.clientX, y: e.clientY, from: value, scale, way };
    if (way) e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const [dx, dy] = [(e.clientX - d.x) * d.scale, (e.clientY - d.y) * d.scale];
    if (d.way) slide(d.from + (dx * d.way[0] + dy * d.way[1]) / (d.way[0] ** 2 + d.way[1] ** 2));
    else slide(d.from + (dx / 300) * (max - min));
  };
  const up = () => { drag.current = null; };

  const Scene = SCENES[it.id];
  const [ground, ink, a, b] = it.look;
  const right = !it.set && said === it.truth;
  return (
    <div className={`il ${see ? "see" : "ask"}`} style={{ "--ground": ground, "--ink": ink, "--a": a, "--b": b }}>
      <svg className="il-stage" ref={stage} viewBox="0 0 400 380" role="img" aria-label={`${it.name}, drawn live`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <Scene v={v} t={t} see={see} />
      </svg>
      <div className="il-words">
        <h2>{!see ? it.ask : it.set ? verdict(it.set, v) : right ? `Right. ${it.found}` : it.found}</h2>
        {(it.set || see) && (
          <label className="il-slide">
            <span className={setting ? "gone" : ""}>{it.tool}</span>
            <input type="range" min={min} max={max} step={(max - min) / 400} value={value} onChange={(e) => slide(Number(e.target.value))} style={{ "--pos": `${((value - min) / (max - min)) * 100}%` }} aria-label={setting ? it.ask : it.tool} />
          </label>
        )}
        {!see && (it.set
          ? <div className="il-keys"><button onClick={() => answer(0)}>That looks right to me</button></div>
          : <div className="il-keys">{it.options.map((o, i) => <button key={o} onClick={() => answer(i)}>{o}</button>)}</div>)}
        {see && <p className="il-why">{it.why}</p>}
        {see && <a className="il-link" href={it.url} target="_blank" rel="noreferrer">{it.name} on Wikipedia</a>}
      </div>
    </div>
  );
}
