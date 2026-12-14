import React from "react";
import Keyboard from "./Keyboard.jsx";
import Kalimba from "./Kalimba.jsx";
import TablaPads from "./TablaPads.jsx";
import Glide from "./Glide.jsx";

const INSTRUMENTS = { "sargam-keyboard": Keyboard, kalimba: Kalimba, tabla: TablaPads, glide: Glide };

/** 🥁 Play: one of the instruments, picked by the feed. */
export default function PlayCard(props) {
  const I = INSTRUMENTS[props.card.data.instrument] || Keyboard;
  return <I {...props} />;
}
