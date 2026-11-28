// The chat page's own parts in the serious design (Sean 2026-11-27, from the boards in user/mockups/navira-redesign):
// the choices of a question as the home page's flat colour cells, each with a white line drawing (option o3, "תאי צבע");
// the marks under a conversation's title; the conversation's own notes as a ledger's entries (the chat states board,
// option o2); the place of the list of conversations at the window's left edge (its look option o4's box, "תמליל
// ממוספר"); and helpers that let a card or a panel leave as well as come. The page itself is
// views/chat.tsx, which switches these in when look is "serious"; their look is in public/serious-chat.css. Nothing here
// knows about conversations.
import React, { useEffect, useLayoutEffect, useState } from "react";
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
export type Chip = { key: string; text: string; name?: boolean; dot?: string };
export function TitleChips({ chips }: { chips: Chip[] }) {
  if (!chips.length) return null;
  return (
    <div className="sch-chips">
      {chips.map((c) => (
        <span key={c.key} className={`sch-chip${c.name ? " name" : ""}`}>
          {c.dot === "run" ? <Turning size={15} /> : c.dot && <span className={`sch-st ${c.dot}`} aria-hidden="true" />}
          {c.name ? <bdi>{c.text}</bdi> : c.text}
        </span>
      ))}
    </div>
  );
}

// A note of the conversation's own as an entry in a ledger (Sean 2026-11-28, the chat states board, option o2 "יומן עם
// שוליים"): its kind in the margin in small capitals after a square of its colour (tone: what is needed in yellow, a
// switch of AI in blue, a fault in red, an end in grey, something set right in green), or the flower turning while
// something is at work (mark), its words beside it, and a thin rule over it; it rises in as it comes
// (serious-chat.css, .sch-ln).
export type Tone = "need" | "swap" | "bad" | "done" | "ok" | "run";
export function Ledger({ kind, tone = "need", mark, className = "", children, ...rest }: Omit<React.HTMLAttributes<HTMLDivElement>, "className"> & {
  kind: React.ReactNode; tone?: Tone; mark?: React.ReactNode; className?: string;
}) {
  return (
    <div className={`sch-ln ${tone}${className ? ` ${className}` : ""}`} {...rest}>
      <b className="sch-ln-k">{mark}<span>{kind}</span></b>
      <div className="sch-ln-w">{children}</div>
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
// closes, marked closing, so it can leave as it came. With ms 0 (the cute design) it goes with open, as before.
export function useClosing(open: boolean, ms: number): [boolean, boolean] {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open || !shown) return;
    const timer = setTimeout(() => setShown(false), !ms || still() ? 0 : ms);
    return () => clearTimeout(timer);
  }, [open, shown, ms]);
  if (!ms) return [open, false];
  return [open || shown, shown && !open];
}

// The list of conversations at the window's left edge in a wide window, always open (Sean 2026-11-27, the drawer that
// widened out of a rail in the margin dropped: "בוא נוותר על הדבר הזה שזה כאילו סגור ותעשה את זה רגיל פשוט שזה מתחבר
// ללמעלה"). While the page shows, <html> says so (data-sch-side), and the header's rule reaches on to the window's edge
// over the list, so the list's hairline and the rule are one frame (serious-chat.css). It hangs from the rule (Sean
// 2026-11-27: "כשאני עובר לטאב הזה וחוזר ממנו החלק הזה אמור להפתח ולהסגר עם אנימציה ... ולהיות ממש חלק ממנו"): as the
// page comes the rule draws on to the edge and the list unrolls down from it; as the page goes the list rolls back up
// into the rule, and the rule draws back into its start ("out", until it has). The page is gone by then, so what rolls
// up is a copy of the list left where it stood for the moment it takes (rollUp). on: a wide window in the serious
// design; otherwise nothing is said.
const ROLL_MS = 320;
let drawingBack: ReturnType<typeof setTimeout> | undefined;
export function useSideList(on: boolean) {
  // Before the page is painted, so the rule and the list start together; and its undoing while the list still stands.
  useLayoutEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    clearTimeout(drawingBack);
    root.setAttribute("data-sch-side", "");
    // When the site opens on this page the header builds itself in (build-in.ts), cut to its own box while it does, so
    // the rule's reach past that box would only show once the cut ends, already drawn (Sean 2026-11-27: on a refresh
    // "האנימציה של הקו למעלה קופצת"). It waits for the header's frame to have drawn across, and draws on from there.
    requestAnimationFrame(() => {
      const head = document.querySelector<HTMLElement>(".s-top-row");
      const wipe = head?.getAnimations().find((a) => !("animationName" in a) && (a.effect as KeyframeEffect | null)?.getKeyframes().some((k) => "clipPath" in k));
      if (!head || !wipe?.effect) return;
      const left = Number(wipe.effect.getComputedTiming().endTime) - (Number(wipe.currentTime) || 0);
      head.animate([{ scale: "0 1" }, { scale: "1 1" }], { pseudoElement: "::after", duration: 420, delay: Math.max(0, left), easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" });
    });
    return () => {
      const list = document.querySelector<HTMLElement>(".chat > .threads.sch-side");
      if (list && !still()) rollUp(list);
      root.setAttribute("data-sch-side", "out");
      drawingBack = setTimeout(() => root.removeAttribute("data-sch-side"), still() ? 0 : ROLL_MS + 200);
    };
  }, [on]);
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
