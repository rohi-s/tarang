import React from "react";
import { T } from "../strings.js";

/** 📜 Where everything comes from. Each card's ⓘ shows its own sources too. */
export default function Credits() {
  return (
    <div className="page-body credits">
      <a className="back" href="#/">{T.back}</a>
      <h1>Credits and licences</h1>
      <p>Tarang's code is MIT-licensed. Everything it shows is public domain or openly licensed, and every card's ⓘ names its own sources.</p>

      <h2>🎧 Music and paintings</h2>
      <p>Recordings and paintings come from <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a>: public domain, CC0 or Creative Commons Attribution (CC BY / CC BY-SA), as each file's page states. Many recordings are by <a href="https://musopen.org/" target="_blank" rel="noreferrer">Musopen</a> and the Modena Chamber Orchestra; raag recordings by NCERT (CC BY 3.0) and historical recordings of Ustad Abdul Karim Khan (public domain).</p>

      <h2>✨ Spark and "about the music"</h2>
      <p>Text from <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA 4.0): "Did you know…" (today's and the archive), the picture of the day, the first lines of articles (about each piece, each instrument, each unusual article), and the teasers from <a href="https://en.wikipedia.org/wiki/Wikipedia:Unusual_articles" target="_blank" rel="noreferrer">Wikipedia:Unusual articles</a>. Pictures are Wikimedia Commons files with a free licence (public domain, CC0, CC BY, CC BY-SA), each credited in its card's ⓘ. "Guess the year" uses the year given in Commons' <a href="https://commons.wikimedia.org/wiki/Commons:Featured_pictures/Historical" target="_blank" rel="noreferrer">featured pictures of historical events</a>.</p>

      <h2>🔭 Space</h2>
      <p>Pictures and texts from <a href="https://esahubble.org/" target="_blank" rel="noreferrer">ESA/Hubble</a> and <a href="https://esawebb.org/" target="_blank" rel="noreferrer">ESA/Webb</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, with each picture's full credit on its card; the texts are shortened. The dates on Earth follow Wikipedia (CC BY-SA 4.0) and, for the oldest traces of life, the <a href="https://www.nhm.ac.uk/discover/news/2022/november/oldest-evidence-life-earth-could-help-discover-ancient-life-mars.html" target="_blank" rel="noreferrer">Natural History Museum</a>; each card's ⓘ names the articles.</p>

      <h2>🖼️ Look</h2>
      <p>Paintings from <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a>, public domain, CC0 or Creative Commons, each with its own page in ⓘ. The words are sentences chosen, not rewritten, from <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">Wikipedia</a> (CC BY-SA 4.0) and from the curators of the <a href="https://www.clevelandart.org/open-access" target="_blank" rel="noreferrer">Cleveland Museum of Art</a> (Open Access, CC0).</p>

      <h2>📍 Places</h2>
      <p>Photographs from Wikimedia Commons, each with its photographer and licence in ⓘ; text from Wikipedia (CC BY-SA 4.0), sentences chosen; positions from <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a> (CC0). The map is made with <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> (public domain) and shows India's boundary as India draws it.</p>

      <h2>🧩 Chess</h2>
      <p>Puzzles from the <a href="https://database.lichess.org/" target="_blank" rel="noreferrer">Lichess puzzle database</a> (CC0). Move rules by chess.js (BSD-2-Clause, Jeff Hlywa). Pieces by Cburnett from Wikimedia Commons (BSD licence).</p>

      <h2>✏️ Puzzles and 👁️ illusions</h2>
      <p>Every puzzle board is made on your phone by Tarang's own code, and has exactly one answer. The illusions are drawn by code too; what each says was written by Claude (Anthropic's AI), and links to its Wikipedia article.</p>

      <h2>🎻 Music learning</h2>
      <p>Questions are made by Tarang from music-theory tables. Swara spelling, keys, scales, the raag list and the tanpura and string synths are adapted from Violin Sheet (MIT, same author). The ten thaats and their Western equivalents follow Wikipedia's <a href="https://en.wikipedia.org/wiki/Thaat" target="_blank" rel="noreferrer">"Thaat"</a> article.</p>

      <h2>👂 Ear training</h2>
      <p>Every sound is synthesised in your browser, and every question is computed from the same music-theory tables (swaras, intervals, thekas, the raags' aroh and avroh from Violin Sheet), so no answer is typed in by hand.</p>

      <h2>🎻 Violin</h2>
      <p>The fingerboard cards are computed, not typed in: first-position fingering (Western G D A E or Indian Pa Sa Pa Sa tuning) from Violin Sheet, and every swara and note name from the same theory tables as Learn. The notes are synthesised in your browser.</p>

      <h2>😂 Jokes</h2>
      <p>Written by Claude (Anthropic's AI) for Tarang, and labelled "by Claude" on every card. The "a bit naughty" ones only appear if you choose that in Settings.</p>

      <h2>📜 Poems</h2>
      <p>Public-domain poems, line for line from <a href="https://wikisource.org/" target="_blank" rel="noreferrer">Wikisource</a>, with slips of the transcription put right from the scanned page. Hindi: Kabir, Rahim, Tulsidas, Surdas, Mirabai, Vrind, Bihari, Raidas, Nanak and others, from कविता-कौमुदी (1918), रहीम-कवितावली (1926), भ्रमरगीत-सार (1926) and कबीर वचनावली. English: Tagore's Gitanjali (1912) and his Songs of Kabir, Dickinson, Shakespeare, Teasdale, Frost, Stevenson, Blake, Yeats, Whitman and others. Each card links to its page.</p>
      <p>The meanings in simple Hindi were written by Claude (Anthropic's AI) for Tarang and say so on the card. They aren't from the books.</p>

      <h2>🎞️ Songs</h2>
      <p>Which film song is in which raag, with its film, composer and singers, comes from Wikipedia's lists of film songs based on ragas (CC BY-SA 4.0); each card's ⓘ names the list. The notes of the raag are played by the app itself. There are no recordings and no lyrics here: a song's link opens a search on YouTube.</p>

      <h2>🌙 Tales</h2>
      <p>Public-domain books from <a href="https://www.gutenberg.org/" target="_blank" rel="noreferrer">Project Gutenberg</a>, in their own words: Æsop's Fables in V. S. Vernon Jones's English (1912), Tolstoy's Fables for Children translated by Leo Wiener (1904), Kahlil Gibran's The Madman (1918), and Mulla Nasruddin from The Turkish Jester, translated by George Borrow (1884).</p>

      <h2>🎬 Clips</h2>
      <p>Performance videos from Wikimedia Commons, each under the free licence on its own page (public domain, CC0, CC BY or CC BY-SA; shown on the card and in ⓘ), streamed from Wikimedia. Plus a short hand-picked list of videos from the artists' and labels' own YouTube channels: nothing is loaded from YouTube until you tap play, then it plays in YouTube's privacy-enhanced mode (youtube-nocookie.com), with no sign-in. YouTube's terms apply to those.</p>

      <h2>🎛️ Instruments and Make</h2>
      <p>All sounds are synthesised in your browser (Web Audio); there are no recordings. The tabla synth, taal table and tanpura come from Violin Sheet (MIT). Thekas are the traditional ones.</p>

      <h2>🤟 Sign language (ASL)</h2>
      <p>Every sign video is an unmodified file from <a href="https://aslsignbank.com" target="_blank" rel="noreferrer">ASL Signbank</a> (ASL Signbank, 2026), and each card's ⓘ links to its entry. Reference: Hochgesang, J. A., Crasborn, O., &amp; Lillo-Martin, D. (2017–2026). ASL Signbank. <a href="https://doi.org/10.6084/m9.figshare.9741788" target="_blank" rel="noreferrer">doi:10.6084/m9.figshare.9741788</a>.</p>
      <p>The videos are licensed <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a> (<a href="https://aslsignbank.com/about/conditions/" target="_blank" rel="noreferrer">Signbank's conditions</a>): non-commercial use, share alike. They are not covered by Tarang's MIT licence. Lessons and meanings come from Sign Practice (same author). Tarang never describes how a sign is made; the video is the reference.</p>
      <p>A video can only show a sign. Signing with Deaf people, or a Deaf-led class, is how a sign language really becomes yours.</p>

      <h2>Fonts</h2>
      <p>The treble clef and accidentals use a small subset of Noto Music (SIL Open Font License 1.1). Facts and years are set in Bricolage Grotesque, Hindi verse in Tiro Devanagari Hindi, English verse and tales in Goudy Bookletter 1911, paintings in Newsreader and places in Alegreya Sans (all SIL Open Font License 1.1).</p>
    </div>
  );
}
