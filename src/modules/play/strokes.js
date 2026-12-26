// Where each tabla stroke is played, seen from above: the zones of the two drums. Pure.
// dayan (right hand): na on the rim, tin on the open skin, tun in the middle of the black spot · bayan (left hand):
// ge on the skin, ka with the flat hand on the black spot. Dha and Dhin are both hands at once.
export const ZONES = {
  na: ["na"], tin: ["tin"], tun: ["tun"], ge: ["ge"], ka: ["ka"],
  dha: ["na", "ge"], dhin: ["tin", "ge"], ta: ["na"],
};

/** Which hand plays it: "right" (dayan), "left" (bayan) or "both". */
export function handOf(stroke) {
  const z = ZONES[stroke] || [];
  const left = z.some((x) => x === "ge" || x === "ka"), right = z.some((x) => x !== "ge" && x !== "ka");
  return left && right ? "both" : left ? "left" : "right";
}
