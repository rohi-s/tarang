// The pitch the microphone hears, while `on`. The sound is looked at in memory, 20 times a second, and forgotten:
// nothing is recorded, kept or sent. The microphone is given back as soon as it isn't needed.
import { useEffect, useRef, useState } from "react";
import { getCtx } from "./engine.js";
import { detectPitch } from "../lib/pitch.js";

const EVERY = 50, SIZE = 2048;
// The phone's own clean-up is made for speech and bends or swallows a held note.
const RAW = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };

export function useMicPitch(on) {
  const [state, setState] = useState({ on: false, hz: null, at: 0, error: "" });
  const last = useRef([]);
  useEffect(() => {
    if (!on) return undefined;
    let ended = false, stream = null, timer = 0, src = null;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("none");
        stream = await navigator.mediaDevices.getUserMedia(RAW);
        if (ended) { stream.getTracks().forEach((t) => t.stop()); return; }
        const c = getCtx();
        src = c.createMediaStreamSource(stream);
        const an = c.createAnalyser();
        an.fftSize = SIZE;
        src.connect(an); // and not to the speaker
        const buf = new Float32Array(SIZE);
        last.current = [];
        timer = setInterval(() => {
          an.getFloatTimeDomainData(buf);
          const p = detectPitch(buf, c.sampleRate);
          // the middle one of three, so a single wrong reading doesn't make the dot jump
          last.current = [...last.current, p && p.clear > 0.7 ? p.hz : null].slice(-3);
          const heard = last.current.filter(Boolean).sort((a, b) => a - b);
          setState({ on: true, hz: heard.length >= 2 ? heard[heard.length >> 1] : null, at: Date.now(), error: "" });
        }, EVERY);
        setState({ on: true, hz: null, at: 0, error: "" });
      } catch (e) {
        if (!ended) setState({ on: false, hz: null, at: 0, error: e?.name === "NotAllowedError" ? "The browser may not use the microphone. Allow it in the settings of this site." : "No microphone was found." });
      }
    })();
    return () => {
      ended = true;
      clearInterval(timer);
      try { src?.disconnect(); } catch { /* gone */ }
      stream?.getTracks().forEach((t) => t.stop());
      setState((s) => ({ ...s, on: false, hz: null }));
    };
  }, [on]);
  return state;
}
