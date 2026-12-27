import { useEffect, useRef } from "react";

/**
 * For buttons that take the place of something that was being tapped: "One more" where the last move was made. For the
 * first moments after `key` has changed they do nothing, or a second quick tap would throw away what has just come.
 * The moments are counted from when the change can be seen, not from when it was worked out: a slow phone needs a while
 * to draw a finished board, and taps made meanwhile wait in line.
 * const calm = useCalm(done); … onClick={calm(more)}
 */
export function useCalm(key, ms = 1200) {
  const was = useRef(key);
  const since = useRef(-Infinity);
  if (was.current !== key) { was.current = key; since.current = Infinity; }
  useEffect(() => {
    if (since.current !== Infinity) return undefined;
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => { since.current = performance.now(); }); });
    return () => cancelAnimationFrame(id);
  }, [key]);
  return (f) => (...a) => { if (performance.now() - since.current >= ms) f(...a); };
}
