// Hinglish (Roman script) for explanations only: teach cards and the "why" after an answer, never
// the rest of the UI (the user's choice). Each generator writes its own Hinglish next to the English,
// from the same computed values; these are the shared words. Pure (tested in Node).
import { SWARA_LONG, keyCount, keySigList, pretty } from "./music.js";

/** "A, B aur C" */
export const hiJoin = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} aur ${xs.at(-1)}`);

/** The komal/tivra swaras in a set of semitones, or "saare shuddha swar". */
export function hiAltered(semis) {
  const altered = semis.filter((s) => [1, 3, 6, 8, 10].includes(s)).map((s) => SWARA_LONG[s]);
  return altered.length ? hiJoin(altered) : "saare shuddha swar";
}

/** A major key's signature: "koi sharp ya flat nahi" / "2 sharps: F♯ C♯". */
export function hiSig(major) {
  const n = keyCount(major);
  if (n === 0) return "koi sharp ya flat nahi";
  const list = keySigList(major).map((k) => pretty(k.letter + k.acc));
  return `${Math.abs(n)} ${n > 0 ? "sharp" : "flat"}${Math.abs(n) > 1 ? "s" : ""}: ${list.join(" ")}`;
}

/** Naming a major key from its signature (the same rules as the English tips). */
export function keyTip(major, lang = "en") {
  const n = keyCount(major);
  const list = keySigList(major);
  const hi = lang === "hi";
  if (n > 0) {
    const last = pretty(list.at(-1).letter + "#");
    return hi ? `Aakhri sharp (${last}) major key ka Ni hai; usse ek half step upar uska Sa (${pretty(major)}).`
      : `The last sharp (${last}) is Ni of the major key; one half step up is its Sa (${pretty(major)}).`;
  }
  if (n === -1) {
    return hi ? `Sirf ek flat (B♭) matlab hamesha F major. Ise yaad kar lo: "second-last flat" wala rule kam se kam do flats pe chalta hai.`
      : `Just one flat (B♭) is always F major. Learn this one by heart: the "second-last flat" rule needs at least two flats.`;
  }
  if (n < -1) {
    const second = pretty(list.at(-2).letter + "b");
    return hi ? `Aakhri se pehla flat (${second}) hi major key ka naam hai.` : `The second-last flat (${second}) names the major key.`;
  }
  return "";
}

/** What each seven-note scale is, in Hinglish (SCALES[].note in English). */
export const SCALE_NOTE_HI = {
  major: "Bilawal thaat wale hi swar",
  natural: "Asavari thaat wale hi swar",
  harmonic: "natural minor jaisa, bas 7th ek half step upar (shuddh Ni)",
  melodic: "upar jaate waqt shuddh Dha aur Ni; neeche aate waqt natural minor ban jaata hai",
};

/** Where a note sits on the treble staff (readTip in English). */
export const READ_TIP_HI = {
  E4: "Sabse neeche wali line. Neeche se lines: E G B D F.", G4: "2nd line: treble clef isi ke around ghoomta hai.",
  B4: "Beech wali line.", D5: "4th line.", F5: "Sabse upar wali line.", F4: "1st space. Spaces se banta hai F A C E.",
  A4: "2nd space (F A C E).", C5: "3rd space (F A C E).", E5: "Sabse upar wala space (F A C E).",
  D4: "Staff ke theek neeche.", C4: "Middle C: neeche ek ledger line.", G5: "Staff ke theek upar.", A5: "Upar ek ledger line.",
};
