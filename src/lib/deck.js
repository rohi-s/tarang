// Which item of a pack comes next: one you haven't had yet, until you've had them all; then the ones from
// longest ago. Pure. What was swiped past doesn't count as had (readCard), so it can come again.
//
// state.met: deck name → item ids, the latest last. A card belongs to a deck through data.deck.

const KEEP = 3000;

/** The items of `list` to pick from. ctx: { met, recent: ids of the last cards in this session }. */
export function fresh(list, deck, ctx = {}) {
  const now = list.filter((x) => !ctx.recent?.has(x.id));
  const usable = now.length ? now : list;
  const order = new Map((ctx.met?.[deck] || []).map((id, i) => [id, i]));
  const unseen = usable.filter((x) => !order.has(x.id));
  if (unseen.length) return unseen;
  return [...usable].sort((a, b) => order.get(a.id) - order.get(b.id)).slice(0, Math.ceil(usable.length / 2));
}

/** What a card showed, by id. */
export const itemIds = (card) => [card?.data?.item?.id, card?.data?.track?.id, card?.data?.painting?.id].filter(Boolean);

/** The card was read: its items go to the end of their deck. */
export function meetItems(state, card) {
  const deck = card?.data?.deck;
  const ids = itemIds(card);
  if (!deck || !ids.length) return state;
  const met = (state.met?.[deck] || []).filter((id) => !ids.includes(id));
  return { ...state, met: { ...state.met, [deck]: [...met, ...ids].slice(-KEEP) } };
}
