// The frame and the controls shared by the Play instruments.
import React, { useState } from "react";
import { dispatch } from "../../store.js";
import { setSetting } from "../../lib/state.js";
import { SA_CHOICES, pretty } from "../../lib/music.js";
import { KEYBOARD_SCALES } from "./scales.js";
import { act } from "../../activity/tracker.js";
import { T } from "../../strings.js";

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

/** What stands where the hint is while the sound is off. asked: somebody has just tried to play. */
export function SoundOn({ asked = false }) {
  return <button className={`btn sound-on ${asked ? "asked" : ""}`} onClick={() => { act("soundOn"); dispatch((s) => setSetting(s, "muted", false)); }}>{T.turnSoundOn}</button>;
}

/**
 * Title and controls on top, the instrument in all the room there is, one line under it. While the sound is off the
 * instrument is there all the same: its keys light up, and the button that turns the sound on answers the first touch.
 */
export function Stage({ title, controls, muted, hint, children }) {
  const [asked, setAsked] = useState(0);
  return (
    <div className="play">
      <h2 className="prompt">{title}</h2>
      <div className="controls" data-nolike="">{controls}</div>
      <div className="stage" data-nolike="" onPointerDownCapture={() => { if (muted) setAsked((n) => n + 1); }}>{children}</div>
      <div className="play-foot">{muted ? <SoundOn key={asked} asked={asked > 0} /> : <p className="hint">{hint}</p>}</div>
    </div>
  );
}
