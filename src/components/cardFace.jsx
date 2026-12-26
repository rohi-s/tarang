import React, { useState } from "react";
import { moduleById } from "../modules/index.js";
import { GAMES } from "../modules/game/make.js";
import { boardOf, sudokuLevel } from "../modules/game/progress.js";
import { LEVELS } from "../modules/game/sudoku.js";

const isSudoku = (item) => !!item?.type?.startsWith("sudoku");
const sizeName = (item) => (sudokuLevel(item) === "mini" ? "mini" : LEVELS[item.level - 1].toLowerCase());
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);

/** What a card is called where it is only a line in a list. */
export function titleOf(card) {
  const d = card.data || {};
  switch (card.kind) {
    case "learn": case "sign": case "ear": case "violin": return d.title || d.prompt;
    case "puzzle": return "Chess puzzle";
    case "spark": return d.item?.name || d.item?.text || d.item?.title;
    case "listen": return d.track?.title;
    case "poem": return d.item?.lang === "en" ? d.item.title : d.item?.lines?.[0];
    case "song": return d.type === "song-shelf" ? d.title : d.item?.title;
    case "game": return isSudoku(d.item) ? `${d.label}, ${sizeName(d.item)}` : d.label;
    case "illusion": case "play": return d.label;
    case "joke": return d.item?.setup || moduleById("joke").label;
    default: return d.title || d.item?.title || d.item?.name || d.label || moduleById(card.kind)?.label;
  }
}

/** A second line: how far a game has got, or whose it is. */
export function noteOf(card, state) {
  const d = card.data || {}, label = moduleById(card.kind)?.label;
  if (card.kind === "game") {
    const kept = boardOf(state, d.item.id), g = GAMES[d.item.type];
    const level = isSudoku(d.item) ? "" : `level ${d.item.level}`; // a sudoku says its level in the title
    const how = !kept ? (level ? "" : "not begun") : kept.done ? "finished" : g?.progress ? `${Math.round(g.progress(d.item.board, kept.cells) * 100)} % done` : "begun";
    return cap([level, how].filter(Boolean).join(", "));
  }
  if (card.kind === "puzzle") return `Rated ${d.row?.[3]}`;
  if (card.kind === "listen") return d.track?.artist || label;
  if (card.kind === "poem") return d.item?.poetNative && d.item.lang !== "en" ? d.item.poetNative : d.item?.poet || label;
  if (card.kind === "look" || card.kind === "space" || card.kind === "place") return d.item?.artist || label;
  return titleOf(card) === label ? "" : label;
}

const pictureOf = ({ kind, data: d }) => {
  const src = { look: d?.item?.src, place: d?.item?.src, space: d?.item?.img, listen: d?.painting?.src, spark: d?.item?.img?.src, clip: d?.item?.poster }[kind];
  return typeof src === "string" ? src : null;
};
/** A small sudoku in the making: the numbers put down so far are the dark squares. */
function Grid({ board, cells }) {
  const n = board.n;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true" shapeRendering="crispEdges">
      {cells.map((x, i) => (x ? <rect key={i} x={i % n} y={Math.floor(i / n)} width="1" height="1" className={board.given[i] ? "given" : "mine"} /> : null))}
    </svg>
  );
}

/** A card as a small round picture: its painting or photograph, the sudoku as far as it is filled, or its sign. The ring is how much is done. */
export function Face({ card, state }) {
  const [broken, setBroken] = useState(false);
  const mod = moduleById(card.kind), src = pictureOf(card), item = card.kind === "game" ? card.data.item : null;
  const kept = item && boardOf(state, item.id), g = item && GAMES[item.type];
  const share = kept && g?.progress ? (kept.done ? 1 : g.progress(item.board, kept.cells)) : null;
  return (
    <span className={`face kind-${card.kind} ${item ? `of-${item.type}` : ""}`}>
      {src && !broken ? <img src={src} alt="" draggable="false" loading="lazy" onError={() => setBroken(true)} />
        : isSudoku(item) ? <Grid board={item.board} cells={kept?.cells || item.board.given} />
          : <span className="face-sign" aria-hidden="true">{g?.sign || mod?.emoji}</span>}
      {share != null && <svg className="face-ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" /><circle cx="32" cy="32" r="30" pathLength="100" strokeDasharray={`${share * 100} 100`} className="part" /></svg>}
    </span>
  );
}
