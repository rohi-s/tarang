import React from "react";
import Sprint from "./Sprint.jsx";
import Trick from "./Trick.jsx";
import Quick from "./Quick.jsx";
import "./maths.css";

/** 🧮 Mental maths at a tailor's table: the tape measures time and numbers, the pieces of cloth show why a shortcut works. */
export default function MathsCard(props) {
  const { type } = props.card.data;
  return type === "maths-sprint" ? <Sprint {...props} /> : type === "maths-trick" ? <Trick {...props} /> : <Quick {...props} />;
}
