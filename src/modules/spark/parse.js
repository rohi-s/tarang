// ✨ Spark: positive, sourced items from Wikipedia's daily feeds (text CC BY-SA 4.0, credited in the app).
// Pure parsing and filtering, so the "positive only" rules are tested in Node.
//
// Feeds (checked 2026-12-13): https://en.wikipedia.org/api/rest_v1/feed/onthisday/births/MM/DD
// and https://en.wikipedia.org/api/rest_v1/feed/featured/YYYY/MM/DD (keys: tfa, mostread, image,
// news, onthisday, dyk). We use births (filtered), "Did you know…" (filtered) and the picture of
// the day. News and events are skipped: they're full of wars and disasters.

// People whose Wikipedia short description is about making, discovering or teaching.
export const GOOD_ROLE = /\b(musician|composer|violinist|violist|cellist|pianist|singer|vocalist|songwriter|sitarist|sitar|sarod|sarodist|tabla|santoor|shehnai|veena|flautist|flutist|guitarist|conductor|drummer|percussionist|organist|harpist|lyricist|musicologist|painter|artist|sculptor|illustrator|architect|poet|novelist|writer|author|playwright|scientist|physicist|chemist|biologist|mathematician|astronomer|astrophysicist|inventor|engineer|botanist|naturalist|zoologist|explorer|dancer|choreographer|photographer|philosopher|physician|educator|teacher|filmmaker|animator|cartoonist|chef|calligrapher)\b/i;
export const MUSIC_ROLE = /\b(musician|composer|violinist|violist|cellist|pianist|singer|vocalist|songwriter|sitarist|sitar|sarod|sarodist|tabla|santoor|shehnai|veena|flautist|flutist|guitarist|conductor|drummer|percussionist|organist|harpist|lyricist|musicologist)\b/i;
// Grim topics: never on a Spark card. People are checked without the death words (entries say "(died 1980)").
const GRIM = String.raw`murder\w*|kill\w*|criminal|convict\w*|terror\w*|dictator|assassin\w*|gangster|executed|execution\w*|nazi\w*|fraud\w*|rap(e|ist|ed)|abus\w*|militant|warlord|war|wars|bomb\w*|shot|shoot\w*|suicide|massacre\w*|prison\w*|jail\w*|disaster\w*|crash\w*|genocide|slave\w*|tortur\w*|victim\w*|kidnap\w*|weapon\w*|guns?|gunman|gunmen|gunfire|corpse\w*|fatal\w*|injur\w*|wound\w*|blood\w*|scandal\w*|porn\w*|sex\w*|drug\w*|amphetamine\w*|cocaine|heroin|methamphetamine|attack\w*|invasion|riot\w*`;
export const BAD_PERSON = new RegExp(String.raw`\b(${GRIM})\b`, "i");
export const BAD = new RegExp(String.raw`\b(${GRIM}|died|death\w*|dead|dying)\b`, "i");

const stripTags = (html = "") =>
  html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

/** First n sentences of a text (Wikipedia extracts), max ~320 characters. */
export function firstSentences(text = "", n = 2, max = 320) {
  const parts = text.match(/[^.!?]+[.!?]+(\s|$)/g) || [text];
  let out = "";
  for (const s of parts.slice(0, n)) {
    if (out && (out + s).length > max) break;
    out += s;
  }
  return out.trim();
}

/**
 * Commons file name from an upload.wikimedia.org URL, or null if it isn't a Commons file
 * (English-Wikipedia-only images can be non-free "fair use" pictures; we never show those).
 */
export function commonsFileOf(url = "") {
  const m = /(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)/.exec(url);
  return m ? decodeURIComponent(m[1]) : null;
}

const ALLOWED_LICENCE = /^(public domain|pd|cc0|cc[ -]by(-sa)?[ -][0-9.]+.*|cc by(-sa)? [0-9.]+.*)$/i;
export const freeLicence = (name = "") => ALLOWED_LICENCE.test(name.trim());

/** Births → positive people, music first. `today` = { month, day } for the label. */
export function parseBirths(feed, { maxYear = 2005 } = {}) {
  const out = [];
  for (const b of feed?.births || []) {
    const page = b.pages?.[0];
    if (!page || !b.year || b.year > maxYear) continue;
    const desc = page.description || "";
    const extract = firstSentences(page.extract || "");
    if (!GOOD_ROLE.test(desc) || BAD_PERSON.test(desc) || BAD_PERSON.test(extract) || BAD_PERSON.test(b.text)) continue;
    out.push({
      type: "born", id: `born:${page.title}`, year: b.year,
      name: stripTags(page.titles?.normalized || page.title.replace(/_/g, " ")),
      desc, text: b.text, extract,
      url: page.content_urls?.mobile?.page || page.content_urls?.desktop?.page,
      music: MUSIC_ROLE.test(desc),
      imgFile: commonsFileOf(page.thumbnail?.source || page.originalimage?.source),
      imgSrc: page.thumbnail?.source || null,
    });
  }
  return out.sort((a, b) => Number(b.music) - Number(a.music));
}

/** "Did you know…" hooks, minus anything grim. */
export function parseDyk(feed) {
  const out = [];
  for (const d of feed?.dyk || []) {
    const text = stripTags(d.html || d.text || "");
    if (!text || BAD.test(text)) continue;
    const bold = /<b>\s*<a[^>]+href="\.\/([^"#]+)"[^>]*>/.exec(d.html || "");
    const title = bold ? decodeURIComponent(bold[1]) : null;
    out.push({
      type: "dyk", id: `dyk:${text.slice(0, 60)}`, text: text.replace(/^\.\.\.\s*/, "… "),
      url: title ? `https://en.m.wikipedia.org/wiki/${encodeURIComponent(title)}` : "https://en.wikipedia.org/wiki/Wikipedia:Did_you_know",
    });
  }
  return out;
}

/** Picture of the day (only with a free licence the feed states). */
export function parsePotd(feed) {
  const im = feed?.image;
  if (!im) return null;
  const lic = im.license?.type || "";
  if (!freeLicence(lic) && im.license?.code !== "pd") return null;
  const desc = stripTags(im.description?.html || im.description?.text || "");
  if (BAD.test(desc)) return null;
  return {
    type: "potd", id: `potd:${im.title}`, title: firstSentences(desc, 2, 300),
    imgSrc: im.thumbnail?.source || im.image?.source, artist: stripTags(im.artist?.html || im.artist?.text || "").slice(0, 120),
    licence: lic, url: im.file_page || `https://commons.wikimedia.org/wiki/${encodeURIComponent(im.title)}`,
  };
}

/** Attach image credits from a Commons extmetadata lookup; drop images without a free licence. */
export function attachImageCredits(items, lookup) {
  return items.map((it) => {
    if (!it.imgFile) return { ...it, imgSrc: null };
    const m = lookup[it.imgFile];
    if (!m || !freeLicence(m.licence)) return { ...it, imgSrc: null };
    return { ...it, img: { src: it.imgSrc, licence: m.licence, artist: m.artist, page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(it.imgFile)}` } };
  });
}
