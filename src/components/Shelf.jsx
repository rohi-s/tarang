import React, { useEffect, useRef, useState } from "react";
import { act } from "../activity/tracker.js";
import { bow, drag, nearest, settle, shelfOf } from "../lib/shelf.js";
import { Face, noteOf, titleOf } from "./cardFace.jsx";
import "./shelf.css";

const HOLD_MS = 170; // shorter is a tap, which leaves the list open
const STAY = 230; // px from the edge: let go out here and you stay where you are
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not on this device */ } };

/**
 * Pinned and saved cards at the left edge. Only a half circle looks out. Hold it and the list comes out; move up and down until the card
 * you want is in the middle, let go, and the feed goes to it. A tap opens the list and leaves it open.
 * (Android takes a sideways swipe from the edge as "back", but gives a hold and an up-and-down one to the page.)
 */
export default function Shelf({ state, onOpen }) {
  const list = shelfOf(state), n = list.length;
  const [open, setOpen] = useState(null); // null | "held" | "set"
  const [at, setAt] = useState(0);
  const [away, setAway] = useState(false);
  const g = useRef(null); // the finger: { id, y, from, timer, moved, on }
  const pos = useRef(0);
  const root = useRef(null);
  const put = (v) => { pos.current = v; setAt(v); };
  const now = nearest(at, n);

  const close = () => { clearTimeout(g.current?.timer); g.current = null; setOpen(null); setAway(false); };
  const go = (i) => { const it = list[i]; close(); if (it) { act("shelf"); buzz(14); onOpen(it.card); } };
  // Android's back gesture closes the list instead of leaving the app: one history entry while it's open
  const isOpen = !!open;
  useEffect(() => {
    if (!isOpen) return undefined;
    let ours = true;
    history.pushState({ ...history.state, shelf: true }, "");
    const back = () => { ours = false; close(); };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if (ours && history.state?.shelf) history.back(); };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!n) close(); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open !== "set") return undefined;
    const key = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); put(nearest(pos.current + (e.key === "ArrowDown" ? 1 : -1), n)); }
      if (e.key === "Enter") { e.preventDefault(); go(nearest(pos.current, n)); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  if (!n) return null;

  const show = (how) => { setOpen(how); buzz(18); };
  const down = (e, on) => {
    if (g.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (on === "handle") put(0);
    g.current = { id: e.pointerId, y: e.clientY, from: pos.current, moved: false, on, timer: on === "handle" ? setTimeout(() => show("held"), HOLD_MS) : 0 };
  };
  const move = (e) => {
    const f = g.current;
    if (f?.id !== e.pointerId) return;
    const dy = e.clientY - f.y;
    if (!f.moved && Math.abs(dy) > 7) {
      f.moved = true;
      if (f.on === "handle" && !open) { clearTimeout(f.timer); show("held"); }
    }
    if (!f.moved) return;
    const before = nearest(pos.current, n), next = drag(f.from, dy, n);
    put(next);
    if (nearest(next, n) !== before) buzz(9);
    if (f.on === "handle") setAway(e.clientX > STAY);
  };
  const up = (e, tapped) => {
    const f = g.current;
    if (f?.id !== e.pointerId) return;
    clearTimeout(f.timer);
    g.current = null;
    const i = nearest(pos.current, n);
    if (f.on === "handle") {
      if (!open && !f.moved) { show("set"); return; }
      if (e.clientX > STAY) close(); else go(i);
      return;
    }
    if (f.moved) { put(i); return; }
    const hit = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest?.("[data-i]")).find(Boolean);
    if (hit) go(Number(hit.dataset.i)); else if (tapped) close();
  };
  const lost = () => { if (g.current?.on === "handle") close(); else { g.current = null; put(nearest(pos.current, n)); } };

  const drawn = settle(at, n);
  return (
    <div className={`shelf ${open || ""} ${away ? "away" : ""}`} ref={root} data-nolike="">
      {open && (
        <div className="sh-room" role="dialog" aria-label="Pinned and saved cards" onPointerDown={(e) => open === "set" && down(e, "list")} onPointerMove={move} onPointerUp={(e) => up(e, true)} onPointerCancel={lost}>
          <ul>
            {list.map(({ card, pinned }, i) => {
              if (Math.abs(i - at) > 5) return null;
              const b = bow(i, drawn), note = i === now ? noteOf(card, state) : "";
              return (
                <li key={card.id} data-i={i} className={i === now ? "now" : ""} aria-current={i === now} style={{ transform: `translate(${b.x}px, ${b.y}px)`, opacity: b.fade }}>
                  <span className="sh-face" style={{ transform: `scale(${b.size / 64})` }}><Face card={card} state={state} /></span>
                  <span className="sh-name"><b>{titleOf(card)}</b>{i === now && <small>{away ? "Let go to stay here" : note}{!away && !pinned ? `${note ? ". " : ""}Saved` : ""}</small>}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button className="sh-handle" aria-label={`Pinned and saved cards, ${n}`} aria-expanded={!!open} onPointerDown={(e) => down(e, "handle")} onPointerMove={move} onPointerUp={(e) => up(e)} onPointerCancel={lost}
        onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (!e.detail && !open) { put(0); show("set"); } }}>
        <span><Face card={list[0].card} state={state} /></span>
      </button>
    </div>
  );
}
