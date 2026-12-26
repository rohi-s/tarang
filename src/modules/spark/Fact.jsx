import React, { useState } from "react";
import { act } from "../../activity/tracker.js";
import { sizeFor, groundFor } from "./make.js";
import { summaryOf } from "./fetch.js";

const wiki = (title) => `https://en.m.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

/**
 * A fact as a poster: a flat colour and the words as large as they fit. Tapped, it tells what it's about, with the
 * article's first lines and picture. "Did you know" items ask Wikipedia for those then; the others bring them along.
 */
export default function Fact({ it }) {
  const riddle = it.type === "unusual"; // a teaser without its subject's name
  const [story, setStory] = useState(null); // null · "loading" · "offline" · { title, extract, img, url }
  const words = riddle ? it.teaser : it.text.replace(/^(…|\.\.\.)\s*/, "Did you know ");
  const url = it.url || wiki(it.title);

  const open = async () => {
    act("reveal");
    if (riddle) { setStory({ title: it.title, extract: it.extract, url, img: it.img && { src: it.img.src, page: it.img.page } }); return; }
    setStory("loading");
    try { setStory({ url, ...(await summaryOf(it.title)) }); } catch { setStory("offline"); }
  };
  const told = story && typeof story === "object";
  return (
    <div className={`fact ${told ? "told" : ""}`} style={{ "--ground": groundFor(it) }}>
      <p className={`fact-words ${told ? "" : sizeFor(words)}`}>{words}</p>
      {told ? (
        <div className="fact-story">
          {story.img && <a href={story.img.page} target="_blank" rel="noreferrer" className="fact-pic"><img src={story.img.src} alt={story.title} /><small>Picture from Wikimedia Commons</small></a>}
          <h2>{story.title}</h2>
          <p>{story.extract}</p>
          <a className="fact-btn" href={story.url} target="_blank" rel="noreferrer" onClick={() => act("link")}>Read it all on Wikipedia</a>
        </div>
      ) : story === "offline" ? <p className="fact-note">There is no connection just now. <a href={url} target="_blank" rel="noreferrer">Open it on Wikipedia</a></p>
        : <button className="fact-btn" onClick={open} disabled={story === "loading"}>{story === "loading" ? "Looking it up" : riddle ? "What is it?" : "Tell me more"}</button>}
    </div>
  );
}
