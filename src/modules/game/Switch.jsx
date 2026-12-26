import React from "react";
import "./switch.css";

/** What a tap does, chosen with the thumb: two or more small pictures side by side, left of Undo. `options`: [{ value, label, icon }] */
export default function Switch({ value, options, onChange }) {
  return (
    <div className="gm-switch" role="group" aria-label="What a tap does">
      {options.map((o) => <button key={String(o.value)} aria-pressed={value === o.value} aria-label={o.label} onClick={() => onChange(o.value)}>{o.icon}</button>)}
    </div>
  );
}
