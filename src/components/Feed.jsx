import React, { useEffect, useRef, useState, useCallback } from "react";
import { dispatch, getState } from "../store.js";
import { seeCard, readCard, readMs, teaches } from "../lib/state.js";
import { bumpMissed } from "../lib/mastery.js";
import { stopAll } from "../audio/engine.js";
import { nextCard, onlyOf } from "../feed/next.js";
import { onPacks } from "../packs.js";
import CardShell from "./CardShell.jsx";
import { showCard } from "../activity/tracker.js";
import { steady } from "../lib/touch.js";

const AHEAD = 2; // cards made ahead of the one on screen (few, so new packs mix in quickly)
const IDLE_RESET = 10 * 60000; // a new session after 10 minutes away

export default function Feed({ state, paused, onKind, goTo }) {
  const session = useRef({ start: Date.now(), breaks: 0, hiddenAt: 0 });
  const [cards, setCards] = useState(() => {
    const out = [];
    for (let i = 0; i <= AHEAD; i++) out.push(nextCard(getState(), out, session.current));
    return out;
  });
  const [active, setActive] = useState(0);
  const box = useRef(null);
  const seen = useRef(new Set());
  const read = useRef(new Set());
  useEffect(() => steady(box.current), []);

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
    // (a card you just asked for from the edge stays)
    if (cs[keep.length]?.slot) keep.push(cs[keep.length]);
    while (keep.length < cs.length) keep.push(nextCard(getState(), keep, session.current));
    return keep;
  }), [active]);
  useEffect(() => onPacks(refresh), [refresh]);
  const muted = state.settings.muted;
  const prevMuted = useRef(muted);
  useEffect(() => {
    if (muted !== prevMuted.current) { prevMuted.current = muted; refresh(); }
  }, [muted, refresh]);

  // another choice at the top: "only this" (or back to everything) starts with the card on screen, a mood with the next
  const only = JSON.stringify(onlyOf(state.settings));
  const chosen = useRef({ only, mood: state.settings.mood });
  useEffect(() => {
    const before = chosen.current;
    chosen.current = { only, mood: state.settings.mood };
    if (before.only !== only) {
      setCards((cs) => {
        const out = cs.slice(0, active);
        for (let i = 0; i <= AHEAD; i++) out.push(nextCard(getState(), out, session.current));
        return out;
      });
    } else if (before.mood !== state.settings.mood) refresh();
  }, [only, state.settings.mood]); // eslint-disable-line react-hooks/exhaustive-deps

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
  }, [active, cards[active]?.slot || cards[active]?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // read, and not only on screen: it stayed there long enough with the app in front, or you tapped something
  // on it. Until then nothing is asked about it (user's ask: a card swiped past fast was not read)
  const markRead = useCallback((card) => {
    if (!teaches(card) || read.current.has(card.id)) return;
    read.current.add(card.id);
    dispatch((s) => readCard(s, card));
  }, []);
  const onScreen = cards[active];
  useEffect(() => {
    if (paused || !teaches(onScreen) || read.current.has(onScreen.id)) return undefined;
    let t = 0;
    const run = () => {
      clearTimeout(t);
      if (document.visibilityState === "visible") t = setTimeout(() => markRead(onScreen), readMs(onScreen));
    };
    run();
    document.addEventListener("visibilitychange", run);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", run); };
  }, [onScreen?.id, paused, markRead]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // a card from the shelf at the edge: it comes in as the next one, and the feed goes down to it. The old place of the
  // same card, further up, stays; so this one gets a key of its own.
  goTo.current = (card) => {
    if (cards[active]?.id === card.id) return;
    if (cards[active + 1]?.id !== card.id) setCards((cs) => [...cs.slice(0, active + 1), { ...card, slot: `${card.id}@${Date.now()}` }, ...cs.slice(active + 1)]);
    requestAnimationFrame(() => requestAnimationFrame(next));
  };

  return (
    <main className="feed" ref={box} onScroll={onScroll} aria-label="Feed">
      {cards.map((c, i) => (
        <section key={c.slot || c.id} className="slot" aria-hidden={i !== active} onClickCapture={() => { if (i === active) markRead(c); }}>
          {Math.abs(i - active) <= 1 ? <CardShell card={c} state={state} active={i === active && !paused} onNext={next} onKind={onKind} /> : null}
        </section>
      ))}
    </main>
  );
}
