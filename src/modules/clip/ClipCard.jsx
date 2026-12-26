import React, { useEffect, useRef, useState } from "react";
import { track as trackSound, forceSilent } from "../../audio/engine.js";
import { act, setListening } from "../../activity/tracker.js";
import { clipLength, embedUrl, pickVideo, titleParts } from "./make.js";
import "./clip.css";

const CAT = { raag: "Raag", bhajan: "Bhajan", old: "Old film song", desi: "Song", live: "Live", classical: "Western classical", pop: "Pop", rock: "Rock" };

/**
 * 🎬 A short music video. Nothing plays (or loads) until you tap ▶.
 * - Commons: a free-licensed performance video streamed from Wikimedia (a small transcode).
 * - YouTube: an official channel's video. Nothing is fetched from Google before the tap (no thumbnail
 *   either); the tap inserts a youtube-nocookie embed, and leaving the card removes it again.
 * Swiping away, muting or the global "stop everything" pauses it.
 */
export default function ClipCard({ card, state, active }) {
  const c = card.data.item;
  const yt = c.from === "youtube";
  const { main, more } = yt ? titleParts(c.title) : { main: c.title, more: "" };
  const video = useRef(null);
  const [on, setOn] = useState(false); // tapped ▶ (video element / iframe is in the page)
  const [err, setErr] = useState(false);
  const [low, setLow] = useState(false); // the main file failed: try the 240p one before giving up
  const muted = state.settings.muted;

  const stop = () => {
    if (yt) setOn(false); // remove the iframe: nothing of YouTube's keeps running
    else video.current?.pause();
  };
  const playing = useRef(false); // so leaving the page mid-play still ends the activity log's "listening"
  const listen = (on) => { if (playing.current !== on) { playing.current = on; setListening(on); } };
  useEffect(() => { const untrack = trackSound({ stop }); return () => { untrack?.(); listen(false); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!active || muted) stop(); }, [active, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    act("play", c.from);
    if (yt && forceSilent) return; // ?silent (tests): never load YouTube
    setOn(true);
    if (!yt) setTimeout(() => {
      const el = video.current;
      if (!el) return;
      if (forceSilent) { el.muted = true; el.volume = 0; }
      el.play().catch(() => {});
    }, 0);
  };
  const retry = () => { setErr(false); const el = video.current; if (el) { el.load(); el.play().catch(() => {}); } };
  const failed = () => { if (!low && c.low && c.low !== c.src) { setLow(true); setTimeout(retry, 0); } else setErr(true); };

  const ratio = yt ? 16 / 9 : Math.max(0.75, Math.min(2, (c.w || 16) / (c.h || 9)));
  return (
    <div className="clip">
      <p className="kicker">🎬 {yt ? CAT[c.cat] || "Clip" : c.region === "india" ? "India" : "Clip"}</p>
      <div className="clip-media" style={{ aspectRatio: String(ratio) }}>
        {yt ? (
          on ? (
            <iframe src={embedUrl(c.yt)} title={c.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          ) : (
            <button className={`clip-cover yt cat-${c.cat}`} onClick={start} aria-label={`Play ${c.title} (loads YouTube)`}>
              {/* no picture of YouTube's before the tap, so the words are the cover */}
              <span className="clip-cover-words">{main}</span>
              <span className="clip-play" aria-hidden="true">▶</span>
              <span className="clip-cover-note">{forceSilent ? "Silent test mode: YouTube isn't loaded" : "Tap to load from YouTube"}</span>
            </button>
          )
        ) : (
          <>
            {on && (
              <video ref={video} src={low ? c.low : pickVideo(c, navigator.connection)} poster={c.poster} controls playsInline preload="none"
                muted={forceSilent}
                onPlay={() => listen(true)} onPause={() => listen(false)} onEnded={() => listen(false)}
                onError={failed} />
            )}
            {!on && (
              <button className="clip-cover" onClick={start} aria-label={`Play ${c.title}`}>
                <img src={c.poster} alt="" loading="lazy" decoding="async" />
                <span className="clip-play" aria-hidden="true">▶</span>
                {c.seconds ? <span className="clip-len">{clipLength(c.seconds)}</span> : null}
              </button>
            )}
          </>
        )}
      </div>
      {err && <p className="clip-err">This video didn't load. <button className="link-btn" onClick={retry}>Try again</button></p>}
      {yt ? more && <p className="clip-more">{more}</p> : <h2 className="clip-title">{main}</h2>}
      {!yt && <p className="clip-by">{c.artist}{c.date ? ` · ${c.date}` : ""}</p>}
      {c.about && c.about.replace(/\W+$/, "") !== c.title.replace(/\W+$/, "") && <p className="clip-about">{c.about}</p>}
      <p className="clip-src">
        {yt
          ? <>On YouTube, from {c.channel} · <a href={c.page} target="_blank" rel="noreferrer">Open there ↗</a></>
          : <>{c.licence} · <a href={c.page} target="_blank" rel="noreferrer">On Wikimedia Commons ↗</a></>}
      </p>
    </div>
  );
}
