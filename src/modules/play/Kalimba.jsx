import React, { useState } from "react";
import { SWARA_NAMES, swaraToWestern, saMidi, midiToHz, pretty } from "../../lib/music.js";
import { out, isMuted } from "../../audio/engine.js";
import { playKalimba } from "../../audio/instruments.js";
import { useTanpura } from "../../audio/useTanpura.js";
import { KEYBOARD_SCALES, scaleRun, kalimbaOrder } from "./scales.js";
import { SaSelect, ScaleSelect, TanpuraButton, SoundOn } from "./controls.jsx";

const TINES = 11;

/** 🎶 A kalimba tuned to your Sa and scale: lowest tine in the middle, higher ones outwards. */
export default function Kalimba({ state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const scaleId = state.keyboard?.scale || "bilawal";
  const scale = KEYBOARD_SCALES.find((s) => s.id === scaleId) || KEYBOARD_SCALES[0];
  const notes = scaleRun(scale.id === "all" ? [0, 2, 4, 5, 7, 9, 11] : scale.semis, TINES);
  const order = kalimbaOrder(TINES);
  const tanpura = useTanpura({ sa, active, muted });
  const [lit, setLit] = useState(null);
  const base = saMidi(sa);

  const hit = (i) => {
    if (isMuted()) return;
    playKalimba(out(), midiToHz(base + notes[i]), undefined, 0.55);
    setLit(i);
    setTimeout(() => setLit((l) => (l === i ? null : l)), 200);
  };
  const name = (semi) => SWARA_NAMES[semi % 12] + "'".repeat(Math.floor(semi / 12));

  return (
    <div className="play">
      <h2 className="prompt">Kalimba</h2>
      <div className="controls" data-nolike="">
        <SaSelect sa={sa} />
        <ScaleSelect value={scaleId} />
        <TanpuraButton tanpura={tanpura} muted={muted} />
      </div>
      <div className="kalimba" data-nolike="">
        {order.map((i) => (
          <button key={i} className={`tine ${notes[i] % 12 === 0 ? "sa" : ""} ${lit === i ? "lit" : ""}`}
            style={{ height: `${96 - i * 4.2}%` }} aria-label={`${name(notes[i])} ${pretty(swaraToWestern(notes[i] % 12, sa))}`}
            onPointerDown={(e) => { e.preventDefault(); hit(i); }}>
            <b>{name(notes[i])}</b><small>{pretty(swaraToWestern(notes[i] % 12, sa))}</small>
          </button>
        ))}
      </div>
      {muted ? <SoundOn /> : <p className="hint">Lowest note in the middle, going up to the left and right, like a real kalimba. Try two thumbs.</p>}
    </div>
  );
}
