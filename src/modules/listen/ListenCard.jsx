import React, { useEffect, useRef, useState } from "react";
import { track as trackSound } from "../../audio/engine.js";
import { T } from "../../strings.js";

const CLIP = 60; // seconds before the clip fades, unless you choose "Keep listening"

/** 🎧 A public-domain (or freely licensed) recording over a painting. Muted: a quiet look at the painting. */
export default function ListenCard({ card, state, active }) {
  const { track: t, painting: p } = card.data;
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [full, setFull] = useState(false);
  const [err, setErr] = useState(false);
  const muted = state.settings.muted;

  // play when the card settles on screen (and sound is on); pause when it leaves
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (active && !muted) {
      el.volume = 0;
      el.play().then(() => fade(el, 1, 900)).catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [active, muted]);

  // the global "stop everything" (mute, swipe) pauses this too
  useEffect(() => trackSound({ stop: () => audio.current?.pause() }), []);

  const onTime = () => {
    const el = audio.current;
    setTime(el.currentTime);
    if (!full && el.currentTime >= CLIP && !el.paused && !el.dataset.fading) {
      el.dataset.fading = "1";
      fade(el, 0, 2500).then(() => { el.pause(); delete el.dataset.fading; });
    }
  };

  const toggle = () => {
    const el = audio.current;
    if (el.paused) { el.volume = 1; el.play().catch(() => setErr(true)); } else el.pause();
  };

  const len = full ? t.duration || 1 : Math.min(CLIP, t.duration || CLIP);
  return (
    <div className="listen">
      <div className="art" style={{ backgroundImage: `url("${p.src}")` }} aria-hidden="true" />
      <img className="painting" src={p.src} alt={`${p.title}${p.artist ? `, by ${p.artist}` : ""}`} loading="lazy" />
      <div className="listen-info">
        <p className="kicker">{muted ? "🖼️ Look" : "🎧 Listen"}</p>
        <h2 className="title">{t.title}</h2>
        {t.why?.text && <p className="why">{t.why.text}</p>}
        <p className="painting-cap">🖼️ {p.title}{p.artist ? ` · ${p.artist}` : ""}{p.date ? ` · ${p.date}` : ""}</p>
        {muted ? (
          <p className="hint">{T.soundOffHint}</p>
        ) : (
          <div className="player">
            <button className="btn round" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "▶"}</button>
            <div className="bar"><span style={{ width: `${Math.min(100, (time / len) * 100)}%` }} /></div>
            {!full && <button className="btn ghost small" onClick={() => setFull(true)}>Keep listening</button>}
          </div>
        )}
        {err && <p className="hint">This recording didn't load. Check your connection.</p>}
      </div>
      <audio ref={audio} src={t.src} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onTimeUpdate={onTime} onError={() => setErr(true)} />
    </div>
  );
}

function fade(el, to, ms) {
  return new Promise((resolve) => {
    const from = el.volume;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}
