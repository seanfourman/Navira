// Saving on its own, so nothing on the site needs a Save button: a moment after the last change, and at once when
// the thing is left (a window closed, a page changed) with a change still waiting.
import React, { useEffect, useRef, useState } from "react";
import { useApp } from "./app";

export type SaveState = "" | "saving" | "saved" | { error: unknown };

// value is what to save, compared as JSON; save sends it, and throws when it fails. Nothing is saved until ready,
// and the first value once ready is taken as what is there already. Saves go one after another, never two at
// once, so each one starts from where the last left off. The state is for SaveNote.
export function useAutoSave<T>(value: T, save: (value: T) => Promise<unknown>, { ready = true, wait = 700 }: { ready?: boolean; wait?: number } = {}) {
  const [state, setState] = useState<SaveState>("");
  const key = JSON.stringify(value);
  const saved = useRef<string>();
  const waiting = useRef<{ value: T; key: string } | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const send = useRef(save);
  send.current = save;
  const run = (v: T, k: string) => {
    queue.current = queue.current.then(async () => {
      setState("saving");
      try {
        await send.current(v);
        saved.current = k;
        setState("saved");
      } catch (error) {
        setState({ error });
      }
    });
  };
  // A change still waiting, sent now.
  const flush = () => {
    const w = waiting.current;
    waiting.current = null;
    if (w && w.key !== saved.current) run(w.value, w.key);
  };
  useEffect(() => {
    // No longer ready (an editor closed): what was waiting goes now.
    if (!ready) { flush(); return; }
    if (saved.current === undefined) { saved.current = key; return; }
    // Changed back to what was saved: nothing waits any more.
    if (key === saved.current) { waiting.current = null; return; }
    waiting.current = { value, key };
    const timer = setTimeout(flush, wait);
    return () => clearTimeout(timer);
  }, [key, ready]);
  // Left with a change still waiting: sent now, with nobody left to show how it went.
  useEffect(() => flush, []);
  return state;
}

// Saving shows nothing while it goes well; only a save that failed says so, in red, until the next try. all: it says
// how it goes the whole time, that all is saved or that it saves (the Navira where window's head).
// In Navira the words stand between two short uprights, as the corner notice's do, green with a tick drawn before
// them, or red with a cross when the save failed (Sean's pick of 2026-11-28, "המסגרת של הפינה", serious-parts.css);
// while it saves, the same note dims, and the tick draws itself again once it is saved.
export function SaveNote({ state, all = false }: { state: SaveState; all?: boolean }) {
  const { t, err, look } = useApp();
  const failed = typeof state === "object" && state ? state : null;
  if (!failed && !all) return null;
  const tone = failed ? "bad" : state === "saving" ? "saving" : "on";
  const mark = look === "serious" && (
    <svg key={tone} className="save-mark" viewBox="0 0 16 16" aria-hidden="true">
      <path d={failed ? "M4.5 4.5l7 7M11.5 4.5l-7 7" : "M3.5 8.5l3 3 6-7"} pathLength={1} />
    </svg>
  );
  if (failed) return <span className="save-note bad" role="alert">{mark}{t("common.saveFailed", { error: err(failed.error) })}</span>;
  return <span className={`save-note ${tone}`} role="status">{mark}{t(state === "saving" ? "serious.parts.saving" : "serious.parts.saved")}</span>;
}
