// Controls shared by the Play instruments.
import React from "react";
import { dispatch } from "../../store.js";
import { setSetting } from "../../lib/state.js";
import { SA_CHOICES, pretty } from "../../lib/music.js";
import { KEYBOARD_SCALES } from "./scales.js";

export const setKb = (k, v) => dispatch((s) => ({ ...s, keyboard: { ...(s.keyboard || {}), [k]: v } }));

export function SaSelect({ sa }) {
  return (
    <label>Sa
      <select value={sa} onChange={(e) => dispatch((s) => setSetting(s, "sa", e.target.value))}>
        {SA_CHOICES.map((x) => <option key={x} value={x}>{pretty(x)}</option>)}
      </select>
    </label>
  );
}

export function ScaleSelect({ value }) {
  return (
    <label>Scale
      <select value={value} onChange={(e) => setKb("scale", e.target.value)}>
        {KEYBOARD_SCALES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </label>
  );
}

export function TanpuraButton({ tanpura, muted }) {
  return (
    <button className={`btn ghost ${tanpura.on ? "on" : ""}`} onClick={tanpura.toggle} disabled={muted}>
      {tanpura.on ? "■ Tanpura" : "▶ Tanpura"}
    </button>
  );
}

export function SoundOn() {
  return <button className="btn" onClick={() => dispatch((s) => setSetting(s, "muted", false))}>🔊 Turn sound on to play</button>;
}
