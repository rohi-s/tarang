import React, { useEffect, useRef, useState } from "react";
import { dispatch } from "../store.js";
import { setSetting } from "../lib/state.js";
import { MOODS } from "../lib/feed.js";
import { MODULES } from "../modules/index.js";
import { T } from "../strings.js";
import "./choose.css";

/** What the button at the top says: the mood, or the one kind you chose. */
export function nowShowing({ mood, only }) {
  const m = only && MODULES.find((x) => x.id === only.kind);
  if (!m) return { text: T.moods[mood], only: false };
  const v = m.variants?.find(([id]) => id === only.variant);
  return { text: `${m.emoji} Only ${(v ? v[1] : m.label).toLowerCase().replace(/^(hindi|english|india)/, (w) => w[0].toUpperCase() + w.slice(1))}`, only: true };
}

/** "What to show": a mix in one of three moods, or one kind of card and nothing else. */
export default function Choose({ state, kind, onClose }) {
  const { mood, only } = state.settings;
  const [open, setOpen] = useState(kind || only?.kind || null); // the kind whose parts are shown
  const box = useRef(null);
  const show = (value) => { dispatch((s) => setSetting(s, "only", value)); onClose(); };

  useEffect(() => {
    box.current?.focus();
    box.current?.querySelector(".ch-kind.open")?.scrollIntoView({ block: "center" });
    const f = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onClose]);

  const pickKind = (m) => {
    if (m.page) { location.hash = `#/${m.page}`; return; }
    if (m.variants && open !== m.id) { setOpen(m.id); return; }
    show({ kind: m.id, variant: null });
  };

  // the one with a screen of its own first
  const kinds = [...MODULES].sort((a, b) => !!b.page - !!a.page);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet ch" role="dialog" aria-label="What to show" tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
        <h3>A bit of everything</h3>
        <div className="ch-moods" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button key={m} role="radio" aria-checked={!only && mood === m} onClick={() => { dispatch((s) => setSetting(setSetting(s, "mood", m), "only", null)); onClose(); }}>
              <b>{T.moods[m]}</b><small>{T.moodAbout[m]}</small>
            </button>
          ))}
        </div>
        <h3>Only one thing</h3>
        <div className="ch-kinds">
          {kinds.map((m) => (
            <React.Fragment key={m.id}>
              <button className={`ch-kind ${m.page ? "wide" : ""} ${open === m.id && !m.page ? "open" : ""}`} aria-expanded={m.variants ? open === m.id : undefined}
                aria-current={only?.kind === m.id || undefined} onClick={() => pickKind(m)}>
                <span aria-hidden>{m.emoji}</span><b>{m.long || m.label}</b><small>{m.about}</small>
              </button>
              {open === m.id && m.variants && (
                <div className="ch-parts" role="group" aria-label={m.label}>
                  {[[null, "All of it"], ...m.variants].map(([id, label]) => (
                    <button key={label} aria-current={(only?.kind === m.id && (only.variant || null) === id) || undefined} onClick={() => show({ kind: m.id, variant: id })}>{label}</button>
                  ))}
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}
