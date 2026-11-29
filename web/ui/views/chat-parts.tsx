// The chat page's own parts (Sean 2026-11-27, from the boards in user/mockups/navira-redesign): the choices of a
// question as the home page's flat colour cells, each with a white line drawing (option o3, "תאי צבע"); the marks under
// a conversation's title; the flower at work (Turning); the place of the list of conversations at the window's left edge (its look option o4's box, "תמליל ממוספר"); and helpers
// that let a card or a panel leave as well as come. The page itself is views/chat.tsx; their look is in
// public/serious-chat.css. Nothing here knows about conversations.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FlowerLoader } from "../flower-loader";

// The line drawings, loose strokes in a 200 by 200 box drawn as the home page's are (views/home-serious.tsx).
// For the choices, taken in turn: a card, a bell, two pages, a target, a lamp, a flag.
const CHOICE_DRAWINGS = [
  ["M30 62 C76 59 124 59 170 62 C172 88 172 114 170 140 C124 143 76 143 30 140 C28 114 28 88 30 62 Z", "M30 86 C76 90 124 90 170 86", "M48 120 L86 120", "M134 120 L152 120"],
  ["M100 42 C70 42 56 64 56 92 L56 120 L40 142 C80 147 120 147 160 142 L144 120 L144 92 C144 64 130 42 100 42 Z", "M84 152 C88 170 112 170 116 152", "M100 26 L100 42"],
  ["M44 58 L110 58 L136 84 L136 172 L44 172 Z", "M110 58 L110 84 L136 84", "M68 58 L68 30 L138 30 L164 56 L164 146 L136 146", "M62 110 L116 110", "M62 130 L116 130", "M62 150 L94 150"],
  ["M100 36 C138 36 164 62 164 100 C164 138 138 164 100 164 C62 164 36 138 36 100 C36 62 62 36 100 36 Z", "M100 74 C116 74 126 86 126 100 C126 116 114 126 100 126 C84 126 74 114 74 100 C74 86 86 74 100 74 Z", "M100 100 L156 44", "M138 42 L158 42 L158 62"],
  ["M100 28 C72 28 52 48 52 76 C52 98 66 110 76 124 L76 142 L124 142 L124 124 C134 110 148 98 148 76 C148 48 128 28 100 28 Z", "M80 158 L120 158", "M88 174 L112 174", "M100 142 L100 100 L86 86 M100 100 L114 86"],
  ["M56 176 L56 28", "M56 34 C88 22 112 50 150 36 L150 106 C112 120 88 92 56 104"],
];
// A choice's colour, taken in turn as the home page's cells are; yellow is light, its words in ink.
export const CHOICE_TONES = ["s-blue", "s-black", "s-yellow light", "s-green"];

export function ChoiceDrawing({ n }: { n: number }) {
  return (
    <svg className="sch-draw" viewBox="0 0 200 200" aria-hidden="true">
      {CHOICE_DRAWINGS[n % CHOICE_DRAWINGS.length].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

// The marks under a conversation's title: the project, the AI, the documents it made and how it stands, at work with
// the flower lighting leaf by leaf (Turning), waiting or stopped with a dot.
// node: a mark that is more than words, in its place among the others (the files tied to the conversation, chat.tsx
// LinkedFiles).
export type Chip = { key: string; text: string; name?: boolean; dot?: string; node?: React.ReactNode };
export function TitleChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <div className="sch-chips">
      {chips.map((c) => c.node ? <React.Fragment key={c.key}>{c.node}</React.Fragment> : (
        <span key={c.key} className={`sch-chip${c.name ? " name" : ""}`}>
          {c.dot === "run" ? <Turning size={15} /> : c.dot && <span className={`sch-st ${c.dot}`} aria-hidden="true" />}
          {c.name ? <bdi>{c.text}</bdi> : c.text}
        </span>
      ))}
    </div>
  );
}

// Something at work, small, wherever a conversation thinks or works (Sean 2026-11-28: "מה שעשית ב ה' הזה של הטעינה
// עם הפרח והצבעים תשתמש בזה בכל הדברים של השיחות של החשיבה"): Navira's flower as it loads everywhere, its leaves in
// the AI's colours lighting up one after another as it turns slowly (FlowerLoader), at a mark's size, its leaves
// resting a little brighter so they read there (serious-chat.css, .sch-fl). Unseen by screen readers: what holds it
// says what it means.
export const Turning = ({ size = 16 }: { size?: number }) => <FlowerLoader size={size} className="sch-fl" />;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A card that is answered (a question, a request) fades and folds away (serious-chat.css, .sch-settle.out) before the
// line that says how it was settled takes its place; one settled before it was shown is that line at once.
export function Settle({ done, then, children }: { done: boolean; then: () => React.ReactNode; children: React.ReactNode }) {
  const [gone, setGone] = useState(done);
  useEffect(() => {
    if (!done || gone) return;
    const timer = setTimeout(() => setGone(true), still() ? 0 : 320);
    return () => clearTimeout(timer);
  }, [done, gone]);
  if (gone) return <>{then()}</>;
  return <div className={`sch-settle${done ? " out" : ""}`}>{children}</div>;
}

// Whether a panel shown while open is still on the page, and whether it is on its way out: it stays for ms after it
// closes, marked closing, so it can leave as it came.
export function useClosing(open: boolean, ms: number): [boolean, boolean] {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open || !shown) return;
    const timer = setTimeout(() => setShown(false), still() ? 0 : ms);
    return () => clearTimeout(timer);
  }, [open, shown, ms]);
  return [open || shown, shown && !open];
}

// The list of conversations at the window's left edge in a wide window, always open (Sean 2026-11-27, the drawer that
// widened out of a rail in the margin dropped: "בוא נוותר על הדבר הזה שזה כאילו סגור ותעשה את זה רגיל פשוט שזה מתחבר
// ללמעלה"). While the page shows, <html> says so (data-sch-side), and the header's rule reaches on to the window's edge
// over the list, so the list's hairline and the rule are one frame (serious-chat.css). It hangs from the rule (Sean
// 2026-11-27: "כשאני עובר לטאב הזה וחוזר ממנו החלק הזה אמור להפתח ולהסגר עם אנימציה ... ולהיות ממש חלק ממנו"): as the
// page comes the rule draws on to the edge and the list unrolls down from it; as the page goes the list rolls back up
// into the rule, and the rule draws back into its start ("out", until it has). The page is gone by then, so what rolls
// up is a copy of the list left where it stood for the moment it takes (rollUp). on: a wide window; otherwise nothing
// is said.
// shut: closed to the side from its head (Sean 2026-11-28, as ChatGPT's). The list slides out past the window's left
// edge and the rule draws back into its start ("shut"); opened again, the list slides back in and the rule draws on
// again (serious-chat.css). A page that opens with the list shut has no rule past the header at all.
const ROLL_MS = 320;
let drawingBack: ReturnType<typeof setTimeout> | undefined;
export function useSideList(on: boolean, shut = false) {
  const shutNow = useRef(shut);
  shutNow.current = shut;
  const said = useRef(shut);
  // Before the page is painted, so the rule and the list start together; and its undoing while the list still stands.
  useLayoutEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    clearTimeout(drawingBack);
    said.current = shutNow.current;
    if (shutNow.current) root.removeAttribute("data-sch-side");
    else root.setAttribute("data-sch-side", "");
    // When the site opens on this page the header builds itself in (build-in.ts), cut to its own box while it does, so
    // the rule's reach past that box would only show once the cut ends, already drawn (Sean 2026-11-27: on a refresh
    // "האנימציה של הקו למעלה קופצת"). It waits for the header's frame to have drawn across, and draws on from there.
    requestAnimationFrame(() => {
      if (shutNow.current) return;
      const head = document.querySelector<HTMLElement>(".s-top-row");
      const wipe = head?.getAnimations().find((a) => !("animationName" in a) && (a.effect as KeyframeEffect | null)?.getKeyframes().some((k) => "clipPath" in k));
      if (!head || !wipe?.effect) return;
      const left = Number(wipe.effect.getComputedTiming().endTime) - (Number(wipe.currentTime) || 0);
      head.animate([{ scale: "0 1" }, { scale: "1 1" }], { pseudoElement: "::after", duration: 420, delay: Math.max(0, left), easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" });
    });
    return () => {
      // Shut, the list and the rule are gone already.
      if (shutNow.current) { root.removeAttribute("data-sch-side"); return; }
      const list = document.querySelector<HTMLElement>(".chat > .threads.sch-side");
      if (list && !still()) rollUp(list);
      root.setAttribute("data-sch-side", "out");
      drawingBack = setTimeout(() => root.removeAttribute("data-sch-side"), still() ? 0 : ROLL_MS + 200);
    };
  }, [on]);
  // Closed to the side or opened again while the page shows.
  useLayoutEffect(() => {
    if (!on || said.current === shut) return;
    said.current = shut;
    document.documentElement.setAttribute("data-sch-side", shut ? "shut" : "");
  }, [on, shut]);
}

// A copy of the list, over the next page where the list stood, rolling up into the header's rule and then gone. It
// takes no clicks or focus, and its own entrances don't run again (serious-chat.css .sch-ghost).
function rollUp(list: HTMLElement) {
  const room = list.parentElement!.getBoundingClientRect();
  const frame = document.createElement("div");
  frame.className = "chat sch-ghost";
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("inert", "");
  Object.assign(frame.style, { position: "fixed", left: `${room.left}px`, top: `${room.top}px`, width: `${room.width}px`, height: `${room.height}px` });
  const copy = list.cloneNode(true) as HTMLElement;
  frame.append(copy);
  document.body.append(frame);
  const scrolled = list.querySelector(".threads-scroll"), into = copy.querySelector(".threads-scroll");
  if (scrolled && into) into.scrollTop = scrolled.scrollTop;
  const gone = () => frame.remove();
  copy.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: ROLL_MS, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }).finished.then(gone, gone);
}
