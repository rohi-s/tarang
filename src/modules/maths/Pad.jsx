import React, { useEffect, useRef } from "react";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const KEYS = { Backspace: "del", Enter: "=", "=": "=" };

/** What the keyboard does while a card is on screen, for the laptop. */
function useKeys(active, send) {
  const f = useRef(send);
  f.current = send;
  useEffect(() => {
    if (!active) return undefined;
    const g = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.("input, select, [role=dialog]")) return;
      const k = /^[0-9]$/.test(e.key) ? e.key : KEYS[e.key];
      if (k && f.current(k) !== false) e.preventDefault();
    };
    window.addEventListener("keydown", g);
    return () => window.removeEventListener("keydown", g);
  }, [active]);
}

/**
 * The number pad, sewn on like a shirt pocket. A key counts the moment it is touched, not when the finger leaves it;
 * a keyboard works too. onKey: "0" to "9", "=", "del" or "skip". It never scrolls: a finger that types fast slips.
 */
export default function Pad({ onKey, skip = "Skip", active = true, still = false }) {
  const send = useRef(onKey);
  send.current = onKey;
  useKeys(active, (k) => { if (k !== "=" || !document.activeElement?.closest(".mx-pad")) return send.current(k); return false; });
  const down = (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (k && (e.pointerType !== "mouse" || e.button === 0)) send.current(k);
  };
  // a click without a pointer: Enter or space on a focused key
  const click = (e) => { if (e.detail === 0) { const k = e.target.closest("[data-k]")?.dataset.k; if (k) send.current(k); } };
  return (
    <div className={`mx-pocket mx-pad ${still ? "still" : ""}`} role="group" aria-label="Number pad" data-nolike onPointerDown={down} onClick={click}>
      {DIGITS.map((d) => <button key={d} type="button" data-k={d}>{d}</button>)}
      <button type="button" data-k="0" className="mx-zero">0</button>
      <button type="button" data-k="del" className="mx-word mx-del" aria-label="Delete">
        <svg viewBox="0 0 34 24" aria-hidden><path d="M11 2h19a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H11L2 12z" /><path d="M16 8l8 8M24 8l-8 8" /></svg>
      </button>
      <button type="button" data-k="skip" className="mx-word mx-skip">{skip}</button>
      <button type="button" data-k="=" className="mx-equals" aria-label="Check this number">=</button>
    </div>
  );
}

/**
 * The one big button in the pocket's place. It comes up where a finger has just been typing, so it takes no tap in its
 * first moments; Enter works too.
 */
export function Go({ children, onGo, tall = false, wait = 0, active = true }) {
  const since = useRef(wait ? Infinity : -Infinity);
  useEffect(() => {
    if (since.current !== Infinity) return undefined;
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => { since.current = performance.now(); }); });
    return () => cancelAnimationFrame(id);
  }, []);
  const go = () => { if (performance.now() - since.current >= wait) onGo(); };
  useKeys(active, (k) => { if (k === "=" && document.activeElement?.tagName !== "BUTTON") return go(); return false; });
  return <button className={`mx-pocket mx-go ${tall ? "tall" : ""} ${wait ? "late" : ""}`} style={wait ? { "--wait": `${wait}ms` } : undefined} onClick={go}>{children}</button>;
}
