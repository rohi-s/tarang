// The illusions: what is asked, what the finger does, and what is known. Pure data, words by Claude (the credits
// say so), kept to what the linked Wikipedia articles say and careful where science hasn't settled it.
//
// ask + options + truth: a question with buttons. ask + set: the eye sets something with the slider first.
// set: { min, max, truth, starts, off(value) → share it is off by, say(percent, more) → the verdict }
import { EBB, FIN, POG } from "./geometry.js";

const share = (truth) => (v) => (v - truth) / truth;
const wiki = (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

export const ILLUSIONS = [
  {
    id: "muller-lyer", name: "Müller-Lyer illusion", look: ["#1f463c", "#f8edd4", "#ff9166", "#1f463c"],
    ask: "Slide until the lower line is as long as the upper one.",
    set: { min: 90, max: 250, truth: FIN.upper, starts: [112, 236], off: share(FIN.upper), say: (pct, more) => `You made it ${pct}% too ${more ? "long" : "short"}.` },
    tool: "Swing the fins round",
    why: "Perhaps we read the fins as corners, nearer and further away; perhaps the eye takes in line and fins as one. It has been argued about since 1889 and isn't settled.",
  },
  {
    id: "ebbinghaus", name: "Ebbinghaus illusion", look: ["#2c2a63", "#f3f0ff", "#ffab4a", "#8f8ad8"],
    ask: "Slide until the two orange circles are the same size.",
    set: { min: 13, max: 39, truth: EBB.r, starts: [16, 36], off: share(EBB.r), say: (pct, more) => `You made it ${pct}% too ${more ? "big" : "small"}.` },
    tool: "Send the others away",
    why: "The eye judges a size by its company: among big circles a circle looks small. How near the others stand matters too, and not only how big they are.",
  },
  {
    id: "ponzo", name: "Ponzo illusion", look: ["#23384f", "#fbf3df", "#ff9d6b", "#b9a684"],
    ask: "Which bar is longer?", options: ["Upper", "Lower", "The same"], truth: 2,
    found: "Both bars are equally long.",
    tool: "Bring the upper bar down",
    why: "The rails seem to run into the distance, and a bar that seems further away is taken to be bigger. That is the best-known explanation, and not the only one.",
  },
  {
    id: "cafe-wall", name: "Café wall illusion", look: ["#4a2c1d", "#f6ead3", "#ffb84d", "#8f8880"],
    ask: "Are the rows level, or do they lean?", options: ["Level", "They lean"], truth: 0,
    found: "Every row is level. The orange lines are straight.",
    tool: "Slide every other row",
    why: "The lean comes from the shifted tiles and the thin grey joints between them: with the tiles in line it is gone, shifted the other way it turns round. The name comes from the tiled wall of a café in Bristol.",
  },
  {
    id: "hering", name: "Hering illusion", look: ["#133a5e", "#eaf3fb", "#ffd34e", "#6fa8dc"],
    ask: "Are the two yellow lines straight?", options: ["Straight", "They bulge"], truth: 0,
    found: "Both are perfectly straight.",
    tool: "Fold the rays together",
    why: "Where lines cross at a narrow angle, the eye seems to see the angle wider than it is, and that bends the straight ones. Ewald Hering thought so in 1861; why the eye should do it is still argued about.",
  },
  {
    id: "checker", name: "Checker shadow illusion", look: ["#3b4a5a", "#f1f5f8", "#ffd34e", "#58b583"],
    ask: "Which square is the darker grey?", options: ["A", "B", "The same"], truth: 2,
    found: "A and B are exactly the same grey.",
    tool: "Carry square A over to B",
    why: "Seeing isn't measuring light: we allow for the shadow and see the colour the board must have. In daily life that is the more useful answer.",
  },
  {
    id: "poggendorff", name: "Poggendorff illusion", look: ["#0f4650", "#fbf3df", "#ffd34e", "#d9774a"],
    ask: "One line runs behind the strip. Slide its right end to where it should come out.",
    set: { min: -80, max: 80, truth: 0, starts: [-62, 62], off: (v) => v / (POG.x[1] - POG.x[0]), say: (pct, more) => `Too ${more ? "high" : "low"}, by ${pct}% of the strip's width.` },
    tool: "Make the strip see-through",
    why: "Most people let the line come out too low; the yellow one shows where it really runs. Narrow angles look wider than they are, which explains a part of it, and the rest is still argued about.",
  },
  {
    id: "kanizsa", name: "Illusory contour", label: "Kanizsa triangle", look: ["#7d2447", "#fdeee2", "#ffd34e", "#f2a7b5"],
    ask: "Is the triangle in the middle darker than the ground around it?", options: ["Darker", "The same"], truth: 1,
    found: "It is the same colour, and nobody drew it.",
    tool: "Turn the three discs",
    why: "The gaps fit together so well that the brain sees something lying on top, with edges of its own. Turn the discs, and there is nothing left to lie on top.",
  },
  {
    id: "grid", name: "Grid illusion", label: "Scintillating grid", look: ["#000000", "#ffffff", "#ffd34e", "#7d7d7d"],
    ask: "Let your eyes wander over the grid. How many of the dots are black?", options: ["None", "Some of them"], truth: 0,
    found: "Every dot is white, whichever you look at.",
    tool: "Close the window to one crossing",
    why: "The dark dots only turn up where you aren't looking, and a crossing by itself shows none. Nerve cells in the eye that dim their neighbours were long given as the reason, but that doesn't cover everything.",
  },
  {
    id: "contrast", name: "Contrast effect", label: "Same grey", look: ["#2d3a4a", "#f1f5f8", "#ffd34e", "#808080"],
    ask: "The bar across the middle: is it one grey from end to end?", options: ["One grey", "It changes"], truth: 0,
    found: "It is one grey from end to end.",
    tool: "Cover the background",
    why: "Next to dark a grey looks lighter, next to light it looks darker. The eye passes on differences more than amounts.",
  },
  {
    id: "zollner", name: "Zöllner illusion", look: ["#472f70", "#fff0c9", "#ffd34e", "#b79af0"],
    ask: "Do the long lines run side by side, or lean together?", options: ["Side by side", "They lean"], truth: 0,
    found: "They are all exactly side by side.",
    tool: "Turn the short strokes",
    why: "The long lines seem to turn away from the strokes that cross them at a narrow angle; straight across, the strokes do nothing. Friedrich Zöllner described it in 1860, and the café wall is a relative of it.",
  },
  {
    id: "white", name: "White's illusion", look: ["#23454a", "#f1f5f4", "#ffd34e", "#808080"],
    ask: "Which grey pieces are darker?", options: ["Left", "Right", "The same"], truth: 2,
    found: "All of them are the same grey.",
    tool: "Push them together",
    why: "The left pieces border mostly on white and should look darker for it, and yet they look lighter. So contrast with the neighbours can't be the whole story, and several explanations are still in play.",
  },
  {
    id: "jastrow", name: "Jastrow illusion", look: ["#2c5a4d", "#fdf2dd", "#f6c069", "#e79a52"],
    ask: "Two pieces of toy railway. Which one is longer?", options: ["Upper", "Lower", "The same"], truth: 2,
    found: "They are the same piece twice.",
    tool: "Lay one on the other",
    why: "The short inner edge of the upper piece lies right beside the long outer edge of the lower one, and the eye seems to compare those two. That is one of several competing explanations.",
  },
  {
    id: "tables", name: "Shepard tables", look: ["#24506b", "#fdf3e1", "#ff9d6b", "#f0cd8c"],
    ask: "Would the left table top fit exactly on the right one?", options: ["Yes, exactly", "No"], truth: 0,
    found: "It fits exactly. Both tops are one and the same shape.",
    tool: "Carry the left top over",
    why: "We can't help seeing tables in a room, and a side that runs away from us is taken to be longer than it is drawn. Knowing better doesn't switch it off, as Roger Shepard remarked, who published it in 1990.",
  },
  {
    id: "fraser", name: "Fraser spiral illusion", look: ["#1f3f6e", "#f5f1e6", "#ffd34e", "#7f9dbf"],
    ask: "Follow one of the cords with your eye. Does it wind inwards?", options: ["It winds inwards", "It is a ring"], truth: 1,
    found: "They are rings, one inside the other.",
    tool: "Untwist the cords",
    why: "Every little stroke leans a bit, and the eye adds the leaning up along the whole cord. The yellow line is a true circle, drawn on one of the rings.",
  },
].map((x) => ({ ...x, label: x.label || x.name.replace(" illusion", ""), url: wiki(x.name) }));

export const illusionById = (id) => ILLUSIONS.find((x) => x.id === id);

/** What to say about the eye's own setting. */
export function verdict(set, value) {
  const off = set.off(value);
  const pct = Math.round(Math.abs(off) * 100);
  return pct < 2 ? "Right, to within a hair. Few eyes manage that." : set.say(pct, off > 0);
}
