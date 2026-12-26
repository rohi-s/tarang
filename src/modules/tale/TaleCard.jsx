import { useLayoutEffect, useRef, useState } from "react";
import { act } from "../../activity/tracker.js";
import { onward } from "./make.js";
import "../../assets/fonts/verse.css";
import "./tale.css";

/** 🌙 A story in under a minute: the sun goes down as it is told, and the ending comes last. */
export default function TaleCard({ card }) {
  const tale = card.data.item, book = card.data.book, last = tale.pages.length - 1;
  const [at, setAt] = useState(0);
  const text = useRef(null);
  // All pages lie on one another, so the letters can be as large as the longest one allows, and keep that size.
  useLayoutEffect(() => {
    const read = () => {
      const e = text.current;
      if (!e?.clientHeight) return;
      for (let size = 29; size >= 16; size -= 0.5) {
        e.style.fontSize = `${size}px`;
        if (e.firstChild.offsetHeight <= e.clientHeight - 14) break; // clear of the sun
      }
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(text.current);
    let gone = false;
    document.fonts?.load('20px "Goudy Bookletter 1911"').then(() => gone || read(), () => {});
    return () => { gone = true; ro.disconnect(); };
  }, [tale]);
  const go = (to) => { act("page"); setAt(to); };
  const hour = at === last ? "night" : at === 0 ? "day" : "dusk";
  return (
    <div className={`tale from-${tale.from} ${hour}`} lang="en">
      <i className="tale-light" aria-hidden="true" />
      <h2>{tale.title}</h2>
      <div className="tale-text" ref={text}>
        <div aria-live="polite">
          {tale.pages.map((page, n) => (
            <div key={n} className={n === at ? "on" : ""} aria-hidden={n !== at}>
              {page.map((p, i) => <p key={i}>{p}</p>)}
              {n === last && tale.moral && <p className="tale-moral">{tale.moral}</p>}
              {n === last && book && <p className="tale-by">{book.line}</p>}
            </div>
          ))}
        </div>
      </div>
      <div className="tale-foot">
        <button onClick={() => go(at === last ? 0 : at + 1)}>{at === last ? "From the start" : onward(at, tale.pages.length)}</button>
      </div>
    </div>
  );
}
