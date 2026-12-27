// A finger is never quite still. What is a tap, what is a swipe, and whose tap it is: decided here, once for the whole feed.
//
// The browser scrolls as soon as a finger has moved a few pixels, takes the tap away with it, and in a feed that snaps
// from card to card the smallest flick then turns the page. So (user's ask, 2026-12-27: "it feels like I tap an answer
// and the screen goes scrolling"): the feed moves only once the finger has clearly gone up or down, and until then a tap
// is a tap, also when the finger slipped a little. And a tap belongs to what the finger was put down on: a button that
// comes up under a finger already on the glass is not pressed by letting go.

export const SLIP = 30; // px a finger may slip on something you tap; about 5 mm
export const START = 18; // px before the feed follows a finger anywhere else
export const LONG = 700; // ms: after this it was a rest, not a tap
export const SWIPE = 45; // px: from here on a swipe that moved nothing is made good
export const FLICK = 0.3; // px a ms: as fast as this it means "the next one", however short it was

const CONTROL = "button, [role=button]";
const TAPPED = `${CONTROL}, .gm-board, [data-tap]`; // where a finger comes to tap: keys, answers, boards
const OWN = "input, select, textarea, a"; // these know themselves what to do with a finger

/** Does the feed follow a finger that has gone dy up or down? */
export const follows = (dy, tapped) => Math.abs(dy) > (tapped ? SLIP : START);

/** Was it still a tap? far: the furthest it got from where it was put down. */
export const isTap = (far, ms) => far <= SLIP && ms < LONG;

/** Does a finger that comes down here scroll? Not on a board or a pad that keeps it for itself (touch-action: none). */
function scrolls(e, feed) {
  for (let x = e.target; x && x !== feed; x = x.parentElement) if (getComputedStyle(x).touchAction === "none") return false;
  return true;
}

/**
 * Watch over the touches in the feed. Returns what ends it. Times are the touches' own (timeStamp): on a busy phone the page
 * hears of them late, and a quick flick would look slow.
 */
export function steady(feed) {
  let t = null; // the finger on the glass
  const from = new Map(); // pointer: the control it was put down on
  const control = (e) => e.target.closest?.(CONTROL) || null;

  // Holding back the first bit of a movement has a price. A short flick starts its scroll so late that the feed snaps back,
  // and a browser may not scroll at all until the finger has been lifted. Both are made good here: the card is turned.
  // Told by its place and not "one further", so that it can never be two.
  const turn = ({ top, dy, inner, innerTop }, flick) => setTimeout(() => {
    const h = feed.firstElementChild?.getBoundingClientRect().height || feed.clientHeight, gone = Math.abs(feed.scrollTop - top);
    if ((inner && inner.scrollTop !== innerTop) || gone > (flick ? h / 2 : 1)) return;
    feed.scrollTo({ top: Math.max(0, Math.round(top / h) - Math.sign(dy)) * h, behavior: "smooth" });
  }, 140);

  const press = (e) => { if (from.size > 20) from.clear(); from.set(e.pointerId, control(e)); };
  const start = (e) => {
    if (e.touches.length > 1) { t = null; return; } // two fingers: a picture is being made larger
    const { clientX: x, clientY: y } = e.touches[0];
    t = e.target.closest?.(OWN) ? null : { x, y, far: 0, at: e.timeStamp, on: control(e), tapped: !!e.target.closest?.(TAPPED), free: false };
    if (t) Object.assign(t, { dy: 0, own: !scrolls(e, feed), top: feed.scrollTop, inner: e.target.closest?.(".card-body"), innerTop: e.target.closest?.(".card-body")?.scrollTop });
  };
  const move = (e) => {
    if (!t) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (e.defaultPrevented) t.own = true; // a board is drawing with it
    t.dy = y - t.y;
    if (t.free) return;
    t.far = Math.max(t.far, Math.hypot(x - t.x, y - t.y));
    if (follows(y - t.y, t.tapped)) t.free = true; // from here on it is the feed's
    else if (e.cancelable) e.preventDefault();
  };
  const end = (e) => {
    const was = t;
    t = null;
    if (was?.free && !was.own && Math.abs(was.dy) > SWIPE) turn(was, Math.abs(was.dy) / (e.timeStamp - was.at) > FLICK);
    // a finger that slipped gets no click from the browser, so it gets one here; one that lay still has its own coming
    if (!was || was.free || was.far < 3 || !was.on || !isTap(was.far, e.timeStamp - was.at) || !e.cancelable) return;
    e.preventDefault();
    if (!was.on.isConnected || was.on.disabled) return;
    was.on.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1, clientX: was.x, clientY: was.y }));
  };
  const cancel = () => { t = null; };
  // detail 0: Enter or space on a focused button, or a click from a script
  const click = (e) => { const on = control(e); if (e.detail && on && from.has(e.pointerId) && on !== from.get(e.pointerId)) { e.stopPropagation(); e.preventDefault(); } };

  const list = [["pointerdown", press, true], ["click", click, true], ["touchstart", start, { passive: true }], ["touchmove", move, { passive: false }], ["touchend", end, { passive: false }], ["touchcancel", cancel, { passive: true }]];
  for (const [name, f, how] of list) feed.addEventListener(name, f, how);
  return () => { for (const [name, f, how] of list) feed.removeEventListener(name, f, how); };
}

/**
 * Keep what was tapped where it is: when an answer brings its explanation, the card grows downwards, and only as far as
 * there is no more room below does it move up. body: the card's body, on: the button that was tapped. What takes the
 * room it can get, such as the violin's fingerboard (data-keep), would grow at that moment: it stays as large as it was.
 */
export function keepStill(body, on) {
  const y = on.getBoundingClientRect().top;
  for (const x of body.querySelectorAll("[data-keep]")) x.style.maxHeight = `${x.getBoundingClientRect().height}px`;
  requestAnimationFrame(() => {
    if (!on.isConnected) return;
    body.style.removeProperty("--still");
    body.classList.add("still");
    const free = body.clientHeight - contentHeight(body), want = y - on.getBoundingClientRect().top;
    body.style.setProperty("--still", `${Math.max(0, Math.min(free, want))}px`);
  });
}
const contentHeight = (body) => {
  const p = getComputedStyle(body);
  return parseFloat(p.paddingTop) + parseFloat(p.paddingBottom) + [...body.children].reduce((a, c) => a + c.getBoundingClientRect().height, 0);
};
