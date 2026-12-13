import React, { useEffect, useRef, useState } from "react";
import { dispatch } from "../../store.js";
import { setSetting } from "../../lib/state.js";
import { SA_CHOICES, SWARA_NAMES, swaraToWestern, saMidi, midiToHz, pretty } from "../../lib/music.js";
import { getCtx, out, playPluck, playVoice, track, isMuted } from "../../audio/engine.js";
import { Tanpura } from "../../audio/tanpura.js";
import { KEYBOARD_SCALES, scaleSet, LOWER, UPPER } from "./scales.js";

/** 🥁 Sargam keyboard over a tanpura. Notes outside the chosen scale are dimmed and silent. */
export default function PlayCard({ state, active }) {
  const sa = state.settings.sa;
  const kb = state.keyboard || { scale: "bilawal", voice: "pluck" };
  const inScale = scaleSet(kb.scale);
  const [drone, setDrone] = useState(false);
  const [lit, setLit] = useState(null);
  const tanpura = useRef(null);
  const muted = state.settings.muted;

  const untrackRef = useRef(null);
  const stopDrone = () => {
    tanpura.current?.stop();
    tanpura.current = null;
    untrackRef.current?.();
    untrackRef.current = null;
    setDrone(false);
  };
  useEffect(() => { if (!active || muted) stopDrone(); }, [active, muted]);
  useEffect(() => stopDrone, []);

  const startDrone = () => {
    if (isMuted()) return;
    const c = getCtx();
    const t = new Tanpura(c, out(), midiToHz(saMidi(sa) - 12));
    t.setVolume(0.16);
    t.start();
    tanpura.current = t;
    // mute or swiping away stops it through the engine's stopAll
    untrackRef.current = track({ stop: () => stopDrone() });
    setDrone(true);
  };
  // the tanpura follows Sa
  useEffect(() => { if (drone) { stopDrone(); startDrone(); } }, [sa]); // eslint-disable-line react-hooks/exhaustive-deps

  const setKb = (k, v) => dispatch((s) => ({ ...s, keyboard: { ...(s.keyboard || {}), [k]: v } }));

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
        <label>Sa
          <select value={sa} onChange={(e) => dispatch((s) => setSetting(s, "sa", e.target.value))}>
            {SA_CHOICES.map((x) => <option key={x} value={x}>{pretty(x)}</option>)}
          </select>
        </label>
        <label>Scale
          <select value={kb.scale} onChange={(e) => setKb("scale", e.target.value)}>
            {KEYBOARD_SCALES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label>Sound
          <select value={kb.voice} onChange={(e) => setKb("voice", e.target.value)}>
            <option value="pluck">Pluck</option>
            <option value="bow">Bow</option>
          </select>
        </label>
        <button className={`btn ghost ${drone ? "on" : ""}`} onClick={() => (drone ? stopDrone() : startDrone())} disabled={muted}>
          {drone ? "■ Tanpura" : "▶ Tanpura"}
        </button>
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
        <button className="btn" onClick={() => dispatch((s) => setSetting(s, "muted", false))}>🔊 Turn sound on to play</button>
      ) : (
        <p className="hint">Dimmed swaras aren't in this scale, so whatever you play fits. Upper rows: taar saptak.</p>
      )}
    </div>
  );
}
