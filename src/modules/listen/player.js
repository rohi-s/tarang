// Listen player rules, pure (tested in Node).
export const CLIP = 60; // seconds of the taste before it fades, unless you choose "Keep listening"

/** Pressing ▶: start again from the beginning after the taste (or the piece) has ended. */
export function playFromStart({ clipDone, full, ended, currentTime, len }) {
  return (clipDone && !full) || !!ended || currentTime >= len - 0.3;
}

/** How long the bar is: the taste, or the whole piece. */
export const barLength = (full, duration) => (full ? duration || CLIP : Math.min(CLIP, duration || CLIP));

/** m:ss */
export const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "–:––");
