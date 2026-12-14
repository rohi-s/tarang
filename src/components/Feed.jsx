import React, { useEffect, useRef, useState, useCallback } from "react";
import { dispatch, getState } from "../store.js";
import { seeCard } from "../lib/state.js";
import { bumpMissed } from "../lib/mastery.js";
import { stopAll } from "../audio/engine.js";
import { nextCard } from "../feed/next.js";
import { onPacks } from "../packs.js";
import CardShell from "./CardShell.jsx";
import { showCard } from "../activity/tracker.js";

const AHEAD = 2; // cards made ahead of the one on screen (few, so new packs mix in quickly)
const IDLE_RESET = 10 * 60000; // a new session after 10 minutes away

export default function Feed({ state, paused }) {
  const session = useRef({ start: Date.now(), breaks: 0, hiddenAt: 0 });
  const [cards, setCards] = useState(() => {
    const out = [];
    for (let i = 0; i <= AHEAD; i++) out.push(nextCard(getState(), out, session.current));
    return out;
  });
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const seen = useRef(new Set());

  // keep AHEAD cards ready below the current one
  const topUp = useCallback((idx) => {
    setCards((cs) => {
      if (cs.length - 1 - idx >= AHEAD) return cs;
      const out = [...cs];
      while (out.length - 1 - idx < AHEAD) out.push(nextCard(getState(), out, session.current));
      return out;
    });
  }, []);

  // when packs arrive or sound is switched, refresh the cards not yet seen so they can include
  // kinds that weren't possible before; a stand-in card (the wanted kind wasn't ready) is replaced
  // even when it's on screen
  const refresh = useCallback(() => setCards((cs) => {
    const keep = cs.slice(0, cs[active]?.standIn ? active : active + 1);
    while (keep.length < cs.length) keep.push(nextCard(getState(), keep, session.current));
    return keep;
  }), [active]);
  useEffect(() => onPacks(refresh), [refresh]);
  const muted = state.settings.muted;
  const prevMuted = useRef(muted);
  useEffect(() => {
    if (muted !== prevMuted.current) { prevMuted.current = muted; refresh(); }
  }, [muted, refresh]);

  const onScroll = () => {
    const el = box.current;
    // the real card height (on a phone it's fractional, e.g. 853.33 px, while clientHeight rounds)
    const h = el.firstElementChild?.getBoundingClientRect().height || el.clientHeight;
    const idx = Math.round(el.scrollTop / h);
    if (idx !== active) setActive(idx);
  };

  useEffect(() => {
    stopAll();
    topUp(active);
    const card = cards[active];
    if (card && !seen.current.has(card.id)) {
      seen.current.add(card.id);
      dispatch((s) => {
        let n = seeCard(s, card);
        if ((card.again || card.check) && card.data?.qkey) n = { ...n, stats: bumpMissed(n.stats, card.data.qkey) };
        return n;
      });
    }
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const f = () => {
      const s = session.current;
      // the screen went off or the app went to the background: stop instruments and drones, but let
      // music you're listening to carry on (it asks to, see ListenCard)
      if (document.visibilityState === "hidden") { s.hiddenAt = Date.now(); stopAll({ background: true }); }
      else if (s.hiddenAt && Date.now() - s.hiddenAt > IDLE_RESET) { s.start = Date.now(); s.breaks = 0; }
    };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  // activity log: which card is on screen (again when a stand-in is swapped for the real card)
  const activeCard = cards[active];
  useEffect(() => { if (activeCard) showCard(activeCard); }, [activeCard?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => box.current?.scrollBy({ top: box.current.clientHeight, behavior: "smooth" });

  return (
    <main className="feed" ref={box} onScroll={onScroll} aria-label="Feed">
      {cards.map((c, i) => (
        <section key={c.id} className="slot" aria-hidden={i !== active}>
          {Math.abs(i - active) <= 1 ? <CardShell card={c} state={state} active={i === active && !paused} onNext={next} /> : null}
        </section>
      ))}
    </main>
  );
}
