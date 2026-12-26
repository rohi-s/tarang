import React, { useLayoutEffect, useRef, useState } from "react";
import { WORLD, INDIA } from "./outlines.js";
import { FRAMES, viewOf, viewOfBoth, keepInside, toPoint, toPixel } from "./geo.js";

const SHAPES = { world: WORLD, india: INDIA };
const CLOSER = 5; // the first tap on the world brings it this much closer
const K_MAX = { world: 9, india: 22 }; // the closest an answer is shown, in pixels per degree

/**
 * The map: tap it. On the world the first tap brings that part closer and the second is the answer; on India one is
 * enough. Swiping up and down over it still moves the feed (a tap is a click, not a touch). Points are map points (geo.js).
 * guess, place: once answered. onGuess(point).
 */
export default function PlaceMap({ map, guess, place, onGuess, near, setNear }) {
  const box = useRef(null);
  const [size, setSize] = useState(null);
  useLayoutEffect(() => {
    const el = box.current;
    const measure = () => { const b = el.getBoundingClientRect(); if (b.width) setSize({ w: b.width, h: b.height }); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const frame = FRAMES[map];
  const shape = SHAPES[map];
  let view = null;
  if (size) {
    const { w, h } = size;
    const whole = viewOf(frame, w, h);
    if (place) view = viewOfBoth(guess || place, place, frame, w, h, guess ? K_MAX[map] : whole.k * (map === "world" ? 3.6 : 1.7));
    else if (near) view = keepInside({ cx: near[0], cy: near[1], k: whole.k * CLOSER }, frame, w, h);
    else view = whole;
  }

  const tap = (e) => {
    if (place || !size) return;
    const b = box.current.getBoundingClientRect();
    const p = toPoint(view, size.w, size.h, [e.clientX - b.left, e.clientY - b.top]);
    if (map === "world" && !near) setNear(p); else onGuess(p);
  };

  const px = (p) => toPixel(view, size.w, size.h, p);
  const at = view && place && px(place);
  const from = view && guess && px(guess);
  return (
    <div className="pl-map" ref={box} onClick={tap} data-nolike role="img" aria-label={place ? "The place on the map" : map === "world" ? "Map of the world" : "Map of India"}>
      {view && (
        <svg width={size.w} height={size.h} aria-hidden="true">
          <g className="pl-land" style={{ transform: `translate(${size.w / 2 - view.cx * view.k}px, ${size.h / 2 - view.cy * view.k}px) scale(${view.k / shape.scale})` }}>
            {shape.near && <path className="near" d={shape.near} />}
            <path className="land" d={shape.land} />
            <path className="lines" d={shape.lines} />
          </g>
          {at && (
            <g className="pl-marks">
              {from && <line className="gap" x1={from[0]} y1={from[1]} x2={at[0]} y2={at[1]} />}
              {from && <circle className="guess" cx={from[0]} cy={from[1]} r="6.5" />}
              <circle className="true-halo" cx={at[0]} cy={at[1]} r="11" />
              <circle className="true" cx={at[0]} cy={at[1]} r="6.5" />
            </g>
          )}
        </svg>
      )}
    </div>
  );
}
