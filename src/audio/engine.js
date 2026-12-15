// One shared AudioContext (mobile browsers cap how many can exist), a master gain that the app's
// mute toggle drives, synth voices, and stoppable sound groups.
// Adapted from Violin Sheet (src/sheet/lib/audio.js, MIT, same author): getCtx, the reverb bus,
// playVoice (bowed string), playPluck (Karplus–Strong) and the soundGroup idea.
//
// Rule kept from Violin Sheet: anything that schedules notes ahead goes through a sound group, so
// swiping away from a card (or muting) can silence what's still to come.

import { midiToHz } from "../lib/music.js";

let ctx = null;
let master = null;
let bus = null;
let muted = true;
// ?silent (tests only): the output stays at zero even when the app is "unmuted", so tests can run
// every sound code path on a real device without anything reaching the speaker.
const FORCE_SILENT = typeof location !== "undefined" && new URLSearchParams(location.search).has("silent");
export const forceSilent = FORCE_SILENT;
const live = new Set(); // groups and drones that can still sound

export function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted || FORCE_SILENT ? 0 : 1;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.ratio.value = 12;
    master.connect(limiter).connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** The app's output: connect sounds here, never straight to ctx.destination. */
export const out = () => (getCtx(), master);

export function setMuted(m) {
  muted = m;
  if (m) stopAll();
  if (master) master.gain.setTargetAtTime(m || FORCE_SILENT ? 0 : 1, ctx.currentTime, 0.02);
}
export const isMuted = () => muted;

function makeImpulse(c, seconds = 1.6, decay = 3) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

/** Melody bus: voice → (dry + small reverb) → master. */
function getBus() {
  const c = getCtx();
  if (!bus) {
    const input = c.createGain();
    const dry = c.createGain();
    dry.gain.value = 0.85;
    const wet = c.createGain();
    wet.gain.value = 0.22;
    const verb = c.createConvolver();
    verb.buffer = makeImpulse(c);
    input.connect(dry).connect(master);
    input.connect(verb).connect(wet).connect(master);
    bus = input;
  }
  return bus;
}

/** Bowed-string voice: two detuned saws → body filter → envelope, vibrato fading in. */
export function playVoice(dest, freq, time, dur, vel = 0.22) {
  const c = getCtx();
  const o1 = c.createOscillator();
  const o2 = c.createOscillator();
  o1.type = "sawtooth";
  o2.type = "sawtooth";
  o1.frequency.value = freq;
  o2.frequency.value = freq;
  o2.detune.value = 7;
  const lfo = c.createOscillator();
  lfo.frequency.value = 5.4;
  const depth = c.createGain();
  depth.gain.setValueAtTime(0, time);
  depth.gain.linearRampToValueAtTime(0, time + Math.min(0.25, dur * 0.4));
  depth.gain.linearRampToValueAtTime(freq * 0.0045, time + Math.min(0.6, dur * 0.8));
  lfo.connect(depth);
  depth.connect(o1.frequency);
  depth.connect(o2.frequency);
  const body = c.createBiquadFilter();
  body.type = "lowpass";
  body.frequency.value = Math.min(4200, freq * 7);
  body.Q.value = 0.8;
  const formant = c.createBiquadFilter();
  formant.type = "peaking";
  formant.frequency.value = 2800;
  formant.Q.value = 1.2;
  formant.gain.value = 4;
  const env = c.createGain();
  const attack = Math.min(0.05, dur * 0.3);
  const release = Math.min(0.09, dur * 0.3);
  env.gain.setValueAtTime(0.0001, time);
  env.gain.exponentialRampToValueAtTime(vel, time + attack);
  env.gain.setValueAtTime(vel * 0.85, time + Math.max(attack, dur - release));
  env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.02);
  const mix = c.createGain();
  mix.gain.value = 0.5;
  o1.connect(mix);
  o2.connect(mix);
  mix.connect(body).connect(formant).connect(env).connect(dest);
  const end = time + dur + 0.05;
  for (const o of [o1, o2, lfo]) { o.start(time); o.stop(end); }
}

/** Plucked string (Karplus–Strong), tuned exactly via playbackRate. */
export function playPluck(freq, { vel = 0.5, dest, at } = {}) {
  const c = getCtx();
  const sr = c.sampleRate;
  const period = Math.max(2, Math.round(sr / freq - 0.5));
  const len = Math.floor(sr * 1.8);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < period; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin((Math.PI * i) / period));
  const decay = 0.994;
  for (let i = period; i < len; i++) d[i] = decay * 0.5 * (d[i - period] + d[i - period - 1 >= 0 ? i - period - 1 : 0]);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = freq / (sr / (period + 0.5));
  const body = c.createBiquadFilter();
  body.type = "lowpass";
  body.frequency.value = Math.min(6000, freq * 9);
  const g = c.createGain();
  g.gain.value = vel;
  src.connect(body).connect(g).connect(dest || getBus());
  src.start(at ?? c.currentTime + 0.01);
}

/** A group of scheduled notes that one stop() silences. */
export function soundGroup() {
  const c = getCtx();
  const gout = c.createGain();
  gout.connect(getBus());
  const g = {
    stopped: false,
    voice: (hz, t, dur, vel) => { if (!g.stopped) playVoice(gout, hz, t, dur, vel); },
    pluck: (hz, t, vel) => { if (!g.stopped) playPluck(hz, { dest: gout, at: t, vel }); },
    stop() {
      if (g.stopped) return;
      g.stopped = true;
      live.delete(g);
      try {
        const t = c.currentTime;
        gout.gain.cancelScheduledValues(t);
        gout.gain.setValueAtTime(gout.gain.value, t);
        gout.gain.linearRampToValueAtTime(0, t + 0.04);
        setTimeout(() => { try { gout.disconnect(); } catch { /* gone */ } }, 150);
      } catch { /* closed */ }
    },
  };
  live.add(g);
  return g;
}

/**
 * Play [midi, beats] pairs at a tempo in a fresh group; returns the group (stop() to cut it).
 * `voice`: "bow" (default) or "pluck". onDone fires when the last note ends.
 */
export function playSeq(seq, { bpm = 90, voice = "bow", onDone } = {}) {
  if (muted) return null;
  const c = getCtx();
  const g = soundGroup();
  const beat = 60 / bpm;
  let t = c.currentTime + 0.06;
  // [midi, beats] plays a note; [[m1, m2, m3], beats] plays them together (a chord); null midi = rest
  for (const [midi, beats] of seq) {
    const dur = beats * beat;
    for (const m of midi == null ? [] : [].concat(midi)) {
      if (voice === "pluck") g.pluck(midiToHz(m), t, 0.5);
      else g.voice(midiToHz(m), t, Math.max(0.12, dur * 0.92), Array.isArray(midi) ? 0.15 : undefined);
    }
    t += dur;
  }
  const ms = (t - c.currentTime) * 1000;
  if (onDone) setTimeout(() => { if (!g.stopped) onDone(); }, ms);
  return g;
}

/** Register something with stop() (e.g. a tanpura) so mute and card changes silence it. */
export function track(thing) {
  live.add(thing);
  return () => live.delete(thing);
}

/** Stops every sound. { background: true } (screen off) spares things that asked to keep going. */
export function stopAll({ background = false } = {}) {
  [...live].forEach((g) => { if (background && g.background) return; try { g.stop(); } catch { /* gone */ } });
}
