import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { act } from "../../activity/tracker.js";
import { curl, dropCap, halves, layVerse, pauseOf, proseSize, stanzas } from "./make.js";
import "../../assets/fonts/verse.css";
import "./poem.css";

// Two ways to set a poem. Hindi: large light letters on black, the poet's name under them, and nothing else until
// you ask what it means. English: a page of an old book, in the colour of its binding.
const TIRO = "Tiro Devanagari Hindi", GOUDY = "Goudy Bookletter 1911";

// Bindings: one flat dark colour for each poet, always the same one.
const CLOTH = {
  dickinson: "#24382f", shakespeare: "#4a1f22", blake: "#1f3550", tagore: "#4d2f17", rossetti: "#3b2544", frost: "#23343d", keats: "#2b3d22", wordsworth: "#2c4038",
  shelley: "#45301b", henley: "#30303a", housman: "#51281f", yeats: "#173d3c", teasdale: "#222c55", naidu: "#5a1f3a", crane: "#3a2a22", millay: "#5b2417",
  kabiren: "#4b3410", davies: "#4a2c33", tennyson: "#22384e", hopkins: "#1d3f55", whitman: "#33411c", stevenson: "#443a14", thomas: "#2f3f2a",
};

const TRANSLATORS = { "Rabindranath Tagore": "रवीन्द्रनाथ ठाकुर" };

const pen = () => (pen.ctx ||= document.createElement("canvas").getContext("2d"));
/** A line's width at 1 px in this font (measured at 100, since browsers round small sizes). */
function widthIn(font, line) {
  const c = pen();
  c.font = `100px "${font}"`;
  return c.measureText(line).width / 100;
}

/** The width and height of an element's content box, kept up to date; null until its font is there to be measured.
 * The font comes with the app; after 2.5 s the fallback is measured instead of waiting longer. */
function useBox(ref, font, sample) {
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    let gone = false, ready = false;
    const read = () => {
      const e = ref.current;
      if (gone || !ready || !e || !e.clientWidth) return;
      setBox((b) => (b && b.width === e.clientWidth && b.height === e.clientHeight ? b : { width: e.clientWidth, height: e.clientHeight }));
    };
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    Promise.race([document.fonts?.load(`100px "${font}"`, sample) ?? 0, new Promise((r) => setTimeout(r, 2500))])
      .catch(() => {}).then(() => { ready = true; read(); });
    return () => { gone = true; ro.disconnect(); };
  }, [ref, font, sample]);
  return box;
}

/** When something else makes the verse move or shrink, it glides there from where it was. */
function useGlide(ref, when) {
  const before = useRef(null);
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e) return;
    const now = e.getBoundingClientRect(), was = before.current;
    before.current = now;
    if (!was || !was.width || !e.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const k = was.width / now.width, x = was.left - now.left, y = was.top - now.top;
    if (Math.abs(k - 1) < 0.005 && Math.abs(y) < 1) return;
    e.animate([{ transform: `translate(${x}px, ${y}px) scale(${k})`, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], { duration: 340, easing: "cubic-bezier(.2,.7,.2,1)" });
  }, [ref, when]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** 📜 A short public-domain poem, exactly as its page has it. */
export default function PoemCard({ card }) {
  const p = card.data.item;
  return p.lang === "en" ? <English key={p.id} p={p} /> : <Hindi key={p.id} p={p} />;
}

/** An element's height, 0 while it isn't there. */
function useHeight(ref, when) {
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) { setH(0); return undefined; }
    const read = () => ref.current && setH(ref.current.offsetHeight);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref, when]);
  return h;
}

function Hindi({ p }) {
  const card = useRef(null), text = useRef(null), below = useRef(null);
  const [open, setOpen] = useState(false);
  const size = useBox(card, TIRO, p.lines[0]);
  const used = useHeight(below, open);
  const lay = useMemo(() => size && layVerse(stanzas(p.lines), {
    measure: (l) => widthIn(TIRO, l), width: size.width - 2, height: size.height - used, lead: 1.56, gap: 0.6, min: 15, max: 52, halve: (l, i) => halves(l, { pause: pauseOf(i, p.lines.length, p.sortha) }),
  }), [size, used, p]);
  useGlide(text, lay);
  const more = p.arth || p.tr || p.words?.length;
  return (
    <div className="verse-hi" lang={p.lang === "ur" ? "ur-Deva" : "hi"}>
      <div className="verse-page" ref={card}>
        {lay && (
          <div className={`verse-text${lay.wrap ? " wrap" : ""}`} ref={text} style={{ fontSize: lay.size }}>
            {lay.stanzas.map((s, i) => <p key={i}>{s.map((l, j) => <span key={j}>{l} </span>)}</p>)}
          </div>
        )}
        <div className={`verse-below${lay ? "" : " hid"}`} ref={below}>
          <p className="verse-poet">{p.poetNative || p.poet}</p>
          {more && open && <Meaning p={p} />}
        </div>
      </div>
      {more && <button className={`verse-ask${open ? " hid" : ""}`} disabled={open} onClick={() => { setOpen(true); act("meaning"); }}>अर्थ</button>}
    </div>
  );
}

/** What it says, and in whose words. */
function Meaning({ p }) {
  return (
    <div className="verse-arth">
      {p.tr ? <div className="verse-tr" lang="en">{p.tr.lines.filter(Boolean).map((l, i) => <p key={i}>{curl(l)}</p>)}</div> : p.arth && <p>{p.arth}</p>}
      {p.words?.length > 0 && <dl>{p.words.map(([w, a]) => <div key={w}><dt>{w}</dt> <dd>{a}</dd></div>)}</dl>}
      <p className="verse-by">{p.tr ? `अंग्रेज़ी अनुवाद ${TRANSLATORS[p.tr.by] || p.tr.by} का, ${p.tr.year}${p.words?.length ? "; शब्दार्थ Claude (AI) के" : ""}` : p.wordsBy ? `अर्थ Claude (AI) के शब्दों में, शब्दार्थ ${p.wordsBy} के` : "Claude (AI) के शब्दों में, किताब से नहीं"}</p>
    </div>
  );
}

const CAP = 2.9; // an English verse's first letter, in em: two lines tall (none where lines run over, it would stand in their way)

function English({ p }) {
  const card = useRef(null), above = useRef(null), below = useRef(null);
  const size = useBox(card, GOUDY, p.lines[0]);
  const used = useHeight(above) + useHeight(below);
  // long lines (Gitanjali, Songs of Kabir) are set as paragraphs, one for each line
  const prose = useMemo(() => { const lines = p.lines.filter(Boolean); return lines.join("").length / lines.length > 70; }, [p]);
  const verse = useMemo(() => { const lines = p.lines.map(curl); return prose ? lines.filter(Boolean).map((l) => [l]) : stanzas(lines); }, [p, prose]);
  const cap = !prose && verse[0].length > 1 ? dropCap(verse[0][0]) : null;
  const lay = useMemo(() => {
    if (!size) return null;
    const { width } = size, height = size.height - used;
    if (prose) {
      const length = verse.reduce((n, s) => n + widthIn(GOUDY, s[0]), 0);
      return { size: proseSize({ length, paragraphs: verse.length, width, height, lead: 1.42, gap: 0.7, min: 14.5, max: 32 }), wrap: true, stanzas: verse };
    }
    const capWidth = cap ? widthIn(GOUDY, cap.cap) * CAP + 0.16 : 0;
    return layVerse(verse, {
      measure: (l, i) => (cap && i < 2 ? widthIn(GOUDY, i ? l : cap.rest) + capWidth : widthIn(GOUDY, l)),
      width: width - 2, height, lead: 1.36, gap: 0.75, min: 16.5, max: 32,
    });
  }, [size, used, verse, prose]); // eslint-disable-line react-hooks/exhaustive-deps
  const plain = (t) => t.toLowerCase().replace(/[^a-z ]/g, "").slice(0, 22);
  const titled = !plain(p.lines[0]).startsWith(plain(p.title)); // a poem known by its first line needs no title
  return (
    <div className="verse-en" lang="en" style={{ "--cloth": CLOTH[p.id.split("-")[0]] || "#2a3138" }}>
      <div className="verse-page" ref={card}>
        <div ref={above}>{titled && <h2>{curl(p.title)}</h2>}</div>
        {lay && (
          <div className={`verse-text${prose ? " prose" : ""}${lay.wrap ? " wrap" : ""}`} style={{ fontSize: lay.size }}>
            {lay.stanzas.map((s, i) => (
              <p key={i}>
                {s.map((l, j) => (cap && !lay.wrap && !i && !j
                  ? <span key={j}><b aria-hidden="true">{cap.cap}</b><i className="gone">{cap.cap}</i>{cap.rest} </span>
                  : <span key={j}>{l} </span>))}
              </p>
            ))}
          </div>
        )}
        <p className={`verse-poet${lay ? "" : " hid"}`} ref={below}>{p.poet}{p.by && <small>{p.by}</small>}</p>
      </div>
    </div>
  );
}
