import React from "react";
import { act } from "../../activity/tracker.js";
import { poemSize } from "./make.js";
import "./poem.css";

const LANG = { hi: "Hindi", ur: "Urdu", en: "English" };

/** Lines → stanzas (a blank line in the pack separates them). */
function stanzas(lines) {
  const out = [[]];
  for (const l of lines) {
    if (l === "") { if (out.at(-1).length) out.push([]); }
    else out.at(-1).push(l);
  }
  return out.filter((s) => s.length);
}

/** 📜 A short public-domain poem, exactly as its Wikisource page has it, with a link back. */
export default function PoemCard({ card }) {
  const p = card.data.item;
  const size = poemSize(p);
  const dev = p.lang === "hi" || p.lang === "ur"; // Hindi and Urdu poems here are in Devanagari
  const titleIsLine = p.title === p.lines[0]; // ghazals and pads are known by their first line
  return (
    <div className={`poem ${size} ${dev ? "dev" : ""}`} lang={p.lang === "ur" ? "ur-Deva" : p.lang}>
      <p className="kicker" lang="en">📜 Poem · {LANG[p.lang] || p.lang}</p>
      {!titleIsLine && <h2 className="poem-title">{p.title}</h2>}
      <p className="poem-poet" lang="en">
        {p.poet}{p.poetNative ? <span lang={p.lang === "ur" ? "ur-Deva" : p.lang}> · {p.poetNative}</span> : null}
        {p.poetYears ? <span className="poem-years"> ({p.poetYears})</span> : null}
      </p>
      <div className="poem-text">
        {stanzas(p.lines).map((s, i) => (
          <p key={i}>{s.map((l, j) => <React.Fragment key={j}>{j ? <br /> : null}{l}</React.Fragment>)}</p>
        ))}
      </div>
      <a className="btn ghost poem-link" lang="en" href={p.url} target="_blank" rel="noreferrer" onClick={() => act("link")}>Read on Wikisource ↗</a>
    </div>
  );
}
