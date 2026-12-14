import React, { useMemo, useState, useRef } from "react";
import { dispatch } from "../../store.js";
import { puzzleDone } from "../../lib/state.js";
import { act } from "../../activity/tracker.js";
import { puzzleFromRow, startPuzzle, tryMove, targets, hint, goalOf, boardRows, isPromotion } from "./chess.js";

const pieceUrl = (p) => new URL(`pieces/${p}.svg`, document.baseURI).href;

/** 🧩 A chess puzzle: tap a piece, then where it goes. */
export default function PuzzleCard({ card }) {
  const p = useMemo(() => puzzleFromRow(card.data.row), [card.data.row]);
  const s = useRef(null);
  if (!s.current) s.current = startPuzzle(p);
  const [, force] = useState(0);
  const [sel, setSel] = useState(null);
  const [msg, setMsg] = useState(null);
  const [shown, setShown] = useState(null);
  const [shake, setShake] = useState(null);
  const reported = useRef(false);
  const sess = s.current;
  const flip = sess.player === "b";
  const rows = boardRows(sess);
  const view = flip ? [...rows].reverse().map((r) => [...r].reverse()) : rows;
  const legal = sel ? targets(sess, sel) : [];

  const finish = (outcome) => {
    if (reported.current) return;
    reported.current = true;
    act("puzzle", outcome);
    dispatch((st) => puzzleDone(st, outcome));
  };

  const tap = (square, piece) => {
    if (sess.done) return;
    if (sel && legal.includes(square)) {
      const expected = p.moves[sess.step];
      const promo = isPromotion(sess, sel, square) ? (expected?.slice(0, 4) === sel + square ? expected[4] || "q" : "q") : undefined;
      const res = tryMove(sess, sel, square, promo);
      setSel(null);
      setShown(null);
      if (res.result === "wrong") {
        setMsg({ kind: "no", text: "Not that one. Try again." });
        setShake(square);
        setTimeout(() => setShake(null), 400);
      } else if (res.result === "good") {
        setMsg({ kind: "yes", text: "Good! Keep going." });
      } else if (res.result === "solved") {
        setMsg({ kind: "yes", text: sess.failed ? "Solved ✓" : "Solved first try! ✓" });
        finish(sess.failed ? "slip" : "clean");
      }
      force((x) => x + 1);
      return;
    }
    const mine = piece && piece[0] === sess.player;
    setSel(mine ? square : null);
  };

  const showMe = () => {
    const h = hint(sess);
    if (!h) return;
    setShown(h);
    setSel(h.from);
    sess.failed = true;
    if (!reported.current) setMsg({ kind: "", text: "Move the highlighted piece." });
  };

  const giveUp = () => {
    // play out the rest of the solution so you can see it
    while (!sess.done) {
      const h = hint(sess);
      const promo = p.moves[sess.step][4];
      if (tryMove(sess, h.from, h.to, promo || "q").result === "illegal") break;
    }
    sess.failed = true;
    setSel(null);
    setShown(null);
    setMsg({ kind: "", text: "Here's the solution. The next one will be a bit easier." });
    finish("gave-up");
    force((x) => x + 1);
  };

  const toMove = sess.player === "w" ? "White" : "Black";
  return (
    <div className="puzzle">
      <h2 className="prompt">{goalOf(p)}</h2>
      <p className="sub">{toMove} to move · rated {p.rating}</p>
      <div className={`board ${flip ? "flipped" : ""}`} data-nolike="" role="grid" aria-label="Chess board">
        {view.map((row, r) => row.map((cell, f) => {
          const dark = (r + f) % 2 === 1;
          const cls = [
            "sq", dark ? "dark" : "light",
            sel === cell.square ? "sel" : "",
            legal.includes(cell.square) ? (cell.piece ? "cap" : "dot") : "",
            sess.last && (sess.last.from === cell.square || sess.last.to === cell.square) ? "last" : "",
            shown && shown.to === cell.square ? "hint" : "",
            shake === cell.square ? "shake" : "",
          ].join(" ");
          return (
            <button key={cell.square} className={cls} onClick={() => tap(cell.square, cell.piece)} aria-label={`${cell.square}${cell.piece ? " " + cell.piece : ""}`}>
              {cell.piece && <img src={pieceUrl(cell.piece)} alt="" draggable="false" />}
              {f === 0 && <span className="rank">{cell.square[1]}</span>}
              {r === 7 && <span className="file">{cell.square[0]}</span>}
            </button>
          );
        }))}
      </div>
      <p className={`status ${msg?.kind || ""}`} role="status">{msg?.text || "Tap a piece, then where it goes."}</p>
      {!sess.done && (
        <div className="row-btns">
          <button className="btn ghost" onClick={showMe}>💡 Show me</button>
          <button className="btn ghost" onClick={giveUp}>Solution</button>
        </div>
      )}
      {sess.done && <p className="swipe-hint">↑ Swipe up</p>}
    </div>
  );
}
