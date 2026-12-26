import React, { useEffect, useRef, useState } from "react";
import { dispatch } from "../../store.js";
import { act } from "../../activity/tracker.js";
import { makeRng } from "../../lib/rng.js";
import { updateSaved } from "../../lib/state.js";
import { GAMES, anotherGame } from "./make.js";
import { boardOf, keepBoard, finishBoard } from "./progress.js";
import Crowns from "./Crowns.jsx";
import Line from "./Line.jsx";
import Sudoku, { SudokuPad, numeral } from "./Sudoku.jsx";
import Suns from "./Suns.jsx";
import Mines from "./Mines.jsx";
import Pictures from "./Pictures.jsx";
import Cages from "./Cages.jsx";
import Bridges from "./Bridges.jsx";
import Bowls from "./Bowls.jsx";
import "./game.css";

const RULE = {
  crowns: () => <>One crown in every row, column and colour. No two may touch, not even at a corner.</>,
  line: (b) => <>Draw one line through every square, passing 1 to {b.stops.length} in order.</>,
  sudoku: () => <>Every row, column and box holds each number from 1 to 6 once.</>,
  mines: () => <>Each number counts the mines around it.</>,
  pictures: () => <>The numbers are runs of stitches, in order, in each row and column.</>,
  cages: (b) => <>1 to {b.n} once in every row and column. The numbers in a cage make its result.</>,
  bridges: () => <>Every leaf gets as many bridges as its number, at most two side by side. None may cross, and all leaves hang together.</>,
  bowls: (b) => <>Slide the bowls. Two alike become one, the next note of raag {b.name}.</>,
  suns: () => <>Three suns and three moons in each row and column, never three alike together. <span className="gm-key">= same,</span> <span className="gm-key">× different.</span></>,
};
const FIRST = {
  crowns: "Tap once to rule a square out, twice for a crown.",
  line: "Start at 1 and draw with your finger.",
  sudoku: "Tap a tile, then a number.",
  suns: "Tap a square for a sun, again for a moon.",
  pictures: "Tap to stitch, or draw along a row. Rest your finger a moment to draw up and down.",
  cages: "Tap a square, then a number. Pencil in small ones while you work it out.",
  bridges: "Draw from a leaf to the next one, or tap between them. Again for a second bridge.",
  bowls: "Swipe on the board, any way. It ends at the high Sa, and nothing can go wrong.",
  mines: "Tap to open. Hold to mark a mine, or let the switch below make taps mark.",
};
const END = {
  crowns: (b) => `All ${b.n} crowns are in place.`,
  line: () => "Your line, folded open into a kolam.",
  sudoku: () => "All thirty-six are in place.",
  suns: () => "Day and night, evenly shared.",
  pictures: (b) => b.name,
  cages: (b) => `The page is settled: every row and column adds up to ${(b.n * (b.n + 1)) / 2}.`,
  bridges: () => "The pond is in flower, and you can walk to every leaf.",
  bowls: (b) => `From Sa to the high Sa, the way up in raag ${b.name}. Strike the bowls.`,
  mines: (b) => `All ${b.mines.length} mines are on the chart.`,
};

// what Undo goes back to; for this session only, so it isn't stored
const past = new Map();

/** ✏️ A small logic puzzle. What is on the board lives in the state, so it is still there when you come back. */
export default function GameCard({ card, state, onNext }) {
  const [item, setItem] = useState(card.data.item);
  const { type, board } = item;
  const g = GAMES[type];
  const kept = boardOf(state, item.id);
  const cells = kept?.cells || g.start(board);
  const hints = kept?.hints || 0;
  const done = g.done(board, cells);
  const [say, setSay] = useState(null); // { text, look }
  const [sel, setSel] = useState(null);
  const [won, setWon] = useState(null); // the square of the last move, when the board was finished just now
  const [settled, setSettled] = useState(true);
  const root = useRef(null);
  const nagari = !!state.game.nagari;

  const undo = past.get(item.id) || [];
  const play = (next, { at = null, more = false, hint = 0 } = {}) => {
    if (next === cells) return;
    // one drag is one move
    if (!more) past.set(item.id, [...(past.get(item.id) || []), cells].slice(-80));
    const end = g.done(board, next);
    if (end) { act("game", hints + hint ? "helped" : "clean"); setWon(at ?? next.length - 1); setSel(null); }
    dispatch((s) => (end ? finishBoard : keepBoard)(s, item, next, hints + hint));
    if (!hint) setSay(null);
    // a tap passes the sun on its way to the moon: a broken rule is named only once the finger rests
    if (type === "suns" || type === "pictures") setSettled(false);
  };
  useEffect(() => {
    if (settled) return undefined;
    const t = setTimeout(() => setSettled(true), 650);
    return () => clearTimeout(t);
  }, [cells, settled]);

  const showMe = () => {
    const h = g.hint(board, cells);
    if (!h) return;
    act("hint");
    setSettled(true);
    if (type === "sudoku" && h.at != null) setSel(h.at);
    setSay({ text: h.why.replaceAll("#", numeral(h.value, nagari)), look: h.look, news: h.cells.flatMap((x, i) => (x !== cells[i] ? [i] : [])) });
    play(h.cells, { at: h.at ?? h.look?.[0], hint: 1 });
  };
  const goBack = () => {
    if (!undo.length) return;
    past.set(item.id, undo.slice(0, -1));
    dispatch((s) => keepBoard(s, item, undo.at(-1), hints));
    setSay(null);
  };
  const more = () => {
    const next = anotherGame(makeRng((Date.now() ^ (Math.random() * 2 ** 31)) >>> 0), type, state.game);
    act("more");
    card.data = { ...card.data, item: next };
    dispatch((s) => updateSaved(s, card.id, { item: next }));
    setSay(null);
    setSel(null);
    setWon(null);
    setItem(next);
  };
  // the line's board keeps every touch for drawing; a swipe that wasn't drawing goes on to the feed
  const swipe = (way) => {
    const feed = root.current?.closest(".feed");
    if (way > 0) onNext?.();
    else feed?.scrollBy({ top: -feed.clientHeight, behavior: "smooth" });
  };

  const clash = !done && settled ? g.clash(board, cells) : null;
  const untouched = cells.every((x, i) => x === g.start(board)[i]) && cells.length === g.start(board).length;
  const text = done ? (type === "sudoku" ? "Tap the tiles to turn them back." : "") : say?.text || clash?.why.replaceAll("#", numeral(clash.value, nagari)) || (untouched ? FIRST[type] : "");
  const Board = { crowns: Crowns, line: Line, sudoku: Sudoku, suns: Suns, mines: Mines, pictures: Pictures, cages: Cages, bridges: Bridges, bowls: Bowls }[type];
  return (
    <div className={`gm gm-${type} ${done ? "won" : ""} ${won != null ? "fresh" : ""}`} ref={root}>
      <h2 className="gm-rule"><span className={done ? "gone" : ""} aria-hidden={done}>{RULE[type](board)}</span>{done && <span>{END[type](board)}</span>}</h2>
      <Board key={item.id} item={item} board={board} cells={cells} done={done} fresh={won != null} last={won} look={done ? null : say?.look} news={say?.news} bad={clash?.bad}
        nagari={nagari} sel={sel} setSel={setSel} onPlay={play} onSay={(t) => setSay({ text: t })} onSwipe={swipe} />
      <p className={`gm-say ${clash && !say ? "clash" : ""}`} role="status">{text}</p>
      {type === "sudoku" && (
        <SudokuPad hidden={done} board={board} cells={cells} sel={sel} nagari={nagari} onPlay={play} onSay={(t) => setSay({ text: t })} />
      )}
      <div className="gm-keys">
        {done ? <button onClick={more}>One more</button> : (
          <>
            <button onClick={goBack} disabled={!undo.length}>Undo</button>
            {type === "sudoku" && (
              <button className="sd-script" onClick={() => dispatch((s) => ({ ...s, game: { ...s.game, nagari: !nagari } }))} aria-label={nagari ? "Show 1 2 3" : "Show Devanagari numerals"} lang={nagari ? "en" : "hi"}>{nagari ? "123" : "१२३"}</button>
            )}
            <button onClick={showMe}>Show me a step</button>
          </>
        )}
      </div>
    </div>
  );
}
