import React, { useEffect, useRef, useState } from "react";
import { track as trackSound, forceSilent } from "../../audio/engine.js";
import { act, setListening } from "../../activity/tracker.js";
import { T } from "../../strings.js";
import Zoom from "../../components/Zoom.jsx";
import { CLIP, playFromStart, barLength, fmt } from "./player.js";

/** The same Commons picture in the next larger sizes it is kept in. One that doesn't exist simply never arrives. */
const larger = (src) => (/\/1280px-/.test(src) ? [1920, 3840].map((w) => src.replace("/1280px-", `/${w}px-`)) : undefined);

const VOL = forceSilent ? 0 : 1; // ?silent (tests): the recording plays at volume 0

/**
 * 🎧 A public-domain (or freely licensed) recording over a painting. Muted: a quiet look at the painting.
 * A 60-second taste first; "Keep listening" gives the whole piece with full controls. Music keeps
 * playing with the screen off (with lock-screen controls); swiping to another card pauses it.
 */
export default function ListenCard({ card, state, active }) {
  const { track: t, painting: p } = card.data;
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(t.duration || 0);
  const [full, setFullState] = useState(false);
  const [clipDone, setClipDone] = useState(false);
  const [drag, setDrag] = useState(null); // seek-bar value while a finger is on it
  const [started, setStarted] = useState(false);
  const [err, setErr] = useState(false);
  const fullRef = useRef(false);
  const fading = useRef(false);
  const lastPos = useRef(0);
  const muted = state.settings.muted;
  const setFull = (v) => { fullRef.current = v; setFullState(v); };
  const len = barLength(full, dur);

  const play = (el, { fromStart = false, fadeIn = false } = {}) => {
    if (fromStart || el.ended) { el.currentTime = 0; setTime(0); }
    setClipDone(false);
    el.volume = fadeIn ? 0 : VOL;
    return el.play().then(() => { setStarted(true); if (fadeIn) fade(el, VOL, 900); });
  };

  // play when the card settles on screen (and sound is on); pause when it leaves
  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (active && !muted) play(el, { fromStart: clipDone && !fullRef.current, fadeIn: true }).catch(() => setPlaying(false));
    else el.pause();
  }, [active, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  // the global "stop everything" (mute, swipe) pauses this too, but not the screen turning off
  useEffect(() => trackSound({ stop: () => audio.current?.pause(), background: true }), []);

  // the screen went off while playing: you're listening, so play the whole piece
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden" && audio.current && !audio.current.paused && !fullRef.current) { setFull(true); act("keep"); } };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // lock-screen / notification controls while this card's music is the one you're hearing
  useEffect(() => {
    if (!active || !started || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const el = audio.current;
    try {
      ms.metadata = new window.MediaMetadata({ title: t.title, artist: t.artist || "", album: "Tarang · Listen", artwork: p.src ? [{ src: p.src }] : [] });
    } catch { /* older browsers */ }
    const handlers = {
      play: () => { if (!fullRef.current) setFull(true); play(el).catch(() => {}); },
      pause: () => el.pause(),
      seekbackward: () => { el.currentTime = Math.max(0, el.currentTime - 10); },
      seekforward: () => { el.currentTime = Math.min(el.duration || 1e9, el.currentTime + 10); },
      seekto: (d) => { el.currentTime = d.seekTime; },
    };
    for (const [k, f] of Object.entries(handlers)) try { ms.setActionHandler(k, f); } catch { /* not supported */ }
    return () => { for (const k of Object.keys(handlers)) try { ms.setActionHandler(k, null); } catch { /* */ } };
  }, [active, started]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTime = () => {
    const el = audio.current;
    const now = el.currentTime;
    const step = now - lastPos.current;
    if (!el.paused && step > 0 && step < 2) act("listenMs", step * 1000);
    lastPos.current = now;
    setTime(now);
    if (!fullRef.current && now >= CLIP && !el.paused && !fading.current) {
      fading.current = true;
      fade(el, 0, 2500).then(() => { el.pause(); fading.current = false; if (!fullRef.current) setClipDone(true); else el.volume = VOL; });
    }
  };

  const toggle = () => {
    const el = audio.current;
    if (el.paused) {
      act("play");
      // after the taste has ended (or the piece has), play starts again from the beginning
      play(el, { fromStart: playFromStart({ clipDone, full: fullRef.current, ended: el.ended, currentTime: el.currentTime, len }) }).catch(() => setErr(true));
    } else { act("pause"); el.pause(); }
  };

  const keepListening = () => {
    act("keep");
    setFull(true);
    const el = audio.current;
    if (fading.current) { fading.current = false; el.volume = VOL; }
    if (el.paused) play(el).catch(() => setErr(true)); // carry on from where the taste stopped
  };

  const seekTo = (v) => {
    const el = audio.current;
    setDrag(null);
    act("seek");
    setClipDone(false);
    setTime(v);
    lastPos.current = v;
    if (el.readyState < 1) {
      el.preload = "metadata";
      el.addEventListener("loadedmetadata", () => { el.currentTime = v; }, { once: true });
      el.load();
    } else el.currentTime = v;
  };
  const skip = (s) => seekTo(Math.max(0, Math.min(len, (audio.current?.currentTime || 0) + s)));

  // One tap opens the painting full screen; two still mean "like", so the first one waits a moment for the second.
  const [zoom, setZoom] = useState(false);
  const tap = useRef(0);
  const look = () => {
    if (tap.current) { clearTimeout(tap.current); tap.current = 0; return; }
    tap.current = setTimeout(() => { tap.current = 0; act("zoom"); setZoom(true); }, 280);
  };
  useEffect(() => { if (!active) setZoom(false); return () => { clearTimeout(tap.current); tap.current = 0; }; }, [active]);

  const shown = drag ?? Math.min(time, len);
  return (
    <div className="listen">
      <div className="art" style={{ backgroundImage: `url("${p.src}")` }} aria-hidden="true" />
      <img className="painting" src={p.src} alt={`${p.title}${p.artist ? `, by ${p.artist}` : ""}`} loading="lazy" onClick={look} />
      {zoom && (
        <Zoom src={p.src} big={larger(p.src)} alt={p.title} onClose={() => setZoom(false)}
          credit={[p.title, p.artist, p.date, p.licence?.name].filter(Boolean).join(", ")} />
      )}
      <div className="listen-info">
        <p className="kicker">{muted ? "🖼️ Look" : full ? "🎧 Listening · full piece" : "🎧 Listen"}</p>
        <h2 className="title">{t.title}</h2>
        {t.why?.text && <p className="why">{t.why.text}</p>}
        <p className="painting-cap">🖼️ {p.title}{p.artist ? ` · ${p.artist}` : ""}{p.date ? ` · ${p.date}` : ""}</p>
        {muted ? (
          <p className="hint">{T.soundOffHint}</p>
        ) : (
          <div className={`player ${full ? "full" : ""}`}>
            <div className="player-row">
              {full && <button className="btn ghost small" onClick={() => skip(-10)} aria-label="Back 10 seconds">↺ 10</button>}
              <button className="btn round" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "▶"}</button>
              {full && <button className="btn ghost small" onClick={() => skip(10)} aria-label="Forward 10 seconds">10 ↻</button>}
              {!full && (
                <button className={`btn ghost small ${clipDone ? "on" : ""}`} onClick={keepListening}>
                  {clipDone ? "▶ Keep listening" : "Keep listening"}
                </button>
              )}
            </div>
            <div className="seek-row">
              <span className="time">{fmt(shown)}</span>
              <input type="range" className="seek" min={0} max={len || 1} step={0.5} value={shown} aria-label="Position in the recording"
                style={{ "--pos": `${(shown / (len || 1)) * 100}%` }}
                onChange={(e) => setDrag(+e.target.value)}
                onPointerUp={(e) => seekTo(+e.currentTarget.value)} onTouchEnd={(e) => seekTo(+e.currentTarget.value)}
                onKeyUp={(e) => seekTo(+e.currentTarget.value)} />
              <span className="time">{fmt(len)}</span>
            </div>
            {clipDone && <p className="hint">That was a one-minute taste. ▶ plays it again; Keep listening plays the whole piece.</p>}
          </div>
        )}
        {err && <p className="hint">This recording didn't load. Check your connection.</p>}
      </div>
      <audio ref={audio} src={t.src} preload="none"
        onPlay={() => { setPlaying(true); setListening(true); }}
        onPause={() => { setPlaying(false); setListening(false); }}
        onEnded={() => setClipDone(false)}
        onLoadedMetadata={(e) => { if (Number.isFinite(e.currentTarget.duration)) setDur(e.currentTarget.duration); }}
        onTimeUpdate={onTime} onError={() => setErr(true)} />
    </div>
  );
}

/** Volume fade on timers (not animation frames, which stop when the screen is off). */
function fade(el, to, ms) {
  return new Promise((resolve) => {
    const from = el.volume;
    const t0 = Date.now();
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(id); resolve(); }
    }, 40);
  });
}
