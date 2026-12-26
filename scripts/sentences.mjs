// Cutting a text into sentences, for the pack builders that choose some of them (they are never rewritten).
const ABBREVIATION = /(^|[\s("“])(c|ca|lit|cf|St|Sts|Mr|Mrs|Ms|Dr|Prof|No|Nos|vol|fl|e\.g|i\.e|Jr|Sr|vs|approx|Op|r|b|d|[A-Z])\.$/;

export function sentences(text) {
  const out = [];
  let cur = "";
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ""; };
  for (const part of String(text).replace(/\s+/g, " ").trim().split(/(?<=[.!?]["”’')\]]*)\s+(?=["“‘'([]*[\p{Lu}\p{N}])/u)) {
    cur += (cur ? " " : "") + part;
    if (!ABBREVIATION.test(cur)) push();
  }
  push();
  return out;
}

const HOLE = "\u241f"; // stands where a template was that has no plain words; a sentence with one is never used
const ENTITY = { nbsp: " ", thinsp: " ", hairsp: "", ndash: "–", mdash: "—", amp: "&", quot: '"', lt: "<", gt: ">", prime: "′", times: "×", shy: "" };

/** One template without others inside it, in plain words. */
function template(inner) {
  const [name, ...rest] = inner.split("|").map((x) => x.trim());
  const args = rest.filter((x) => !/^[\w-]+\s*=/.test(x));
  const n = name.toLowerCase().replace(/_/g, " ");
  if (/^(lang|langx|transl|transliteration|script|zh-?tw|ill|interlanguage link)$/.test(n)) return n.startsWith("i") ? args[0] || "" : args[args.length > 2 && n.startsWith("trans") ? 2 : 1] || HOLE;
  if (/^(nihongo|korean|lang-ja)$/.test(n)) return args[0] || HOLE;
  if (/^(nowrap|nobr|small|em|strong|lang-en|not a typo|as written|sic|title-inline|visible anchor|vanchor|abbr|tooltip|linktext|center|noitalic|nobold)$/.test(n)) return args[0] || "";
  if (/^(circa|c\.|ca\.)$/.test(n)) return args.length > 1 ? `c. ${args[0]} – c. ${args[1]}` : `c. ${args[0] || ""}`.trim();
  if (/^('|apostrophe|'s)$/.test(n)) return n === "'s" ? "'s" : "'";
  if (/^("'|'"|" ')$/.test(n)) return n;
  if (/^(nbsp|space|spaces|thinspace|hair space)$/.test(n)) return " ";
  if (/^(snd|spnd|spaced ndash|spaced en dash|dash)$/.test(n)) return " – ";
  if (/^(ndash|en dash)$/.test(n)) return "–";
  if (/^(mdash|em dash|—)$/.test(n)) return "—";
  if (/^(sfn|snf|sfnp|sfnm|sfnmp|sfnb|efn-lr|efn-lg|reference page|page number|full citation needed|cref|cref2|note|notes|refnest|#tag:ref|efn|efn-ua|refn|r|rp|ref|cite|citation|harv|harvnb|harvtxt|cn|fact|citation needed|clarify|when|who|which|page needed|better source needed|failed verification|dubious|by whom|anchor|clear|-|notetag|ref label|note label|sfnref|refbegin|refend|lang-zh|zh|ipac-en|ipa|respell|audio|pronunciation)\b/.test(n)) return "";
  if (/^(quote|blockquote|cquote|quotation|quote box|poemquote)$/.test(n)) return HOLE;
  return HOLE;
}

/** An article's wikitext as plain text, headings kept. For the builders: 50 articles take one request this way. */
export function plainWiki(wikitext) {
  let t = String(wikitext).replace(/<!--[\s\S]*?-->/g, "").replace(/<ref\b[^>]*\/>/gi, "").replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<(gallery|math|timeline|imagemap|score|poem|blockquote|table)\b[\s\S]*?<\/\1>/gi, `\n`);
  // pictures and categories, with whatever links stand in their captions
  t = t.replace(/\[\[\s*(?:File|Image|Category)\s*:(?:[^[\]]|\[(?!\[)|\](?!\])|\[\[[^[\]]*\]\])*\]\]/gi, "");
  for (let i = 0, before; i < 12 && t !== before; i++) {
    before = t;
    t = t.replace(/(^|\n)?\{\{((?:[^{}]|\{(?!\{)|\}(?!\}))*)\}\}(?=(\n|$)?)/g, (m, start, inner, end) =>
      (start !== undefined && end !== undefined ? start : (start || "") + template(inner)));
  }
  t = t.replace(/\{\|[\s\S]*?\n\|\}/g, "\n").replace(/\[\[(?:[^[\]|]*\|)?([^[\]|]*)\]\]/g, "$1").replace(/\[(?:https?:)?\/\/\S+\s*([^\]]*)\]/g, "$1");
  t = t.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/'{2,5}(?!')/g, "").replace(/__[A-Z]+__/g, "")
    .replace(/&(#?\w+);/g, (m, e) => (e in ENTITY ? ENTITY[e] : /^#\d+$/.test(e) ? String.fromCodePoint(+e.slice(1)) : /^#x/i.test(e) ? String.fromCodePoint(parseInt(e.slice(2), 16)) : HOLE));
  return t.split("\n").filter((l) => !/^\s*[*#;|!]/.test(l)).map((l) => l.replace(/^\s*:+\s*/, "").replace(/[ \t\u00a0]+/g, " ").replace(/\(\s*[,;:]?\s*\)/g, "").replace(/\(\s*[,;:]\s*/g, "(").replace(/\s+([,.;:)])/g, "$1").trim()).join("\n");
}
export const whole = (s) => !s.includes(HOLE);

/** Chosen sentences, each named by how it begins. text: one, or a list of paragraphs. Throws when one isn't there any more. */
export function choose(text, starts) {
  const all = [].concat(text).flatMap(sentences);
  return starts.map((s) => {
    const hit = all.find((x) => x.startsWith(s));
    if (!hit) throw new Error(`no sentence begins with "${s}"`);
    return hit;
  }).join(" ");
}

const UNIT = "(?:ft|feet|foot|in|inch|inches|mi|mile|miles|sq mi|mi2|yd|acres?|ha|hectares?|km2?|m2?|cm|metres?|meters?|kilomet(?:re|er)s?|sq ft|mph|km/h|°[CF]|lb|lbs|kg|long tons|short tons|tonnes?|tons?|US gal|cu ft)";
const CONVERSION = new RegExp(`\\s*\\((?:about |approx\\. |c\\. )?[\\d][\\d.,⁄\\s–+×x/-]*(?:million |billion )?${UNIT}(?:[\\s,;–×x]+[\\d.,⁄\\s–+-]*${UNIT})*\\)`, "g");
/** Leaves out what only stands in brackets for the reference book: pronunciations, other scripts, unit conversions, "see above". */
export const withoutAsides = (s) => s
  .replace(/\s*\((?:[^()]|\([^()]*\))*\)/g, (m) => (/^\s*\(see\b|[\u0250-\u02ff\u0370-\u1cff\u3040-\u9fff\uac00-\ud7af]|\bpronounced\b|\bIPA\b|\bIAST\b|: \[/.test(m) ? "" : m))
  .replace(CONVERSION, "").replace(/\s+([,.;:])/g, "$1");

/** The plain text of an article without its headings; `skip` names sections to leave out. */
export function body(extract, skip = /^(See also|References|Notes|Citations|Sources|Further reading|External links|Bibliography|Gallery)$/i) {
  const out = [];
  let keep = true;
  for (const line of String(extract).split("\n")) {
    const h = /^(=+)\s*(.*?)\s*\1$/.exec(line.trim());
    if (h) { if (h[1].length === 2) keep = !skip.test(h[2]); continue; }
    if (keep && line.trim()) out.push(line.trim());
  }
  return out;
}
