# Tarang: plan (draft, 2026-12-13)

*Tarang* (तरंग) means "wave". It's a phone app that replaces Instagram doomscrolling with a
feed that leaves you a little better after every swipe. It is for times when you want to scroll,
not practise: learn something small, play something, hear something beautiful, feel good.

This is the starting plan agreed in chat. Treat it as a direction, not a spec: question it,
improve it, and confirm changes with the user.

## The feel
- Full-screen cards, swipe up for the next one, like Reels or Shorts. Double-tap = ❤️ like,
  🔖 = save to a collection.
- **Sound on or off:** a 🔇 toggle. When muted, sound cards switch to a silent version (captions,
  visual puzzles, "tap to hear") or are skipped, so the feed still flows in silence.
- **Mood:** 🧠 Sharp (more learning and puzzles) · 😌 Chill (more listening and art) · 🎲 Mix.
  The feed mixes card kinds by mood and likes, and never shows the same kind three times in a row.
- **Endless and offline:** content packs download on Wi-Fi, and much content is generated on the
  fly (note quizzes, rhythms, raag questions never run out).
- **No guilt:** no streaks to lose, no red badges. An optional card after ~20 min: "Nice session.
  Keep going, or go play the violin for real?"
- Phone first (Android). Fun, never boring, positive and inspiring.

## Card kinds (each one is a module)
| Kind | Examples | Sound |
|---|---|---|
| 🎻 Learn: music | name this note on a staff, which raag has komal Ga and Ni, what does this symbol mean, hear a phrase and pick its sargam; missed ones come back later (spaced repetition) | optional |
| 🎧 Listen | 30–60 s of a great public-domain recording over a public-domain painting, one line on why it matters, tap for the full piece | yes, with a silent version |
| 🧩 Puzzle | chess puzzles (Lichess, ~6M), mini logic grids, fix the wrong note, finish the rhythm | silent |
| 🥁 Play | an instrument pops up: tabla pads, kalimba, handpan, sargam keyboard, tanpura to improvise over, theremin | yes |
| 🎛️ Make | 4-bar beat grid, a melody from 5 swaras, raag jam (drone, and only notes that fit); save what you make | yes |
| ✨ Spark | on-this-day music history, how-the-violin-works facts, sourced quotes from musicians, a painting and its story | silent |
| 💪 You | progress from Violin Sheet ("Day 12 of Wohlfahrt No.1, 60 → 88 BPM"), first vs latest take | optional |
| 🤟 Later | sign language (sign of the day, fingerspelling quick-fire) from the user's sign-language app, and whatever the user adds next | — |

**Modules must be plug-ins:** a module declares its card kinds and how to make cards (from a pack
or generated), so a new subject never touches the feed engine.

## Content: real and correctly licensed only
- **Music:** public-domain recordings, e.g. Musopen (free to reuse, they ask for courtesy credit;
  many are also on Wikimedia Commons).
- **Art:** public-domain images from museum open-access collections (the Met, Art Institute of Chicago).
- **Facts:** Wikipedia's featured-content and "On this day" feeds (CC BY-SA: credit them).
- **Chess:** the Lichess puzzle database (database.lichess.org).
- **Music learning:** ideas and data from Violin Sheet (`~/violin-taal-practice`, public repo
  rohi-s/violin-sheet), e.g. `src/sheet/lib/notation.js`, `lib/readingGen.js`, `data/reference.js`
  (raags), `data/course/`. Copy or adapt; don't import across repos at runtime.
- **Instruments:** synthesized with Web Audio, or freely licensed samples.
- Check every source's licence **on its own site** before shipping, and show credits in the app.
  Never invent facts or quotes, never use AI-generated "facts", never transcribe copyrighted music.

## Tech (proposed; confirm with the user)
- Phone-first PWA: React + Vite, plain CSS, pure JS logic modules with Node tests, service worker
  for offline, IndexedDB for packs, likes and saves. Later, an Android WebView shell like Violin Sheet's.
- **Sync** (later phase): through the user's always-on home hub that Violin Sheet already uses
  (`~/violin-taal-practice/server/hub.mjs`). That also gives Tarang the user's Violin Sheet
  progress and recordings. Private hub details are in that repo's gitignored `CLAUDE.local.md` /
  `hub.config.json`; never copy them into this repo.

## Build order
1. **Feed and basics:** swipe feed, like/save, mute, mood, and 4 card kinds (note quiz, listen,
   fun fact, chess puzzle). Usable every day.
2. **Play and make:** instruments, beat and melody makers.
3. **Your music:** hub sync, Violin Sheet "You" cards, missed questions return.
4. **More modules:** sign language, and whatever comes next.
