// A raag's aroh and avroh as one way up and down (pure; drawn by RaagPath.jsx).
import { parseSwara, SWARA_LONG } from "../../lib/music.js";

/** "komal Dha" → 8, "Ga" → 4, as the raag table writes its vadi and samvadi; -1 when there is none. */
export const swaraByName = (name) => {
  if (!name) return -1;
  const bare = (s) => s.toLowerCase().replace("shuddha ", "");
  return SWARA_LONG.findIndex((s) => bare(s) === bare(name));
};

/**
 * steps: { name, h: semitones above Sa, altered: komal or tivra, role: "vadi" | "samvadi" | "" } · turn: the last step of
 * the aroh · joined: 1 when the avroh starts on that very note (drawn once) · low, high: what the heights span.
 */
export function pathOf({ aroh, avroh, vadi, samvadi }) {
  const [v, s] = [swaraByName(vadi), swaraByName(samvadi)];
  const read = (str) => str.split(/\s+/).filter((t) => parseSwara(t)).map((name) => {
    const { idx, oct } = parseSwara(name);
    return { name, h: idx + 12 * oct, altered: [1, 3, 6, 8, 10].includes(idx), role: idx === v ? "vadi" : idx === s ? "samvadi" : "" };
  });
  const up = read(aroh), down = read(avroh);
  const joined = up.at(-1).h === down[0].h ? 1 : 0;
  const steps = [...up, ...down.slice(joined)];
  return { steps, turn: up.length - 1, joined, low: Math.min(0, ...steps.map((x) => x.h)), high: Math.max(12, ...steps.map((x) => x.h)) };
}
