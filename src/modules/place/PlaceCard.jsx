import React, { useState } from "react";
import { act } from "../../activity/tracker.js";
import { project, unproject, distanceKm } from "./geo.js";
import { verdict } from "./make.js";
import PlaceMap from "./PlaceMap.jsx";
import "./place.css";

/**
 * A photograph and a map, like a page of an atlas: tap where you think it is, and the map shows where it really is, how
 * far off you were and what it is. For the fun of it: nothing is asked again.
 */
export default function PlaceCard({ card }) {
  const p = card.data.item;
  const [near, setNear] = useState(null); // the part of the world that was tapped first
  const [guess, setGuess] = useState(null); // map point
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const india = p.map === "india";

  const km = guess && distanceKm(unproject(guess), p.at);
  const said = guess && verdict(km, p.map);
  const answer = (point) => { setGuess(point); setShown(true); act("answer", verdict(distanceKm(unproject(point), p.at), p.map).good); };

  return (
    <div className={`place ${shown ? "shown" : ""} on-${p.map}`}>
      <div className="pl-photo">
        {failed ? <p>The photograph didn't load. It needs a connection the first time.</p>
          : <img src={p.src} alt={shown ? p.name : "The place to find"} style={p.focus ? { objectPosition: p.focus } : undefined} draggable="false" onError={() => setFailed(true)} />}
      </div>
      {!shown && (
        <div className="pl-ask">
          <div>
            <h2>{india ? "Where in India is this?" : "Where in the world is this?"}</h2>
            <p aria-live="polite">{india ? "Tap the map." : near ? "Now tap the exact spot." : "Tap the map to come closer."}</p>
          </div>
          {near ? <button className="pl-btn" onClick={() => setNear(null)}>Whole map</button>
            : <button className="pl-btn" onClick={() => { act("reveal"); setShown(true); }}>Show me</button>}
        </div>
      )}
      <PlaceMap map={p.map} guess={guess} place={shown ? project(p.at) : null} onGuess={answer} near={near} setNear={setNear} />
      {shown && (
        <div className="pl-told" aria-live="polite">
          <h2>{p.name}</h2>
          <p className="pl-where">{p.where}{said && <b className={said.good ? "good" : ""}>{said.text}</b>}</p>
          <p className="pl-text">{p.text}</p>
        </div>
      )}
    </div>
  );
}
