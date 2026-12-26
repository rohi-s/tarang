import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { home, clamp, scaled, maxScale, stepIn, pinch, fileFor } from "../lib/zoom.js";
import "./zoom.css";

const TWICE_MS = 320; // a second tap within this makes a double tap
const SLOP = 10; // a finger that moved further than this didn't tap
const FOOT = 48; // room for the credit line under a whole picture
const GLIDE_MS = 260;
const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Any picture, full screen: pinch, tap twice to go in and out, drag. It closes with the button, Escape, Android's back
 * gesture, a swipe up or down while the picture is whole, or by pinching it small.
 *
 *   {open && <Zoom src={small} big={large} alt="…" credit="…" onClose={() => setOpen(false)} />}
 *
 * src: the file already on screen, shown at once. big: the larger file, fetched only when somebody goes in; or a list,
 * from smaller to larger, where each next one is fetched when they go further. credit: stays visible, and is never cut.
 * from (optional): how it was opened, so that it carries on from there: { rect: where the picture is on the page,
 * point: { x, y } of the tap, pointers: Map of pointer id → { x, y } for fingers that are already pinching }.
 */
export default function Zoom({ src, big, alt = "", credit, onClose, from: opened }) {
  const from = useRef(opened).current; // how it was opened doesn't change afterwards
  const room = useRef(null);
  const pic = useRef(null);
  const closeBtn = useRef(null);
  const files = useRef([].concat(big || []));
  const [scale, setScale] = useState(1);
  const [sharp, setSharp] = useState(null); // { src, i, px } of the best file that has arrived
  const [leaving, setLeaving] = useState(false);
  const s = useRef({ whole: null, r: null, W: 0, H: 0, px: 0, pointers: new Map(), pinch: null, tap: null, asked: -1, gone: false });
  const close = useRef(onClose);
  close.current = onClose;

  const draw = useCallback((r, glide) => {
    const st = s.current;
    st.r = r;
    const el = pic.current;
    if (!el) return;
    el.classList.toggle("glide", !!glide);
    el.style.width = `${st.whole.w}px`;
    el.style.height = `${st.whole.h}px`;
    el.style.transform = `translate(${r.x}px, ${r.y}px) scale(${r.w / st.whole.w})`;
  }, []);

  /** A finger was lifted: come to rest in a sensible place. */
  const settle = useCallback((r, glide = true) => {
    const st = s.current;
    const max = maxScale(st.whole, st.px);
    let k = r.w / st.whole.w;
    if (k > max) { r = scaled(r, max / k, st.W / 2, st.H / 2); k = max; }
    if (k < 1.06) { draw(st.whole, glide); setScale(1); } else { draw(clamp(r, st.W, st.H), glide); setScale(k); }
  }, [draw]);

  /** Back to where it came from, then gone. */
  const leave = useCallback(() => {
    const st = s.current;
    if (st.gone) return;
    st.gone = true;
    setLeaving(true);
    if (from?.rect && st.whole) draw(from.rect, true);
    setTimeout(() => close.current?.(), still() ? 0 : GLIDE_MS - 40);
  }, [draw, from]);

  // Android's back gesture closes the picture instead of leaving the app: one history entry while it's open
  useEffect(() => {
    let ours = true;
    history.pushState({ ...history.state, zoom: true }, "");
    const back = () => { ours = false; leave(); };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if (ours && history.state?.zoom) history.back(); };
  }, [leave]);

  useEffect(() => {
    const before = document.activeElement;
    closeBtn.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  // the picture's shape comes from the file itself
  const loaded = useCallback((img) => {
    const st = s.current;
    if (!img?.naturalWidth || st.whole) return;
    const measure = () => {
      const b = room.current.getBoundingClientRect();
      [st.W, st.H] = [b.width, b.height];
      st.whole = home(st.W, st.H - FOOT, img.naturalWidth / img.naturalHeight);
    };
    st.px = img.naturalWidth;
    measure();
    if (from?.rect) draw(from.rect, false); else draw(st.whole, false);
    if (from?.pointers?.size === 2) {
      for (const [id, p] of from.pointers) st.pointers.set(id, { ...p, start: p, moved: true });
      const [a, b] = [...from.pointers.values()];
      st.pinch = { a: { ...a }, b: { ...b }, r: st.r };
    } else if (from?.point) {
      const { x, y } = from.point;
      st.tap = { x, y, t: performance.now(), first: true };
      pic.current.getBoundingClientRect(); // so that it glides from there
      settle(stepIn(st.whole, st.W, st.H, x, y, 2, maxScale(st.whole, 0)));
    }
    st.measure = () => { measure(); draw(st.whole, false); setScale(1); };
  }, [draw, settle, from]);

  useLayoutEffect(() => { const img = pic.current?.querySelector("img"); if (img?.complete) loaded(img); }, [loaded]);
  useEffect(() => {
    const f = () => s.current.measure?.();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  // the larger files, each when it's needed
  const step = fileFor(scale, (s.current.whole?.w || 0) * scale, window.devicePixelRatio || 1, sharp);
  useEffect(() => {
    const st = s.current;
    if (step < 0 || step <= st.asked || !files.current[step]) return;
    st.asked = step;
    const img = new Image();
    img.onload = () => {
      st.px = Math.max(st.px, img.naturalWidth);
      setSharp((now) => (now && now.i > step ? now : { src: img.src, i: step, px: img.naturalWidth }));
    };
    img.onerror = () => { st.asked = -1; };
    img.src = files.current[step];
  }, [step]);

  useEffect(() => {
    const el = room.current;
    const st = s.current;
    const inside = () => st.r.w > st.whole.w * 1.05;
    const max = () => maxScale(st.whole, st.px);

    // by the events' own clock: while a large file is being decoded, taps reach us late
    const tapped = (p, t) => {
      const twice = st.tap && t - st.tap.t < TWICE_MS && Math.hypot(p.x - st.tap.x, p.y - st.tap.y) < 40;
      if (!twice) { st.tap = { ...p, t }; return; }
      const further = st.tap.first; // the tap that opened the picture and this one: right up to it
      st.tap = null;
      settle(inside() && !further ? st.whole : stepIn(st.whole, st.W, st.H, p.x, p.y, 3.4, max()));
    };
    const down = (e) => {
      if (!st.whole || st.gone || e.target.closest("button") || (e.pointerType === "mouse" && e.button)) return;
      const p = { x: e.clientX, y: e.clientY };
      st.pointers.set(e.pointerId, { ...p, start: p, moved: false });
      if (st.pointers.size === 2) {
        const [a, b] = [...st.pointers.values()];
        a.moved = b.moved = true;
        st.pinch = { a: { ...a }, b: { ...b }, r: st.r };
      }
    };
    // on the window: a pinch that began on the page goes on here
    const move = (e) => {
      const q = st.pointers.get(e.pointerId);
      if (!q || st.gone) return;
      const [dx, dy] = [e.clientX - q.x, e.clientY - q.y];
      q.x = e.clientX; q.y = e.clientY;
      if (Math.hypot(q.x - q.start.x, q.y - q.start.y) > SLOP) q.moved = true;
      if (st.pinch) {
        const [a, b] = [...st.pointers.values()];
        if (b) draw(pinch(st.pinch.r, st.whole, max(), st.pinch.a, st.pinch.b, a, b));
      } else if (q.moved && inside()) draw(clamp({ ...st.r, x: st.r.x + dx, y: st.r.y + dy }, st.W, st.H));
      else if (q.moved) draw({ ...st.r, y: st.r.y + dy });
    };
    const up = (e) => {
      const q = st.pointers.get(e.pointerId);
      if (!q || st.gone) return;
      st.pointers.delete(e.pointerId);
      if (st.pinch) {
        if (st.pointers.size > 1) return;
        st.pinch = null;
        for (const p of st.pointers.values()) p.start = { x: p.x, y: p.y };
        if (st.r.w < st.whole.w * 0.8) leave(); else settle(st.r);
      } else if (e.type === "pointerup" && !q.moved) tapped(q, e.timeStamp);
      else if (!inside() && Math.abs(st.r.y - st.whole.y) > 90) leave();
      else settle(st.r);
    };
    const wheel = (e) => {
      e.preventDefault();
      if (st.whole && !st.gone) settle(scaled(st.r, Math.exp(-e.deltaY / (e.ctrlKey ? 120 : 400)), e.clientX, e.clientY), false);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [draw, settle, leave]);

  // on the window: a tap on the picture takes the focus off the button
  useEffect(() => {
    const key = (e) => {
      const st = s.current;
      if (e.key === "Escape") { e.stopPropagation(); leave(); }
      if (!st.whole || st.gone) return;
      if (e.key === "+" || e.key === "=") settle(scaled(st.r, 1.5, st.W / 2, st.H / 2));
      if (e.key === "-") settle(scaled(st.r, 1 / 1.5, st.W / 2, st.H / 2));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [leave, settle]);

  return createPortal(
    <div className={`zoom ${leaving ? "leaving" : ""}`} ref={room} role="dialog" aria-modal="true" aria-label={alt || "Picture"} data-nolike>
      <div className="zoom-pic" ref={pic}>
        <img src={src} alt={alt} draggable="false" onLoad={(e) => loaded(e.currentTarget)} />
        {sharp && <img src={sharp.src} alt="" draggable="false" />}
      </div>
      {credit && <p className="zoom-credit">{credit}</p>}
      <button className="zoom-close" ref={closeBtn} onClick={leave} aria-label="Close the picture">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      </button>
    </div>,
    document.body,
  );
}
