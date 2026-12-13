import React from "react";
import { T } from "../strings.js";

/** 📜 Where everything comes from. Each card's ⓘ shows its own sources too. */
export default function Credits() {
  return (
    <div className="page-body credits">
      <a className="back" href="#/">{T.back}</a>
      <h1>Credits and licences</h1>
      <p>Tarang's code is MIT-licensed. Everything it shows is public domain or openly licensed, and every card's ⓘ names its own sources.</p>

      <h2>🎧 Music and paintings</h2>
      <p>Recordings and paintings come from <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a>: public domain, CC0 or Creative Commons Attribution (CC BY / CC BY-SA), as each file's page states. Many recordings are by <a href="https://musopen.org/" target="_blank" rel="noreferrer">Musopen</a> and the Modena Chamber Orchestra; raag recordings by NCERT (CC BY 3.0) and historical recordings of Ustad Abdul Karim Khan (public domain).</p>

      <h2>✨ Spark and "about the music"</h2>
      <p>Text from <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA 4.0): "On this day" births, "Did you know…", the picture of the day, and the first lines of articles about each piece. Photos only from Wikimedia Commons with a free licence.</p>

      <h2>🧩 Chess</h2>
      <p>Puzzles from the <a href="https://database.lichess.org/" target="_blank" rel="noreferrer">Lichess puzzle database</a> (CC0). Move rules by chess.js (BSD-2-Clause, Jeff Hlywa). Pieces by Cburnett from Wikimedia Commons (BSD licence).</p>

      <h2>🎻 Music learning</h2>
      <p>Questions are made by Tarang from music-theory tables. Swara spelling, keys, scales, the raag list and the tanpura and string synths are adapted from Violin Sheet (MIT, same author). The ten thaats and their Western equivalents follow Wikipedia's <a href="https://en.wikipedia.org/wiki/Thaat" target="_blank" rel="noreferrer">"Thaat"</a> article.</p>

      <h2>Fonts</h2>
      <p>The treble clef and accidentals use a small subset of Noto Music (SIL Open Font License 1.1).</p>
    </div>
  );
}
