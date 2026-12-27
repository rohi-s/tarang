import React, { useRef, useState } from "react";
import { dispatch } from "../../store.js";
import { act } from "../../activity/tracker.js";
import { makeRng } from "../../lib/rng.js";
import { isPinned, togglePin, updateSaved } from "../../lib/state.js";
import { LEVELS, geo, pencil, sudokuClash, sudokuDone, sudokuHint, sudokuPut, sudokuStart, tidy, wrongAt } from "./sudoku.js";
import { SUDOKU_LEVELS, newSudoku } from "./make.js";
import { boardOf, keepBoard, finishBoard, points, sudokuLevel } from "./progress.js";
import Sudoku, { numeral } from "./Sudoku.jsx";
import { useCalm } from "../../components/calm.js";
import "./game.css";
import "./sudoku.css";

// what Undo goes back to, { cells, notes }; for this session only, so it isn't stored
const past = new Map();
const none = {};

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const PEN = "M5 19l1-4L16.5 4.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18z M14.5 6.5l3 3";
const BACK = "M9 6L4.5 10.5 9 15 M5 10.5h9a5 5 0 0 1 0 10h-3";
const TICK = "M5 12.5l4.5 4.5L19 7";
const STEP = "M9.5 18h5 M10 21h4 M8.6 15.2A6 6 0 1 1 15.4 15.2c-.6.5-.9 1.1-.9 1.8h-5c0-.7-.3-1.3-.9-1.8z";

/**
 * Sudoku, small and full. Tap a tile, then a number; with the pencil, small numbers to remember. "Check" marks what is wrong at once,
 * and a wrong number costs points. Whatever is on the board, pencil marks too, is there again when you come back.
 */
export default function SudokuCard({ card, state }) {
  const [item, setItem] = useState(card.data.item);
  const { board } = item, n = board.n;
  const kept = boardOf(state, item.id) || none;
  const cells = kept.cells || sudokuStart(board), notes = kept.notes || Array(n * n).fill(0);
  const { hints = 0, wrong = none } = kept;
  const mine = state.game.sudoku, nagari = !!state.game.nagari, check = mine.check;
  const [sel, setSel] = useState(null);
  const [soft, setSoft] = useState(false); // the pencil is in hand
  const [say, setSay] = useState(null); // { text, look }
  const [won, setWon] = useState(null); // the last tile, when the board was finished just now
  const root = useRef(null);
  const done = sudokuDone(board, cells);
  const calm = useCalm(done);
  const untouched = !kept.cells || (!done && !undoable(item.id) && cells.every((x, i) => x === board.given[i]) && notes.every((m) => !m));
  const level = sudokuLevel(item);
  const undo = past.get(item.id) || [];

  /** Every change goes through here. more: what changed besides the cells. */
  const set = (next, more = {}, { at = null, forget = false } = {}) => {
    if (!forget) past.set(item.id, [...undo, { cells, notes }].slice(-120));
    const now = { hints, wrong, notes, ...more };
    if (check) now.wrong = count(now.wrong, board, next);
    const end = sudokuDone(board, next);
    if (end) { act("game", now.hints ? "helped" : "clean"); setWon(at ?? next.length - 1); setSel(null); setSoft(false); }
    dispatch((s) => (end ? finishBoard : keepBoard)(s, item, next, now.hints, Date.now(), now));
    return end;
  };

  const put = (d) => {
    if (sel == null) return setSay({ text: "Tap a tile first, then a number." });
    if (board.given[sel]) return setSay({ text: "This number belongs to the board. Pick another tile." });
    if (soft) {
      if (cells[sel]) return setSay({ text: "This tile has a number already. Tap that number again to take it away." });
      setSay(null);
      return set(cells, { notes: pencil(notes, sel, d) });
    }
    const next = sudokuPut(board, cells, sel, d), end = set(next, next[sel] ? { notes: tidy(n, notes, sel, d) } : {}, { at: sel });
    const full = !end && !check && next.every(Boolean);
    return setSay(full ? { text: "Every tile is filled, but something is wrong. “Check” shows where." } : null);
  };
  const goBack = () => {
    if (!undo.length) return;
    const last = undo.at(-1);
    past.set(item.id, undo.slice(0, -1));
    set(last.cells, { notes: last.notes }, { forget: true });
    setSay(null);
  };
  const showMe = () => {
    const h = sudokuHint(board, cells, kept.out);
    if (!h) return;
    act("hint");
    const text = h.why.replaceAll("#", numeral(h.value, nagari));
    if (h.off) {
      // nothing to write yet: what is ruled out leaves the pencil marks, and the next step goes on from there
      const out = [...(kept.out || Array(n * n).fill(0))], left = [...notes];
      for (const [i, m] of h.off) { out[i] |= m; left[i] &= ~m; }
      set(cells, { out, notes: left, hints: hints + 1 });
      setSay({ text, look: h.look, off: h.off.map(([i]) => i) });
      return;
    }
    setSel(h.at);
    set(h.cells, { hints: hints + 1, ...(h.cells[h.at] ? { notes: tidy(n, notes, h.at, h.value) } : {}) }, { at: h.at });
    setSay({ text, look: h.look });
  };
  const toggleCheck = () => {
    const bad = wrongAt(board, cells), on = !check;
    act("check");
    dispatch((s) => {
      const t = { ...s, game: { ...s.game, sudoku: { ...s.game.sudoku, check: on } } };
      return on && bad.length ? keepBoard(t, item, cells, hints, Date.now(), { wrong: count(wrong, board, cells) }) : t;
    });
    setSay({ text: !on ? "Wrong numbers are no longer marked." : bad.length ? `${bad.length === 1 ? "One number is" : `${bad.length} numbers are`} wrong. From now on that shows at once.` : untouched ? "A wrong number will show at once, and cost points." : "All right so far. A wrong number will show at once." });
  };
  const start = (lv) => {
    const next = newSudoku(makeRng((Date.now() ^ (Math.random() * 2 ** 31)) >>> 0), lv, state.game);
    act("more");
    card.data = { ...card.data, item: next };
    dispatch((s) => { const t = updateSaved(s, card.id, { item: next }); return { ...t, game: { ...t.game, sudoku: { ...t.game.sudoku, level: lv } } }; });
    setSay(null); setSel(null); setWon(null); setSoft(false); setItem(next);
  };

  const marked = done ? null : check ? wrongAt(board, cells) : null;
  const clash = done || marked?.length ? null : sudokuClash(board, cells);
  const score = points(item, { hints, wrong });
  const best = mine.best?.[level] || 0;
  const text = done ? "Tap the tiles to turn them over." : say?.text || clash?.why.replaceAll("#", numeral(clash.value, nagari)) || "";
  const lost = Object.keys(wrong).length;
  return (
    <div className={`gm gm-sudoku sd${n} ${done ? "won" : ""} ${won != null ? "fresh" : ""} ${soft ? "soft" : ""}`} ref={root}>
      <header className="sd-top">
        {untouched && !done ? <Levels now={level} onPick={start} label="How hard" /> : (
          <>
            <h2>{level === "mini" ? "Mini" : LEVELS[level - 1]}</h2>
            <p>{score} {score === 1 ? "point" : "points"}{!done && lost > 0 ? `, ${lost} wrong` : ""}{done && best > score ? `, your best is ${best}` : ""}</p>
          </>
        )}
      </header>
      <Sudoku key={item.id} item={item} board={board} cells={cells} notes={notes} done={done} fresh={won != null} last={won} look={done ? null : say?.look} off={say?.off}
        bad={marked?.length ? marked : clash?.bad} nagari={nagari} sel={sel} setSel={(i) => { setSel(i); if (i != null && !say?.off) setSay(null); }} onDigit={put} onErase={() => sel != null && cells[sel] && !board.given[sel] && put(cells[sel])} onPencil={() => setSoft(!soft)} />
      <p className={`gm-say ${clash && !say ? "clash" : ""}`} role="status">{text || (untouched ? `Every row, column and box holds 1 to ${n} once.` : "")}</p>
      {done ? (
        <div className="sd-after">
          {isPinned(state, card) && <button className="sd-unpin" onClick={calm(() => { act("unpin"); dispatch((s) => togglePin(s, card)); })}>Unpin</button>}
          <p>One more:</p>
          <Levels now={level} onPick={calm(start)} label="One more" />
        </div>
      ) : (
        <>
          <div className="sd-pad" role="group" aria-label={soft ? "Pencil numbers" : "Numbers"} style={{ "--n": n }}>
            {geo(n).digits.map((d) => (
              <button key={d} className={`${cells.filter((x) => x === d).length >= n ? "full" : ""} ${soft && sel != null && (notes[sel] >> d) & 1 ? "on" : ""}`} onClick={() => put(d)} aria-label={String(d)}>{numeral(d, nagari)}</button>
            ))}
          </div>
          <div className="sd-keys">
            <button onClick={goBack} disabled={!undo.length}><Icon d={BACK} />Undo</button>
            <button onClick={() => { act("pencil"); setSoft(!soft); setSay(null); }} aria-pressed={soft}><Icon d={PEN} />Pencil</button>
            <button onClick={toggleCheck} aria-pressed={check}><Icon d={TICK} />Check</button>
            <button onClick={showMe}><Icon d={STEP} />Step</button>
            <button onClick={() => dispatch((s) => ({ ...s, game: { ...s.game, nagari: !nagari } }))} aria-label={nagari ? "Show 1 2 3" : "Show Devanagari numerals"} lang={nagari ? "en" : "hi"}><b>{nagari ? "123" : "१२३"}</b>{nagari ? "Digits" : "अंक"}</button>
          </div>
        </>
      )}
    </div>
  );
}

const undoable = (id) => !!past.get(id)?.length;

/** Wrong numbers are counted once for each tile and number: { "12:5": 1 }. */
function count(before, board, cells) {
  const bad = wrongAt(board, cells).map((i) => `${i}:${cells[i]}`).filter((k) => !before[k]);
  return bad.length ? { ...before, ...Object.fromEntries(bad.map((k) => [k, 1])) } : before;
}

function Levels({ now, onPick, label }) {
  return (
    <div className="sd-levels" role="group" aria-label={label}>
      {SUDOKU_LEVELS.map((l) => <button key={l} aria-pressed={now === l} onClick={() => onPick(l)}>{l === "mini" ? "Mini" : LEVELS[l - 1]}</button>)}
    </div>
  );
}
