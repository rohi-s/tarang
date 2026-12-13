// Copied from Violin Sheet (src/audio/tanpura.js, MIT, same author), unchanged except this line.
// Tanpura drone: the traditional four-string pluck cycle Pa · Sa · Sa · Sa(mandra).
//
// A real tanpura is a continuous shimmering hum, not a row of plucks: each string
// rings for many seconds, so every pluck lands while the others still sound, and
// its flat "jawari" bridge makes the tone bloom — a bright, singing overtone
// sweeps up through the harmonics after each pluck and slowly settles. So each
// pluck here is a harmonic-rich tone that rings ~7 s, through a resonant peak that
// sweeps up and back (the jawari), with a slightly detuned twin for the beating
// shimmer of real strings. Same lookahead scheduling as the taal scheduler.
// Quiet by design — it sits under the practice, not on top.

const LOOKAHEAD = 0.2;
const TICK_MS = 50;
const RING = 7.5; // seconds a pluck sounds

// one harmonic-rich waveform per context: ~1/n^1.15 partials — the buzz of a jawari string, kept warm
const waves = new WeakMap();
function stringWave(ctx) {
  let w = waves.get(ctx);
  if (!w) {
    const n = 40;
    const real = new Float32Array(n + 1);
    const imag = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) imag[k] = 1 / Math.pow(k, 1.15) * (k % 2 ? 1 : 0.85);
    w = ctx.createPeriodicWave(real, imag);
    waves.set(ctx, w);
  }
  return w;
}

function pluck(ctx, dest, t, f, vel) {
  const nyq = ctx.sampleRate * 0.45;
  const cap = (x) => Math.min(x, nyq);
  const end = t + RING;

  const out = ctx.createGain(); // amplitude: soft quick attack, long natural ring
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(vel, t + 0.03);
  out.gain.setTargetAtTime(0, t + 0.08, 2.1);
  out.gain.setTargetAtTime(0, end - 0.6, 0.15); // fade the last tail out cleanly

  // body: opens up just after the pluck, then darkens slowly as the string loses energy
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 0.6;
  lp.frequency.setValueAtTime(cap(f * 6), t);
  lp.frequency.linearRampToValueAtTime(cap(f * 15), t + 0.45);
  lp.frequency.setTargetAtTime(cap(f * 5), t + 0.6, 2.4);

  // jawari: a singing resonance that sweeps up the overtones and drifts back down
  const jw = ctx.createBiquadFilter();
  jw.type = "peaking";
  jw.Q.value = 4.5;
  jw.gain.value = 12;
  jw.frequency.setValueAtTime(cap(f * 2.5), t);
  jw.frequency.exponentialRampToValueAtTime(cap(f * 11), t + 2.0);
  jw.frequency.exponentialRampToValueAtTime(cap(f * 6), end);

  const a = ctx.createOscillator();
  a.setPeriodicWave(stringWave(ctx));
  a.frequency.value = f;
  const b = ctx.createOscillator(); // the slightly-off twin: slow beating, like a real string's shimmer
  b.setPeriodicWave(stringWave(ctx));
  b.frequency.value = f;
  b.detune.value = 3 + Math.random() * 2;
  const bg = ctx.createGain();
  bg.gain.value = 0.55;

  a.connect(lp);
  b.connect(bg).connect(lp);
  lp.connect(jw).connect(out).connect(dest);
  a.start(t); b.start(t);
  a.stop(end + 0.05); b.stop(end + 0.05);
}

export class Tanpura {
  constructor(ctx, dest, saHz) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.12;
    this.gain.connect(dest);
    this.bus = null;        // this run's plucks (faded out on stop, so the ring doesn't linger)
    this.saHz = saHz;
    this.first = "P";       // first string: "P" (most ragas), "m" (no-Pa ragas like Malkauns), "N"
    this.onPluck = null;    // (stringIdx, delayMs) — for UI animation
    this.timer = null;
    this.nextTime = 0;
    this.stringIdx = 0;
  }

  // String frequencies: first string (Pa/Ma/Ni) below Sa, Sa, Sa, mandra Sa.
  get strings() {
    const sa = this.saHz;
    const semis = this.first === "m" ? 5 : this.first === "N" ? 11 : 7;
    return [sa * Math.pow(2, semis / 12) / 2, sa, sa, sa / 2];
  }

  setVolume(v) { this.gain.gain.value = v; }

  start() {
    if (this.timer) return;
    const c = this.ctx;
    this.bus = c.createGain();
    // overlapping rings add up: this keeps the drone about as loud as the old short plucks
    this.bus.gain.value = 0.24;
    this.bus.connect(this.gain);
    this.nextTime = c.currentTime + 0.1;
    this.stringIdx = 0;
    const loop = () => {
      while (this.nextTime < c.currentTime + LOOKAHEAD) {
        const strings = this.strings;
        // the mandra Sa (thickest string) is plucked a touch softer; small human unevenness
        const vel = (this.stringIdx === 3 ? 0.85 : 1) * (0.92 + Math.random() * 0.08);
        pluck(c, this.bus, this.nextTime, strings[this.stringIdx], vel);
        if (this.onPluck) this.onPluck(this.stringIdx, Math.max(0, (this.nextTime - c.currentTime) * 1000));
        // a steady, unhurried cycle (~5 s) with a longer breath after the mandra Sa
        const gap = this.stringIdx === 3 ? 1.9 : 1.1;
        this.nextTime += gap * (0.97 + Math.random() * 0.06);
        this.stringIdx = (this.stringIdx + 1) % 4;
      }
      this.timer = setTimeout(loop, TICK_MS);
    };
    loop();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    // let the strings die away over a second instead of ringing on for seconds
    const bus = this.bus;
    this.bus = null;
    if (bus) {
      try {
        const t = this.ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value, t);
        bus.gain.setTargetAtTime(0, t, 0.25);
        setTimeout(() => { try { bus.disconnect(); } catch { /* gone */ } }, 1800);
      } catch { /* context closed */ }
    }
  }

  setSa(hz) { this.saHz = hz; }
}

/**
 * The simplest drone: one soft, steady Sa (with the Sa an octave below for body).
 * Nothing plucked, no Pa — the clearest thing to tune against and the least in
 * the way of an ear-training question. Same API as Tanpura.
 */
export class SteadySa {
  constructor(ctx, dest, saHz) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(dest);
    this.saHz = saHz;
    this.level = 0.12;
    this.oscs = null;
  }

  setVolume(v) {
    this.level = v;
    // about as loud as the tanpura at the same setting
    if (this.oscs) this.gain.gain.setTargetAtTime(v * 0.3, this.ctx.currentTime, 0.1);
  }

  start() {
    if (this.oscs) return;
    const c = this.ctx;
    const real = new Float32Array(7);
    const imag = new Float32Array([0, 1, 0.45, 0.22, 0.12, 0.06, 0.03]);
    const wave = c.createPeriodicWave(real, imag);
    const t = c.currentTime;
    this.oscs = [[1, 1], [0.5, 0.5]].map(([mul, amp]) => {
      const o = c.createOscillator();
      o.setPeriodicWave(wave);
      o.frequency.value = this.saHz * mul;
      const g = c.createGain();
      g.gain.value = amp;
      o.connect(g).connect(this.gain);
      o.start(t);
      return { o, mul };
    });
    this.gain.gain.cancelScheduledValues(t);
    this.gain.gain.setValueAtTime(0, t);
    this.gain.gain.setTargetAtTime(this.level * 0.3, t, 0.25); // fade in gently
  }

  stop() {
    const oscs = this.oscs;
    this.oscs = null;
    if (!oscs) return;
    try {
      const t = this.ctx.currentTime;
      this.gain.gain.cancelScheduledValues(t);
      this.gain.gain.setValueAtTime(this.gain.gain.value, t);
      this.gain.gain.setTargetAtTime(0, t, 0.15);
      oscs.forEach(({ o }) => o.stop(t + 1));
    } catch { /* context closed */ }
  }

  setSa(hz) {
    this.saHz = hz;
    this.oscs?.forEach(({ o, mul }) => o.frequency.setTargetAtTime(hz * mul, this.ctx.currentTime, 0.05));
  }
}
