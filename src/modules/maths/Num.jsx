import React from "react";

// How a text writes its numbers (num.js): 14_2/7, 3/8, 7^34, √2,209, ∛17,576.
const PIECE = /(\d[\d,]*)_(\d+)\/(\d+)|(?<![\d,])(\d{1,2}|\?)\/(\d{1,3}|\?)(?![\d,])|(\d+)\^(\d+)|([√∛])([\d,]+)/g;

function cut(text, make) {
  const out = [];
  let at = 0;
  for (const m of String(text).matchAll(PIECE)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(make(m, out.length));
    at = m.index + m[0].length;
  }
  return out.length ? [...out, text.slice(at)] : text;
}

/** A sum is not torn apart at the end of a line; only a long chain may go on below, from its last "=". */
export const glue = (text) => String(text)
  .replaceAll("km/h", "km/\u2060h")
  .replace(/(?<=[\d%²³?)]) ([+−×÷=]) (?=[\d?₹√∛(])/g, "\u00a0$1\u00a0")
  .replace(/\S*\u00a0\S*/g, (run) => (run.length <= 27 ? run : run.replace(/\u00a0=(?!.*\u00a0=)/, " =")));

const Frac = ({ up, down }) => <span className="mx-frac" role="img" aria-label={`${up}/${down}`}><i>{up}</i>/<i>{down}</i></span>;

/** A text with proper fractions, powers and roots. */
export default function T({ children }) {
  return cut(glue(children), ([, whole, a, b, up, down, base, power, sign, under], i) => {
    if (whole) return <span key={i} className="mx-mixed">{whole}<Frac up={a} down={b} /></span>;
    if (up) return <Frac key={i} up={up} down={down} />;
    if (base) return <span key={i}>{base}<sup className="mx-sup">{power}</sup></span>;
    return (
      <span key={i} className="mx-root" role="img" aria-label={`${sign === "∛" ? "cube" : "square"} root of ${under}`}>
        {sign === "∛" && <i>3</i>}<svg viewBox="0 0 12 20" preserveAspectRatio="none" aria-hidden><path d="M0.5 11.5L3 10l3.4 8.6L11.6 0.8" /></svg><span>{under}</span>
      </span>
    );
  });
}

/** The same inside an SVG: small figures are moved up by hand, and an empty piece brings the line back down. */
export function Ts({ children }) {
  const frac = (up, down) => <><tspan dy="-0.34em" fontSize="72%">{up}</tspan><tspan dy="0.245em">/</tspan><tspan fontSize="72%">{down}</tspan></>;
  return cut(children, ([, whole, a, b, up, down, base, power, sign, under], i) => {
    if (whole) return <tspan key={i}>{whole}{frac(a, b)}</tspan>;
    if (up) return <tspan key={i}>{frac(up, down)}</tspan>;
    if (base) return <tspan key={i}>{base}<tspan dy="-0.6em" fontSize="62%">{power}</tspan><tspan dy="0.372em">{"\u200b"}</tspan></tspan>;
    return <tspan key={i}>{sign}{under}</tspan>;
  });
}
