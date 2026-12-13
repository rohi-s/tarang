// Turns the HTML in Wikimedia Commons "extmetadata" fields into plain text for the app.
// Commons templates add hidden machine-readable copies (<div style="display: none;">title QS:…</div>),
// "Edit this at Wikidata" icons, and the same title in several languages. We drop the hidden parts and
// the icons, and when a part is marked lang="en" we keep that one.

const ENTITIES = { amp: "&", quot: '"', "#39": "'", apos: "'", nbsp: " ", lt: "<", gt: ">", ndash: "–", mdash: "—" };
const decode = (s) => s
  .replace(/&(amp|quot|#39|apos|nbsp|lt|gt|ndash|mdash);/g, (_, e) => ENTITIES[e])
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

/** Removes every element whose opening tag matches `open` (a regex for the tag), with nested tags of the same name. */
function removeElements(html, open) {
  let out = html;
  for (let guard = 0; guard < 200; guard++) {
    const m = open.exec(out);
    if (!m) break;
    const name = m[1].toLowerCase();
    const tagRe = new RegExp(`<(/?)${name}\\b[^>]*>`, "gi");
    tagRe.lastIndex = m.index + m[0].length;
    let depth = 1, end = out.length, t;
    while (depth && (t = tagRe.exec(out))) {
      depth += t[1] ? -1 : 1;
      if (!depth) end = t.index + t[0].length;
    }
    out = out.slice(0, m.index) + " " + out.slice(end);
  }
  return out;
}

const HIDDEN = /<(div|span)\b[^>]*style="[^"]*display:\s*none[^"]*"[^>]*>/i;
const NOPRINT = /<(span|div|sup)\b[^>]*class="[^"]*\b(noprint|wikidata-link)\b[^"]*"[^>]*>/i;

const flat = (html) => decode(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** The text of the first element marked lang="en", or null. */
function englishPart(html) {
  const m = /<(div|span|i|bdi)\b[^>]*\blang="en"[^>]*>/i.exec(html);
  if (!m) return null;
  const rest = html.slice(m.index);
  const tagRe = new RegExp(`<(/?)${m[1]}\\b[^>]*>`, "gi");
  tagRe.lastIndex = m[0].length;
  let depth = 1, t;
  while (depth && (t = tagRe.exec(rest))) depth += t[1] ? -1 : 1;
  const inner = rest.slice(m[0].length, t ? t.index : rest.length);
  return flat(inner) || null;
}

/** Plain text of a Commons metadata field. */
export function commonsText(html = "", { english = false } = {}) {
  let h = removeElements(String(html), HIDDEN);
  h = removeElements(h, NOPRINT);
  if (english) {
    const en = englishPart(h);
    if (en) return en;
  }
  // "Dutch: Meisje met de parel" style prefixes go when there's no English part to pick
  return flat(h).replace(/^[A-Z][a-z]+:\s+/, "");
}

/** A short artist name: the first part of a long Commons "Artist" field. */
export function shortArtist(html = "") {
  const t = commonsText(html);
  if (t.length <= 50) return t;
  return t.split(/\s[–—-]\s|\s\(|,\s/)[0].trim();
}
