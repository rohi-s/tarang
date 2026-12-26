import React, { useCallback, useEffect, useRef, useState, Suspense, lazy } from "react";
import { useStore, dispatch } from "./store.js";
import { setSetting } from "./lib/state.js";
import { setMuted, stopAll } from "./audio/engine.js";
import { loadPacks } from "./packs.js";
import { T } from "./strings.js";
import Feed from "./components/Feed.jsx";
import Shelf from "./components/Shelf.jsx";
import Choose, { nowShowing } from "./components/Choose.jsx";
import { showPage } from "./activity/tracker.js";

const Saved = lazy(() => import("./components/Saved.jsx"));
const Settings = lazy(() => import("./components/Settings.jsx"));
const EarPractice = lazy(() => import("./components/EarPractice.jsx"));
const Credits = lazy(() => import("./components/Credits.jsx"));

const route = () => (location.hash.replace(/^#\/?/, "") || "").split("/");

export default function App() {
  const state = useStore();
  const [r, setR] = useState(route);
  const [menu, setMenu] = useState(false);
  const [choose, setChoose] = useState(null); // { kind } while "what to show" is open
  const goTo = useRef(null); // brings a card into the feed (Feed.jsx)
  const page = r[0] || "";

  useEffect(() => { loadPacks(); }, []);
  useEffect(() => { setMuted(state.settings.muted); }, [state.settings.muted]);
  useEffect(() => {
    const f = () => { setR(route()); setMenu(false); setChoose(null); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { if (page) stopAll(); }, [page]);

  const toggleMute = () => dispatch((s) => setSetting(s, "muted", !s.settings.muted));
  const overlay = page === "saved" || page === "settings" || page === "credits" || page === "ear";
  useEffect(() => { showPage(overlay ? page : null); }, [overlay, page]);

  const onKind = useCallback((kind) => setChoose({ kind }), []);
  const now = nowShowing(state.settings);

  return (
    <div className="app">
      <header className="top">
        <div className="now">
          <button className="now-what" aria-haspopup="dialog" onClick={() => setChoose({})}><span>{now.text}</span><svg viewBox="0 0 12 8" aria-hidden><path d="M1.5 1.5L6 6l4.5-4.5" /></svg></button>
          {now.only && <button className="now-all" aria-label="Back to everything" onClick={() => dispatch((s) => setSetting(s, "only", null))}>✕</button>}
        </div>
        <button className="icon-btn" aria-label={state.settings.muted ? T.unmute : T.mute} aria-pressed={!state.settings.muted} onClick={toggleMute}>
          {state.settings.muted ? "🔇" : "🔊"}
        </button>
        <button className="icon-btn" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
        {menu && (
          <nav className="menu" onClick={() => setMenu(false)}>
            <a href="#/ear">👂 Ear training</a>
            <a href="#/saved">{T.menuSaved} <span className="count">{state.saves.length}</span></a>
            <a href="#/settings">{T.menuSettings}</a>
            <a href="#/credits">{T.menuCredits}</a>
          </nav>
        )}
      </header>
      <Feed state={state} paused={overlay} onKind={onKind} goTo={goTo} />
      {!overlay && <Shelf state={state} onOpen={(card) => goTo.current?.(card)} />}
      {choose && <Choose state={state} kind={choose.kind} onClose={() => setChoose(null)} />}
      {overlay && (
        <div className="page">
          <Suspense fallback={<div className="page-body">…</div>}>
            {page === "saved" && <Saved state={state} openId={r[1]} />}
            {page === "settings" && <Settings state={state} />}
            {page === "credits" && <Credits />}
            {page === "ear" && <EarPractice state={state} />}
          </Suspense>
        </div>
      )}
    </div>
  );
}
