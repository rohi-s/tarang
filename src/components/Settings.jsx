import React, { useEffect, useState } from "react";
import { dispatch } from "../store.js";
import { setSetting } from "../lib/state.js";
import { SA_CHOICES, pretty, swaraToWestern, SWARA_LONG } from "../lib/music.js";
import { T } from "../strings.js";
import { allViews, clearViews } from "../activity/tracker.js";
import { summarize } from "../lib/activity.js";
import { moduleById } from "../modules/index.js";
import { status } from "../lib/memory.js";

const mins = (ms) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : ms < 3600000 ? `${Math.round(ms / 60000)} min` : `${(ms / 3600000).toFixed(1)} h`);

/** Learned ✓ = remembered on two different days (lib/memory.js). */
function MemoryLine({ stats }) {
  const c = { learned: 0, once: 0, met: 0, review: 0 };
  for (const e of Object.values(stats.memory || {})) {
    const st = status(e);
    if (st === "learned") c.learned++;
    else if (st === "once") c.once++;
    else if (st === "met") c.met++;
    else c.review++;
  }
  if (!c.learned && !c.once && !c.met && !c.review) return null;
  return <p className="muted">Memory: {c.learned} learned ✓ · {c.once} remembered once · {c.met} met, not checked yet{c.review ? ` · ${c.review} due for a refresher` : ""}</p>;
}

/** The activity log: what's in it, export it (to study later), or clear it. */
function Activity() {
  const [sum, setSum] = useState(null);
  const [note, setNote] = useState("");
  const load = () => allViews().then((v) => setSum(summarize(v)));
  useEffect(() => { load(); }, []);

  const exportIt = async () => {
    const views = await allViews();
    const json = JSON.stringify({ app: "tarang", kind: "activity", version: 1, exported: new Date().toISOString(), views });
    const name = `tarang-activity-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([json], name, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Tarang activity" }); return; }
    } catch (e) { if (e?.name === "AbortError") return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setNote(`Saved ${name} to your downloads.`);
  };
  const clearIt = async () => {
    if (!window.confirm("Clear the whole activity log on this phone? Your progress and saves stay.")) return;
    await clearViews();
    setNote("Activity log cleared.");
    load();
  };

  const top = sum ? Object.entries(sum.byKind).filter(([k]) => !k.startsWith("page:")).sort((a, b) => b[1].ms - a[1].ms).slice(0, 4) : [];
  return (
    <>
      <h2>Your activity</h2>
      <p className="muted">Tarang notes how long each card stays on screen and what you do there (answers, likes, listening, skips), so the feed can learn what you enjoy. It stays on this phone and is never sent anywhere.</p>
      {sum && (
        <p className="muted small">
          {sum.views} {sum.views === 1 ? "card" : "cards"} over {sum.days} {sum.days === 1 ? "day" : "days"} · {mins(sum.ms)} on screen
          {top.length > 0 && <> · most time: {top.map(([k, v]) => `${moduleById(k)?.label || k} ${mins(v.ms)}`).join(", ")}</>}
        </p>
      )}
      <div className="row-btns">
        <button className="btn ghost" onClick={exportIt}>Export my activity</button>
        <button className="btn ghost" onClick={clearIt}>Clear</button>
      </div>
      {note && <p className="muted small" role="status">{note}</p>}
    </>
  );
}

export default function Settings({ state }) {
  const sa = state.settings.sa;
  const topics = state.stats.topics;
  const known = Object.keys(topics).length;
  return (
    <div className="page-body">
      <a className="back" href="#/">{T.back}</a>
      <h1>Settings</h1>

      <h2>Your Sa</h2>
      <p className="muted">Every card uses it: sargam names, Western spellings, the keyboard and the tanpura. Scale and key questions also mix in other keys, easy ones first.</p>
      <div className="sa-grid" role="radiogroup" aria-label="Sa">
        {SA_CHOICES.map((x) => (
          <button key={x} role="radio" aria-checked={sa === x} className={sa === x ? "on" : ""} onClick={() => dispatch((s) => setSetting(s, "sa", x))}>{pretty(x)}</button>
        ))}
      </div>
      <p className="muted small">With Sa = {pretty(sa)}: {[0, 2, 4, 5, 7, 9, 11].map((i) => `${SWARA_LONG[i]} ${pretty(swaraToWestern(i, sa))}`).join(" · ")}</p>

      <h2>Explanations</h2>
      <p className="muted">How teach cards and the "why" after an answer are written. Every card also has a button to switch just that one.</p>
      <div className="sa-grid lang-grid" role="radiogroup" aria-label="Explanations">
        {[[false, "English"], [true, "Hinglish"]].map(([v, label]) => (
          <button key={label} role="radio" aria-checked={!!state.settings.hinglish === v} className={!!state.settings.hinglish === v ? "on" : ""} onClick={() => dispatch((s) => setSetting(s, "hinglish", v))}>{label}</button>
        ))}
      </div>

      <h2>Violin tuning</h2>
      <p className="muted">For the 🎻 fingerboard cards. Indian tuning follows your Sa (Pa Sa Pa Sa: A D A D when Sa is D).</p>
      <div className="sa-grid lang-grid" role="radiogroup" aria-label="Violin tuning">
        {[["western", "Western · G D A E"], ["indian", "Indian · Pa Sa Pa Sa"]].map(([v, label]) => (
          <button key={v} role="radio" aria-checked={state.settings.tuning === v} className={state.settings.tuning === v ? "on" : ""} onClick={() => dispatch((s) => setSetting(s, "tuning", v))}>{label}</button>
        ))}
      </div>

      <h2>Jokes</h2>
      <p className="muted">Jokes are written by Claude. "A bit naughty" adds some adult double meanings (nothing explicit), and lets through real Spark facts on adult subjects.</p>
      <div className="sa-grid lang-grid" role="radiogroup" aria-label="Jokes">
        {[["clean", "Clean"], ["naughty", "A bit naughty"]].map(([v, label]) => (
          <button key={v} role="radio" aria-checked={state.settings.jokes === v} className={state.settings.jokes === v ? "on" : ""} onClick={() => dispatch((s) => setSetting(s, "jokes", v))}>{label}</button>
        ))}
      </div>

      <h2>Your progress</h2>
      <p className="muted">{state.stats.seen} {state.stats.seen === 1 ? "card" : "cards"} seen · {known} music {known === 1 ? "topic" : "topics"} practised · chess puzzles solved: {state.chess?.solved || 0} (puzzle level {state.chess?.rating || 1000}) · {state.saves.length} saved</p>
      <MemoryLine stats={state.stats} />
      <p className="muted small">Everything stays on this phone. No account, and nothing is sent anywhere.</p>

      <Activity />
    </div>
  );
}
