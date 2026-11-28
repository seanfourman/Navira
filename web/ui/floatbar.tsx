// The page's scrollbar, our own: a thin bar floating over the page's edge, as a phone's or a Mac's does, rather than
// the browser's, which on Windows takes a lane of its own where nothing of the page can be drawn. So a banner runs to
// the window's edge, and no page shifts sideways as a bar comes or goes. It shows whenever the page is long enough to
// scroll, clear of the page's top and bottom edges; it can be dragged, and a press above or below the thumb moves a
// page. The browser's own is hidden (styles.css, main), and the page still scrolls by the wheel, the touchpad and the keys.
// In Navira it is a ruler (Sean's pick of 2026-11-28, "סרגל עם סימנים"): a hairline down the page with a tick at the
// start of each of its parts (marks: by default whatever the page marks with data-scroll-mark, as the saved jobs'
// groups), the ticks named under the pointer, and while the thumb is held an ink label by it with the part one is in
// (useScrollMarks in kit.tsx). A page with no parts shows the hairline and the thumb.
import React, { useEffect, useRef, useState } from "react";
import { markAt, markOf, RulerTicks, useScrollMarks } from "./kit";

// The thumb is never shorter than this, so a long page's is still easy to take.
const MIN_THUMB = 36;
// The room kept between the bar's track and the page's top and bottom edges.
const INSET = 8;

export function FloatBar({ scroller, marks: markSelector = "[data-scroll-mark]" }: { scroller: React.RefObject<HTMLElement | null>; marks?: string }) {
  const lane = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const marks = useScrollMarks(scroller, markSelector);
  // The track's length, for the ticks' names, and the part one is in: set only when they change, so scrolling
  // renders nothing.
  const [track, setTrack] = useState(0);
  const [here, setHere] = useState(-1);
  const now = useRef({ marks, track: 0, here: -1, measure: () => {} });
  now.current.marks = marks;

  useEffect(() => {
    const main = scroller.current;
    const bar = lane.current;
    const knob = thumb.current;
    if (!main || !bar || !knob) return;
    let frame = 0;
    // Laid over the scroller's end edge (its left in Hebrew), INSET in from its top and bottom, the thumb as long and as
    // far down its track as the part shown is of the page.
    const measure = () => {
      frame = 0;
      const box = main.getBoundingClientRect();
      const room = main.scrollHeight - main.clientHeight;
      if (room <= 1) { delete bar.dataset.room; return; }
      bar.dataset.room = "";
      const rtl = getComputedStyle(main).direction === "rtl";
      const length = Math.max(MIN_THUMB, main.clientHeight - 2 * INSET);
      bar.style.top = `${box.top + INSET}px`;
      bar.style.height = `${length}px`;
      bar.style.left = `${rtl ? box.left : box.right - bar.offsetWidth}px`;
      const size = Math.min(length, Math.max(MIN_THUMB, (length * main.clientHeight) / main.scrollHeight));
      knob.style.height = `${size}px`;
      knob.style.transform = `translateY(${(main.scrollTop / room) * (length - size)}px)`;
      const at = markAt(now.current.marks, main.scrollTop, main.clientHeight);
      if (at !== now.current.here) { now.current.here = at; setHere(at); }
      if (Math.abs(length - now.current.track) > 1) { now.current.track = length; setTrack(length); }
    };
    const later = () => { if (!frame) frame = requestAnimationFrame(measure); };
    now.current.measure = later;
    // Measured again as the window or the page's content changes size, each screen's own root watched as it comes.
    const sizes = new ResizeObserver(later);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(main);
      for (const child of Array.from(main.children)) sizes.observe(child);
      later();
    };
    const screens = new MutationObserver(watch);
    screens.observe(main, { childList: true });
    main.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    watch();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      screens.disconnect();
      main.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
    };
  }, [scroller]);
  // The marks read anew: the part one is in looked up again.
  useEffect(() => { now.current.measure(); }, [marks]);

  // Dragged, the page follows the thumb, as far as the thumb's track is to the page's.
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const main = scroller.current;
    const knob = thumb.current;
    if (!main || !knob || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    knob.setPointerCapture(e.pointerId);
    const from = e.clientY;
    const start = main.scrollTop;
    const ratio = (main.scrollHeight - main.clientHeight) / Math.max(1, (lane.current?.clientHeight ?? main.clientHeight) - knob.offsetHeight);
    lane.current?.classList.add("held");
    const move = (ev: PointerEvent) => { main.scrollTop = start + (ev.clientY - from) * ratio; };
    const up = () => {
      knob.removeEventListener("pointermove", move);
      knob.removeEventListener("pointerup", up);
      knob.removeEventListener("pointercancel", up);
      lane.current?.classList.remove("held");
    };
    knob.addEventListener("pointermove", move);
    knob.addEventListener("pointerup", up);
    knob.addEventListener("pointercancel", up);
  };
  // Pressed above or below the thumb: a page up or down.
  const page = (e: React.PointerEvent<HTMLDivElement>) => {
    const main = scroller.current;
    const knob = thumb.current;
    if (!main || !knob || (e.target as HTMLElement).closest(".float-thumb") || e.button !== 0) return;
    const down = e.clientY > knob.getBoundingClientRect().top;
    main.scrollBy({ top: (down ? 1 : -1) * main.clientHeight * 0.9, behavior: "smooth" });
  };

  const mark = here >= 0 ? marks.tops[here] : null;
  return (
    <div ref={lane} className="float-bar" aria-hidden="true" onPointerDown={page}>
      <RulerTicks marks={marks} track={track} className="float-tick" />
      <div ref={thumb} className="float-thumb" onPointerDown={drag}>
        {mark && <span className="float-say"><bdi>{mark.label}</bdi><small>{markOf(here + 1, marks.tops.length)}</small></span>}
      </div>
    </div>
  );
}
