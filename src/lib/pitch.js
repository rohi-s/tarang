// Which note is being sung or played: the YIN method (de Cheveigné & Kawahara 2002), which finds the period at
// which a sound repeats itself. Pure: samples in, a frequency out. Nothing is stored or sent.

const LOW = 110, HIGH = 1500; // Hz: a low voice to the top of first position on the E string

/**
 * @param {Float32Array} buf samples, at least 2 periods of the lowest note (2048 at 48 kHz is enough)
 * @returns {{ hz: number, clear: number } | null} clear: 0 (noise) to 1 (a steady tone); null when it's too quiet
 */
export function detectPitch(buf, rate, { quiet = 0.008 } = {}) {
  let sum = 0;
  for (const x of buf) sum += x * x;
  if (Math.sqrt(sum / buf.length) < quiet) return null;
  const max = Math.min(Math.floor(rate / LOW), buf.length >> 1), min = Math.floor(rate / HIGH);
  const n = buf.length - max;
  const d = new Float32Array(max + 1);
  let run = 0, best = -1;
  d[0] = 1;
  for (let lag = 1; lag <= max; lag++) {
    let s = 0;
    for (let i = 0; i < n; i++) { const x = buf[i] - buf[i + lag]; s += x * x; }
    run += s;
    d[lag] = run ? (s * lag) / run : 1;
  }
  // The first deep dip, and not the deepest: the deepest is often an octave too low.
  for (let lag = min; lag < max; lag++) {
    if (d[lag] < 0.15) { while (lag + 1 < max && d[lag + 1] < d[lag]) lag++; best = lag; break; }
  }
  if (best < 0) {
    for (let lag = min; lag < max; lag++) if (best < 0 || d[lag] < d[best]) best = lag;
    if (d[best] > 0.35) return null;
  }
  const [a, b, c] = [d[best - 1], d[best], d[best + 1]];
  const bend = a + c - 2 * b;
  const lag = bend > 0 ? best + (a - c) / (2 * bend) : best;
  return { hz: rate / lag, clear: 1 - Math.min(1, b) };
}

/** Where a note lies above Sa, in cents from 0 to 1200, whatever its octave. */
export const centsAboveSa = (hz, saHz) => (((1200 * Math.log2(hz / saHz)) % 1200) + 1200) % 1200;

/** How far from swara `idx` (semitones above Sa): − is low, + is high, −600…600. */
export function centsOff(hz, saHz, idx) {
  const d = centsAboveSa(hz, saHz) - idx * 100;
  return d > 600 ? d - 1200 : d < -600 ? d + 1200 : d;
}
