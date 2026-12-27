import React from "react";
import { inr } from "./num.js";

/** A tailor's chalk mark: a tick or a cross. */
export function Mark({ right }) {
  return <svg className={`mx-mark ${right ? "right" : "wrong"}`} viewBox="0 0 40 40" aria-hidden="true"><path d={right ? "M6 21L16 31L35 8" : "M9 9L31 31M31 9L9 31"} /></svg>;
}

/**
 * The number that is typed and, under it, what it was worth. how: "right", "shown" (the answer, asked for), "wrong"
 * (it stays, crossed out, until the next digit) or null while it is being typed.
 */
export default function Verdict({ typed, answer, how, slips = 0 }) {
  const number = how === "shown" ? inr(answer) : typed ? inr(Number(typed)) : "\u200b";
  const says = { right: "Right", shown: "This is the answer", wrong: "Not this one. Try again" }[how] || "\u200b";
  return (
    <div className={`mx-verdict ${how || ""}`} aria-live="polite">
      {/* another key for every wrong number, so that each one shakes */}
      <p className="mx-typed" key={how === "wrong" ? `w${slips}` : "n"}><span>{number}</span></p>
      <p className="mx-says">{how === "right" && <Mark right />}{how === "wrong" && <Mark />}{says}</p>
    </div>
  );
}
