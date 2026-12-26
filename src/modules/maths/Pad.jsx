import React, { useEffect, useRef } from "react";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * The number pad, sewn on like a shirt pocket. A key counts the moment it is touched, not when the finger leaves it;
 * a keyboard works too. onKey: "0" to "9", "del" or "skip".
 */
export default function Pad({ onKey, skip = "Skip", active = true }) {
  const send = useRef(onKey);
  send.current = onKey;
  useEffect(() => {
    if (!active) return undefined;
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, select, [role=dialog]")) return;
      const k = /^[0-9]$/.test(e.key) ? e.key : e.key === "Backspace" ? "del" : null;
      if (k) { e.preventDefault(); send.current(k); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [active]);
  const down = (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (k && (e.pointerType !== "mouse" || e.button === 0)) send.current(k);
  };
  // a click without a pointer: Enter or space on a focused key
  const click = (e) => { if (e.detail === 0) { const k = e.target.closest("[data-k]")?.dataset.k; if (k) send.current(k); } };
  return (
    <div className="mx-pocket mx-pad" role="group" aria-label="Number pad" data-nolike onPointerDown={down} onClick={click}>
      {DIGITS.map((d) => <button key={d} type="button" data-k={d}>{d}</button>)}
      <button type="button" data-k="skip" className="mx-word">{skip}</button>
      <button type="button" data-k="0">0</button>
      <button type="button" data-k="del" className="mx-word" aria-label="Delete">
        <svg viewBox="0 0 34 24" aria-hidden><path d="M11 2h19a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H11L2 12z" /><path d="M16 8l8 8M24 8l-8 8" /></svg>
      </button>
    </div>
  );
}
