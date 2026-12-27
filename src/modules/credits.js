import { journey, whenItSetOut } from "./space/make.js";

// What each card is made from, with licences, for the ⓘ sheet. Pure (no React).
import { illusionById } from "./illusion/list.js";

const GAME_KIND = {
  crowns: { label: "Kind", text: "A small form of the puzzle known as Star Battle." },
  line: { label: "Picture", text: "Drawn from your own line, after kolam: the patterns of rice flour drawn at thresholds in South India.", href: "https://en.wikipedia.org/wiki/Kolam" },
  sudoku: { label: "Kind", text: "Sudoku on a 6 by 6 board. The flower is drawn by code, after the blue pottery of Jaipur.", href: "https://en.wikipedia.org/wiki/Blue_Pottery_of_Jaipur" },
  suns: { label: "Kind", text: "A relative of the puzzle known as Takuzu or Binairo.", href: "https://en.wikipedia.org/wiki/Takuzu" },
  pictures: { label: "Kind", text: "The puzzle known as nonogram. The pictures are drawn for Tarang by Claude, as small grids for counted cross stitch.", href: "https://en.wikipedia.org/wiki/Nonogram" },
  cages: { label: "Kind", text: "A relative of the puzzles invented by the teacher Tetsuya Miyamoto. The page is drawn after the bahi khata, the red ledger of Indian merchants.", href: "https://en.wikipedia.org/wiki/KenKen" },
  bridges: { label: "Kind", text: "The puzzle known as Hashiwokakero, \"build bridges\" in Japanese, here on a lotus pond.", href: "https://en.wikipedia.org/wiki/Hashiwokakero" },
  bowls: { label: "Notes", text: "The way up in each raag comes from the raag tables of Violin Sheet. Jal tarang is the instrument of china bowls tuned with water.", href: "https://en.wikipedia.org/wiki/Jal_tarang" },
  mines: { label: "Kind", text: "The well-known game of numbers and mines, with boards that never need a guess. The look is borrowed from nautical charts.", href: "https://en.wikipedia.org/wiki/Nautical_chart" },
};
export function creditsFor(card) {
  const d = card.data || {};
  switch (card.kind) {
    case "learn":
      return [
        { label: "Questions", text: "Made by Tarang from music-theory tables: swara spelling, keys and scales adapted from Violin Sheet (MIT); thaats from Wikipedia's \"Thaat\" article (CC BY-SA 4.0)." },
        ...(d.type?.startsWith("raag") ? [{ label: "Raag facts", text: "Raag cards from Violin Sheet (MIT), facts from Wikipedia citing The Raga Guide (Bor & Rao).", href: "https://en.wikipedia.org/wiki/Thaat" }] : []),
      ];
    case "puzzle":
      return [
        { label: "Puzzle", text: `Lichess puzzle ${d.row?.[0]} (Lichess puzzle database, CC0).`, href: `https://lichess.org/training/${d.row?.[0]}` },
        { label: "Pieces", text: "Chess pieces by Cburnett, Wikimedia Commons (BSD licence).", href: "https://commons.wikimedia.org/wiki/File:Chess_klt45.svg" },
        { label: "Rules", text: "chess.js by Jeff Hlywa (BSD-2-Clause)." },
      ];
    case "spark": {
      const it = d.item || {};
      const out = [];
      const wiki = (title) => `https://en.m.wikipedia.org/wiki/${encodeURIComponent(String(title).replace(/ /g, "_"))}`;
      const pic = (img, label = "Picture") => img && out.push({ label, text: `${img.artist || "Unknown author"} · ${img.licence} (Wikimedia Commons)`, href: img.page });
      if (it.type === "potd") out.push({ label: "Picture of the day", text: `${it.artist || "Unknown artist"} · ${it.licence}`, href: it.url });
      else if (it.type === "hook") out.push({ label: "Text", text: "Wikipedia's \"Did you know…\" (CC BY-SA 4.0). The article cites a source for it.", href: wiki(it.title) });
      else if (it.type === "unusual") {
        out.push({ label: "Teaser", text: "Wikipedia:Unusual articles, written by Wikipedia editors (CC BY-SA 4.0).", href: "https://en.wikipedia.org/wiki/Wikipedia:Unusual_articles" });
        out.push({ label: "Text", text: `First lines of Wikipedia's "${it.title}" (CC BY-SA 4.0).`, href: it.url });
        pic(it.img);
      } else if (it.type === "year") {
        pic(it.img);
        out.push({ label: "Year", text: "As given in Wikimedia Commons' featured pictures of historical events.", href: "https://commons.wikimedia.org/wiki/Commons:Featured_pictures/Historical" });
      } else if (it.type === "instrument") {
        pic(it.img);
        out.push({ label: "Text", text: `First lines of Wikipedia's "${it.name}" (CC BY-SA 4.0).`, href: it.url });
      } else out.push({ label: "Text", text: "Wikipedia (CC BY-SA 4.0).", href: it.url });
      return out;
    }
    case "listen": {
      const { track: t = {}, painting: p = {} } = d;
      return [
        { label: "Recording", text: `${t.title}${t.artist ? ` · ${t.artist}` : ""} · ${t.licence?.name}`, href: t.page },
        { label: "Painting", text: `${p.title}${p.artist ? ` · ${p.artist}` : ""}${p.date ? ` · ${p.date}` : ""} · ${p.licence?.name}`, href: p.page },
        { label: "About the music", text: `From Wikipedia's "${t.why?.title}" (CC BY-SA 4.0).`, href: t.why?.url },
      ];
    }
    case "play":
    case "make":
      return [
        { label: "Sounds", text: "Synthesised in your browser (Web Audio), no recordings. Tanpura and tabla synths from Violin Sheet (MIT)." },
        ...(card.kind === "make" && card.data?.variant === "taal" ? [{ label: "Theka", text: "The traditional theka of the taal (taal table from Violin Sheet)." }] : []),
        ...(card.kind === "make" && card.data?.variant === "melody" ? [{ label: "Raag", text: "The raag's swaras, time and mood from Violin Sheet's raag notes (sources: Wikipedia, citing Bor & Rao, The Raga Guide)." }] : []),
      ];
    case "game":
      return [
        d.item?.type === "bowls" ? { label: "Board", text: "Made by Tarang on your phone, one bowl at a time. There is no wrong move and no losing." } : { label: "Board", text: "Made by Tarang on your phone. A solver checks every board: it has exactly one answer, and can be worked out step by step." },
        ...(GAME_KIND[d.item?.type] ? [GAME_KIND[d.item.type]] : []),
      ];
    case "illusion": {
      const it = illusionById(d.item?.id) || {};
      return [
        { label: "Picture", text: "Drawn by code from its geometry while you look at it. No image file." },
        { label: "Words", text: "Written by Claude (Anthropic's AI) for Tarang, kept to what is well established. The article tells more, with sources.", href: it.url },
      ];
    }
    case "maths":
      return [{ label: "Questions", text: "Every question is made by the app's own code. The tests work each answer out a second time, in another way." }];
    case "joke":
      return [{ label: "Joke", text: "Written by Claude (Anthropic's AI) for Tarang. Not from any book or website." }];
    case "violin":
      return [{ label: "Fingering", text: "First-position fingering for Western (G D A E) or Indian (Pa Sa Pa Sa) tuning, from Violin Sheet (MIT). Every note and swara is computed from the same theory tables as Learn; notes are synthesised in your browser." }];
    case "poem": {
      const p = d.item || {};
      const words = p.wordsBy ? `Word meanings by ${p.wordsBy}, the book's editor. ` : "";
      return [
        { label: "Poem", text: `${p.title}, by ${p.poet}${p.poetYears ? ` (${p.poetYears})` : ""}. Public domain. Text as on Wikisource${p.book ? `, from "${p.book}"` : ""}; slips of the transcription put right from the scan.`, href: p.url },
        ...(p.tr ? [{ label: "Translation", text: `By ${p.tr.by}, ${p.tr.year}. Public domain.`, href: p.tr.url }] : []),
        ...(p.arth && !p.tr ? [{ label: "Meaning", text: `${words}The explanation in simple Hindi was written by Claude (Anthropic's AI) for Tarang; it isn't from the book.` }] : []),
      ];
    }
    case "tale":
      return [{ label: "Tale", text: `From ${d.book?.book}. Public domain (${d.book?.died}). The words are the book's own; only the pages are divided here${d.item.from === "nasreddin" ? ", and the title is ours" : ""}.`, href: d.book?.url }];
    case "song": {
      const songs = d.songs || [d.item], pages = [...new Set(songs.map((s) => s?.page).filter(Boolean))];
      return [
        ...pages.map((pg) => ({ label: "Song and raag", text: `From the film songs in Wikipedia's "${pg.replace(/_/g, " ")}" (CC BY-SA 4.0). ${songs.filter((s) => s.page === pg).map((s) => `${s.title}: music ${s.composer}`).join("; ")}.`, href: `https://en.wikipedia.org/wiki/${encodeURIComponent(pg)}` })),
        { label: "Notes of the raag", text: "Aroh and avroh from Violin Sheet's raag notes (sources: Wikipedia, citing Bor & Rao, The Raga Guide), played by the app's own synth. A film song often steps outside its raag." },
        { label: "Listening", text: "The link opens a search on YouTube; nothing from YouTube is loaded here." },
      ];
    }
    case "space": {
      const p = d.item || {};
      return [
        { label: "Picture", text: `${p.credit} · CC BY 4.0`, href: p.page },
        { label: "Text", text: `${p.site}, CC BY 4.0, shortened. Distance and position from the same page; distances to far things are known only roughly.`, href: p.page },
        { label: "On Earth", text: `Dates from ${passed(p.ly)}. The month is worked out from the position in the sky.` },
      ];
    }
    case "clip": {
      const c = d.item || {};
      return c.from === "youtube"
        ? [{ label: "Video", text: `"${c.title}" from the ${c.channel} YouTube channel. Plays in YouTube's privacy-enhanced mode (youtube-nocookie.com) only after you tap; no sign-in. YouTube's terms apply.`, href: c.page }]
        : [{ label: "Video", text: `"${c.title}"${c.artist ? ` by ${c.artist}` : ""}, Wikimedia Commons, ${c.licence}.`, href: c.page }];
    }
    case "look": {
      const p = d.item || {};
      return [
        { label: "Painting", text: `${[p.title, p.artist, p.date, p.where].filter(Boolean).join(", ")}. ${p.by ? `Photograph: ${p.by}, ` : ""}${p.licence}, Wikimedia Commons.`, href: p.page },
        p.from === "cma"
          ? { label: "Words", text: "Written by the curators of the Cleveland Museum of Art (Open Access, CC0). Sentences chosen, not changed.", href: p.url }
          : { label: "Words", text: `From Wikipedia's "${p.article}" (CC BY-SA 4.0). Sentences chosen, not rewritten.`, href: p.url },
      ];
    }
    case "place": {
      const p = d.item || {};
      return [
        { label: "Photograph", text: `${p.by || "Unknown author"}, ${p.licence}, Wikimedia Commons.`, href: p.page },
        { label: "Words", text: "From Wikipedia (CC BY-SA 4.0). Sentences chosen; pronunciations and unit conversions in brackets left out. Where it lies: Wikidata (CC0).", href: p.url },
        { label: "Map", text: "Made with Natural Earth (public domain).", href: "https://www.naturalearthdata.com/" },
      ];
    }
    case "ear":
      return [
        { label: "Sounds", text: "Synthesised in your browser (Web Audio), no recordings. Every question is computed from music-theory tables, so the answer is never typed in by hand. Tanpura and tabla synths from Violin Sheet (MIT)." },
        ...(d.type === "ear-taal" ? [{ label: "Theka", text: "The traditional theka of the taal (taal table from Violin Sheet)." }] : []),
        ...(d.type === "ear-raag" ? [{ label: "Raag", text: "Aroh and avroh from Violin Sheet's raag notes (sources: Wikipedia, citing Bor & Rao, The Raga Guide)." }] : []),
      ];
    case "sign": {
      const ids = d.videos || [d.video];
      const names = d.glosses || [d.gloss];
      const link = `https://aslsignbank.com/dictionary/gloss/${ids[0]}.html`;
      return [
        { label: "Video", text: `ASL Signbank (ASL Signbank, 2026), ${ids.length > 1 ? `entries ${names.join(", ")}` : `entry ${names[0]}`}. CC BY-NC-SA 4.0: non-commercial, share alike; the videos are not under Tarang's MIT licence.`, href: link },
        { label: "Reference", text: "Hochgesang, J. A., Crasborn, O., & Lillo-Martin, D. (2017–2026). ASL Signbank. https://doi.org/10.6084/m9.figshare.9741788", href: "https://aslsignbank.com" },
        { label: "Words", text: "Lessons, meanings and Hindi words from Sign Practice (github.com/rohi-s/sign-practice)." },
        { label: "Learn more", text: "A video can only show a sign. Signing with Deaf people, or a Deaf-led class, is how a sign language really becomes yours." },
      ];
    }
    default:
      return [];
  }
}

/** Where the dates on a space card come from: "Wikipedia: Taj Mahal, Apollo 11; Natural History Museum, London". */
const passed = (ly = 1) => {
  const all = [whenItSetOut(ly), ...journey(ly)].filter(Boolean);
  const names = (list) => [...new Set(list.map((e) => e.src))].join(", ");
  return [["Wikipedia: ", all.filter((e) => !e.other)], ["", all.filter((e) => e.other)]].filter(([, l]) => l.length).map(([w, l]) => w + names(l)).join("; ");
};
