import React, { useEffect, useRef, useState } from "react";
import { saMidi, midiToHz } from "../../lib/music.js";
import { getCtx, isMuted } from "../../audio/engine.js";
import { playStroke } from "../../audio/tabla.js";
import { strikeTabla, getTablaBus, gainGroup, startLoop } from "../../audio/instruments.js";
import { TAALS } from "../../data/taals.js";
import { GRID_STROKES, thekaCols } from "../make/patterns.js";
import { stepPeriod } from "../../lib/sequencer.js";
import { SaSelect, SoundOn } from "./controls.jsx";

const PADS = [
  { stroke: "na", label: "Na", hint: "rim" },
  { stroke: "tin", label: "Tin", hint: "soft" },
  { stroke: "tun", label: "Tun", hint: "open" },
  { stroke: "ka", label: "Ka", hint: "flat" },
  { stroke: "ge", label: "Ge", hint: "bass" },
  { stroke: "dha", label: "Dha", hint: "Na + Ge" },
  { stroke: "dhin", label: "Dhin", hint: "Tin + Ge" },
  { stroke: "ta", label: "Ta", hint: "sharp" },
];

/** 🪘 Tabla pads tuned to your Sa, with a soft Keherwa or Dadra to play along with. */
export default function TablaPads({ state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const saHz = midiToHz(saMidi(sa));
  const [lit, setLit] = useState(null);
  const [along, setAlong] = useState(null); // taal id playing softly, or null
  const loop = useRef(null);
  const group = useRef(null);

  const stopAlong = () => { loop.current?.stop(); loop.current = null; group.current?.stop(); group.current = null; setAlong(null); };
  useEffect(() => { if (!active || muted) stopAlong(); }, [active, muted]);
  useEffect(() => stopAlong, []);

  const playAlong = (id) => {
    stopAlong();
    if (isMuted() || !id) return;
    const cols = thekaCols(id);
    group.current = gainGroup(getTablaBus(), 0.35);
    const l = startLoop({
      steps: cols.length, getPeriod: () => stepPeriod(84),
      onStep: (step, time) => playStroke(getCtx(), group.current.node, GRID_STROKES[cols[step]].id, time, saHz, step === 0 ? 0.9 : 0.6),
    });
    l.onStop = () => { group.current?.stop(); group.current = null; setAlong(null); };
    loop.current = l;
    setAlong(id);
  };

  const hit = (p, i) => {
    strikeTabla(p.stroke, saHz, 1);
    setLit(i);
    setTimeout(() => setLit((x) => (x === i ? null : x)), 140);
  };

  return (
    <div className="play">
      <h2 className="prompt">Tabla pads</h2>
      <div className="controls" data-nolike="">
        <SaSelect sa={sa} />
        <label>Play along
          <select value={along || ""} onChange={(e) => playAlong(e.target.value)} disabled={muted}>
            <option value="">Off</option>
            {["keherwa", "dadra", "teentaal"].map((id) => <option key={id} value={id}>{TAALS[id].name} (soft)</option>)}
          </select>
        </label>
      </div>
      <div className="pads" data-nolike="">
        {PADS.map((p, i) => (
          <button key={p.stroke} className={`pad ${p.stroke === "ge" ? "bass" : ""} ${lit === i ? "lit" : ""}`}
            onPointerDown={(e) => { e.preventDefault(); hit(p, i); }} aria-label={p.label}>
            <b>{p.label}</b><small>{p.hint}</small>
          </button>
        ))}
      </div>
      {muted ? <SoundOn /> : <p className="hint">The right-hand drum is tuned to your Sa. Tap Dha on 1, then make up the rest.</p>}
    </div>
  );
}
