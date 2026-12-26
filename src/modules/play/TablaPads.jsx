import React, { useEffect, useRef, useState } from "react";
import { saMidi, midiToHz } from "../../lib/music.js";
import { getCtx, isMuted } from "../../audio/engine.js";
import { playStroke } from "../../audio/tabla.js";
import { strikeTabla, getTablaBus, gainGroup, startLoop } from "../../audio/instruments.js";
import { TAALS, isVibhagStart } from "../../data/taals.js";
import { GRID_STROKES, thekaCols } from "../make/patterns.js";
import { ZONES } from "./strokes.js";
import { stepPeriod } from "../../lib/sequencer.js";
import { SaSelect, Stage } from "./controls.jsx";

/** The drums from above (viewBox 364 × 440). r: the woven edge, the rim, the open skin, the black spot. */
const DAYAN = { x: 257, y: 107, r: [105, 92, 70, 36] };
const BAYAN = { x: 131, y: 307, r: [130, 116, 100, 44], spot: [18, -26] };
const PADS = [
  { stroke: "dha", label: "Dha", hint: "Na + Ge" },
  { stroke: "dhin", label: "Dhin", hint: "Tin + Ge" },
  { stroke: "ta", label: "Ta", hint: "sharp" },
];

/** One part of a skin that sounds when touched. Two fingers on two parts sound together. */
function Zone({ stroke, name, on, soft, onHit, children }) {
  return (
    <g className={`pad zone z-${stroke} ${on ? "lit" : ""} ${soft ? "soft" : ""}`} role="button" tabIndex={0} aria-label={name}
      onPointerDown={(e) => { e.preventDefault(); onHit(stroke); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onHit(stroke); } }}>
      {children}
    </g>
  );
}

function Drums({ lit, soft, onHit }) {
  const zone = (stroke, name) => ({ stroke, name, onHit, on: lit.includes(stroke), soft: soft.includes(stroke) });
  const d = DAYAN, b = BAYAN;
  return (
    <svg className="drums" viewBox="0 0 364 440" aria-label="Tabla from above">
      <defs>
        <radialGradient id="tb-skin" cx="42%" cy="36%" r="75%"><stop offset="0" stopColor="#f6ead0" /><stop offset="0.7" stopColor="#e6d2a9" /><stop offset="1" stopColor="#cfb583" /></radialGradient>
        <radialGradient id="tb-spot" cx="38%" cy="32%" r="80%"><stop offset="0" stopColor="#4a4650" /><stop offset="0.45" stopColor="#26232b" /><stop offset="1" stopColor="#121016" /></radialGradient>
        <linearGradient id="tb-wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a8683a" /><stop offset="1" stopColor="#4d2813" /></linearGradient>
        <linearGradient id="tb-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e3dfe6" /><stop offset="0.5" stopColor="#8d8995" /><stop offset="1" stopColor="#4c4955" /></linearGradient>
      </defs>
      {/* bayan: the big metal one, left hand */}
      <circle cx={b.x} cy={b.y} r={b.r[0]} fill="url(#tb-metal)" />
      <circle className="weave" cx={b.x} cy={b.y} r={(b.r[0] + b.r[1]) / 2 - 1} strokeWidth={b.r[0] - b.r[1] - 3} />
      <Zone {...zone("ge", "Ge, the skin of the left drum")}>
        <circle className="skin" cx={b.x} cy={b.y} r={b.r[1]} fill="url(#tb-skin)" />
        <circle className="chat" cx={b.x} cy={b.y} r={b.r[2]} />
        <text x={b.x - 46} y={b.y + 52}>Ge</text>
      </Zone>
      <Zone {...zone("ka", "Ka, the black spot of the left drum")}>
        <circle className="skin" cx={b.x + b.spot[0]} cy={b.y + b.spot[1]} r={b.r[3]} fill="url(#tb-spot)" />
        <text className="on-black" x={b.x + b.spot[0]} y={b.y + b.spot[1]}>Ka</text>
      </Zone>
      {/* dayan: the small wooden one, right hand, tuned to Sa */}
      <circle cx={d.x} cy={d.y} r={d.r[0]} fill="url(#tb-wood)" />
      <Zone {...zone("na", "Na, the rim of the right drum")}>
        <circle className="weave" cx={d.x} cy={d.y} r={(d.r[0] + d.r[1]) / 2 - 1} strokeWidth={d.r[0] - d.r[1] - 3} />
        <circle className="skin rim" cx={d.x} cy={d.y} r={d.r[1]} fill="#d8bd8a" />
        <text x={d.x} y={d.y - 81}>Na</text>
      </Zone>
      <Zone {...zone("tin", "Tin, the open skin of the right drum")}>
        <circle className="skin" cx={d.x} cy={d.y} r={d.r[2]} fill="url(#tb-skin)" />
        <text x={d.x} y={d.y + 53}>Tin</text>
      </Zone>
      <Zone {...zone("tun", "Tun, the middle of the right drum")}>
        <circle className="skin" cx={d.x} cy={d.y} r={d.r[3]} fill="url(#tb-spot)" />
        <text className="on-black" x={d.x} y={d.y}>Tun</text>
      </Zone>
    </svg>
  );
}

/** 🪘 A pair of tabla tuned to your Sa, played where each stroke really is, with a soft theka that shows its strokes. */
export default function TablaPads({ state, active }) {
  const sa = state.settings.sa;
  const muted = state.settings.muted;
  const saHz = midiToHz(saMidi(sa));
  const [lit, setLit] = useState([]); // zones and pads touched just now
  const [step, setStep] = useState(-1); // the matra of the theka that is sounding
  const [along, setAlong] = useState(null); // taal id playing softly, or null
  const loop = useRef(null);
  const group = useRef(null);

  const stopAlong = () => { loop.current?.stop(); loop.current = null; group.current?.stop(); group.current = null; setAlong(null); setStep(-1); };
  useEffect(() => { if (!active || muted) stopAlong(); }, [active, muted]);
  useEffect(() => stopAlong, []);

  const playAlong = (id) => {
    stopAlong();
    if (isMuted() || !id) return;
    const cols = thekaCols(id);
    group.current = gainGroup(getTablaBus(), 0.35);
    const l = startLoop({
      steps: cols.length, getPeriod: () => stepPeriod(84),
      onStep: (step, time) => playStroke(getCtx(), group.current.node, GRID_STROKES[cols[step]].id, time, saHz, step === 0 ? 0.9 : 0.6),
      onUi: setStep,
    });
    l.onStop = () => { group.current?.stop(); group.current = null; setAlong(null); setStep(-1); };
    loop.current = l;
    setAlong(id);
  };

  const hit = (stroke) => {
    strikeTabla(stroke, saHz, 1); // silent while muted
    const on = [...new Set([stroke, ...ZONES[stroke]])];
    setLit((l) => [...new Set([...l, ...on])]);
    setTimeout(() => setLit((l) => l.filter((x) => !on.includes(x))), 150);
  };
  const theka = along && TAALS[along];
  const now = theka && step >= 0 ? theka.bols[step].strokes[0] : null;

  return (
    <Stage title="Tabla" muted={muted} hint="Tap each drum where the stroke is played. Two fingers, Na and Ge, make a Dha."
      controls={<>
        <SaSelect sa={sa} />
        <label>Play along
          <select value={along || ""} onChange={(e) => playAlong(e.target.value)} disabled={muted}>
            <option value="">Off</option>
            {["keherwa", "dadra", "teentaal"].map((id) => <option key={id} value={id}>{TAALS[id].name} (soft)</option>)}
          </select>
        </label>
      </>}>
      {theka && (
        <p className="along" style={{ gridTemplateColumns: `repeat(${Math.min(8, theka.matras)}, auto)` }} aria-label={`Theka of ${theka.name}`}>
          {theka.bols.map((b, i) => <span key={i} className={`${i === step ? "now" : ""} ${isVibhagStart(theka, i) ? "start" : ""}`}>{b.label}</span>)}
        </p>
      )}
      <Drums lit={lit} soft={now ? ZONES[now] || [] : []} onHit={hit} />
      <div className="pads">
        {PADS.map((p) => (
          <button key={p.stroke} className={`pad ${lit.includes(p.stroke) ? "lit" : ""}`}
            onPointerDown={(e) => { e.preventDefault(); hit(p.stroke); }} aria-label={p.label}>
            <b>{p.label}</b><small>{p.hint}</small>
          </button>
        ))}
      </div>
    </Stage>
  );
}
