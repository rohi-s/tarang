# Tarang: notes for Claude

Tarang (तरंग, "wave") is a phone-first PWA: a full-screen swipe feed that replaces doomscrolling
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
- Feed: mood weights (Sharp/Chill/Mix) × like factor, 10% floor per kind, never 3 of a kind in a row,
  sound-only kinds skipped when muted, a gentle break card at 20 min then every 25. No streaks, no badges.
- React 19 + Vite 7, plain CSS, hash routes, `base: "./"` so the same build works at `/tarang/` on
  GitHub Pages. Hosted at https://rohi-s.github.io/tarang/ (public repo rohi-s/tarang, MIT);
  `.github/workflows/pages.yml` runs the tests, builds and deploys on every push to main.
- Everything stays on the phone (localStorage `tarang.state.v1`). No accounts, no tracking.
- `?only=<kind>` and `?learn=<question type>` URL params show one kind (for checks and screenshots).
  If that kind isn't ready (pack not loaded, or it needs sound while muted) a stand-in learn card
  shows and is swapped when it becomes possible.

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
  - Spark: Wikipedia feeds (on-this-day births, Did you know, picture of the day), fetched in the
    browser once a day with `Api-User-Agent`; photos only with a free Commons licence.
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
npm run check:ui [-- /some/dir]   # headless phone-size check + screenshots (after build)
npm run pack:chess     # streams the Lichess CSV (needs `zstd`), stops when the bands are full
npm run pack:listen    # polite Commons + Wikipedia fetch, ~2 min
```

## Git
- Commits as `rohit <63877756+rohi-s@users.noreply.github.com>`. Real commits at milestones, after
  checking with the user. No backdated or padded history.
- Scan for secrets and personal details before every commit.
- Pushing to main publishes the app (Pages workflow), so push only what's been tested.

## Known limits (phase 1)
- Audio isn't cached for offline (streams from Commons). Spark needs a connection for the day's first load.
- Not yet built: Make cards, more instruments, "You" cards from Violin Sheet, hub sync, sign language,
  Hinglish UI.
