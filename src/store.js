// The app store: pure state (lib/state.js) kept in localStorage on this device only.
import { useSyncExternalStore } from "react";
import { initialState, migrate } from "./lib/state.js";

const KEY = "tarang.state.v1";
let state = load();
const subs = new Set();
let saveTimer = null;

function load() {
  try { return migrate(JSON.parse(localStorage.getItem(KEY) || "null")); } catch { return initialState(); }
}

/** Apply a pure change: dispatch((s) => toggleLike(s, card)). */
export function dispatch(fn) {
  const next = fn(state);
  if (next === state) return;
  state = next;
  subs.forEach((f) => f());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  }, 250);
}

export const getState = () => state;
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useStore = () => useSyncExternalStore(subscribe, getState, getState);

// flush on hide so nothing is lost when Android kills the app
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      clearTimeout(saveTimer);
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* */ }
    }
  });
}
