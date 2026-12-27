import React, { Component, Suspense, useRef, useState } from "react";
import { dispatch } from "../store.js";
import { isLiked, isSaved, isPinned, toggleLike, likeOnce, toggleSave, togglePin, setSetting } from "../lib/state.js";
import { moduleById } from "../modules/index.js";
import { creditsFor } from "../modules/credits.js";
import { T } from "../strings.js";
import { act } from "../activity/tracker.js";
import { keepStill } from "../lib/touch.js";

const INTERACTIVE = "button, a, input, select, label, [data-nolike]";

/** A card that breaks while it is shown says so in its place; the rest of the feed goes on. */
class Guard extends Component {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e) { console.error("a card broke:", e); }
  render() { return this.state.broken ? <p className="hint">{T.broken}</p> : this.props.children; }
}

/** One full-screen card: the module's content plus like / save / source, and double-tap to like. */
export default function CardShell({ card, state, active, onNext, onKind, standalone = false }) {
  const mod = moduleById(card.kind);
  const [hearts, setHearts] = useState([]);
  const [sheet, setSheet] = useState(false);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const liked = isLiked(state, card);
  const saved = isSaved(state, card);
  const pinned = isPinned(state, card);
  const canAct = card.kind !== "break";

  const onPointerUp = (e) => {
    if (!canAct || e.target.closest(INTERACTIVE)) return;
    const now = performance.now();
    const l = lastTap.current;
    if (now - l.t < 320 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 40) {
      dispatch((s) => likeOnce(s, card));
      act("like");
      const id = Math.random();
      setHearts((h) => [...h, { id, x: e.clientX, y: e.clientY }]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 900);
      lastTap.current = { t: 0, x: 0, y: 0 };
    } else {
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
    }
  };

  // a sound-only card while muted: say what it is, and offer to turn sound on
  const locked = mod?.sound === "required" && !mod.openMuted && state.settings.muted;
  const Card = mod?.Card;
  const Chip = onKind ? "button" : "span"; // in the feed it opens "only this" at its kind
  return (
    <article className={`card kind-${card.kind}`} onPointerUp={onPointerUp}
      onPointerDown={(e) => { if (active && e.target.closest(".card-body")) act("touches"); }}
      onClick={(e) => { if (active && e.target.closest("a[href]")) act("link"); }}>
      <div className="card-body" onClickCapture={(e) => { const o = e.target.closest(".opt"); if (o) keepStill(e.currentTarget, o); }}>
        <Suspense fallback={<div className="loading">…</div>}>
          {locked ? (
            <div className="needs-sound">
              <div className="ns-emoji" aria-hidden>{mod.emoji}</div>
              <h2 className="prompt">{mod.label}{card.data?.label ? `: ${card.data.label}` : ""}</h2>
              <p>{T.needsSound}</p>
              <button className="btn" onClick={() => { act("soundOn"); dispatch((s) => setSetting(s, "muted", false)); }}>{T.turnSoundOn}</button>
              <p className="hint">{T.needsSoundMore}</p>
            </div>
          ) : Card ? <Guard><Card card={card} state={state} active={active} onNext={onNext} standalone={standalone} /></Guard> : null}
        </Suspense>
      </div>
      {canAct && (
        <footer className="card-bar">
          <Chip className="chip" {...(onKind ? { onClick: () => onKind(card.kind), "aria-label": `${mod.label}: only this?` } : {})}>{mod.emoji} {mod.label}{card.data?.label ? ` · ${card.data.label}` : ""}{card.again ? " · again" : card.check ? " · quick check" : card.review ? " · review" : ""}</Chip>
          <button className={`act ${pinned ? "on" : ""}`} aria-label={pinned ? T.unpin : T.pin} aria-pressed={pinned} onClick={() => { act(pinned ? "unpin" : "pin"); dispatch((s) => togglePin(s, card)); }}>
            <svg className="pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3.5h7l-1 6.2 3.2 3.3v1.8H6.3V13l3.2-3.3z M12 14.8v6" /></svg>
          </button>
          <button className={`act ${liked ? "on" : ""}`} aria-label={T.like} aria-pressed={liked} onClick={() => { act(liked ? "unlike" : "like"); dispatch((s) => toggleLike(s, card)); }}>{liked ? "❤️" : "🤍"}</button>
          <button className={`act ${saved ? "on" : ""}`} aria-label={saved ? T.saved : T.save} aria-pressed={saved} onClick={() => { act(saved ? "unsave" : "save"); dispatch((s) => toggleSave(s, card)); }}>{saved ? "🔖" : "📑"}</button>
          <button className="act" aria-label={T.source} onClick={() => { act("info"); setSheet(true); }}>ⓘ</button>
        </footer>
      )}
      {hearts.map((h) => <span key={h.id} className="burst" style={{ left: h.x, top: h.y }}>❤️</span>)}
      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" role="dialog" aria-label={T.source} onClick={(e) => e.stopPropagation()}>
            <h3>{T.source}</h3>
            {creditsFor(card).map((c, i) => (
              <p key={i}><b>{c.label}:</b> {c.text} {c.href && <a href={c.href} target="_blank" rel="noreferrer">Open ↗</a>}</p>
            ))}
            <button className="btn" onClick={() => setSheet(false)}>Close</button>
          </div>
        </div>
      )}
    </article>
  );
}
