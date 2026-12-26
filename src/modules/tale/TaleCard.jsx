import { useLayoutEffect, useRef, useState } from "react";
import { act } from "../../activity/tracker.js";
import { proseSize } from "../poem/make.js";
import { longestPage, onward } from "./make.js";
import "../../assets/fonts/verse.css";
import "./tale.css";

const LETTER = 0.43; // a letter of Goudy Bookletter, in em, on average

/** 🌙 A story in under a minute: the sun goes down as it is told, and the ending comes last. */
export default function TaleCard({ card }) {
  const tale = card.data.item, book = card.data.book, last = tale.pages.length - 1;
  const [at, setAt] = useState(0);
  const text = useRef(null);
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    const read = () => {
      const e = text.current;
      if (!e?.clientWidth) return;
      const { letters, paragraphs } = longestPage(tale);
      setSize(proseSize({ length: letters * LETTER, paragraphs, width: e.clientWidth, height: e.clientHeight - 34, lead: 1.4, gap: 0.45, min: 17, max: 29 }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(text.current);
    return () => ro.disconnect();
  }, [tale]);
  const go = (to) => { act("page"); setAt(to); };
  const hour = at === last ? "night" : at === 0 ? "day" : "dusk";
  return (
    <div className={`tale from-${tale.from} ${hour}`} lang="en">
      <i className="tale-light" aria-hidden="true" />
      <h2>{tale.title}</h2>
      <div className="tale-text" ref={text} style={{ fontSize: size || 20 }} aria-live="polite">
        <div key={at}>
          {tale.pages[at].map((p, i) => <p key={i}>{p}</p>)}
          {at === last && tale.moral && <p className="tale-moral">{tale.moral}</p>}
          {at === last && book && <p className="tale-by">{book.line}</p>}
        </div>
      </div>
      <div className="tale-foot">
        <button onClick={() => go(at === last ? 0 : at + 1)}>{at === last ? "From the start" : onward(at, tale.pages.length)}</button>
      </div>
    </div>
  );
}
