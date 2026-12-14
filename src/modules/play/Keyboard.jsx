import React, { useState } from "react";
import { SWARA_NAMES, swaraToWestern, saMidi, midiToHz, pretty } from "../../lib/music.js";
import { getCtx, out, playPluck, playVoice, isMuted } from "../../audio/engine.js";
import { useTanpura } from "../../audio/useTanpura.js";
import { scaleSet, LOWER, UPPER } from "./scales.js";
import { SaSelect, ScaleSelect, TanpuraButton, SoundOn, setKb } from "./controls.jsx";

/** 🥁 Sargam keyboard over a tanpura. Notes outside the chosen scale are dimmed and silent. */
export default function Keyboard({ state, active }) {
  const sa = state.settings.sa;
  const kb = state.keyboard || { scale: "bilawal", voice: "pluck" };
  const inScale = scaleSet(kb.scale);
  const [lit, setLit] = useState(null);
  const muted = state.settings.muted;
  const tanpura = useTanpura({ sa, active, muted });

  const hit = (semi, oct) => {
    if (isMuted() || !inScale.has(semi)) return;
    const hz = midiToHz(saMidi(sa) + semi + 12 * oct);
    if (kb.voice === "bow") playVoice(out(), hz, getCtx().currentTime + 0.01, 0.9, 0.2);
    else playPluck(hz, { vel: 0.55 });
    const id = `${semi}:${oct}`;
    setLit(id);
    setTimeout(() => setLit((l) => (l === id ? null : l)), 180);
  };

  const key = ([semi, col], oct) => {
    const on = inScale.has(semi);
    const name = SWARA_NAMES[semi] + (oct ? "'" : "");
    return (
      <button key={`${semi}:${oct}`} className={`key ${semi === 0 ? "sa" : ""} ${on ? "" : "off"} ${lit === `${semi}:${oct}` ? "lit" : ""}`}
        style={{ gridColumn: `${col} / span 2` }} disabled={!on} aria-label={`${name} ${pretty(swaraToWestern(semi, sa))}`}
        onPointerDown={(e) => { e.preventDefault(); hit(semi, oct); }}>
        <b>{name}</b><small>{pretty(swaraToWestern(semi, sa))}</small>
      </button>
    );
  };

  return (
    <div className="play">
      <h2 className="prompt">Sargam keyboard</h2>
      <div className="controls" data-nolike="">
        <SaSelect sa={sa} />
        <ScaleSelect value={kb.scale} />
        <label>Sound
          <select value={kb.voice} onChange={(e) => setKb("voice", e.target.value)}>
            <option value="pluck">Pluck</option>
            <option value="bow">Bow</option>
          </select>
        </label>
        <TanpuraButton tanpura={tanpura} muted={muted} />
      </div>
      <div className="keys" data-nolike="">
        {[1, 0].map((oct) => (
          <div key={oct} className="octave">
            <div className="krow">{UPPER.map((k) => key(k, oct))}</div>
            <div className="krow">{LOWER.map((k) => key(k, oct))}</div>
          </div>
        ))}
      </div>
      {muted ? (
        <SoundOn />
      ) : (
        <p className="hint">Dimmed swaras aren't in this scale, so whatever you play fits. Upper rows: taar saptak.</p>
      )}
    </div>
  );
}
