// Copied from Violin Sheet (src/audio/taals.js, MIT, same author). The thekas are the traditional ones.
// Taal definitions. Each matra is an array of stroke names (sub-strokes are
// spaced evenly within the matra). `label` is what the cycle display shows.
// `marks` gives the traditional vibhag symbols: "×" sam, numbers for taali,
// "0" for khali.

export const TAALS = {
  teentaal: {
    name: "Teentaal",
    matras: 16,
    vibhags: [4, 4, 4, 4],
    marks: ["×", "2", "0", "3"],
    bols: [
      { label: "Dha", strokes: ["dha"] }, { label: "Dhin", strokes: ["dhin"] },
      { label: "Dhin", strokes: ["dhin"] }, { label: "Dha", strokes: ["dha"] },
      { label: "Dha", strokes: ["dha"] }, { label: "Dhin", strokes: ["dhin"] },
      { label: "Dhin", strokes: ["dhin"] }, { label: "Dha", strokes: ["dha"] },
      { label: "Dha", strokes: ["dha"] }, { label: "Tin", strokes: ["tin"] },
      { label: "Tin", strokes: ["tin"] }, { label: "Ta", strokes: ["ta"] },
      { label: "Ta", strokes: ["ta"] }, { label: "Dhin", strokes: ["dhin"] },
      { label: "Dhin", strokes: ["dhin"] }, { label: "Dha", strokes: ["dha"] },
    ],
  },
  keherwa: {
    name: "Keherwa",
    matras: 8,
    vibhags: [4, 4],
    marks: ["×", "0"],
    bols: [
      { label: "Dha", strokes: ["dha"] }, { label: "Ge", strokes: ["ge"] },
      { label: "Na", strokes: ["na"] }, { label: "Ti", strokes: ["tin"] },
      { label: "Na", strokes: ["na"] }, { label: "Ka", strokes: ["ka"] },
      { label: "Dhi", strokes: ["dhin"] }, { label: "Na", strokes: ["na"] },
    ],
  },
  dadra: {
    name: "Dadra",
    matras: 6,
    vibhags: [3, 3],
    marks: ["×", "0"],
    bols: [
      { label: "Dha", strokes: ["dha"] }, { label: "Dhin", strokes: ["dhin"] },
      { label: "Na", strokes: ["na"] },
      { label: "Dha", strokes: ["dha"] }, { label: "Tin", strokes: ["tin"] },
      { label: "Na", strokes: ["na"] },
    ],
  },
  jhaptaal: {
    name: "Jhaptaal",
    matras: 10,
    vibhags: [2, 3, 2, 3],
    marks: ["×", "2", "0", "3"],
    bols: [
      { label: "Dhi", strokes: ["dhin"] }, { label: "Na", strokes: ["na"] },
      { label: "Dhi", strokes: ["dhin"] }, { label: "Dhi", strokes: ["dhin"] },
      { label: "Na", strokes: ["na"] },
      { label: "Ti", strokes: ["tin"] }, { label: "Na", strokes: ["na"] },
      { label: "Dhi", strokes: ["dhin"] }, { label: "Dhi", strokes: ["dhin"] },
      { label: "Na", strokes: ["na"] },
    ],
  },
  rupak: {
    name: "Rupak",
    matras: 7,
    vibhags: [3, 2, 2],
    marks: ["0", "1", "2"], // sam is khali in rupak
    bols: [
      { label: "Tin", strokes: ["tin"] }, { label: "Tin", strokes: ["tin"] },
      { label: "Na", strokes: ["na"] },
      { label: "Dhi", strokes: ["dhin"] }, { label: "Na", strokes: ["na"] },
      { label: "Dhi", strokes: ["dhin"] }, { label: "Na", strokes: ["na"] },
    ],
  },
  ektaal: {
    name: "Ektaal",
    matras: 12,
    vibhags: [2, 2, 2, 2, 2, 2],
    marks: ["×", "0", "2", "0", "3", "4"],
    bols: [
      { label: "Dhin", strokes: ["dhin"] }, { label: "Dhin", strokes: ["dhin"] },
      { label: "DhaGe", strokes: ["dha", "ge"] },
      { label: "TiRaKiTa", strokes: ["ti", "ra", "ki", "ta2"] },
      { label: "Tu", strokes: ["tun"] }, { label: "Na", strokes: ["na"] },
      { label: "Kat", strokes: ["kat"] }, { label: "Ta", strokes: ["ta"] },
      { label: "DhaGe", strokes: ["dha", "ge"] },
      { label: "TiRaKiTa", strokes: ["ti", "ra", "ki", "ta2"] },
      { label: "Dhin", strokes: ["dhin"] }, { label: "Na", strokes: ["na"] },
    ],
  },
};

export const TAAL_IDS = Object.keys(TAALS);

// Matra index (0-based) → vibhag index for a taal.
export function vibhagOf(taal, matraIdx) {
  let acc = 0;
  for (let v = 0; v < taal.vibhags.length; v++) {
    acc += taal.vibhags[v];
    if (matraIdx < acc) return v;
  }
  return taal.vibhags.length - 1;
}

export function isVibhagStart(taal, matraIdx) {
  let acc = 0;
  for (const len of taal.vibhags) {
    if (matraIdx === acc) return true;
    acc += len;
  }
  return false;
}
