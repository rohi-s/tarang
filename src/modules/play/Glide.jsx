import React, { useEffect, useRef, useState } from "react";
import { SWARA_NAMES, swaraToWestern, saMidi, midiToHz, pretty } from "../../lib/music.js";
import { out, isMuted } from "../../audio/engine.js";
import { GlideVoice } from "../../audio/instruments.js";
import { useTanpura } from "../../audio/useTanpura.js";
import { KEYBOARD_SCALES, scaleRun, glidePitch } from "./scales.js";
import { SaSelect, ScaleSelect, TanpuraButton, Stage } from "./controls.jsx";

/** 〰️ Glide pad: slide a finger left–right for pitch (snapped to the scale, or free), up for vibrato. */
export default function Glide({ state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const scaleId = state.keyboard?.scale || "bilawal";
  const scale = KEYBOARD_SCALES.find((s) => s.id === scaleId) || KEYBOARD_SCALES[0];
  const n = scale.semis.length;
  const notes = scaleRun(scale.semis, n * 2 + 1); // two octaves and taar-taar Sa
  const [snap, setSnap] = useState(true);
  const [dot, setDot] = useState(null);
  const voice = useRef(null);
  const pad = useRef(null);
  const down = useRef(false);
  const tanpura = useTanpura({ sa, active, muted, volume: 0.12 });
  const base = saMidi(sa) - 12;

  const release = () => { down.current = false; voice.current?.off(); setDot(null); };
  useEffect(() => { if (!active || muted) { voice.current?.stop(); voice.current = null; setDot(null); } }, [active, muted]);
  useEffect(() => () => voice.current?.stop(), []);

  const move = (e, first) => {
    const r = pad.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    if (!isMuted()) {
      if (!voice.current || voice.current.stopped) voice.current = new GlideVoice(out());
      const semi = glidePitch(x, notes, snap);
      voice.current.set(midiToHz(base + semi), 1 - y, 1 - y, first ? 0.005 : snap ? 0.04 : 0.015);
      if (first) voice.current.on(0.28);
    }
    setDot({ x: Math.max(0, Math.min(1, x)), y });
  };

  const near = dot ? Math.round(dot.x * (notes.length - 1)) : -1;
  return (
    <Stage title="Glide pad" muted={muted} hint="Slide sideways to play, like a singer's meend. Turn off Snap for a free glide."
      controls={<>
        <SaSelect sa={sa} />
        <ScaleSelect value={scaleId} />
        <label className="check"><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> Snap to swaras</label>
        <TanpuraButton tanpura={tanpura} muted={muted} />
      </>}>
      <div ref={pad} className="glide"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = true; move(e, true); }}
        onPointerMove={(e) => { if (down.current) move(e, false); }}
        onPointerUp={release} onPointerCancel={release} aria-label="Glide pad: slide to play">
        {notes.map((semi, i) => (
          <span key={i} className={`gl-line ${semi % 12 === 0 ? "sa" : ""} ${near === i ? "near" : ""} ${i === 0 ? "first" : i === notes.length - 1 ? "last" : ""}`} style={{ left: `${(i / (notes.length - 1)) * 100}%` }}><b>{SWARA_NAMES[semi % 12]}</b></span>
        ))}
        {/* the finger covers the line it is on, so its name stands at the top */}
        {near >= 0 && <span className="glide-now">{SWARA_NAMES[notes[near] % 12]} <small>{pretty(swaraToWestern(notes[near] % 12, sa))}</small></span>}
        {dot && <span className="glide-dot" style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }} />}
        <span className="glide-tip">↑ more vibrato</span>
      </div>
    </Stage>
  );
}
