// Asking before something is done, one way for the whole site (Sean 2026-11-28, the popups board, "לשאול לפני" option
// ב, "ליד מה שנלחץ"): a bubble hanging from the control that was pressed, and the page left as it is, nothing dimmed.
// Like every dropdown it is attached to what it comes out of, no gap and no point standing off it, and it unrolls out
// of that edge (Sean 2026-11-30, yes to attaching it to the row it comes from). Something that can't be taken back has
// a red edge along the bubble's top and its pill in red, and what it would remove is struck through while it asks.
// Out of a menu, the bubble comes out of the menu's side, level with the row that asked, the menu staying open behind
// it. Cancel takes the focus as it opens, so a key pressed by habit
// does nothing; Escape or Cancel closes it and gives the focus back to the control, and a press anywhere else closes
// it too. Only what happens before the action changes: the action is the caller's, run as it was.
// It is a popover, in the page's top layer, so no box it sits in can clip it; inside a menu (a popover too) it is the
// menu's own, so a press in it leaves the menu open. Its look: public/navira-ask.css; its words: page-text/ask.ts.
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app";
import { Icon } from "./kit";

// What it asks: the question, what it is about (a name, set apart so a Latin one keeps its own direction), a line on
// what follows, and the action's pill, its words and its icon. danger: something that can't be taken back.
export type AskWords = { question: string; what?: string; note?: string; go: string; icon?: string; danger?: boolean };
// What would be removed, struck through while it asks: an element, or a way to find it from the control.
export type Strike = React.RefObject<HTMLElement> | ((control: HTMLElement) => Element | null | undefined);

// How near the window's edges it may come.
const EDGE = 12;
// How long it takes to go (navira-ask.css), after which it leaves the page.
const OUT_MS = 180;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// The edge of the bubble that touches what it comes out of.
type Side = "top" | "bottom" | "left" | "right";
type Place = { left: number; top: number; side: Side };
// Where it starts from as it unrolls: only its touching edge showing. Open, its shadow is left out of the clip.
const SHUT: Record<Side, string> = { top: "inset(0 0 100% 0)", bottom: "inset(100% 0 0 0)", left: "inset(0 100% 0 0)", right: "inset(0 0 0 100%)" };
const OPEN = "inset(-40px -40px -70px -40px)";

// Out of a menu's row, out of the menu's side with the room, its edge on the menu's so their rules are one line, its
// top level with the row's; otherwise (or when neither side of the menu has room, as on a phone) hanging from the
// control, its top rule on the control's foot (its foot on the control's top when the window's foot is too near), from
// the control's edge on the window's nearer side, reaching towards the middle.
function placeBubble(control: HTMLElement, bubble: HTMLElement): Place {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const w = bubble.offsetWidth, h = bubble.offsetHeight;
  const a = control.getBoundingClientRect();
  const menu = control.closest<HTMLElement>(".more-menu")?.getBoundingClientRect();
  if (menu && Math.max(vw - menu.right, menu.left) >= w + EDGE) {
    const toRight = vw - menu.right >= w + EDGE || vw - menu.right >= menu.left;
    const left = toRight ? menu.right - 1 : menu.left + 1 - w;
    return { left: Math.round(left), top: Math.round(clamp(a.top, EDGE, vh - h - EDGE)), side: toRight ? "left" : "right" };
  }
  const below = a.bottom + h <= vh - EDGE || a.top - h < EDGE;
  const left = clamp(a.left + a.width / 2 < vw / 2 ? a.left : a.right - w, EDGE, vw - w - EDGE);
  const top = below ? a.bottom - 1 : a.top + 1 - h;
  return { left: Math.round(left), top: Math.round(top), side: below ? "top" : "bottom" };
}
const same = (a: Place | null, b: Place) => Boolean(a) && a!.left === b.left && a!.top === b.top && a!.side === b.side;

// The bubble itself, shown while open; anchor is the control that was pressed. onGo runs the action (and closes it),
// onCancel closes it.
export function Ask({ open, anchor, words, strike, onGo, onCancel }: {
  open: boolean; anchor: React.RefObject<HTMLElement>; words: AskWords; strike?: Strike; onGo: () => void; onCancel: () => void;
}) {
  const { t } = useApp();
  const id = useId();
  const bubble = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  // On the page while open and for the moment it takes to go.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const [place, setPlace] = useState<Place | null>(null);
  const latest = useRef({ open, onCancel });
  latest.current = { open, onCancel };
  const replace = () => {
    const el = bubble.current, control = anchor.current;
    if (!el || !control) return null;
    const next = placeBubble(control, el);
    setPlace((cur) => (same(cur, next) ? cur : next));
    return next;
  };

  // Shown as it opens, placed before it is painted and unrolled out of the edge it touches (its rows coming after
  // it, navira-ask.css), Cancel holding the focus; hidden as it closes, rolling back into that edge as it goes.
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!el) return;
    if (open) {
      const opening = !el.matches(":popover-open");
      if (opening) el.showPopover();
      const next = replace();
      if (opening && next && typeof el.animate === "function" && !still()) {
        el.animate([{ clipPath: SHUT[next.side] }, { clipPath: OPEN }], { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
      }
      cancel.current?.focus({ preventScroll: true });
    } else if (el.matches(":popover-open")) el.hidePopover();
  }, [open, mounted]);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), still() ? 0 : OUT_MS);
    return () => clearTimeout(timer);
  }, [open, mounted]);
  // Closed by the browser (a press elsewhere, or the menu it is in closing): cancelled.
  useEffect(() => {
    const el = bubble.current;
    if (!el) return;
    const toggled = (e: Event) => { if ((e as ToggleEvent).newState === "closed" && latest.current.open) latest.current.onCancel(); };
    el.addEventListener("toggle", toggled);
    return () => el.removeEventListener("toggle", toggled);
  }, [mounted]);
  // It stays by its control as the page scrolls or the window changes.
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const again = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(replace); };
    addEventListener("scroll", again, true);
    addEventListener("resize", again);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", again, true); removeEventListener("resize", again); };
  }, [open]);
  // What would be removed, struck through while it asks (data-ask-struck, which nothing else sets).
  useEffect(() => {
    const control = anchor.current;
    const el = typeof strike === "function" ? (control ? strike(control) : null) : strike?.current;
    if (!open || !el) return;
    el.setAttribute("data-ask-struck", "");
    return () => el.removeAttribute("data-ask-struck");
  }, [open]);

  if (!mounted) return null;
  // Cancelled: closed, and the focus back on the control.
  const back = () => { onCancel(); anchor.current?.focus({ preventScroll: true }); };
  // Its keys are its own: Escape cancels, and Tab goes between its two pills; the menu's keys and the page's Escape
  // never see them.
  const keys = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); back(); return; }
    if (e.key !== "Tab") return;
    e.preventDefault();
    (document.activeElement === go.current ? cancel.current : go.current)?.focus();
  };
  // Until it is placed (before it is first painted), the side it will likely come out of, so it comes from there.
  const side = place?.side ?? (anchor.current?.closest(".more-menu") ? "left" : "top");
  return (
    // popover is not in React 18's types yet, so it goes in as a plain attribute.
    <div
      ref={bubble} {...{ popover: "auto" }} role="alertdialog" aria-labelledby={`${id}q`} aria-describedby={words.note ? `${id}n` : undefined}
      className={`ask-bubble at-${side}${words.danger ? " danger" : ""}`} onKeyDown={keys}
      style={{ left: place?.left ?? 0, top: place?.top ?? 0 }}
    >
      <h3 className="ask-q" id={`${id}q`}>{words.question}</h3>
      {words.what && <p className="ask-what"><bdi>{words.what}</bdi></p>}
      {words.note && <p className="ask-note" id={`${id}n`}>{words.note}</p>}
      <div className="ask-acts">
        <button ref={go} type="button" className="ask-pill ask-go" onClick={onGo}>{words.icon && <Icon name={words.icon} />}{words.go}</button>
        <button ref={cancel} type="button" className="ask-pill ask-no" data-keep="" onClick={back}>{t("navira.ask.cancel")}</button>
      </div>
    </div>
  );
}

// A button that asks first: pressed, the bubble opens out of it; its action runs only from the bubble's pill. The rest
// of what it is given goes to the button as it is (its class, disabled, data-keep in a menu). While it asks, it says so
// (aria-expanded), which a menu's row shows.
export function AskButton({ ask, onGo, strike, children, ...button }: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "type"> & {
  ask: AskWords; onGo: () => void; strike?: Strike; [data: `data-${string}`]: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const own = useRef<HTMLButtonElement>(null);
  // Whether it was asking as the control was pressed: the press has closed it already then (a press outside the
  // bubble), and the click that follows should not open it again.
  const wasOpen = useRef(false);
  return (
    <>
      <button
        ref={own} type="button" {...button} aria-haspopup="dialog" aria-expanded={open}
        onPointerDown={() => { wasOpen.current = open; }}
        onClick={() => { if (wasOpen.current) { wasOpen.current = false; return; } setOpen(true); }}
      >
        {children}
      </button>
      <Ask open={open} anchor={own} words={ask} strike={strike} onGo={() => { setOpen(false); onGo(); }} onCancel={() => setOpen(false)} />
    </>
  );
}
