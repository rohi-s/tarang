import React, { useEffect, useRef, useState } from "react";
import { dispatch } from "../../store.js";
import { updateSaved } from "../../lib/state.js";
import { SWARA_NAMES, swaraToWestern, saMidi, midiToHz, pretty } from "../../lib/music.js";
import { getCtx, playPluck, isMuted } from "../../audio/engine.js";
import { playStroke } from "../../audio/tabla.js";
import { getTablaBus, gainGroup, startLoop } from "../../audio/instruments.js";
import { useTanpura } from "../../audio/useTanpura.js";
import { TAALS, isVibhagStart, vibhagOf } from "../../data/taals.js";
import { tapCell, lines, emptyCols, stepPeriod } from "../../lib/sequencer.js";
import { GRID_STROKES, GRID_TAALS, thekaCols, changesFromTheka, PENTA_RAAGS, melodyRows, randomMelody } from "./patterns.js";
import { makeRng } from "../../lib/rng.js";
import { SoundOn } from "../play/controls.jsx";
import { handOf } from "../play/strokes.js";

/** 🎛️ Make: a taal grid or a melody maker. What you make is kept in the card (and in Saved). */
export default function MakeCard(props) {
  return props.card.data.variant === "melody" ? <MelodyMaker {...props} /> : <TaalGrid {...props} />;
}

/** Keeps edits in the card itself (so 🔖 saves them) and in its saved copy if there is one. */
function useCardData(card, key, initial) {
  const [value, setValue] = useState(() => card.data[key] ?? initial());
  const set = (v) => {
    setValue(v);
    card.data[key] = v;
    dispatch((s) => updateSaved(s, card.id, { [key]: v }));
  };
  return [value, set];
}

/** One looping player per card: start/stop, follows the live tempo, highlights the sounding step. */
function useLoop({ steps, bpm, active, muted, onStep }) {
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(-1);
  const loop = useRef(null);
  const live = useRef({});
  live.current = { bpm, onStep };
  const stop = () => {
    loop.current?.stop();
    loop.current = null;
  };
  const start = () => {
    if (isMuted() || loop.current) return;
    const l = startLoop({
      steps,
      getPeriod: () => stepPeriod(live.current.bpm),
      onStep: (step, time) => live.current.onStep(step, time),
      onUi: setNow,
    });
    l.onStop = () => { setPlaying(false); setNow(-1); };
    loop.current = l;
    setPlaying(true);
  };
  useEffect(() => { if (!active || muted) stop(); }, [active, muted]);
  useEffect(() => stop, []);
  useEffect(() => { if (loop.current) { stop(); start(); } }, [steps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { playing, now, toggle: () => (loop.current ? stop() : start()), stop };
}

function Tempo({ bpm, setBpm, min = 50, max = 180 }) {
  return (
    <label className="tempo">
      <span>{bpm} BPM</span>
      <input type="range" min={min} max={max} step={2} value={bpm} onChange={(e) => setBpm(+e.target.value)} aria-label="Tempo" />
    </label>
  );
}

/**
 * A grid with one choice per step. rows: [{ label, sub }] listed low → high; displayed high at the top.
 * marks: optional label above each step (× 2 0 3).
 */
function StepGrid({ rows, cols, onTap, groups, now, marks, rowClass }) {
  const shown = rows.map((r, i) => ({ ...r, i })).reverse();
  return (
    <div className="stepgrid" data-nolike="">
      {lines(cols.length, groups).map((line, li) => (
        <div key={li} className="sg-block" style={{ gridTemplateColumns: `42px repeat(${line.length}, minmax(0, 1fr))`, gridTemplateRows: `14px repeat(${rows.length}, minmax(22px, 1fr))` }}>
          <span className="sg-corner" />
          {line.map((step) => (
            <span key={step} className={`sg-mark ${groups && isGroupStart(groups, step) ? "edge" : ""}`}>{marks?.[step] ?? ""}</span>
          ))}
          {shown.map((r) => (
            <React.Fragment key={r.i}>
              <span className="sg-label"><b>{r.label}</b>{r.sub && <small>{r.sub}</small>}</span>
              {line.map((step) => (
                <button key={step}
                  className={`sg-cell ${cols[step] === r.i ? "on" : ""} ${now === step ? "now" : ""} ${groups && isGroupStart(groups, step) ? "edge" : ""} ${rowClass?.(r.i) || ""}`}
                  aria-label={`${r.label}, step ${step + 1}`} aria-pressed={cols[step] === r.i}
                  onClick={() => onTap(step, r.i)}>{cols[step] === r.i ? r.label : ""}</button>
              ))}
            </React.Fragment>
          ))}
        </div>
      ))}
    </div>
  );
}
function isGroupStart(groups, step) {
  let acc = 0;
  for (const g of groups) { if (step === acc) return true; acc += g; }
  return false;
}

// ---------------------------------------------------------------- taal grid
function TaalGrid({ card, state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const [taalId, setTaalId] = useCardData(card, "taal", () => "keherwa");
  const taal = TAALS[taalId];
  const [cols, setCols] = useCardData(card, "cols", () => thekaCols(taalId));
  const [bpm, setBpm] = useCardData(card, "bpm", () => 90);
  const colsRef = useRef(cols);
  colsRef.current = cols;
  const group = useRef(null);
  const saHz = midiToHz(saMidi(sa));
  const loop = useLoop({
    steps: taal.matras, bpm, active, muted,
    onStep: (step, time) => {
      const row = colsRef.current[step];
      if (row == null) return;
      if (!group.current) group.current = gainGroup(getTablaBus(), 0.9);
      const vel = step === 0 ? 1 : isVibhagStart(taal, step) ? 0.9 : 0.75;
      playStroke(getCtx(), group.current.node, GRID_STROKES[row].id, time, saHz, vel);
    },
  });
  useEffect(() => { if (!loop.playing) { group.current?.stop(); group.current = null; } }, [loop.playing]);

  const changed = changesFromTheka(taalId, cols);
  const marks = taal.bols.map((_, i) => (isVibhagStart(taal, i) ? taal.marks[vibhagOf(taal, i)] : ""));
  const tap = (step, row) => {
    setCols(tapCell(cols, step, row));
    // hear the stroke you picked, even when stopped
    if (!isMuted() && cols[step] !== row) playStroke(getCtx(), getTablaBus(), GRID_STROKES[row].id, getCtx().currentTime + 0.01, saHz, 0.8);
  };
  const pickTaal = (id) => { setTaalId(id); setCols(thekaCols(id)); };

  return (
    <div className="make">
      <h2 className="prompt">{taal.name}: make it yours</h2>
      <p className="sub">{taal.matras} matras ({taal.vibhags.join(" + ")}). × is sam, 0 is khali. Tap a box to change that matra's bol.</p>
      <div className="controls" data-nolike="">
        <label>Taal
          <select value={taalId} onChange={(e) => pickTaal(e.target.value)}>
            {GRID_TAALS.map((id) => <option key={id} value={id}>{TAALS[id].name} ({TAALS[id].matras})</option>)}
          </select>
        </label>
        <Tempo bpm={bpm} setBpm={setBpm} min={50} max={200} />
      </div>
      <StepGrid rows={GRID_STROKES.map((s) => ({ label: s.label }))} cols={cols} onTap={tap} groups={taal.vibhags} now={loop.now} marks={marks} rowClass={(i) => `hand-${handOf(GRID_STROKES[i].id)}`} />
      <p className="hands"><i className="hand-left" /> left hand <i className="hand-right" /> right hand <i className="hand-both" /> both</p>
      <p className="status">{changed === 0 ? "This is the traditional theka." : `${changed} ${changed === 1 ? "matra" : "matras"} changed: your own version.`}</p>
      {muted ? <SoundOn /> : (
        <div className="row-btns" data-nolike="">
          <button className="btn" onClick={loop.toggle}>{loop.playing ? "■ Stop" : "▶ Play"}</button>
          <button className="btn ghost" onClick={() => setCols(thekaCols(taalId))} disabled={changed === 0}>↺ Theka</button>
          <button className="btn ghost" onClick={() => setCols(emptyCols(taal.matras))}>Clear</button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- melody maker
function MelodyMaker({ card, state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const raag = PENTA_RAAGS.find((r) => r.id === card.data.raag) || PENTA_RAAGS[0];
  const rows = melodyRows(raag.semis);
  const [cols, setCols] = useCardData(card, "cols", () => randomMelody(makeRng(Date.now() >>> 0), 8, rows.length));
  const [bpm, setBpm] = useCardData(card, "bpm", () => 80);
  const [withTabla, setWithTabla] = useCardData(card, "withTabla", () => true);
  const colsRef = useRef(cols);
  colsRef.current = cols;
  const tablaRef = useRef(withTabla);
  tablaRef.current = withTabla;
  const tanpura = useTanpura({ sa, active, muted, first: raag.first, volume: 0.13 });
  const base = saMidi(sa);
  const saHz = midiToHz(base);
  const group = useRef(null);
  const keherwa = thekaCols("keherwa");
  const loop = useLoop({
    steps: cols.length, bpm, active, muted,
    onStep: (step, time) => {
      if (!group.current) group.current = gainGroup(getTablaBus(), 0.55);
      if (tablaRef.current) playStroke(getCtx(), group.current.node, GRID_STROKES[keherwa[step % 8]].id, time, saHz, step === 0 ? 0.9 : 0.65);
      const row = colsRef.current[step];
      if (row != null) playPluck(midiToHz(base + rows[row]), { at: time, vel: 0.55 });
    },
  });
  useEffect(() => {
    if (loop.playing) tanpura.start();
    else { tanpura.stop(); group.current?.stop(); group.current = null; }
  }, [loop.playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = (semi) => (semi === 12 ? "S'" : SWARA_NAMES[semi]);
  const tap = (step, row) => {
    setCols(tapCell(cols, step, row));
    if (!isMuted() && cols[step] !== row) playPluck(midiToHz(base + rows[row]), { vel: 0.5 });
  };
  const idea = () => setCols(randomMelody(makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0), cols.length, rows.length));

  return (
    <div className="make">
      <h2 className="prompt">Make a tune in Raag {raag.name}</h2>
      <p className="sub">Five swaras: {raag.semis.map((s) => SWARA_NAMES[s]).join(" ")}. Every box fits the raag, so nothing sounds wrong. {raag.mood}; sung in the {raag.time.toLowerCase()}.</p>
      <div className="controls" data-nolike="">
        <Tempo bpm={bpm} setBpm={setBpm} min={50} max={160} />
        <label className="check"><input type="checkbox" checked={withTabla} onChange={(e) => setWithTabla(e.target.checked)} /> Keherwa on tabla</label>
      </div>
      <StepGrid rows={rows.map((semi) => ({ label: label(semi), sub: pretty(swaraToWestern(semi % 12, sa)) }))} cols={cols} onTap={tap} groups={[4, 4]} now={loop.now}
        rowClass={(i) => (rows[i] % 12 === 0 ? "sa-row" : "")} />
      {muted ? <SoundOn /> : (
        <div className="row-btns" data-nolike="">
          <button className="btn" onClick={loop.toggle}>{loop.playing ? "■ Stop" : "▶ Play"}</button>
          <button className="btn ghost" onClick={idea}>🎲 New idea</button>
          <button className="btn ghost" onClick={() => setCols(emptyCols(cols.length))}>Clear</button>
        </div>
      )}
      <p className="hint">The tanpura plays {raag.first === "m" ? "Ma and Sa (no Pa in this raag)" : "Pa and Sa"} underneath. 🔖 keeps your tune.</p>
    </div>
  );
}
