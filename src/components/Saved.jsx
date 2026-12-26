import React, { useState } from "react";
import { moduleById } from "../modules/index.js";
import CardShell from "./CardShell.jsx";
import { T } from "../strings.js";

function titleOf(card) {
  const d = card.data || {};
  switch (card.kind) {
    case "learn": return d.prompt;
    case "puzzle": return `Chess puzzle ${d.row?.[0]} · rated ${d.row?.[3]}`;
    case "spark": return d.item?.name || d.item?.text || d.item?.title;
    case "listen": return d.track?.title;
    case "poem": return d.item?.lang === "en" ? d.item.title : d.item?.lines?.[0];
    case "song": return d.type === "song-shelf" ? d.title : d.item?.title;
    case "game": case "illusion": return d.label;
    case "play": return d.label;
    default: return d.item?.title || d.item?.name || moduleById(card.kind)?.label;
  }
}

/** 🔖 Saved cards, newest first; tap one to open it full screen. */
export default function Saved({ state, openId }) {
  const [filter, setFilter] = useState("all");
  const open = openId && state.saves.find((s) => s.card.id === openId);
  if (open) {
    return (
      <div className="saved-open">
        <a className="back" href="#/saved">{T.back}</a>
        <CardShell card={open.card} state={state} active standalone />
      </div>
    );
  }
  const kinds = [...new Set(state.saves.map((s) => s.card.kind))];
  const list = state.saves.filter((s) => filter === "all" || s.card.kind === filter);
  return (
    <div className="page-body">
      <a className="back" href="#/">{T.back}</a>
      <h1>Saved</h1>
      {kinds.length > 1 && (
        <div className="chips">
          <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>All</button>
          {kinds.map((k) => <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{moduleById(k)?.emoji} {moduleById(k)?.label}</button>)}
        </div>
      )}
      {!list.length && <p className="muted">Nothing saved yet. Tap 📑 on any card to keep it here.</p>}
      <ul className="saved-list">
        {list.map(({ card, at }) => (
          <li key={card.id}>
            <a href={`#/saved/${card.id}`}>
              <span className="em">{moduleById(card.kind)?.emoji}</span>
              <span className="t">{titleOf(card)}</span>
              <span className="when">{new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
