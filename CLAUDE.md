# Comet: notes for Claude

Comet (until 2027-01-02 "Tarang", तरंग, "wave"; only what people see was renamed, the repo, its address and all storage keys keep the old name on purpose: another address would lose the saved progress) is a phone-first PWA: a full-screen swipe feed that replaces doomscrolling
with cards that leave you a little better (music learning, chess puzzles, an instrument, public-domain
music and art, positive facts). It's for wanting to scroll, not for practising. The starting plan is
[docs/PLAN.md](docs/PLAN.md): a direction, not a spec. Decisions below override it.

## The user
- In India. English, Hindi, Hinglish. Explain plainly and give the why behind choices.
- Android phone first; on the laptop only in the browser (no desktop app).
- Also built Violin Sheet (`~/violin-taal-practice`, public repo rohi-s/violin-sheet). Copy/adapt ideas
  and code from it into this repo; never import across repos at runtime. **Never copy anything from its
  gitignored files** (CLAUDE.local.md, hub.config.json: hub address, keys, logins).

## How to work
- Phases one at a time; propose a short plan and wait for OK before a new phase.
- Logic lives in pure modules (`src/lib`, `src/modules/*/{gen,chess,parse,scales}.js`) with Node tests.
- Before saying something works: `npm test`, then `npm run build && npm run check:ui` (headless
  Firefox at 412×915), and look at the screenshots.
- **Never play sound on the speakers in tests.** check-ui gives Firefox no audio server
  (`PULSE_SERVER`/`PIPEWIRE_REMOTE` point nowhere), sets `media.volume_scale` to 0, and the app starts muted.
- After a deploy, also load the live site headless (several fresh profiles, `?only=puzzle` etc.):
  the slow real network found a service-worker bug the fast local server never showed.
- Service worker (`public/sw.js`): stores only complete downloads, fetches on its own behalf (not
  tied to the page's request), hashed `/assets/` are final. Change the cache name if old caches
  could hold bad data.
- Keep this file up to date with decisions and preferences.

## Decisions
- **Sa is a setting, default D; scales/keys are a core learning topic.** Never hard-code D: every
  card, the keyboard and the tanpura read `settings.sa` (any of 12, `SA_CHOICES` in `src/lib/music.js`).
  Sargam ↔ Western follows the chosen Sa and is spelled for the key (F♯ in D major, not G♭).
- Key/scale/thaat tables were copied and trimmed from Violin Sheet (lib/notation.js, lib/staffText.js,
  data/reference.js), not written from memory. Raag data: `src/data/raags.js` (copied from VS).
- Learn questions mix keys, leaning to easy ones (tier 1: C G D A F and relative minors) until mastered
  (≥3 right and ≥75%); then harder tiers open. Missed questions come back 6–10 cards later.
- Feed: one random mix of every kind (music, puzzles, signs, art…) unless the user picks one; mood weights (Sharp/Chill/Mix) × like factor, 10% floor per kind, never 3 of a kind in a row,
  muted: sound-only kinds still appear (half as often) as a "this needs sound, 🔊 Turn sound on" card
  so the user knows they exist (user's ask; Play and Make open as they are), a gentle break card at 20 min then every 25. No streaks, no badges.
- React 19 + Vite 7, plain CSS, hash routes, `base: "./"` so the same build works at `/tarang/` on
  GitHub Pages. Hosted at https://rohi-s.github.io/tarang/ (public repo rohi-s/tarang, MIT);
  `.github/workflows/pages.yml` runs the tests, builds and deploys on every push to main.
- Everything stays on the phone (localStorage `tarang.state.v1`). No accounts, no tracking.
- `?only=<kind>` and `?learn=<question type>` URL params show one kind (for checks and screenshots).
  If that kind isn't ready (pack not loaded, or it needs sound while muted) a stand-in learn card
  shows and is swapped when it becomes possible. `?variant=` picks a Play instrument, a Make variant
  or a Sign card type. `?silent` holds the audio engine's output at zero even after "Sound on"
  (check-ui always adds it; use it for device tests too).
- **Teach, not only test** (user's ask): Learn mixes in 💡 teach cards (key, swaras, scale, thaat,
  raag, taal: `src/modules/learn/teach.js`; a raag is drawn as a way up and down, `RaagPath`, a taal as a
  circle, `TaalWheel`, and what sounds lights up), ~45% early then ~30%. Each has a `followUp` quiz that
  `readCard` queues as a "quick check" 6–10 cards later. Sign cards work the same way.
- **Swiped past is not read** (user's ask): a teach card counts only once it stayed on screen for `readMs`
  (3 to 9 s by its length, app in front) or something on it was tapped. `seeCard` only counts views;
  `readCard` meets the topics and queues the quick check. Never ask about a card that was only seen.
  `forgetUnread` cleaned progress from before this once (`stats.onlyRead`); answers were all kept.
- Instruments (Play): sargam keyboard, kalimba, tabla, glide, each in all the room of the card (`Stage` in
  `play/controls.jsx`). `openMuted` in the module entry: muted, Play and Make show themselves, light up
  silently, and "Turn sound on" answers the first touch. The tabla are two drums from above; which stroke
  belongs to which part and hand is in `play/strokes.js`, which also colours the taal grid (left, right,
  both hands). Play along lights the parts and the bol that sound. Make: a taal grid (theka, edit
  matras) and a pentatonic raag melody grid. All synthesised; tabla synth/taal table from Violin
  Sheet. Timing uses the lookahead sequencer in `src/lib/sequencer.js`.
- **🤟 Sign (ASL)** from the user's Sign Practice (`~/sign-language`, rohi-s/sign-practice):
  `npm run import:signs` (`scripts/import-signs.mjs ~/sign-language`) copies its lesson data and the
  Signbank videos (sha256-checked against its verified.js) into `public/packs/asl.json` and
  `public/media/asl/<gloss id>.mp4` (~35 MB, 169 files). Its rules apply here: every video is an
  unmodified ASL Signbank file, **CC BY-NC-SA 4.0 (non-commercial, share alike, not under our MIT)**,
  cite "(ASL Signbank, 2026)" with the full reference and link each card to its entry; **never
  describe how a sign is made** (only meaning, Hindi word, lesson); no AI-made sign images; point to
  Deaf teachers. Signs are met on "new sign" cards in lesson order; only met signs/letters are
  quizzed; fingerspelling starts after 8 letters. Videos are fetched whole (blob) so the service
  worker can keep them (own cache `tarang-signs-v1`, not capped). Don't read its CLAUDE.local.md.

## Content rules
- Real, properly licensed content only. Check each source's licence **on its own site**; show credits
  in the app (each card's ⓘ, and the Credits page). Never invent facts or quotes, no AI-written
  "facts", never transcribe copyrighted music. Learn questions are generated from theory tables.
- Sources in use (verified):
  - Chess: Lichess puzzle database, CC0 → `public/packs/chess.json` (`npm run pack:chess`).
    chess.js BSD-2-Clause. Cburnett pieces from Commons under BSD (multi-licensed; BSD chosen),
    `public/pieces/LICENSE`.
  - Listen: recordings and paintings from Wikimedia Commons, licence read from each file's metadata
    and only an allowlist accepted (PD, PDM, CC0, CC BY, CC BY-SA) → `public/packs/listen.json`
    (`npm run pack:listen`, or `-- --paintings-only`). "Why it matters" = first sentences of the
    English Wikipedia article (CC BY-SA 4.0). Commons metadata HTML is cleaned by
    `scripts/commons-text.mjs` (hidden QuickStatements copies, Wikidata icons).
  - Spark: Wikipedia feeds (Did you know, picture of the day; births dropped), fetched in the
    browser once a day with `Api-User-Agent`; photos only with a free Commons licence.
  - Poems: Wikisource, public-domain texts only (author dead 60+ years, India's term, and published
    before 1930), each card links its page.
  - Songs: Wikipedia's lists of film songs based on ragas, CC BY-SA 4.0. Never lyrics, never recordings.
  - Tales: Project Gutenberg, public-domain books, their own words.
  - Look: pictures from Commons (allowlist as above); words from Wikipedia (CC BY-SA 4.0) and the Cleveland Museum of Art's
    Open Access texts (CC0), sentences chosen, never rewritten. **No Amrita Sher-Gil**: free in India, probably not in the US.
  - Places: photographs from Commons, words from Wikipedia, positions from Wikidata (CC0), outlines from Natural Earth (public
    domain, the file with India's own view of its boundary: keep that one).
  - Clips: Commons videos (same licence allowlist as Listen); YouTube videos only from the artist's or
    label's own channel, embedded (YouTube's terms), never downloaded or re-hosted.
  - Noto Music font subset, OFL 1.1 (`src/assets/fonts/`).
- Not used: AIC images (its IIIF server refuses non-browser clients), Met search API (deprecated).
- **Never spoof a browser User-Agent or otherwise get around a site's block.** If a source refuses
  automated clients, use another source. Be polite with Wikimedia: one request at a time, ~1/s,
  back off on 429, identify the app in the User-Agent (with the repo link, as Wikimedia asks).

## Run things
```sh
npm install
npm run dev            # http://127.0.0.1:5180
npm test               # node --test, pure modules
npm run build          # dist/ (service worker gets the asset list)
npm run check:ui [-- /some/dir]   # headless phone-size check + screenshots (after build), in three Firefoxes at once
                       # ONLY="ear|poems" runs the sections with that in their name, SHARD="0/1" all in one browser
                       # DIST=/other/dir serves another build folder (e.g. while dist/ is busy), PORT=… beside another run
node scripts/shoot.mjs # quick pictures of single cards, for looking at a design
npm run pack:chess     # streams the Lichess CSV (needs `zstd`), stops when the bands are full
npm run pack:listen    # polite Commons + Wikipedia fetch, ~2 min
npm run import:signs   # ASL data + videos from ~/sign-language (Sign Practice)
npm run pack:spark     # DYK archive, unusual articles, dated pictures, instruments (~5 min)
npm run pack:poems     # public-domain poems from Wikisource; pack:songs film songs and raags; pack:tales fables from Gutenberg
npm run pack:look      # paintings; pack:places places. CACHE=<folder> so that a rerun asks nothing twice
npm run pack:clips     # Commons music videos + oEmbed-checked YouTube list
```

## Git
- Commits as `rohit <63877756+rohi-s@users.noreply.github.com>`. Real commits at milestones, after
  checking with the user. No backdated or padded history.
- Scan for secrets and personal details before every commit.
- Pushing to main publishes the app (Pages workflow), so push only what's been tested.

## Known limits
- Audio isn't cached for offline (streams from Commons). Spark needs a connection for the day's first load.
- Sign videos are cached as you see them; new signs need a connection the first time.
- Listen: a 60 s taste, then "Keep listening" (full piece, seek bar, ±10 s). Music keeps playing
  with the screen off (`stopAll({ background: true })` spares it; lock-screen controls via Media
  Session); swiping away pauses it. Instruments and drones still stop when the screen goes off.
- Not yet built: see "Next (agreed direction)" below; hub sync.

## Next (agreed direction, 2026-12-14; plan only, build phase by phase after OK)
- **ASL only.** Don't add ISL alongside it (different languages; the user wants one for now).
- **Hinglish only where a concept is explained** (teach cards, explanations), not the whole UI.
  Hinglish means Roman script ("samjhao"), not Devanagari. Built: generators put `hi: { explain }` /
  `hi: { body }` next to the English, from the same computed values (shared words in
  `src/lib/hinglish.js`); sourced English text (raag notes, mood, time) stays as it is. A per-card
  "Hinglish mein samjhao" chip (`components/Hinglish.jsx`), default from Settings → Explanations.
  Sign cards have none (meanings, not concepts). A test checks every type has Hinglish with no gaps.
- "Knew it / Was a guess": no button looks selected until the learner taps one; a line says how the
  app counted it ("You took 12 s, so it counts as a guess for now").
- Staff accidentals (`components/Staff.jsx`): Noto Music at 32px, baseline 4 units under the line or
  space (measured: centres ♭'s bowl, ♯ and ♮). At 24px B♭ read as C♭ and sharps sat low.
- **📜 Poems** (`src/modules/poem/`, tested): `npm run pack:poems` → `public/packs/poems.json`, 498 poems (240 Hindi, 258
  English) read line for line from Wikisource, never retyped. Which Hindi verses, and their meaning in simple Hindi
  (Claude's words, and the card says so), are in `scripts/hindi-picks.mjs`. `layVerse` in `poem/make.js` finds the largest
  letters that fit and halves a doha's lines at the metre's pause. **No Ghalib**: the only typed Devanagari text is Sardar
  Jafri's edition of 1958 (Jafri d. 2000). `?variant=<id|hi|en|poet>`.
- **🎞️ Songs** (`src/modules/song/`, tested): `npm run pack:songs` → `songs.json`, 167 film songs in 33 raags, picked in
  `scripts/song-picks.mjs` (what was left out, and why, stands at its top). Never add lyrics. Raags close to each other are
  never offered as wrong answers (`NEAR`). `?variant=guess|shelf|<raag>|guess-<raag>|<song id>`.
- **🌙 Tales** (`src/modules/tale/`, tested): `npm run pack:tales` → `tales.json`, 116 tales, picked and divided into pages in
  `scripts/tale-picks.mjs`; the words are the book's. `?variant=aesop|tolstoy|gibran|nasreddin|<id>`.
- **🎬 Clips** (built, user chose "both"): `npm run pack:clips` (`scripts/build-clips-pack.mjs`) →
  `public/packs/clips.json`: free-licensed performance videos from Commons (licence read from each
  file's page, allowlist; 30 s–10 min; 240p fallback on slow networks) + a hand-picked list of videos
  from artists', festivals' and labels' own YouTube channels, each checked with oEmbed (title/channel as
  returned; `titleParts` splits them for the card). Raags, bhajans, old film songs and violin come up far
  more often than pop and rock (`BOOST` in `make.js`). A YouTube cover is words on colour.
  Sound "required". **Nothing loads before a tap**: no YouTube thumbnail; the tap inserts a
  youtube-nocookie embed (no sign-in), removed on swipe/mute/stop. `?silent` never loads YouTube and
  plays Commons videos muted. `?only=clip&variant=commons|youtube|india|<id>`.
- **Local activity log** (user's ask, built): `src/lib/activity.js` (pure, tested) + `src/activity/tracker.js`.
  One record per card/page view in IndexedDB `tarang-activity` (store `views`, kept 400 days): kind,
  type, topics, ms on screen (app in front only), idleMs, acts (answers with time, likes, saves, ⓘ,
  touches, listenMs even with the screen off, skips < 2 s). Settings → Export my activity / Clear.
  To analyse: phone on USB with the app open → `npm run activity:pull` (writes `activity/`, gitignored:
  personal) → `npm run activity:report -- activity/<file>.json`. "No tracking" means nothing is sent
  anywhere, not "nothing is recorded". When listing phone pages over CDP, filter to Comet's URL: never
  print the user's other tabs.
- **Seeing isn't learning** (built, `src/lib/memory.js`, tested): per topic in `stats.memory`.
  A teach card only *meets* a topic (level 0). A sure right answer (fast, < 8 s, or "Knew it") raises
  the level at most once a day; level 2 = learned ✓ = remembered on two different days; next checks
  after 1, 3, 7, 16, 35, 90 days. A right guess (slow, or "Was a guess") doesn't count and comes back
  in the same sitting and the next day. Wrong: −2 levels, "slipped" if it had been learned. Teach
  cards: "Got it" / "Not sure yet" moves the quick check later/sooner. Due topics come back as
  review cards (chip "review") on Learn/Sign turns (`review`/`reviewPrefixes` on a module). Each
  answer shows a note on what it did ("Remembered! It comes back tomorrow…").
- **👂 Ear training** (built, `src/modules/ear/`, tested): kind `ear`, sound "required" (muted it
  shows as a "needs sound" card). Types: swara after Sa, komal/shuddha, phrase dictation (tap the
  swaras; Sa given), taal from its theka, raag from aroh+avroh, intervals, major/minor chord; plus
  teach cards that play a new swara/komal pair first. Everything synthesised and computed from the
  tables (answers never typed in). Swara sets open as earlier ones are mastered: (Sa) R G P → m D N →
  komal + tivra Ma; komal questions open with the second set. Plays once by itself when the card comes
  on screen; answer time counts from when the sound ends. Tanpura drone on by default (off lasts the
  session). Topics `ear-sw:` `ear-ks:` `ear-taal:` `ear-raag:` `ear-int:` `ear-mm:` are memory topics
  with reviews. `?only=ear&variant=<type>` (e.g. `ear-phrase`, `teach-ear-swara`).
- 🌱 "What you've learned" card (`src/modules/you/`): made by the feed at most once per 20 h, 6+
  cards into a session, only when there's something to say; growth only (learned ✓ this week, by
  family, remembered once, due, still tricky, puzzle level change from `chess.history`).
  `?only=you` shows it. Personalise as much as possible.
- **✨ Spark widened** (built): `npm run pack:spark` (`scripts/build-spark-pack.mjs`, polite Wikimedia)
  → `public/packs/spark.json`: DYK archive hooks (last 6 months, sorted music/science/dark/history/
  weird by keywords), Wikipedia:Unusual articles (teaser → "What is it?" → article's first sentences),
  "guess the year" (Commons featured historical pictures, year from the gallery; decade options),
  "which instrument" (lead picture + extract; memory topic `inst:` with reviews). Dark facts stay as
  text; no pictures of bodies/executions; sexual violence, suicide, genocide left out entirely.
  Adult (not grim) items are flagged and shown only with the "a bit naughty" setting. Free Commons
  licences only; utm_* stripped from thumbnail links. `?only=spark&variant=hook|unusual|year|instrument`.
  "Born on this day" stays dropped (dull).
- **😂 Jokes** (built): `src/data/jokes.js`, written by Claude, labelled "by Claude" on every card;
  English + Hinglish; kinds music/chess/desi/tech/science/dark/life; naughty = innuendo, never explicit,
  never about a group. Settings → Jokes: Clean (default) / A bit naughty. Tap for the punchline;
  😂/🙂/😐 tilt the kinds (`state.jokes`, `modules/joke/pick.js`).
- **🎻 Violin fingerboard** (built, step 6; `src/modules/violin/`, tested): where each swara sits in
  **first position**, in many keys (Sa changes per question, so scales are learned on the fingerboard;
  keys open like Learn: C G D A F first). Settings → Violin tuning: **Western G D A E (user's, default)**
  or Indian Pa Sa Pa Sa (follows Sa). Fingering copied/trimmed from Violin Sheet `lib/fingering.js`.
  Types: vn-find (tap the spot; Western name shown as a hint until the key is mastered), vn-hear
  (Sa then a note; sound), vn-name (a lit spot: which swara?), teach-vn-string (your Sa, one string),
  teach-vn-key (a new key's scale). A note sits on 1–2 spots (4th finger = next open string): both are
  right. Memory topic per pitch `vn:<w|i+Sa>:<midi>` (reviews), keys `vnkey:`; komal/tivra join after
  12 spots are mastered. Teach cards meet everything they show (`data.meets`, handled in `seeCard`).
  **Later (user's ask): third position too** (`FIRST_POS_SEMIS` in fingering.js is the one limit).
- **Only what you want** (user's ask, built): the one button at the top (`components/Choose.jsx`) opens the moods and
  "Only one thing": a kind, or one variant of it. A module says what it covers with `about` and `variants`
  (`[id, label, which card types]`; a test wants `about` for every kind). `settings.only` → `onlyOf()` in
  `feed/next.js`: reviews and missed questions of other kinds wait, missed ones of this kind come back after 4 cards.
- **👂 Ear training has a screen** (user's ask, built): `#/ear`, `components/EarPractice.jsx`, exercises and
  choices in `modules/ear/practice.js`. "Play or sing it" hears one note with the microphone
  (`audio/useMicPitch.js`, `lib/pitch.js`): only after a tap, only while that exercise is open, worked out on the
  phone, never recorded, kept or sent. An octave off still counts; within 25 cents, held for 0.7 s. It shares the memory topics.
- **Nothing twice until all are seen**: decks (`lib/deck.js`), one per kind, kept in the state.
- **Facts are posters** (`modules/spark/Fact.jsx`): one sentence as large as fits, on a ground by its subject. A year is
  guessed on a ruler (`Year.jsx`), and how far off is said plainly. Jokes are ink on yellow. Each kind looks like
  itself: no shared card look, no small caps line above everything.
- **✏️ Games** (`src/modules/game/`, tested): `?only=game&variant=crowns-4` (type and level). Boards live in
  `state.game.boards`, an unfinished one may come back within 3 days. Every generator needs a step solver, and tests
  prove that each board has one answer and that steps alone finish it.
- **🔢 Sudoku** has its own card (`SudokuCard.jsx`). `sudoku` is 6 by 6, `sudoku9` full size: both are "sudoku" to the feed and
  the chooser. Full boards come from `sudoku-boards.js` (`node scripts/build-sudoku.mjs [seconds] [per level] [seed]`), and
  each deal turns, mirrors and renames one. Levels go by the hardest step needed: 2, 3, 5, 6 of `sudokuStep`. "Step" may
  only rule numbers out (`off`); those are kept in the board's `out`. Points: `progress.js`.
- **🧮 Maths** (`src/modules/maths/`, tested): `?only=maths&variant=sprint|trick|quick`, a shortcut (`sq5`, `ask-sq5`) or a kind of question
  (`speed`). All made by code from a seed. `tests/maths-read.mjs` reads every "a = b" that a card can say and works it out again without the
  app's code, so write sums the way it can read them. Levels and the best round: `state.maths`.
  **Every answer is judged where it can be seen** (user's ask: "it just jumps to the next one"): right and "Show me" stay until a new tap in
  the shortcuts; in rapid fire they stand 0.7 s and 1.9 s with the clock stopped (`SHOW_MS`). "=" judges a number with too few digits.
- **Touch** (`src/lib/touch.js`, tested; user's ask: "I tap an answer and the screen goes scrolling"): the feed moves only after 30 px on
  something you tap (18 px elsewhere), a finger that slips less than that has tapped, and a tap counts only for the button the finger was
  put down on. A tapped answer never moves: give it the class `opt` (CardShell keeps it still) or keep room for the explanation yourself; `data-keep`
  on a thing that takes all the room it can get.
  Buttons that come up where something was being tapped wait a moment (`components/calm.js`, `Go` in maths). Try boards with real touches.
- **More games**: `mines` (opens without a guess), `pictures` (82 drawn ones, none twice until all were had), `cages`, `bridges`, `bowls` (merging, cannot be lost).
  A new one needs an entry in `GAMES` with `sign` and `progress`, and its board, rule and ending in `GameCard.jsx`.
- **📌 The shelf** (`components/Shelf.jsx`, pure part `lib/shelf.js`, tested): pinned cards, then saved ones. Android takes a sideways
  swipe from the edge as Back but gives the page a hold and an up-and-down drag, so that is the gesture; Back closes the list. On a
  game the half circle keeps to the margin, so it takes no taps from the board. Boards of pinned and saved cards are never dropped.
- **👁️ Illusions** (`src/modules/illusion/`, tested): `?only=illusion&variant=ponzo`. A question first, then the finding,
  and a slider that takes it apart. Chromium ignores `touch-action` on shapes inside an SVG, so a non-passive
  `touchmove` listener holds the feed while a piece is dragged.
- **🔭 Space** (`src/modules/space/`, tested): `npm run pack:space` → `public/packs/space.json`, 171 pictures from esahubble.org
  and esawebb.org. CC BY 4.0, and ESA asks for the **full credit, visible, not behind a link**: it stands under the picture
  and in the zoom. Never a date more exact than the distance (`startOf`). What happened on Earth is in `events.js`, each
  with its Wikipedia article; check a new one there first. Pictures ESA doesn't own are left out by the script.
- **🖼️ Look** (`src/modules/look/`) and **📍 Places** (`src/modules/place/`), tested: 346 paintings (112 from India), 325 places (122
  in India). `scripts/look-picks.json` and `places-picks.json` name the sentences by how they begin; `scripts/polite.mjs` is the
  shared Wikimedia client. India's map takes one tap, the world's two (the first comes closer). `?variant=india|world|<Wikidata id>`.
- **Zoom** (`components/Zoom.jsx`): any picture full screen. The credit in it is never cut.
- Content with a copyright problem may only ever be a local, gitignored pack for the user's own phone. Never here.
- **A preview before every push** with new content (user's rule): pictures, or the phone over USB
  (`adb reverse tcp:PORT tcp:PORT`, then `http://localhost:PORT/`, where the microphone works too).
- Offline improvements: later.
