// Copied from Violin Sheet (src/audio/tabla.js, MIT, same author), unchanged except this line.
// Synthesized tabla strokes, pure Web Audio (no samples to ship).
// The dayan (treble drum) is tuned to the selected Sa; the syahi makes its
// overtones near-harmonic (ratios ≈ 1, 2, 3, 4), with "na" ringing mainly on
// the 2nd partial (the tuning partial) and the bayan doing the characteristic
// downward "gumki" sweep. Each strike starts a touch sharp and settles — the
// membrane tension relaxing. Swap this file for real samples later without
// touching the scheduler.

let noiseBuf = null;
function getNoise(ctx) {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function envelope(ctx, dest, time, peak, decay, attack = 0.002) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), time + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  g.connect(dest);
  return g;
}

// A set of decaying sine partials with a strike pitch-settle (starts ~1.5%
// sharp, relaxes in ~25ms) — the ringing dayan membrane.
function ring(ctx, dest, time, f0, partials, vel) {
  for (const [ratio, amp, decay] of partials) {
    const osc = ctx.createOscillator();
    const f = f0 * ratio;
    osc.frequency.setValueAtTime(f * 1.015, time);
    osc.frequency.exponentialRampToValueAtTime(f, time + 0.025);
    const g = envelope(ctx, dest, time, amp * vel, decay);
    osc.connect(g);
    osc.start(time);
    osc.stop(time + decay + 0.05);
  }
}

// Short filtered noise burst — skin slap / rim click.
function slap(ctx, dest, time, { type = "highpass", freq = 2000, q = 0.7, peak = 0.25, decay = 0.04 }, vel) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  src.playbackRate.value = 0.9 + Math.random() * 0.2; // each strike slightly different
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = freq;
  filt.Q.value = q;
  const g = envelope(ctx, dest, time, peak * vel, decay, 0.001);
  src.connect(filt).connect(g);
  src.start(time);
  src.stop(time + decay + 0.05);
}

// Bayan "ge": two-stage gumki — a fast drop off the strike, then a slow
// settle as the palm eases — plus a soft low thump for the skin contact.
function bayan(ctx, dest, time, vel) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(155, time);
  osc.frequency.exponentialRampToValueAtTime(92, time + 0.06);
  osc.frequency.exponentialRampToValueAtTime(68, time + 0.3);
  const g = envelope(ctx, dest, time, 0.8 * vel, 0.38, 0.004);
  osc.connect(g);
  osc.start(time);
  osc.stop(time + 0.46);
  slap(ctx, dest, time, { type: "lowpass", freq: 300, q: 0.5, peak: 0.5, decay: 0.03 }, vel);
}

const VOICES = {
  // na: rim stroke — fundamental damped by the finger, 2nd (tuning) partial
  // carries the ring, bright upper edge, crisp click.
  na(ctx, dest, t, f0, vel) {
    ring(ctx, dest, t, f0, [[1, 0.12, 0.1], [2.0, 0.42, 0.45], [3.0, 0.15, 0.22], [4.05, 0.07, 0.1]], vel);
    slap(ctx, dest, t, { freq: 3200, peak: 0.16, decay: 0.025 }, vel);
  },
  ta(ctx, dest, t, f0, vel) {
    ring(ctx, dest, t, f0, [[1, 0.1, 0.08], [2.0, 0.38, 0.32], [3.0, 0.18, 0.16], [4.05, 0.09, 0.08]], vel);
    slap(ctx, dest, t, { freq: 3600, peak: 0.2, decay: 0.02 }, vel);
  },
  // tin: gentle closed stroke on the kinar — soft fundamental + tuning partial.
  tin(ctx, dest, t, f0, vel) {
    ring(ctx, dest, t, f0, [[1, 0.22, 0.4], [2.0, 0.22, 0.55], [3.0, 0.05, 0.2]], vel);
    slap(ctx, dest, t, { freq: 2400, peak: 0.07, decay: 0.015 }, vel);
  },
  // tun: open resonant stroke in the center — long singing fundamental.
  tun(ctx, dest, t, f0, vel) {
    ring(ctx, dest, t, f0, [[1, 0.5, 1.1], [2.0, 0.18, 0.5], [3.0, 0.06, 0.25]], vel);
  },
  ge(ctx, dest, t, _f0, vel) { bayan(ctx, dest, t, vel); },
  ka(ctx, dest, t, _f0, vel) {
    slap(ctx, dest, t, { type: "bandpass", freq: 850, q: 0.9, peak: 0.5, decay: 0.045 }, vel);
    slap(ctx, dest, t, { freq: 2600, peak: 0.12, decay: 0.02 }, vel);
  },
  // tirakita sub-strokes: dry rapid fingers, alternating skin and rim.
  ti(ctx, dest, t, f0, vel) {
    ring(ctx, dest, t, f0, [[2.0, 0.2, 0.1]], vel);
    slap(ctx, dest, t, { freq: 2800, peak: 0.16, decay: 0.018 }, vel);
  },
  ra(ctx, dest, t, _f0, vel) {
    slap(ctx, dest, t, { type: "bandpass", freq: 1100, q: 1, peak: 0.32, decay: 0.03 }, vel);
  },
};
VOICES.kat = VOICES.ka;
VOICES.ke = VOICES.ka;
VOICES.ki = VOICES.ti;
VOICES.ta2 = VOICES.ra; // dry closing stroke of tirakita
VOICES.dha = (ctx, dest, t, f0, vel) => { VOICES.na(ctx, dest, t, f0, vel); VOICES.ge(ctx, dest, t, f0, vel * 0.85); };
VOICES.dhin = (ctx, dest, t, f0, vel) => { VOICES.tin(ctx, dest, t, f0, vel); VOICES.ge(ctx, dest, t, f0, vel); };

/**
 * Schedule one tabla stroke.
 * @param {AudioContext} ctx  @param {AudioNode} dest
 * @param {string} stroke     name from taals.js
 * @param {number} time       audio-clock time
 * @param {number} dayanHz    treble drum tuning (usually Sa)
 * @param {number} vel        0..1
 */
export function playStroke(ctx, dest, stroke, time, dayanHz = 294, vel = 1) {
  const voice = VOICES[stroke] || VOICES.na;
  voice(ctx, dest, time, dayanHz, vel);
}

/** Plain metronome click (sam/vibhag/beat pitched differently). */
export function playClick(ctx, dest, time, kind = "beat") {
  const freq = kind === "sam" ? 1600 : kind === "vibhag" ? 1250 : 1000;
  const osc = ctx.createOscillator();
  osc.frequency.value = freq;
  const g = envelope(ctx, dest, time, kind === "sam" ? 0.6 : 0.45, 0.05);
  osc.connect(g);
  osc.start(time);
  osc.stop(time + 0.08);
}

/**
 * Master tone chain for the theka bus: a soft lowpass takes the digital fizz
 * off the synthesized strokes, and light compression glues dha/dhin composites.
 * Returns the node to connect stroke output INTO; it is already wired to dest.
 */
export function createTablaBus(ctx, dest) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  comp.attack.value = 0.002;
  comp.release.value = 0.12;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 7500;
  lp.Q.value = 0.5;
  const warm = ctx.createBiquadFilter();
  warm.type = "peaking";
  warm.frequency.value = 420;
  warm.Q.value = 0.8;
  warm.gain.value = 2.5;
  lp.connect(warm).connect(comp).connect(dest);
  return lp;
}
