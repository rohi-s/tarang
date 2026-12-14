// A tanpura drone a card can switch on: follows Sa, stops when the card leaves the screen or the app
// is muted (it registers with the engine's stopAll).
import { useCallback, useEffect, useRef, useState } from "react";
import { getCtx, out, track, isMuted } from "./engine.js";
import { Tanpura } from "./tanpura.js";
import { saMidi, midiToHz } from "../lib/music.js";

export function useTanpura({ sa, active, muted, first = "P", volume = 0.16 }) {
  const [on, setOn] = useState(false);
  const ref = useRef(null);
  const untrack = useRef(null);

  const stop = useCallback(() => {
    ref.current?.stop();
    ref.current = null;
    untrack.current?.();
    untrack.current = null;
    setOn(false);
  }, []);

  const start = useCallback(() => {
    if (isMuted() || ref.current) return;
    const t = new Tanpura(getCtx(), out(), midiToHz(saMidi(sa) - 12));
    t.first = first;
    t.setVolume(volume);
    t.start();
    ref.current = t;
    untrack.current = track({ stop });
    setOn(true);
  }, [sa, first, volume, stop]);

  useEffect(() => { if (!active || muted) stop(); }, [active, muted, stop]);
  useEffect(() => stop, [stop]);
  // retune when Sa or the first string changes
  const tuning = `${sa}:${first}`;
  const lastTuning = useRef(tuning);
  useEffect(() => {
    if (tuning === lastTuning.current) return;
    lastTuning.current = tuning;
    if (ref.current) { stop(); start(); }
  }, [tuning, start, stop]);

  return { on, start, stop, toggle: () => (ref.current ? stop() : start()) };
}
