import React, { useEffect, useState, Suspense, lazy } from "react";
import { useStore, dispatch } from "./store.js";
import { setSetting } from "./lib/state.js";
import { MOODS } from "./lib/feed.js";
import { setMuted, stopAll } from "./audio/engine.js";
import { loadPacks } from "./packs.js";
import { T } from "./strings.js";
import Feed from "./components/Feed.jsx";
import { showPage } from "./activity/tracker.js";

const Saved = lazy(() => import("./components/Saved.jsx"));
const Settings = lazy(() => import("./components/Settings.jsx"));
const Credits = lazy(() => import("./components/Credits.jsx"));

const route = () => (location.hash.replace(/^#\/?/, "") || "").split("/");

export default function App() {
  const state = useStore();
  const [r, setR] = useState(route);
  const [menu, setMenu] = useState(false);
  const page = r[0] || "";

  useEffect(() => { loadPacks(); }, []);
  useEffect(() => { setMuted(state.settings.muted); }, [state.settings.muted]);
  useEffect(() => {
    const f = () => { setR(route()); setMenu(false); };
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { if (page) stopAll(); }, [page]);

  const toggleMute = () => dispatch((s) => setSetting(s, "muted", !s.settings.muted));
  const overlay = page === "saved" || page === "settings" || page === "credits";
  useEffect(() => { showPage(overlay ? page : null); }, [overlay, page]);

  return (
    <div className="app">
      <header className="top">
        <div className="moods" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button key={m} role="radio" aria-checked={state.settings.mood === m} className={state.settings.mood === m ? "on" : ""}
              onClick={() => dispatch((s) => setSetting(s, "mood", m))}>{T.moods[m]}</button>
          ))}
        </div>
        <button className="icon-btn" aria-label={state.settings.muted ? T.unmute : T.mute} aria-pressed={!state.settings.muted} onClick={toggleMute}>
          {state.settings.muted ? "🔇" : "🔊"}
        </button>
        <button className="icon-btn" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>☰</button>
        {menu && (
          <nav className="menu" onClick={() => setMenu(false)}>
            <a href="#/saved">{T.menuSaved} <span className="count">{state.saves.length}</span></a>
            <a href="#/settings">{T.menuSettings}</a>
            <a href="#/credits">{T.menuCredits}</a>
          </nav>
        )}
      </header>
      <Feed state={state} paused={overlay} />
      {overlay && (
        <div className="page">
          <Suspense fallback={<div className="page-body">…</div>}>
            {page === "saved" && <Saved state={state} openId={r[1]} />}
            {page === "settings" && <Settings state={state} />}
            {page === "credits" && <Credits />}
          </Suspense>
        </div>
      )}
    </div>
  );
}
