// What the pack builders need to know about a picture on Wikimedia Commons: its address at 960 pixels, how large the
// original is, its licence as stated on its page, and who made it. Only free licences are let through.
import { api, chunks } from "./polite.mjs";

export const FREE = /^(public domain|pdm|pd\b|cc0|cc by(-sa)? \d|attribution\b|fal\b|no restrictions)/i;

const ENTITIES = { "&amp;": "&", "&quot;": '"', "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&#160;": " ", "&#39;": "'", "&#039;": "'" };
/** HTML from an API as one line of plain text. */
export const plain = (html) => String(html || "").replace(/\r/g, "").replace(/<br\s*\/?>|<\/?p>|<\/?div>/g, " ").replace(/<[^>]*>/g, "")
  .replace(/&(amp|quot|lt|gt|nbsp|#160|#0?39);/g, (e) => ENTITIES[e]).replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+([,.;:)])/g, "$1").trim();

/** Who made it, without the sentences some pages put around the name, and never an address. */
export const author = (html) => plain(html)
  .replace(/^No machine-readable author provided\.\s*(.+?) assumed.*$/i, "$1").replace(/~commonswiki\b/g, "")
  .replace(/\bThe original uploader was\s+/gi, "").replace(/\S+\.(jpe?g|png|tiff?):\s*/gi, "").replace(/\s*\((talk|User:[^)]*)\)/gi, "").replace(/\s+(?=derivative work:)/gi, ", ").replace(/^user:/i, "")
  .replace(/^(This (photo|picture|image|file)\b[^.]*? by|Photo(graph)?( taken)? by|Photographer:|Author:|Original:)\s*/i, "")
  .replace(/\s*\b(Contact|Feel free|Please|You may|You can|If you)\b.*$/i, "").replace(/\S*@\S*|\bhttps?:\S+/g, "").replace(/\s*\(website\)/g, "")
  .replace(/\s+/g, " ").trim().replace(/(?<=[a-z]{3})\.$/, "").replace(/^(Unknown author|Unknown artist)\1$/i, "$1").slice(0, 110);

const clean = (u) => u.replace(/\?.*$/, "");
/** One page of an imageinfo answer. `full` is given when the original is small enough to be used itself. */
export function picture(page) {
  const i = page.imageinfo[0];
  return {
    src: clean(i.width <= 960 ? i.url : i.thumburl), ...(i.width <= 3840 && /\.(jpe?g|png|webp)$/i.test(clean(i.url)) ? { full: clean(i.url) } : {}),
    w: i.width, h: i.height, licence: plain(i.extmetadata?.LicenseShortName?.value), by: author(i.extmetadata?.Artist?.value), page: i.descriptionurl,
  };
}
export const ABOUT = { prop: "imageinfo", iiprop: "url|size|extmetadata", iiurlwidth: "960", iiextmetadatafilter: "LicenseShortName|Artist" };

/** File names → pictures, fifty to a request. */
export async function pictures(names) {
  const out = {};
  for (const b of chunks([...new Set(names)].sort(), 50)) {
    const d = await api("commons.wikimedia.org", { action: "query", ...ABOUT, titles: b.map((n) => `File:${n}`).join("|") });
    const was = Object.fromEntries([...(d.query.normalized || []), ...(d.query.redirects || [])].map((r) => [r.to, r.from]));
    for (const p of d.query.pages) if (p.imageinfo) out[(was[p.title] || p.title).slice(5)] = picture(p);
  }
  return out;
}
