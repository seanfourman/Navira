// Asking before something is done, one way for the whole site (Sean 2026-11-28, the popups board, "לשאול לפני" option
// ב, "ליד מה שנלחץ"): a bubble beside the control that was pressed, its point at it, and the page left as it is, nothing
// dimmed. Something that can't be taken back has a red edge along the bubble's top and its pill in red, and what it
// would remove is struck through while it asks. Out of a menu, the bubble comes out at the menu's side, its point at
// the row that asked, the menu staying open behind it. Cancel takes the focus as it opens, so a key pressed by habit
// does nothing; Escape or Cancel closes it and gives the focus back to the control, and a press anywhere else closes
// it too. Only what happens before the action changes: the action is the caller's, run as it was.
// It is a popover, in the page's top layer, so no box it sits in can clip it; inside a menu (a popover too) it is the
// menu's own, so a press in it leaves the menu open. Its look: public/serious-ask.css; its words: serious-text/ask.ts.
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "./app";
import { Icon } from "./kit";

// What it asks: the question, what it is about (a name, set apart so a Latin one keeps its own direction), a line on
// what follows, and the action's pill, its words and its icon. danger: something that can't be taken back.
export type AskWords = { question: string; what?: string; note?: string; go: string; icon?: string; danger?: boolean };
// What would be removed, struck through while it asks: an element, or a way to find it from the control.
export type Strike = React.RefObject<HTMLElement> | ((control: HTMLElement) => Element | null | undefined);

// Its gap from what it points at, and how near the window's edges it may come.
const GAP = 12;
const EDGE = 12;
// Where its point stands on its edge when it comes out of a menu: level with the row's middle.
const POINT_AT = 43;
// How long it takes to go (serious-ask.css), after which it leaves the page.
const OUT_MS = 180;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// The edge of the bubble its point is on, and where along that edge.
type Side = "top" | "bottom" | "left" | "right";
type Place = { left: number; top: number; point: number; side: Side };

// Out of a menu's row, at the menu's side with the room, level with the row; otherwise (or when neither side of the
// menu has room, as on a phone) under the control, over it when the window's foot is too near, reaching away from the
// window's nearer side, its point at the control's middle.
function placeBubble(control: HTMLElement, bubble: HTMLElement): Place {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const w = bubble.offsetWidth, h = bubble.offsetHeight;
  const a = control.getBoundingClientRect();
  const menu = control.closest<HTMLElement>(".more-menu")?.getBoundingClientRect();
  if (menu && Math.max(vw - menu.right, menu.left) >= w + GAP + EDGE) {
    const toRight = vw - menu.right >= w + GAP + EDGE || vw - menu.right >= menu.left;
    const left = toRight ? Math.min(menu.right + GAP, vw - w - EDGE) : Math.max(EDGE, menu.left - GAP - w);
    const mid = a.top + a.height / 2;
    const top = clamp(mid - POINT_AT, EDGE, vh - h - EDGE);
    return { left: Math.round(left), top: Math.round(top), point: Math.round(clamp(mid - top, 20, h - 20)), side: toRight ? "left" : "right" };
  }
  const below = a.bottom + GAP + h <= vh - EDGE || a.top - GAP - h < EDGE;
  const mid = a.left + a.width / 2;
  const left = clamp(mid < vw / 2 ? a.left - 6 : a.right + 6 - w, EDGE, vw - w - EDGE);
  const top = below ? a.bottom + GAP : a.top - GAP - h;
  return { left: Math.round(left), top: Math.round(top), point: Math.round(clamp(mid - left, 22, w - 22)), side: below ? "top" : "bottom" };
}
const same = (a: Place | null, b: Place) => Boolean(a) && a!.left === b.left && a!.top === b.top && a!.point === b.point && a!.side === b.side;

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
    if (!el || !control) return;
    const next = placeBubble(control, el);
    setPlace((cur) => (same(cur, next) ? cur : next));
  };

  // Shown as it opens, placed before it is painted, Cancel holding the focus; hidden as it closes, fading as it goes.
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!el) return;
    if (open) {
      if (!el.matches(":popover-open")) el.showPopover();
      replace();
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
      style={{ left: place?.left ?? 0, top: place?.top ?? 0, "--point": `${place?.point ?? 36}px` } as React.CSSProperties}
    >
      <h3 className="ask-q" id={`${id}q`}>{words.question}</h3>
      {words.what && <p className="ask-what"><bdi>{words.what}</bdi></p>}
      {words.note && <p className="ask-note" id={`${id}n`}>{words.note}</p>}
      <div className="ask-acts">
        <button ref={go} type="button" className="ask-pill ask-go" onClick={onGo}>{words.icon && <Icon name={words.icon} />}{words.go}</button>
        <button ref={cancel} type="button" className="ask-pill ask-no" data-keep="" onClick={back}>{t("serious.ask.cancel")}</button>
      </div>
    </div>
  );
}

// A button that asks first: pressed, the bubble opens beside it; its action runs only from the bubble's pill. The rest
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
