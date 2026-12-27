import React, { useMemo, useState } from "react";
import { cagePut, marksOf, labelOf } from "./cages.js";
import { stonePath } from "./shapes.js";
import Switch from "./Switch.jsx";
import "./cages.css";

const figures = (x, nagari) => (nagari ? String(x).replace(/\d/g, (d) => "०१२३४५६७८९"[d]) : String(x));

/** A pigment for each cage, never the same as its neighbour's. */
function pigments({ n, cages }) {
  const of = Array(n * n);
  cages.forEach((c, k) => c.cells.forEach((i) => { of[i] = k; }));
  const got = Array(cages.length).fill(-1);
  cages.forEach((c, k) => {
    const near = new Set(c.cells.flatMap((i) => [i % n ? i - 1 : i, i % n < n - 1 ? i + 1 : i, i - n, i + n]).map((j) => (j >= 0 && j < n * n ? got[of[j]] : -1)));
    const free = [0, 1, 2, 3, 4].filter((x) => !near.has(x));
    got[k] = free[(k * 7) % free.length] ?? 0;
  });
  return got;
}

/** A page of a merchant's ledger: ink outlines on handmade paper, the red cloth of its cover around it. */
export default function Cages({ board, cells, done, look, bad, last, nagari, sel, setSel, onPlay, onSay }) {
  const { n, cages } = board;
  const [small, setSmall] = useState(false);
  const shapes = useMemo(() => cages.map((c) => {
    const has = (r, k) => r >= 0 && k >= 0 && r < n && k < n && c.cells.includes(r * n + k);
    return { line: stonePath(n, has, { inset: 5, round: 12 }), fill: stonePath(n, has, { inset: 0, round: 1 }) };
  }), [board]); // eslint-disable-line react-hooks/exhaustive-deps
  const paint = useMemo(() => pigments(board), [board]);
  const at = (i) => [(i % n) * 100, Math.floor(i / n) * 100];
  const mine = sel == null || done ? null : cages.find((c) => c.cells.includes(sel));
  const same = sel != null && !done && cells[sel] > 0 ? cells[sel] : 0;
  const far = (c) => (last == null ? 0 : Math.min(...c.cells.map((i) => Math.hypot((i % n) - (last % n), Math.floor(i / n) - Math.floor(last / n)))));

  const put = (d) => {
    if (sel == null) { onSay("Tap a square first, then a number."); return; }
    if (small && cells[sel] > 0) { onSay("Small numbers go into an empty square. Tap its number again to take it out."); return; }
    onPlay(cagePut(board, cells, sel, d, small), { at: sel });
  };
  // the first boards say what a sign means when you tap into its cage
  const choose = (i) => {
    setSel(sel === i ? null : i);
    const c = cages.find((x) => x.cells.includes(i));
    if (sel !== i && n === 4 && !bad && c.op) onSay(`${labelOf(c)}: ${{ "+": "its numbers add up to", "×": "its numbers multiplied make", "−": "the larger number less the smaller is", "÷": "the larger number divided by the smaller is" }[c.op]} ${c.target}.`);
  };
  const key = (e) => {
    const d = Number(e.key);
    if (d >= 1 && d <= n && !done) put(d);
    const to = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (to && sel != null && sel + to >= 0 && sel + to < n * n) { e.preventDefault(); setSel(sel + to); }
  };
  return (
    <>
      <div className="gm-board cg-board" data-nolike="" onKeyDown={key}>
        <svg viewBox={`-16 -16 ${n * 100 + 32} ${n * 100 + 32}`} aria-hidden="true">
          <rect x="-16" y="-16" width={n * 100 + 32} height={n * 100 + 32} rx="10" className="cg-paper" />
          {done && cages.map((c, k) => <path key={k} d={shapes[k].fill} className={`cg-paint p${paint[k]}`} style={{ "--late": `${Math.round(far(c) * 110)}ms` }} />)}
          {mine && <path d={shapes[cages.indexOf(mine)].fill} className="cg-mine" />}
          {!done && look?.map((i) => <rect key={i} x={at(i)[0]} y={at(i)[1]} width="100" height="100" className="cg-look" />)}
          {same > 0 && cells.map((x, i) => (x === same && i !== sel ? <rect key={i} x={at(i)[0] + 14} y={at(i)[1] + 14} width="72" height="72" rx="36" className="cg-same" /> : null))}
          {sel != null && !done && <rect x={at(sel)[0] + 5} y={at(sel)[1] + 5} width="90" height="90" rx="10" className="cg-sel" />}
          {bad?.map((i) => <rect key={i} x={at(i)[0] + 5} y={at(i)[1] + 5} width="90" height="90" rx="10" className="cg-bad" />)}
          <path className="cg-rule" d={Array.from({ length: n - 1 }, (_, k) => `M${(k + 1) * 100} 0V${n * 100}M0 ${(k + 1) * 100}H${n * 100}`).join("")} />
          {shapes.map((s, k) => <path key={k} d={s.line} className="cg-line" />)}
          {cages.map((c, k) => <text key={k} x={at(c.cells[0])[0] + 13} y={at(c.cells[0])[1] + 33} className="cg-label">{figures(labelOf(c), nagari)}</text>)}
          {cells.map((x, i) => {
            const [a, b] = at(i);
            if (x > 0) return <text key={i} x={a + 57} y={b + 87} className={`cg-num ${bad?.includes(i) ? "bad" : ""}`}>{figures(x, nagari)}</text>;
            return marksOf(x).map((d) => <text key={`${i}-${d}`} x={a + 24 + ((d - 1) % 3) * 26} y={b + 61 + Math.floor((d - 1) / 3) * 28} className="cg-small">{figures(d, nagari)}</text>);
          })}
        </svg>
        <div className="gm-cells cg-cells" role="grid" aria-label="Ledger page" style={{ "--n": n }}>
          {cells.map((x, i) => (
            <button key={i} onClick={() => !done && choose(i)} aria-pressed={sel === i}
              aria-label={`Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, cage ${labelOf(cages.find((c) => c.cells.includes(i)))}, ${x > 0 ? x : x < 0 ? `perhaps ${marksOf(x).join(", ")}` : "empty"}`} />
          ))}
        </div>
      </div>
      <div className={`cg-pad ${done ? "gone" : ""} ${small ? "small" : ""}`} role="group" aria-label="Numbers">
        {Array.from({ length: n }, (_, k) => k + 1).map((d) => <button key={d} className={cells.filter((x) => x === d).length >= n ? "full" : ""} onClick={() => put(d)} aria-label={String(d)}>{figures(d, nagari)}</button>)}
      </div>
      <Switch value={small} onChange={setSmall} options={[
        { value: false, label: "Numbers in ink", icon: <svg viewBox="0 0 100 100" aria-hidden="true" className="cg-pen"><path d="M24 76L31 50L66 15Q75 12 82 18Q88 25 85 34L50 69Z" /><path d="M24 76L38 62" className="slit" /></svg> },
        { value: true, label: "Small numbers in pencil", icon: <svg viewBox="0 0 100 100" aria-hidden="true" className="cg-pen"><text x="22" y="46">1</text><text x="50" y="46">2</text><text x="78" y="46">3</text><text x="22" y="84">4</text><text x="50" y="84">5</text></svg> },
      ]} />
    </>
  );
}
