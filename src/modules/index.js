// Card-kind modules. Each declares its kind, whether it needs sound, when it's ready, and how to make
// a card's data. A new subject is a new entry here: the feed engine never changes.
//
// about, variants: for "only this" (components/Choose.jsx). A variant is [id, label, which card types it covers]; the id
// reaches make() as ctx.variant, and the third says which missed questions may come back under it.
//
// sound: "none" (silent) · "optional" (works muted) · "variant" (has a silent version) · "required"
// openMuted: a "required" one that shows itself while muted, with its own "Turn sound on"
import { lazy } from "react";
import { makeLearn, reviewLearn, REVIEW_PREFIXES as LEARN_REVIEWS } from "./learn/gen.js";
import { packs } from "../packs.js";
import { fresh } from "../lib/deck.js";
import { pick, pickWeighted } from "../lib/rng.js";
import { PENTA_RAAGS, randomMelody, thekaCols } from "./make/patterns.js";
import { makeSign, reviewSign, REVIEW_PREFIXES as SIGN_REVIEWS } from "./sign/gen.js";
import { makeEar, reviewEar, REVIEW_PREFIXES as EAR_REVIEWS } from "./ear/gen.js";
import { pickJoke } from "./joke/pick.js";
import { makeClip } from "./clip/make.js";
import { makePoem } from "./poem/make.js";
import { makeTale } from "./tale/make.js";
import { makeSong, reviewSong, REVIEW_PREFIXES as SONG_REVIEWS } from "./song/make.js";
import { makeLook } from "./look/make.js";
import { makePlace } from "./place/make.js";
import { makeViolin, reviewViolin, REVIEW_PREFIXES as VIOLIN_REVIEWS } from "./violin/gen.js";
import { makeSpace } from "./space/make.js";
import { makeGame } from "./game/make.js";
import { makeIllusion } from "./illusion/make.js";
import { makeMaths, reviewMaths, REVIEW_PREFIXES as MATHS_REVIEWS } from "./maths/make.js";
import { makeSpark, reviewSpark, REVIEW_PREFIXES as SPARK_REVIEWS } from "./spark/make.js";

export const MODULES = [
  {
    id: "learn", emoji: "🎻", label: "Learn", sound: "optional",
    about: "Keys, scales, thaats and raags",
    variants: [
      ["swara-western", "Swara names", /western/], ["keysig", "Key signatures", /^key/], ["scale", "Scales", /^scale/], ["thaat", "Thaats", /^thaat/],
      ["raag", "Raags", /^raag/], ["taal", "Taals", /^taal/], ["staff-note", "Reading notes", /^staff/], ["transpose", "Transposing", /^transpose/],
    ],
    ready: () => true,
    make: (rng, ctx) => makeLearn(rng, ctx, ctx.variant),
    // a topic due for a review (lib/memory.js) comes back as a quiz on exactly that topic
    reviewPrefixes: LEARN_REVIEWS,
    review: (rng, ctx, topic) => reviewLearn(rng, ctx, topic),
    Card: lazy(() => import("./learn/LearnCard.jsx")),
  },
  {
    id: "puzzle", emoji: "🧩", label: "Puzzle", sound: "none",
    about: "Chess at your level",
    ready: () => !!packs.chess?.puzzles?.length,
    make: (rng, ctx) => {
      const all = packs.chess.puzzles;
      const r = ctx.chessRating || 1000;
      const near = all.filter((p) => Math.abs(p[3] - r) <= 150 && !ctx.recent.has(p[0]));
      const row = pick(rng, near.length ? near : all);
      return { row };
    },
    Card: lazy(() => import("./puzzle/PuzzleCard.jsx")),
  },
  {
    id: "spark", emoji: "✨", label: "Spark", sound: "none",
    about: "Odd facts, guess the year",
    variants: [["hook", "Did you know"], ["unusual", "Unusual things"], ["year", "Guess the year"], ["instrument", "Which instrument"]],
    // the built pack (Did you know archive, unusual articles, guess the year, which instrument) and
    // today's Wikipedia feed; ?variant=hook|unusual|year|instrument|dyk|potd shows one kind
    ready: () => !!(packs.sparkPack || packs.spark?.length),
    make: (rng, ctx) => makeSpark(rng, ctx, packs.sparkPack, packs.spark, ctx.variant),
    reviewPrefixes: SPARK_REVIEWS,
    review: (rng, ctx, topic) => reviewSpark(rng, topic, packs.sparkPack),
    Card: lazy(() => import("./spark/SparkCard.jsx")),
  },
  {
    id: "listen", emoji: "🎧", label: "Listen", sound: "variant",
    about: "Music with a painting",
    ready: () => !!packs.listen?.tracks?.length,
    make: (rng, ctx) => {
      const { tracks, paintings } = packs.listen;
      const track = pick(rng, fresh(tracks, "listen", ctx));
      const pool = paintings.filter((p) => p.region === track.region);
      const painting = pick(rng, fresh(pool.length ? pool : paintings, "listen", ctx));
      return { track, painting, deck: "listen" };
    },
    Card: lazy(() => import("./listen/ListenCard.jsx")),
  },
  {
    id: "play", emoji: "🥁", label: "Play", sound: "required", openMuted: true,
    about: "Small instruments to play",
    variants: [["sargam-keyboard", "Keyboard"], ["kalimba", "Kalimba"], ["tabla", "Tabla"], ["glide", "Glide"]],
    ready: () => true,
    make: (rng, ctx) => (PLAY_INSTRUMENTS.find((x) => x.id === ctx.variant) || pickWeighted(rng, PLAY_INSTRUMENTS, (x) => x.weight)).make(),
    Card: lazy(() => import("./play/PlayCard.jsx")),
  },
  {
    id: "make", emoji: "🎛️", label: "Make", sound: "required", openMuted: true,
    about: "Your own beat or melody",
    variants: [["taal", "Beats"], ["melody", "Melodies"]],
    ready: () => true,
    make: (rng, ctx) => {
      if (ctx.variant ? ctx.variant === "melody" : rng() < 0.5) {
        const raag = pick(rng, PENTA_RAAGS);
        return { variant: "melody", label: "Melody", raag: raag.id, cols: randomMelody(rng, 8, 6), bpm: 80, withTabla: true };
      }
      const taal = pickWeighted(rng, GRID_TAAL_WEIGHTS, (x) => x[1])[0];
      return { variant: "taal", label: "Taal", taal, cols: thekaCols(taal), bpm: TAAL_BPM[taal] || 90 };
    },
    Card: lazy(() => import("./make/MakeCard.jsx")),
  },
  {
    id: "sign", emoji: "🤟", label: "Sign", sound: "none",
    about: "Signs, letters, spelling",
    variants: [["signs", "Signs", /sign$|watch/], ["letters", "Letters", /letter/]],
    ready: () => !!packs.asl?.signs?.length,
    make: (rng, ctx) => {
      const [teach, quiz] = { signs: ["teach-sign", "sign-watch"], letters: ["teach-letter", "sign-letter"] }[ctx.variant] || [];
      if (!teach) return makeSign(rng, ctx, packs.asl, ctx.variant);
      const order = rng() < 0.4 ? [teach, quiz] : [quiz, teach];
      return makeSign(rng, ctx, packs.asl, order[0]) || makeSign(rng, ctx, packs.asl, order[1]);
    },
    reviewPrefixes: SIGN_REVIEWS,
    review: (rng, ctx, topic) => reviewSign(rng, packs.asl, topic),
    Card: lazy(() => import("./sign/SignCard.jsx")),
  },
  {
    // 👂 ear training: synthesised, so it needs sound (muted, it shows as "this needs sound")
    id: "ear", emoji: "👂", label: "Ear", sound: "required",
    about: "Swaras, phrases, raags, taals",
    long: "Ear training", page: "ear", // has a screen of its own: components/EarPractice.jsx
    ready: () => true,
    make: (rng, ctx) => makeEar(rng, ctx, ctx.variant),
    reviewPrefixes: EAR_REVIEWS,
    review: (rng, ctx, topic) => reviewEar(rng, ctx, topic),
    Card: lazy(() => import("./ear/EarCard.jsx")),
  },
  {
    // 😂 jokes written by Claude (labelled on the card); naughty ones only with the setting on
    id: "joke", emoji: "😂", label: "Joke", sound: "none",
    about: "Short ones",
    ready: () => true,
    make: (rng, ctx) => pickJoke(rng, { naughty: ctx.naughty, recent: ctx.recent, met: ctx.met, prefs: ctx.jokes }),
    Card: lazy(() => import("./joke/JokeCard.jsx")),
  },
  {
    // 🎻 where each swara sits on the violin fingerboard (first position), in many keys
    id: "violin", emoji: "🎻", label: "Violin", sound: "optional",
    about: "Swaras on the fingerboard",
    variants: [["vn-find", "Find the place", /find/], ["vn-name", "Name the note", /name/], ["vn-hear", "By ear", /hear/]],
    ready: () => true,
    make: (rng, ctx) => makeViolin(rng, ctx, ctx.variant),
    reviewPrefixes: VIOLIN_REVIEWS,
    review: (rng, ctx, topic) => reviewViolin(rng, ctx, topic),
    Card: lazy(() => import("./violin/ViolinCard.jsx")),
  },
  {
    // 📜 short public-domain poems, read from Wikisource (public/packs/poems.json, npm run pack:poems)
    id: "poem", emoji: "📜", label: "Poem", sound: "none",
    about: "Hindi and English",
    variants: [["hi", "Hindi"], ["en", "English"], ["kabir", "Kabir"], ["rahim", "Rahim"], ["tulsi", "Tulsidas"], ["mira", "Mirabai"], ["shakespeare", "Shakespeare"], ["dickinson", "Emily Dickinson"]],
    ready: () => !!packs.poems?.poems?.length,
    make: (rng, ctx) => makePoem(rng, ctx, packs.poems, ctx.variant),
    Card: lazy(() => import("./poem/PoemCard.jsx")),
  },
  {
    // 🎞️ the raag inside a film song (public/packs/songs.json, npm run pack:songs); ?variant=guess|shelf|<raag>|guess-<raag>|<song>
    id: "song", emoji: "🎞️", label: "Song", sound: "optional",
    about: "Film songs and their raags",
    variants: [["guess", "Which raag is it", /guess/], ["shelf", "Three songs of a raag", /song/]],
    ready: () => !!packs.songs?.songs?.length,
    make: (rng, ctx) => makeSong(rng, ctx, packs.songs, ctx.variant),
    reviewPrefixes: SONG_REVIEWS,
    review: (rng, ctx, topic) => reviewSong(rng, topic, packs.songs),
    Card: lazy(() => import("./song/SongCard.jsx")),
  },
  {
    // 🌙 fables and tales told in two or three taps (public/packs/tales.json, npm run pack:tales)
    id: "tale", emoji: "🌙", label: "Tale", sound: "none",
    about: "Fables, the ending last",
    variants: [["aesop", "Aesop"], ["tolstoy", "Tolstoy"], ["gibran", "Gibran"], ["nasreddin", "Mulla Nasruddin"]],
    ready: () => !!packs.tales?.tales?.length,
    make: (rng, ctx) => makeTale(rng, ctx, packs.tales, ctx.variant),
    Card: lazy(() => import("./tale/TaleCard.jsx")),
  },
  {
    // 🎬 music videos: free Commons performances + official YouTube videos (load only on tap, no sign-in)
    id: "clip", emoji: "🎬", label: "Clip", sound: "required",
    about: "Performances on video",
    variants: [["raag", "Raags"], ["bhajan", "Bhajans"], ["old", "Old film songs"], ["desi", "Newer Hindi songs"], ["classical", "Western classical"], ["live", "Live"], ["pop", "Pop"], ["rock", "Rock"], ["india", "India, free videos"], ["world", "The world, free videos"]],
    ready: () => !!(packs.clips?.commons?.length || packs.clips?.youtube?.length),
    make: (rng, ctx) => makeClip(rng, ctx, packs.clips, ctx.variant),
    Card: lazy(() => import("./clip/ClipCard.jsx")),
  },
  {
    // 🔭 pictures from the Hubble and Webb telescopes, and the way their light came (public/packs/space.json, npm run pack:space)
    id: "space", emoji: "🔭", label: "Space", sound: "none",
    about: "Hubble and Webb, and how far",
    variants: [["near", "In our galaxy"], ["far", "Beyond it"]],
    ready: () => !!packs.space?.items?.length,
    make: (rng, ctx) => makeSpace(rng, ctx, packs.space, ctx.variant),
    Card: lazy(() => import("./space/SpaceCard.jsx")),
  },
  {
    // ✏️ small logic puzzles made on the phone; ?variant=crowns|line|sudoku|suns, or crowns-4 for one level
    id: "game", emoji: "✏️", label: "Game", sound: "none",
    about: "Small logic puzzles",
    variants: [["crowns", "Crowns"], ["line", "One line"], ["sudoku", "Sudoku"], ["suns", "Suns and moons"], ["mines", "Mines"], ["pictures", "Pictures"], ["cages", "Cages"], ["bridges", "Bridges"], ["bowls", "Jal tarang"]],
    ready: () => true,
    make: (rng, ctx) => makeGame(rng, ctx, ctx.variant),
    Card: lazy(() => import("./game/GameCard.jsx")),
  },
  {
    // 👁️ optical illusions drawn live, to take apart with a finger; ?variant=ponzo etc. (illusion/list.js)
    id: "illusion", emoji: "👁️", label: "Illusion", sound: "none",
    about: "Your eyes, fooled",
    ready: () => true,
    make: (rng, ctx) => makeIllusion(rng, ctx, ctx.variant),
    Card: lazy(() => import("./illusion/IllusionCard.jsx")),
  },
  {
    // 🧮 mental maths, made by code; ?variant=sprint|trick|quick, a shortcut (sq5, ask-sq5) or a kind of question (speed)
    id: "maths", emoji: "🧮", label: "Maths", sound: "none",
    about: "Quick sums and shortcuts",
    variants: [["sprint", "Rapid fire", /sprint/], ["trick", "Shortcuts", /trick|ask/], ["quick", "One against the clock", /quick/]],
    ready: () => true,
    make: (rng, ctx) => makeMaths(rng, ctx, ctx.variant),
    reviewPrefixes: MATHS_REVIEWS,
    review: (rng, ctx, topic) => reviewMaths(rng, ctx, topic),
    Card: lazy(() => import("./maths/MathsCard.jsx")),
  },
  {
    // a painting and what there is to see in it (public/packs/look.json, npm run pack:look); touch it to go in
    id: "look", emoji: "🖼️", label: "Look", sound: "none",
    about: "Paintings to look into",
    variants: [["india", "From India"], ["world", "From the rest of the world"]],
    ready: () => !!packs.look?.paintings?.length,
    make: (rng, ctx) => makeLook(rng, ctx, packs.look, ctx.variant),
    Card: lazy(() => import("./look/LookCard.jsx")),
  },
  {
    // where in the world (or in India) is this? A photograph and a map to tap (npm run pack:places)
    id: "place", emoji: "📍", label: "Place", sound: "none",
    about: "Find it on the map",
    variants: [["india", "In India"], ["world", "In the world"]],
    ready: () => !!packs.places?.places?.length,
    make: (rng, ctx) => makePlace(rng, ctx, packs.places, ctx.variant),
    Card: lazy(() => import("./place/PlaceCard.jsx")),
  },
];

const PLAY_INSTRUMENTS = [
  { id: "sargam-keyboard", weight: 3, make: () => ({ instrument: "sargam-keyboard", label: "Keyboard" }) },
  { id: "kalimba", weight: 2, make: () => ({ instrument: "kalimba", label: "Kalimba" }) },
  { id: "tabla", weight: 2, make: () => ({ instrument: "tabla", label: "Tabla" }) },
  { id: "glide", weight: 2, make: () => ({ instrument: "glide", label: "Glide" }) },
];
const GRID_TAAL_WEIGHTS = [["keherwa", 3], ["dadra", 2], ["teentaal", 2], ["rupak", 1], ["jhaptaal", 1]];
const TAAL_BPM = { keherwa: 90, dadra: 100, teentaal: 110, rupak: 90, jhaptaal: 100 };

export const BREAK = { id: "break", emoji: "🌿", label: "Break", Card: lazy(() => import("./BreakCard.jsx")) };
// 🌱 "What you've learned": made by the feed itself at most once a day (see feed/next.js)
export const YOU = { id: "you", emoji: "🌱", label: "You", Card: lazy(() => import("./you/YouCard.jsx")) };
/** Does this card belong to what was chosen with "only this"? */
export function belongs({ kind, variant }, card) {
  if (card.kind !== kind) return false;
  if (!variant) return true;
  const [, , types] = MODULES.find((m) => m.id === kind)?.variants?.find(([id]) => id === variant) || [];
  return !!types?.test(card.data?.type || "");
}
export const moduleById = (id) => (id === "break" ? BREAK : id === "you" ? YOU : MODULES.find((m) => m.id === id));
