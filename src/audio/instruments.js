// Instruments for Play and Make cards, all synthesised in the browser (no samples).
// The loop player uses the pure step logic in lib/sequencer.js; tabla strokes come from tabla.js
// (Violin Sheet). Everything connects to the engine's master output and registers with track(),
// so mute and swiping away silence it.
import { getCtx, out, track, isMuted } from "./engine.js";
import { createTablaBus, playStroke } from "./tabla.js";
import { stepsDue, TICK_MS } from "../lib/sequencer.js";

let tablaBus = null;
/** The tabla tone chain (lowpass, warmth, glue compression) into the app's output. */
export function getTablaBus() {
  const c = getCtx();
  if (!tablaBus) tablaBus = createTablaBus(c, out());
  return tablaBus;
}

/** A gain stage that can be faded out at once (cuts sounds already scheduled into it). */
export function gainGroup(dest, level = 1) {
  const c = getCtx();
  const g = c.createGain();
  g.gain.value = level;
  g.connect(dest);
  let stopped = false;
  return {
    node: g,
    set level(v) { g.gain.setTargetAtTime(v, c.currentTime, 0.02); },
    stop() {
      if (stopped) return;
      stopped = true;
      const t = c.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.05);
      setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 200);
    },
  };
}

/** One tabla stroke now (pads), tuned to `saHz`. */
export function strikeTabla(stroke, saHz, vel = 1) {
  if (isMuted()) return;
  const c = getCtx();
  playStroke(c, getTablaBus(), stroke, c.currentTime + 0.005, saHz, vel);
}

/**
 * A looping step player. `getPeriod()` is read every tick so tempo changes apply at once;
 * `onStep(step, time)` schedules that step's sounds on the audio clock; `onUi(step)` fires when the
 * step actually sounds (for highlighting). Returns { stop }.
 */
export function startLoop({ steps, getPeriod, onStep, onUi }) {
  const c = getCtx();
  let s = { nextTime: c.currentTime + 0.12, step: 0 };
  const uiTimers = new Set();
  let timer = null;
  const tick = () => {
    const r = stepsDue({ ...s, now: c.currentTime, period: getPeriod(), steps });
    for (const { step, time } of r.due) {
      onStep(step, time);
      if (onUi) {
        const t = setTimeout(() => { uiTimers.delete(t); onUi(step); }, Math.max(0, (time - c.currentTime) * 1000));
        uiTimers.add(t);
      }
    }
    s = r;
    timer = setTimeout(tick, TICK_MS);
  };
  const loop = {
    stop() {
      clearTimeout(timer);
      uiTimers.forEach(clearTimeout);
      uiTimers.clear();
      untrack();
      loop.onStop?.();
    },
    onStop: null,
  };
  const untrack = track(loop);
  tick();
  return loop;
}

/** Kalimba tine: a bell-like fundamental, a short inharmonic "ping" and a tiny click. */
export function playKalimba(dest, hz, time, vel = 0.5) {
  const c = getCtx();
  const t = time ?? c.currentTime + 0.005;
  const partials = [[1, 0.9, 1.9], [2.01, 0.12, 0.5], [5.93, 0.22, 0.12], [8.2, 0.05, 0.05]];
  for (const [ratio, amp, decay] of partials) {
    const f = hz * ratio;
    if (f > 16000) continue;
    const o = c.createOscillator();
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp * vel, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}

/** A singing glide voice for the glide pad: sine + soft triangle, brightness and vibrato from the finger. */
export class GlideVoice {
  constructor(dest) {
    const c = (this.c = getCtx());
    this.o1 = c.createOscillator();
    this.o2 = c.createOscillator();
    this.o2.type = "triangle";
    this.lfo = c.createOscillator();
    this.lfo.frequency.value = 5.6;
    this.depth = c.createGain();
    this.depth.gain.value = 0;
    this.lfo.connect(this.depth);
    this.depth.connect(this.o1.frequency);
    this.depth.connect(this.o2.frequency);
    const mix2 = c.createGain();
    mix2.gain.value = 0.35;
    this.lp = c.createBiquadFilter();
    this.lp.type = "lowpass";
    this.lp.Q.value = 0.7;
    this.env = c.createGain();
    this.env.gain.value = 0;
    this.o1.connect(this.lp);
    this.o2.connect(mix2).connect(this.lp);
    this.lp.connect(this.env).connect(dest);
    for (const o of [this.o1, this.o2, this.lfo]) o.start();
    this.untrack = track(this);
  }

  /** hz, brightness 0..1, vibrato 0..1; glide = seconds to slide there. */
  set(hz, brightness = 0.5, vibrato = 0, glide = 0.03) {
    const t = this.c.currentTime;
    this.o1.frequency.setTargetAtTime(hz, t, glide);
    this.o2.frequency.setTargetAtTime(hz, t, glide);
    this.lp.frequency.setTargetAtTime(hz * (2 + brightness * 6), t, 0.05);
    this.depth.gain.setTargetAtTime(hz * 0.012 * vibrato, t, 0.08);
  }

  on(vel = 0.3) { this.env.gain.setTargetAtTime(vel, this.c.currentTime, 0.015); }
  off() { this.env.gain.setTargetAtTime(0, this.c.currentTime, 0.06); }

  stop() {
    if (this.stopped) return;
    this.stopped = true;
    this.untrack();
    this.off();
    const end = this.c.currentTime + 0.4;
    for (const o of [this.o1, this.o2, this.lfo]) { try { o.stop(end); } catch { /* */ } }
    setTimeout(() => { try { this.env.disconnect(); } catch { /* */ } }, 500);
  }
}

/** Plays a taal's theka twice round on the tabla (tuned to saHz). Returns a stoppable group. */
export function playTheka(cols, strokeIds, saHz, bpm = 90, { rounds = 2, onDone } = {}) {
  if (isMuted()) return null;
  const c = getCtx();
  const g = gainGroup(getTablaBus(), 0.9);
  const period = 60 / bpm;
  const t0 = c.currentTime + 0.08;
  for (let r = 0; r < rounds; r++) {
    cols.forEach((row, i) => {
      if (row != null) playStroke(c, g.node, strokeIds[row], t0 + (r * cols.length + i) * period, saHz, i === 0 ? 1 : 0.78);
    });
  }
  const untrack = track(g);
  const end = setTimeout(() => { untrack(); onDone?.(); }, (rounds * cols.length * period + 0.3) * 1000);
  return { stop() { clearTimeout(end); untrack(); g.stop(); } };
}
