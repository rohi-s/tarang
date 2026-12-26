// The texts of the space pictures: from the archive's HTML to a few plain sentences. Pure (tested in Node).

const ENT = { amp: "&", lt: "<", gt: ">", quot: "\"", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", eacute: "é", hellip: "…", times: "×", uuml: "ü", ouml: "ö", auml: "ä", deg: "°" };

/** HTML → text; paragraphs stay apart by a line break. */
export function plain(html = "") {
  return html.replace(/<sup>(.*?)<\/sup>/gi, "$1").replace(/<\/p>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
    .replace(/[ \t\u00a0\r]+/g, " ").replace(/(\d) (?=\d{3}\b)/g, "$1,").replace(/ *\n */g, "\n").replace(/\n+/g, "\n").trim();
}

/** "Trifid Nebula (Wide Field Camera 3 Image)" → "Trifid Nebula": the instrument is no part of the name. */
export function cleanTitle(t) {
  return plain(t).replace(/\s*[([][^)\]]*(image|camera|nircam|miri|wfc3|acs|view|composite|visible|infrared)[^)\]]*[)\]]/gi, "")
    .replace(/^(new |the )?(hubble|webb)(’s|'s)? (image|view|picture) of (the )?/i, (m) => (/ of the /i.test(m) ? "The " : ""))
    .replace(/\s*[—–-]\s*(visible|infrared|near-infrared|hubble[’'].*)$/i, "").trim();
}

const sentences = (s) => s.split(/(?<=[.!?][”"’)]?)\s+(?=[A-Z“"‘(])/);
// about the picture files, the press text or the observing time, and not about what is seen
const DULL = /\b(click|link|download|this (release|video)|image description|programme|proposal|Hidden Treasures|competition|submitted|processed by|version of this|annotated|credit|was (first |originally )?(published|released)|data (from|for|used)|filters?|ESA Picture|anniversary|exposures?|observing time|wavelengths? of)\b|\[/i;

// about the telescope and its picture rather than what is in it
const PRESS = /\b(Hubble|Webb|NASA|ESA|images?|pictures?|snapshot|portrait|photo(graph)?s?|cameras?|ACS|WFC3|WFPC2|NIRCam|MIRI|telescopes?|astronomers? (have|has)|imaged|seen here|mosaic|shown here|captured?|release[ds]?|celebrate)\b/;
// a sentence that leans on the one before it
const LEANS = /^(It|Its|They|Their|These|This|Those|That|He|She|But|However|Also|In addition|Moreover|Here|Such|Both|Another|Instead|Thus|Therefore|Some of|Most of|As a result|Because of|Yet|And|So|The result|The latter|One of these|Its|The (two|pair|former|latter|other|same))\b/;

/** A text that starts with the thing itself where it can, and otherwise as it was written. */
export function aboutIt(text, max, min) {
  const all = text.split("\n").flatMap(sentences);
  const from = all.findIndex((s) => !PRESS.test(s) && !DULL.test(s) && !LEANS.test(s) && s.length > 50);
  const tail = [];
  if (from >= 0) {
    for (const s of all.slice(from)) {
      if (DULL.test(s) || PRESS.test(s)) { if (tail.join(" ").length >= (min || 150)) break; continue; }
      if (tail.length && LEANS.test(s) && all[all.indexOf(s) - 1] !== tail.at(-1)) continue;
      tail.push(s);
    }
  }
  return cutText(tail.join(" "), max, min) || "";
}

const CATALOGUE = /^(V\*|NGC|IC|M|Messier|ESO|U?PGC|UGCA?|Arp|SDSS|SNR|SN|RCW|Gum|LH|LHA|Hickson|HCG|Abell|ACO|PLCK|MCG|Mrk|Markarian|2MASS|IRAS|WR|HD|HH|LDN|LBN|Barnard|Sh|Caldwell|C|Cl|MACS|RX|HBC|GAL|Hen|He|PN|Mz|K|Ced|S|TW|Sher|N|DEM|Trumpler|Tr|SMACS|WISE|Kes|G)\s?[\dJ+.*-]/i;
/** The name people use for it ("Sombrero Galaxy"), if it has one. */
export function nickname(names) {
  const own = names.map((n) => n.trim()).filter((n) => !CATALOGUE.test(n) && !/\d{3}/.test(n) && /^[A-Z]/.test(n));
  return own.find((n) => /Nebula|Galax|Cluster|Pillars/.test(n)) || own[0] || null;
}

const HEADLINE = /\b(Hubble|Webb|NASA|ESA|images?|imaged|view|ACS|WFC3|mosaic|portrait|picture|camera|reloaded|looks?|reveals?|captures?|inspects?|celebrates?|snaps?|spies|spots?)\b/i;
/** What to call it: a telling title as it is, its common name instead of a press headline, or its number. */
export function callIt(title, names) {
  const t = cleanTitle(title).replace(/^./, (c) => c.toUpperCase());
  if (!HEADLINE.test(t) && t.length <= 52 && !CATALOGUE.test(t)) return { title: t, rank: 3 };
  const nick = nickname(names);
  if (nick) return { title: /\b(Nebula|Galaxy|Galaxies|Cluster|Cloud|Pillars|Group)\b/.test(nick) && !/^The /.test(nick) ? `The ${nick}` : nick, rank: 4 };
  return HEADLINE.test(t) || t.length > 52 ? { title: names[0].replace(/^M (\d)/, "Messier $1").replace(/^V\* /, ""), rank: -5 } : { title: t, rank: -3 };
}

/** The first sentences that say something, up to `max` characters; "" when there is too little. */
export function cutText(text, max = 430, min = 150) {
  let out = "";
  for (const par of text.split("\n")) {
    for (const s of sentences(par)) {
      if (DULL.test(s)) { if (out.length >= min) return out; continue; }
      if (out && out.length + s.length + 1 > max) return out.length >= min ? out : "";
      if (!out && s.length > max) return "";
      out += (out ? " " : "") + s;
    }
  }
  return out.length >= min ? out : "";
}

const TIMES = { thousand: 1e3, million: 1e6, billion: 1e9 };
/** Every distance the text states, in light years. */
export function statedDistances(text) {
  return [...text.matchAll(/(\d[\d,. ]*\d|\d)\s*(thousand|million|billion)?[\s-]*light[\s-]*years?/gi)]
    .map(([, n, w]) => Number(n.replace(/[, ]/g, "")) * (TIMES[w?.toLowerCase()] || 1)).filter((x) => x > 0);
}
