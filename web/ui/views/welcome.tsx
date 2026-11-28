// The introduction: what a new user goes through once, in the login's forest, with Pip on a board that changes for
// each step. Its first is the program itself on the computer, done here by being here (the site waits for it). Then it
// asks for what everything else needs: the name employers see, an AI to work with, the CV the profile is built from
// (/setup reads it, in a conversation shown on the board), where to search, and whether to get the daily email. A
// step can be left and come back to, and the track under the board shows which are done. Finishing it marks it done
// (server.ts), with or without every step; the home page opens it again while there is no profile.
// Going to another step is the login's change of language: Pip jumps down off the board, the board flips like a sign
// to the new step, and Pip jumps back on.
// In the serious design (Navira) none of that is drawn: no forest, no Pip, no board of planks and nothing in pixels.
// The window is split in two (Sean 2026-11-28, the entry board's introduction, option ג "תא צבע לכל שלב"): the step on
// paper, and beside it a big cell of one flat colour with a white line drawing, the step's huge number and its name,
// and the track as eight circles at its foot; going to another step changes the colour and draws the line again, and
// at the end the cell splits into four that sum up what was set. Every step keeps its behaviour; only what is drawn
// changes (look === "serious" in each part), and its styles are public/serious-intro.css, under .ni.
import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useApp } from "../app";
import { paintStill } from "../intro";
import { jump, OFF_BOARD, type Point } from "../jump";
// The kit's goTo opens another page of the site; Welcome's own goTo (useStepChange) goes to another step.
import { api, Btn, Field, goTo as openPage, Spinner } from "../kit";
import { SaveNote, useAutoSave } from "../autosave";
import { FlowerLoader } from "../flower-loader";
import { Pip, PipSetsOff, pixelPath, type Mood } from "../pip";
import { ENGLISH_NAME, englishOnly } from "../../names";
import { INDUSTRIES, PORTALS } from "../../portals";
import { fromList, type Level, type ListedRole, listedRole, matchListed, type Role, ROLE_FIELDS, roleQuery } from "../../roles";
import { Conversation, readBase64 } from "./chat";
import { Digits, PixelArt, Sprite, Tick } from "./home";
import { AiKeys, marketLabel, MarketsEditor, RUN_TIMES, RUN_TIMES_ADVISED } from "./settings";

const STEPS = ["download", "hello", "name", "ai", "cv", "search", "mail", "done"] as const;
type Step = (typeof STEPS)[number];
// The steps with a wider board (the class on welcome-center): wide for the ones with the most on them (the AI's, for
// its two cards side by side), and the end's as wide as its ticket.
const WIDTH: Partial<Record<Step, "wide" | "ticket">> = { ai: "wide", cv: "wide", search: "wide", mail: "wide", done: "ticket" };
// What the server takes into the documents folder (user.ts).
const DOC_ACCEPT = ".pdf,.docx,.doc,.txt,.md,.rtf";
// Each half of the board's flip, as the login's (FLIP_MS in ui/login.tsx).
const FLIP_MS = 180;
// While the board flips Pip waits up to GAP pixels beside it, far enough that his jumps clear its corner, and stays
// on the ground LINGER seconds after it opens before jumping back on, so steps changed one after another only turn
// the board while he waits beside it.
const GAP = 130;
const LINGER = 0.45;
// At the end, Pip setting off from beside the board (useStepChange): how long after the page is stamped he puts the
// backpack on (or jumps down, if on the board still), how long after landing he pulls it out, how long that takes
// (pack-out in styles.css), how long he holds it up when pulled out after the page is stamped, how long putting it on
// takes (pack-on), and how fast he runs off the screen, in pixels a millisecond. While he holds it open each line of
// the ticket that comes in tosses its picture in, TOSS_MS through the air, rising TOSS_RISE over the straight way.
// If he isn't ready in READY_BY_MS, the ticket comes in anyway.
const JUMP_AFTER_MS = 700;
const PULL_AFTER_MS = 150;
const PACK_OUT_MS = 600;
const PULL_MS = 900;
const PUT_ON_MS = 650;
const RUN_SPEED = 1.1;
const TOSS_MS = 520;
const TOSS_RISE = 90;
const READY_BY_MS = 3000;
// Opened at the end, how long after the board pops in he jumps down to pack.
const DOWN_AFTER_MS = 600;

// The board's own little drawings, in its pixels: a page for a document, and the arrow back (drawn pointing to the
// start of a right-to-left line, turned round in English by its class, like the site's back icon).
// Where a document drops: a folder, an arrow falling into it, and the arrow between the steps of LinkedIn's way to
// save a PDF (drawn going on along a right-to-left line, turned round in English).
const FOLDER = ["XXXXX.........", "X...X.........", "X...XXXXXXXXXX", "X............X", "X............X", "X............X", "X............X", "X............X", "XXXXXXXXXXXXXX"];
const DROP_ARROW = ["..XXX..", "..XXX..", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const ONWARD = ["...X", "..XX", ".XX.", "XX..", ".XX.", "..XX", "...X"];
// Making the CV step's conversation big, four corners pointing out, and small again, pointing in.
const EXPAND = ["XXX...XXX", "XX.....XX", "X.X...X.X", ".........", "X.X...X.X", "XX.....XX", "XXX...XXX"];
const SHRINK = ["X.X...X.X", ".XX...XX.", "XXX...XXX", ".........", "XXX...XXX", ".XX...XX.", "X.X...X.X"];
// The files a drop names; the rest it counts, on a tag of their own with a plus where the others have their tick.
const SHOWN_FILES = 3;
const PLUS = ["..XX..", "..XX..", "XXXXXX", "XXXXXX", "..XX..", "..XX.."];
const BACK = ["X...", "XX..", ".XX.", "..XX", ".XX.", "XX..", "X..."];
// The opening's list of what Pip does, a line of the paper each, with its picture seven blocks tall: a magnifier, a
// star, a page, an envelope and a paper plane (drawn going on along a right-to-left line, turned round in English
// like the site's onward icon). The colours are in the CSS, by key. Sean keeps it short: only what a new user must
// hear (he took out lines on the portals and on checking CVs as too much), so ask him before adding one; a line goes
// here, in i18n.ts (welcome.hello.points, both languages) and its colour in the CSS. The magnifier is the level's
// search box's too (LevelEffect).
const FIND = ["..XXX...", ".X...X..", ".X...X..", ".X...X..", "..XXXX..", ".....XX.", "......XX"];
const POINTS: { key: string; rows: string[]; turn?: boolean }[] = [
  { key: "search", rows: FIND },
  { key: "rank", rows: ["....X....", "...XXX...", "XXXXXXXXX", ".XXXXXXX.", "..XXXXX..", ".XXX.XXX.", ".X.....X."] },
  { key: "cv", rows: ["XXXXX..", "X...XX.", "X.XX..X", "X.....X", "X.XXX.X", "X.....X", "XXXXXXX"] },
  { key: "mail", rows: ["XXXXXXXXX", "XX.....XX", "X.X...X.X", "X..X.X..X", "X...X...X", "X.......X", "XXXXXXXXX"] },
  { key: "send", rows: [".......XX", ".....XXXX", "...XXXXX.", ".XXXXXX..", "...XXXXX.", ".....XXXX", ".......XX"], turn: true },
];
const point = (key: string) => POINTS.find((p) => p.key === key)!.rows;
// The end's ticket has the points' pictures, and a spark for the AI; a barcode on its stub; and a notch cut out of its
// edge at each end of the line the stub tears off along, drawn for the top edge and turned over for the bottom one,
// the cut in the colour of the wood behind it (the CSS's).
const SPARK = ["...X...", "...X...", "..XXX..", "XXXXXXX", "..XXX..", "...X...", "...X..."];
const BARCODE = Array<string>(10).fill("X.XX.X..XXX.X.XX..X.X.XXX..X.XX.X");
const NOTCH = { rows: ["OfffffO", "OfffffO", ".OfffO.", "..OOO.."], colors: { O: "#3a2414", f: "currentColor" } };
// What glints over Pip's bag as a picture lands in it, drawn outside React (toss), as SVG.
const GLINT = [".X.", "XXX", ".X."];
const SVG_NS = "http://www.w3.org/2000/svg";
// The puff of dust Pip leaves as he runs off at the end.
const DUST = ["...XX.....", ".XXXXX.XX.", "XXXXXXXXXX", ".XXXXXXXX."];
// The forest's birds, flying up out of the trees round the board as the stamp lands with its thud: wings up and wings
// down, taking turns as Pip's steps do (pip-a, pip-b). Each sits out from the board's side (side, x) and down from
// its top (y), as big as size (1 is 44 pixels wide), flies out and up so far, and goes after so long.
const BIRD_UP = ["XX.......XX", ".XX.....XX.", "..XX.X.XX..", "...XXXXX...", "....XXX...."];
const BIRD_DOWN = ["...........", "....XXX....", "..XXXXXXX..", ".XX.XXX.XX.", "XX.......XX"];
const FLOCK = [
  { side: -1, x: 90, y: 30, size: 1, out: 220, up: 380, after: 0 },
  { side: -1, x: 190, y: -20, size: 0.85, out: 300, up: 330, after: 90 },
  { side: -1, x: 60, y: -90, size: 0.7, out: 160, up: 420, after: 40 },
  { side: -1, x: 250, y: 110, size: 0.75, out: 340, up: 300, after: 150 },
  { side: 1, x: 80, y: 10, size: 1, out: 260, up: 360, after: 60 },
  { side: 1, x: 200, y: -60, size: 0.8, out: 320, up: 320, after: 0 },
  { side: 1, x: 130, y: 120, size: 0.7, out: 200, up: 440, after: 120 },
];
// How long the flock is on screen, its last bird's wait and flight (bird-off in styles.css).
const BIRDS_MS = 2200;
type Bird = { left: number; top: number; width: number; dx: number; dy: number; after: number };
// The next of the day's run times from now, today's or else tomorrow's first: what automation.ts nextRun says when
// no run is due, for a server that doesn't say.
const nextFrom = (times: string[], now = new Date()) => {
  const sorted = [...times].sort();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const later = sorted.find((x) => x > time);
  return later ? { day: "today" as const, time: later } : { day: "tomorrow" as const, time: sorted[0] ?? "09:00" };
};

// ---------- Navira's own marks (the serious design) ----------
// Its small drawings, lines in the colour of the words with round ends, each on a 24 grid (Line): the ones the board
// draws for each thing, where the cute design has its pixels.
const LINES = {
  check: "M5 12.5l4.5 4.5L19 7",
  plus: "M12 5v14M5 12h14",
  x: "M7 7l10 10M17 7L7 17",
  find: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20",
  down: "M6 9l6 6 6-6",
  chev: "M14 6l-6 6 6 6",
  expand: "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  shrink: "M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5",
  get: "M12 3v11 M7.5 9.5L12 14l4.5-4.5 M4 15v5h16v-5",
  page: "M7 3h7l4 4v14H7z M14 3v4h4 M10 12h5 M10 16h5",
  link: "M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7l-1.1 1.1 M14 10a4 4 0 0 0-5.7 0L5 13.3a4 4 0 0 0 5.7 5.7l1.1-1.1",
  mail: "M3 6h18v12H3z M3.5 6.5L12 13l8.5-6.5",
  rank: "M4 20h16 M6 20v-6h3v6 M10.5 20V9h3v11 M15 20v-8h3v8",
  send: "M21 3L10 14 M21 3l-7 18-4-7-7-4z",
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4",
  phone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z M9.5 7.5h5v5h-5z M11 18h2",
  finger: "M6.5 8.5A6.5 6.5 0 0 1 18 9.5 M5.5 13v-1.5 M18.5 13v-1 M8.5 19.5a10 10 0 0 0 .7-3.5v-5a2.8 2.8 0 0 1 5.6 0v2 M12 11v4.5c0 2-.4 3.7-1.1 5.2 M14.8 16c0 1.6-.3 3.2-.8 4.6",
  keys: "M3 6.5h18v11H3z M6.5 10h.01 M9.5 10h.01 M12.5 10h.01 M15.5 10h.01 M18 10h.01 M7.5 14h9",
} as const;
// The industries' tiles, a drawing each (portals.ts INDUSTRIES).
const INDUSTRY_LINES: Record<string, string> = {
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  insurance: "M3 12a9 9 0 0 1 18 0z M12 12v6.5a2 2 0 0 1-4 0",
  finance: "M3 9l9-5 9 5z M5 10v8 M10 10v8 M14 10v8 M19 10v8 M3 20.5h18",
  government: "M12 3v3 M8 10a4 4 0 0 1 8 0 M4.5 10h15 M6 10v9 M10 13v6 M14 13v6 M18 10v9 M3.5 20.5h17",
  local: "M3 11l9-7 9 7 M5 9.5V20h14V9.5 M10 20v-6h4v6",
  academia: "M2 9l10-5 10 5-10 5z M6 11v5c3 2.2 9 2.2 12 0v-5 M22 9v5",
  telecom: "M12 11v10 M8.5 21h7 M8.5 7a5 5 0 0 0 0 7 M15.5 7a5 5 0 0 1 0 7 M5.6 4a9 9 0 0 0 0 13 M18.4 4a9 9 0 0 1 0 13 M12 11.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  retail: "M3 4h2.2l2.4 11h10.6l2-8H6.3 M9 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M17 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  industry: "M3 20.5V10l5 3v-3l5 3v-3l5 3V4h3v16.5z M7 17h2 M12 17h2",
  energy: "M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z",
  transport: "M5 4h14v13H5z M5 11.5h14 M7.5 20v-3 M16.5 20v-3 M8.5 14.5h.01 M15.5 14.5h.01",
  defense: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
};
function Line({ d, className = "ni-ico" }: { d: string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
}
// The big green words' arrow (.s-next, serious.css, turned round in Hebrew there), and the way back's.
const NEXT_ARROW = <svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H33 M25 2 L33 9 L25 16" /></svg>;
const BACK_ARROW = <svg className="ni-back-arrow" viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6 H21 M16 1 L21 6 L16 11" /></svg>;
// Whether Navira is the design on screen.
const useNavira = () => useApp().look === "serious";

// The way on: the board's big button, or in Navira the big green words with their arrow, as the home page's "לשיחה ←".
function Go({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  if (!useNavira()) return <Btn kind="cta" {...rest}>{children}</Btn>;
  return <button type="button" className="s-next ni-next" {...rest}>{children}{NEXT_ARROW}</button>;
}

// The forest at rest, the whole window behind the board, morning or night with the theme.
function Forest() {
  const { dark } = useApp();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const paint = () => paintStill(c, dark, 0.82);
    paint();
    const watch = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(paint, 150); });
    watch.observe(c);
    return () => { clearTimeout(timer); watch.disconnect(); };
  }, [dark]);
  return <canvas ref={ref} className="welcome-forest" aria-hidden="true" />;
}

// The page's scrollbar, drawn like the two red pins at its top corners: a red bar in the strip of wood between the
// board's frame and the page, on the side where a browser puts its own. As long as a browser's, it is to the strip
// what the part in sight is to the whole page. The page scrolls as it always does, by wheel, keys or touch, and the bar
// follows; it can be dragged, and a click on the strip turns a page. It shows only when the page has more than fits.
const BAR_END = 12; // the strip left above and below the bar, so it sets out level with the corner pins
const BAR_SHORTEST = 24;
const barFor = (el: HTMLElement) => {
  const track = el.clientHeight - 2 * BAR_END;
  // In whole blocks of the board's pixels (4px), as everything on it.
  const length = Math.min(track, Math.max(BAR_SHORTEST, Math.round((track * el.clientHeight) / el.scrollHeight / 4) * 4));
  return { length, travel: Math.max(1, track - length), range: el.scrollHeight - el.clientHeight };
};
function PageBar({ page }: { page: React.RefObject<HTMLDivElement | null> }) {
  const rail = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = page.current;
    if (!el) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      const r = rail.current, p = bar.current;
      if (!r || !p) return;
      const { length, travel, range } = barFor(el);
      r.hidden = range < 1;
      if (range < 1) return;
      r.style.top = `${el.offsetTop}px`;
      r.style.height = `${el.clientHeight}px`;
      p.style.height = `${length}px`;
      p.style.transform = `translateY(${Math.round((el.scrollTop / range) * travel)}px)`;
    };
    const soon = () => { if (!frame) frame = requestAnimationFrame(place); };
    // What is written on the page changes with the step, and grows as a conversation goes on.
    const sizes = new ResizeObserver(soon);
    const watch = () => { sizes.disconnect(); sizes.observe(el); for (const c of el.children) sizes.observe(c); soon(); };
    const kids = new MutationObserver(watch);
    kids.observe(el, { childList: true });
    el.addEventListener("scroll", place, { passive: true });
    // What comes in with a step can stand out past the page while it does; once it is in, the bar measures again.
    el.addEventListener("animationend", soon);
    watch();
    return () => {
      cancelAnimationFrame(frame); sizes.disconnect(); kids.disconnect();
      el.removeEventListener("scroll", place); el.removeEventListener("animationend", soon);
    };
  }, [page]);
  const drag = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = page.current;
    if (!el || e.button !== 0) return;
    e.preventDefault();
    const p = e.currentTarget;
    p.setPointerCapture(e.pointerId);
    const y0 = e.clientY, top0 = el.scrollTop;
    const { travel, range } = barFor(el);
    const per = range / travel;
    const move = (m: PointerEvent) => { el.scrollTop = top0 + (m.clientY - y0) * per; };
    const end = () => { p.classList.remove("held"); p.removeEventListener("pointermove", move); p.removeEventListener("lostpointercapture", end); };
    p.classList.add("held");
    p.addEventListener("pointermove", move);
    p.addEventListener("lostpointercapture", end);
  };
  const turn = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = page.current, p = bar.current;
    if (!el || !p || e.button !== 0 || e.target !== e.currentTarget) return;
    const down = e.clientY > p.getBoundingClientRect().bottom ? 1 : -1;
    el.scrollBy({ top: down * el.clientHeight * 0.9, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  // The strip is beside the page, not on it, so a wheel over it is passed on.
  const wheel = (e: React.WheelEvent) => page.current?.scrollBy({ top: e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY });
  return (
    <div ref={rail} className="welcome-rail" aria-hidden="true" hidden onPointerDown={turn} onWheel={wheel}>
      <span ref={bar} className="welcome-rail-bar" onPointerDown={drag} />
    </div>
  );
}

// The board's foot, on the wood under the page that scrolls (welcome-body), where each step puts its Actions. In
// Navira, the paper's foot under the step, and the end of the paper's top bar (Top), where whether it is saved shows.
const Foot = createContext<HTMLElement | null>(null);
const Top = createContext<HTMLElement | null>(null);

// A step's buttons: back on the start side with another way beside it (note), whatever moves on at the end, and in
// the middle what Pip is doing meanwhile (status, a StatusPlate). They go in the board's foot, so they stay in sight
// and nothing scrolls under them; a form's submit button there names its form (the form attribute). saved: whether
// what was chosen is saved, beside the way back, or in Navira at the end of the paper's top bar, as the board has it.
function Actions({ back, note, status, saved, children }: {
  back?: () => void; note?: React.ReactNode; status?: React.ReactNode; saved?: React.ReactNode; children?: React.ReactNode;
}) {
  const { t, look } = useApp();
  const foot = useContext(Foot);
  const top = useContext(Top);
  if (!foot) return null;
  // Navira: back as grey words with their arrow, the other way beside it, what is under way in the middle, and the big
  // green words at the end.
  if (look === "serious") return (
    <>
      {createPortal(
        <div className="ni-actions">
          {back && <button type="button" className="ni-back" onClick={back}>{BACK_ARROW}{t("welcome.back")}</button>}
          {note}
          <span className="ni-mid">{status}</span>
          {children}
        </div>,
        foot,
      )}
      {saved && top && createPortal(saved, top)}
    </>
  );
  return createPortal(
    <div className="welcome-actions">
      <div className="welcome-aside">
        {back && <button type="button" className="welcome-back" onClick={back}><PixelArt className="icon-back welcome-arrow" rows={BACK} />{t("welcome.back")}</button>}
        {note}
        {saved}
      </div>
      {status}
      <div className="welcome-go">{children}</div>
    </div>,
    foot,
  );
}

// A word on a dark plate on the foot's wood, as the steps' names under the board are: Pip at work while the user may
// go on (busy, three blocks lighting in turn, as the computer's screen does while it waits), or waiting for the user
// (ask) or stopped (stop), with a red "!" as the CV's step has on the track then. In Navira, a line in the foot's
// middle: the flower turning while at work, a yellow light breathing while it waits, a red one once it stopped.
function StatusPlate({ kind, children }: { kind: "busy" | "ask" | "stop"; children: React.ReactNode }) {
  if (useNavira()) return (
    <p className={`ni-status ${kind}`} role="status" dir="auto">
      {kind === "busy" ? <FlowerLoader size={18} /> : <i className={`ni-dot ${kind === "ask" ? "wait" : "stop"}`} aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
  return (
    <p className={`welcome-status ${kind}`} role="status" dir="auto">
      {kind === "busy" ? <span className="welcome-status-dots" aria-hidden="true"><i /><i /><i /></span>
        : <span className="welcome-status-mark" aria-hidden="true">!</span>}
      <span>{children}</span>
    </p>
  );
}

// The computer the first step waits for: a monitor on its stand, drawn round a screen that is the night's navy with
// three dots taking turns while Pip isn't on it; once he is, the morning sky, Pip himself rising into it from its
// foot and waving, and the power light by the screen's foot green. The screen and its light are their own boxes under
// and over the drawing, for their colours to fade. children put something else on the screen: the site's way to Pip
// on a computer (ui/login.tsx).
const MONITOR = [
  "OOOOOOOOOOOOOOOOOOOOOOOO", "OccccccccccccccccccccccO", "OcOOOOOOOOOOOOOOOOOOOOcO", ...Array<string>(10).fill("OcO..................OcO"),
  "OcOOOOOOOOOOOOOOOOOOOOcO", "Occcccccccccccccccc..ccO", "OOOOOOOOOOOOOOOOOOOOOOOO", ".........OddddO.........", ".........OddddO.........",
  "......OOOOOOOOOOOO......", "......OccccccccccO......", "......OOOOOOOOOOOO......",
];
const MONITOR_COLORS = { O: "#3a2414", c: "#f1dfb6", d: "#c9a46a" };

export function Monitor({ on, children }: { on: boolean; children?: React.ReactNode }) {
  return (
    <span className={`welcome-monitor ${on ? "on" : ""}`} aria-hidden="true">
      <span className="welcome-monitor-screen">
        {children ?? (on ? <span className="welcome-monitor-pip"><Pip mood="wave" /></span> : <><i /><i /><i /></>)}
      </span>
      <Sprite className="welcome-monitor-art" rows={MONITOR} colors={MONITOR_COLORS} />
      <span className="welcome-monitor-light" />
    </span>
  );
}

// The first step: Pip's program on the computer, as the three little steps to it beside the computer, only what to do
// (whether the file came down or was opened can't be known here, only whether the program is on), and under them, on
// a note of its own, whether it is on. Here, in the program, it is: the program is what shows this, so it says so
// and moves on. On the site (on false), before the program is found, the computer waits, and the way on is the
// download. The steps' pictures in their own colours: an arrow coming down into a tray, the page that came down, and
// Pip; the note's a light, green and steady once on, amber and blinking while it waits.
const INK = "#3a2414";
const DOWNLOAD_STEPS = [
  { key: "get", rows: ["..OOO..", "..OYO..", "OOOYOOO", ".OYYYO.", "O.OYO.O", "O..O..O", "OOOOOOO"] },
  { key: "open", rows: ["OOOOO..", "OpppOO.", "OpbbpOO", "OpppppO", "ObbbbpO", "OpppppO", "OOOOOOO"] },
  { key: "link", rows: ["O.......O", "OoO...OoO", "OooOOOooO", "OokoookoO", ".OwwkwwO.", "..OwwwO..", "...OOO..."] },
];
const STEP_COLORS = { O: INK, Y: "#ffc94a", p: "#fffaf0", b: "#2f6fb0", o: "#f2892e", w: "#fff2df", k: "#2a2236" };
const LED = ["..OOO..", ".OhLLO.", "OhLLLLO", "OLLLLLO", "OLLLLLO", ".OLLLO.", "..OOO.."];

// In Navira the computer is the colour cell's drawing (StepCell), and here are the three steps as ruled rows, a
// number, a drawing and the words, ticked once the program is on, and under them its light and what it says.
const DOWNLOAD_LINES: Record<string, string> = { get: LINES.get, open: LINES.page, link: LINES.link };

export function DownloadStep({ on = true, next, download }: { on?: boolean; next?: () => void; download?: string }) {
  const { t, look } = useApp();
  if (look === "serious") return (
    <>
      <ol className="ni-rows ni-dl">
        {DOWNLOAD_STEPS.map((s, i) => (
          <li key={s.key}>
            <b>{i + 1}</b><Line d={DOWNLOAD_LINES[s.key]} /><span dir="auto">{t(`welcome.download.steps.${s.key}`)}</span>
            {on && <Line d={LINES.check} className="ni-ico ni-ok" />}
          </li>
        ))}
      </ol>
      <p className={`ni-conn ${on ? "on" : ""}`} role="status">
        <i className={`ni-dot ${on ? "on" : "wait"}`} aria-hidden="true" />
        <b>{on ? t("serious.intro.connected") : t("welcome.download.waiting")}</b>
        <span>{t(on ? "welcome.download.onWhy" : "welcome.download.waitingWhy")}</span>
      </p>
      <Actions>
        {on ? <Go autoFocus onClick={next}>{t("welcome.next")}</Go>
          : download && <a className="s-next ni-next" href={download}>{t("welcome.download.get")}{NEXT_ARROW}</a>}
      </Actions>
    </>
  );
  return (
    <>
      <div className="welcome-download">
        <Monitor on={on} />
        <ol className="welcome-download-steps">
          {DOWNLOAD_STEPS.map((s) => (
            <li key={s.key}>
              <Sprite className="welcome-download-icon" rows={s.rows} colors={STEP_COLORS} />
              <span dir="auto">{t(`welcome.download.steps.${s.key}`)}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className={`welcome-download-note ${on ? "on" : ""}`} role="status">
        <Sprite className="welcome-download-led" rows={LED} colors={{ O: INK, h: "#ffffff", L: on ? "#5fae44" : "#ffc94a" }} />
        <p dir="auto">
          <strong>{t(on ? "welcome.download.on" : "welcome.download.waiting")}</strong>
          <span>{t(on ? "welcome.download.onWhy" : "welcome.download.waitingWhy")}</span>
        </p>
      </div>
      <Actions>
        {on ? <Btn kind="cta" autoFocus onClick={next}>{t("welcome.next")}</Btn>
          : download && <a className="btn cta" href={download}>{t("welcome.download.get")}</a>}
      </Actions>
    </>
  );
}

function NameStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, err, refresh } = useApp();
  const [name, setName] = useState(String(s.intro?.name ?? ""));
  // The name is in English letters only, as on the CV: anything else typed or pasted is dropped, with a word on why.
  const [foreign, setForeign] = useState(() => Boolean(name.trim()) && !ENGLISH_NAME.test(name.trim()));
  const [error, setError] = useState("");
  const type = (typed: string) => {
    const kept = englishOnly(typed);
    setForeign(kept !== typed);
    setName(kept);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("intro/name", { name });
      await refresh();
      next();
    } catch (x) {
      setError(err(x));
    }
  };
  return (
    <form id="welcome-name" className="welcome-form" onSubmit={save}>
      <Field label={t("welcome.name.label")}>
        <input type="text" dir="ltr" lang="en" autoFocus autoComplete="name" autoCapitalize="words" spellCheck={false} placeholder="Dana Cohen"
          value={name} onChange={(e) => type(e.target.value)} />
      </Field>
      {foreign && <p className="note" role="status" dir="auto">{t("welcome.name.english")}</p>}
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      <Actions back={back}><Go type="submit" form="welcome-name" disabled={!ENGLISH_NAME.test(name.trim())}>{t("welcome.next")}</Go></Actions>
    </form>
  );
}

function AiStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, refresh } = useApp();
  const logins = s.aiLogins ?? {};
  const any = Boolean(logins.claude || logins.openai);
  const primary = async (id: string) => {
    await api("settings", { ...s.settings, aiPrimary: id }).catch(() => {});
    await refresh();
  };
  return (
    <>
      <AiKeys bare primary={String(s.settings.aiPrimary ?? "claude")} onPrimary={primary} />
      {!any && <p className="note" role="status">{t("welcome.ai.need")}</p>}
      <Actions back={back}><Go disabled={!any} onClick={next}>{t("welcome.next")}</Go></Actions>
    </>
  );
}

// A place to drop documents, or click to pick them: a folder with an arrow falling into it, "drop here", what goes
// in, and what it takes (the kinds of file, or LinkedIn's way to save one); once something is there, the files as
// tags from the left, as their names read (the first few, then how many more), and the arrow rests.
// In Navira: a dashed frame that turns solid under the pointer or a file held over it, a folder drawn in lines with the
// arrow dropping into it, and the files as round tags with a tick; the flower turns beside its name while they go in.
function Drop({ label, takes, files, busy, onFiles }: { label: string; takes: React.ReactNode; files: string[]; busy: boolean; onFiles: (f: FileList | null) => void }) {
  const { t, look } = useApp();
  const [over, setOver] = useState(false);
  if (look === "serious") return (
    <label
      className={`ni-drop ${over ? "over" : ""} ${files.length ? "has" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}
    >
      <input type="file" accept={DOC_ACCEPT} multiple className="welcome-file" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      <svg className="ni-fold" viewBox="0 0 58 50" aria-hidden="true"><path d="M3 12V6h16l4 5h32v35H3z" /><path className="ni-fold-arrow" d="M29 -10v20 M22 4l7 7 7-7" /></svg>
      <strong className="ni-drop-what">{label}{busy && <FlowerLoader size={16} />}</strong>
      {!files.length && <><span className="ni-drop-call">{t("welcome.cv.dropHere")}</span><span className="ni-drop-note">{t("welcome.cv.orPick")}</span></>}
      {files.length ? (
        <span className="ni-files" dir="ltr">
          {files.slice(0, SHOWN_FILES).map((f) => <span key={f} className="ni-file"><Line d={LINES.check} /><bdi>{f}</bdi></span>)}
          {files.length > SHOWN_FILES && (
            <span className="ni-file rest">
              <Line d={LINES.plus} />
              <bdi dir="auto">{files.length - SHOWN_FILES === 1 ? t("welcome.cv.oneMore") : t("welcome.cv.nMore", { n: files.length - SHOWN_FILES })}</bdi>
            </span>
          )}
        </span>
      ) : null}
      {takes}
    </label>
  );
  return (
    <label
      className={`welcome-drop ${over ? "over" : ""} ${files.length ? "has" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}
    >
      <input type="file" accept={DOC_ACCEPT} multiple className="welcome-file" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      <span className="welcome-drop-art"><PixelArt className="welcome-drop-arrow" rows={DROP_ARROW} /><PixelArt className="welcome-drop-folder" rows={FOLDER} /></span>
      {!files.length && <><span className="welcome-drop-call">{t("welcome.cv.dropHere")}</span><span className="note">{t("welcome.cv.orPick")}</span></>}
      <strong className="welcome-drop-what">{label}{busy && <Spinner />}</strong>
      {files.length ? (
        <>
          <span className="welcome-drop-files" dir="ltr">
            {files.slice(0, SHOWN_FILES).map((f) => <span key={f} className="tag"><Tick /><bdi>{f}</bdi></span>)}
            {files.length > SHOWN_FILES && (
              <span className="tag welcome-drop-rest">
                <PixelArt className="tick" rows={PLUS} />
                <bdi dir="auto">{files.length - SHOWN_FILES === 1 ? t("welcome.cv.oneMore") : t("welcome.cv.nMore", { n: files.length - SHOWN_FILES })}</bdi>
              </span>
            )}
          </span>
        </>
      ) : takes}
    </label>
  );
}

// The CV step's conversation box, which can be made big: the box itself leaves the board for nearly the whole window,
// over a dimmed introduction, and comes back, keeping its frame and bar and the one conversation in it, which fills
// each size as the box grows and shrinks, so nothing in it is drawn again. While it is out, an empty room of the same
// size keeps its place on the board, and Escape, or a click anywhere outside it, brings it back.
function ConversationBox({ id }: { id: string }) {
  const { t, look } = useApp();
  const [big, setBig] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  const place = (r: DOMRect) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  const timing = { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
  const resize = async (toBig: boolean) => {
    const el = box.current;
    if (!el || moving.current) return;
    if (calm) return setBig(toBig);
    moving.current = true;
    const start = el.getBoundingClientRect();
    if (toBig) {
      flushSync(() => setBig(true));
      shade.current?.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      await el.animate([place(start), place(el.getBoundingClientRect())], timing).finished.catch(() => {});
    } else {
      const end = room.current!.getBoundingClientRect();
      shade.current?.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: "forwards" });
      const back = el.animate([place(start), place(end)], { ...timing, fill: "forwards" });
      await back.finished.catch(() => {});
      flushSync(() => setBig(false));
      back.cancel();
    }
    moving.current = false;
  };
  useEffect(() => {
    if (!big) return;
    const shut = (e: KeyboardEvent) => { if (e.key === "Escape") resize(false); };
    addEventListener("keydown", shut);
    return () => removeEventListener("keydown", shut);
  });
  // Navira: a panel in a fine rule on the paper, its bar in small mono letters with a round pill to make it big; big,
  // it stands over the whole window in an ink rule, the step behind it dimmed with the paper, never blurred.
  if (look === "serious") return (
    <>
      {big && <div className="ni-shade" ref={shade} onClick={() => resize(false)} />}
      {big && <div className="ni-convo-room" ref={room} />}
      <div className={`ni-convo ${big ? "big" : ""}`} ref={box} data-popovers="" role={big ? "dialog" : undefined} aria-modal={big || undefined} aria-label={big ? t("serious.intro.convo") : undefined}>
        <div className="ni-convo-bar">
          <span>{t("serious.intro.convo")}</span>
          <button type="button" className="ni-big" onClick={() => resize(!big)}>
            {t(big ? "welcome.cv.smaller" : "welcome.cv.bigger")}<Line d={big ? LINES.shrink : LINES.expand} />
          </button>
        </div>
        <Conversation key={id} id={id} bare />
      </div>
    </>
  );
  return (
    <>
      {big && <div className="big-chat-shade" ref={shade} onClick={() => resize(false)} />}
      {big && <div className="welcome-convo-room" ref={room} />}
      {/* Its lists (the access to pick) stay in it, in the site's look, not the board's (select.tsx). */}
      <div className={`welcome-convo ${big ? "big" : ""}`} ref={box} data-popovers="" role={big ? "dialog" : undefined} aria-modal={big || undefined} aria-label={big ? t("welcome.cv.convo") : undefined}>
        {/* A bar over it, as a window's: what it is, and at its end the way to make it big or small again. */}
        <div className="welcome-convo-bar">
          <span>{t("welcome.cv.convo")}</span>
          <button type="button" className="welcome-convo-big" onClick={() => resize(!big)}>
            {t(big ? "welcome.cv.smaller" : "welcome.cv.bigger")}<PixelArt className="welcome-convo-big-icon" rows={big ? SHRINK : EXPAND} />
          </button>
        </div>
        <Conversation key={id} id={id} bare />
      </div>
    </>
  );
}

// The introduction's /setup conversations work at automatic access: the profile's files, the user's instructions and
// the roles are written without asking for each (policy.ts), everything else still asks. Sean asked for it, so that
// the reading of the CV doesn't stop for every file while the introduction goes on (2026-11-09).
const SETUP_ACCESS = "auto";

// The newest /setup conversation, the one the CV step and the track are about.
const latestSetup = (sessions: any[]) => sessions.filter((x) => /^\/setup\b/.test(x.title)).sort((a, b) => b.createdAt - a.createdAt)[0];

// The CV and a LinkedIn PDF go into the documents folder, and the way on starts /setup reading them in the
// background: the introduction goes on, Pip working on every step and the track marking this one until the profile
// is saved, and the step shows the conversation when it is back to (it asks there what it needs). Without a CV the
// red button interviews instead, here, or goes back to the interview already under way. The step opens on the
// conversation while it goes, before the profile is saved, or once the interview was started here (talk), unless the
// files were asked for in it (filesFor, the conversation's id, kept by Welcome so coming back to the step keeps
// them). From the conversation the way to the files and the way on are always there, whatever it is doing, so the
// step never holds anyone in it. Shown, it tells the board what it is (onConversation), for the words over it, and it
// can be made big (ConversationBox).
function CvStep({ next, back, onConversation, filesFor, onFiles }: {
  next: () => void; back: () => void; onConversation: (kind: string) => void; filesFor: string; onFiles: (id: string) => void;
}) {
  const { s, t, err, refresh, look } = useApp();
  const navira = look === "serious";
  const docs = s.intro?.documents ?? { cv: [], linkedin: [] };
  const setup = latestSetup(s.sessions);
  const working = setup?.status === "running" || setup?.status === "waiting";
  const [talk, setTalk] = useState(false);
  // On the way on from the files: they stay on the board as it turns, rather than the reading that starts.
  const [leaving, setLeaving] = useState(false);
  const shown = Boolean(setup && !leaving && filesFor !== setup.id && (talk || working || !s.profileReady));
  const kind = !shown ? "" : /--interview\b/.test(setup!.title) ? "interview" : /--from-documents\b/.test(setup!.title) ? "reading" : "other";
  useEffect(() => { onConversation(kind); }, [kind, onConversation]);
  useEffect(() => () => onConversation(""), [onConversation]);
  // Files added on this visit, which the way on reads even with a profile saved already.
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const any = docs.cv.length + docs.linkedin.length > 0;
  const upload = async (kind: "cv" | "linkedin", files: FileList | null) => {
    if (!files?.length) return;
    setBusy(kind);
    setError("");
    try {
      for (const f of Array.from(files)) await api("intro/document", { kind, name: f.name, data: await readBase64(f) });
      await refresh();
      setAdded(true);
    } catch (x) {
      setError(err(x));
    }
    setBusy("");
  };
  // On, when there is something to read that nothing reads yet (files added now, or files with no profile from them
  // and no conversation at work): the reading starts here, in sight, the step showing its conversation, so that one
  // that can't start (no AI signed in that works) shows at once and not behind the next steps; from there the way on
  // goes on while it reads. A conversation still at work is stopped first. Nothing to read, it goes on at once.
  const onward = async () => {
    if (any && (added || (!s.profileReady && !working))) {
      setError("");
      setLeaving(true);
      try {
        if (setup && working) await api(`sessions/${setup.id}/interrupt`, {}).catch(() => {});
        await api("sessions", { prompt: "/setup --from-documents", access: SETUP_ACCESS });
        await refresh();
        onFiles("");
        setAdded(false);
      } catch (x) {
        setError(err(x));
      }
      setLeaving(false);
      return;
    }
    next();
  };
  // The interview: the one under way goes on where it was (unless it stopped with an error, or the profile is saved
  // and this is to make it again); otherwise a new one.
  const interview = async () => {
    if (setup && /--interview\b/.test(setup.title) && setup.status !== "error" && !s.profileReady) {
      onFiles("");
      setTalk(true);
      return;
    }
    setError("");
    try {
      await api("sessions", { prompt: "/setup --interview", access: SETUP_ACCESS });
      await refresh();
      onFiles("");
      setTalk(true);
    } catch (x) {
      setError(err(x));
    }
  };
  if (setup && shown) {
    // In the middle of the foot, what the conversation is doing: reading at work (an interview at work shows it in
    // the conversation itself), waiting for the user, or stopped before the profile was saved.
    const plate = setup.status === "running" ? (kind === "reading" && <StatusPlate kind="busy">{t(navira ? "serious.intro.working" : "welcome.cv.working")}</StatusPlate>)
      : setup.status === "error" ? (!s.profileReady && <StatusPlate kind="stop">{t("welcome.cv.stuck")}</StatusPlate>)
      : (setup.status === "waiting" || !s.profileReady) && <StatusPlate kind="ask">{t(navira ? "serious.intro.asks" : "welcome.cv.asks")}</StatusPlate>;
    const again = () => { setTalk(false); onFiles(setup.id); };
    return (
      <>
        <ConversationBox id={setup.id} />
        <Actions back={back} status={plate || undefined}
          note={navira ? <button type="button" className="s-pill ni-pill" onClick={again}>{t(s.profileReady ? "welcome.cv.newCv" : "welcome.cv.upload")}</button>
            : <Btn className="welcome-other welcome-again" onClick={again}>{t(s.profileReady ? "welcome.cv.newCv" : "welcome.cv.upload")}</Btn>}>
          <Go onClick={next}>{t("welcome.next")}</Go>
        </Actions>
      </>
    );
  }
  // What each drop takes, under it: the kinds of file, or LinkedIn's way to save one as a PDF, its steps with the
  // arrow between them (drawn in lines in Navira).
  const kinds = t("welcome.cv.kinds").split("|");
  const path = t("welcome.cv.linkedinSteps").split("|").map((step: string, i: number) => (
    <React.Fragment key={step}>{i > 0 && (navira ? <Line d={LINES.chev} className="ni-ico ni-onward" /> : <PixelArt className="icon-onward" rows={ONWARD} />)}<span>{step}</span></React.Fragment>
  ));
  return (
    <>
      <div className={navira ? "ni-drops" : "welcome-drops"}>
        <Drop label={t("welcome.cv.cv")} files={docs.cv} busy={busy === "cv"} onFiles={(f) => upload("cv", f)}
          takes={navira ? <span className="ni-drop-note">{kinds.map((k: string, i: number) => <React.Fragment key={k}>{i > 0 && " · "}<bdi>{k}</bdi></React.Fragment>)}</span>
            : <span className="welcome-kinds">{kinds.map((k: string) => <span key={k}>{k}</span>)}</span>} />
        <Drop label={t("welcome.cv.linkedin")} files={docs.linkedin} busy={busy === "linkedin"} onFiles={(f) => upload("linkedin", f)}
          takes={<span className={navira ? "ni-path" : "welcome-path"}>{path}</span>} />
      </div>
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      {/* Without a CV file, the step's other way, a red button, starts the interview instead, straight away; in Navira
          quiet words underlined, beside the way back. */}
      <Actions back={back} note={navira ? <button type="button" className="ni-quiet" onClick={interview}>{t("welcome.cv.none")}</button>
        : <Btn className="welcome-other" onClick={interview}>{t("welcome.cv.none")}</Btn>}>
        <Go disabled={!any && !s.profileReady} onClick={onward}>{t("welcome.next")}</Go>
      </Actions>
    </>
  );
}

// Where to search, as on the settings screen, in tabs like a notebook's dividers: the markets, the level, the roles
// from the ready-made list, and the industries, one at a time on a panel the open tab is joined to, each tab with its
// picture and what is chosen on it so far. The way on and back go from tab to tab before they leave the step, which
// needs a market and a role: the way on from the last tab with one missing opens its tab instead, which says then
// what is missing (tried), and not before. /setup may have chosen roles already; they show here picked.
const SEARCH_TABS = ["places", "level", "roles", "industries"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];
const TAB_PICTURES: Record<SearchTab, string[]> = {
  places: ["..XXXXX..", ".XX...XX.", "XX..X..XX", "XX.XXX.XX", "XX..X..XX", ".XX...XX.", "..XX.XX..", "...XXX...", "....X...."],
  level: ["......XXX", "......X.X", "...XXXX.X", "...X....X", "XXXX....X", "X.......X", "XXXXXXXXX"],
  roles: ["...XXX...", "...X.X...", "XXXXXXXXX", "X.......X", "X.......X", "XXXXXXXXX", "X.......X", "XXXXXXXXX"],
  industries: ["X........", "X.X.X....", "XXXXXXXXX", "X.X.X.X.X", "X.......X", "X.XX.XX.X", "XXXXXXXXX"],
};
const LEVELS: Level[] = ["any", "junior", "middle", "senior"];
// A level's picture, the tab's steps as three bars climbing: its own lit and the others in outline, all of them lit
// for any level. They climb the way the cards run, turned round in Hebrew by the CSS.
const STEP_HEIGHTS = [4, 7, 10];
const steps = (on: (step: number, x: number, y: number, top: number) => boolean) =>
  Array.from({ length: 10 }, (_, y) => STEP_HEIGHTS.map((h, i) => [0, 1, 2, 3].map((x) => (y >= 10 - h && on(i, x, y, 10 - h) ? "X" : ".")).join("")).join("."));
// In Navira the three bars are drawn in thin lines, the lit ones filled (bright green on the card picked, which is ink).
const BAR_X = [28, 15, 2];
const BAR_H = [12, 20, 28];
function LevelSteps({ level }: { level: Level }) {
  const lit = (step: number) => level === "any" || LEVELS.indexOf(level) === step + 1;
  if (useNavira()) return (
    <svg className="ni-bars" viewBox="0 0 40 30" aria-hidden="true">
      {BAR_H.map((h, i) => <rect key={i} className={lit(i) ? "lit" : ""} x={BAR_X[i]} y={29 - h} width={10} height={h} />)}
    </svg>
  );
  return (
    <span className="level-steps">
      <PixelArt className="level-step-off" rows={steps((i, x, y, top) => !lit(i) && (x === 0 || x === 3 || y === top || y === 9))} />
      <PixelArt className="level-step-on" rows={steps(lit)} />
    </span>
  );
}

// How long the level's word takes to type into the search box, a letter at a time, and to delete, and the pause
// before its first letter.
const TYPE_MS = 85;
const DELETE_MS = 45;
const TYPE_START_MS = 260;

// The word as the box shows it at the moment: the one before deleted a letter at a time, and the new one typed in
// the same way, from the tab's opening too; all at once for those who ask for less motion.
function useTyped(word: string) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (shown === word) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(word); return; }
    const typing = word.startsWith(shown);
    const timer = setTimeout(() => setShown(typing ? word.slice(0, shown.length + 1) : shown.slice(0, -1)),
      typing ? (shown ? TYPE_MS : TYPE_START_MS) : DELETE_MS);
    return () => clearTimeout(timer);
  }, [shown, word]);
  return shown;
}

// What the level does to the search: one of the roles chosen from the list, or Backend before any is, searched as
// it will be, in a box like a search's. The word the level adds is typed in as it changes, each letter dropping into
// place, the caret where the letters go meanwhile and at the end after; once typed, the highlighter is drawn over
// it. The tab has no heading, for all of it to fit on the board without scrolling: the cards say what the level is.
function LevelEffect({ roles, level }: { roles: any[]; level: Level }) {
  const { t, look } = useApp();
  const role = roles.map((r) => listedRole(r.id)).find((r) => r && !r.fixed) ?? listedRole("backend")!;
  const added = roleQuery(role, level).slice(0, -role.title.length).trim();
  const shown = useTyped(added);
  const typing = shown !== added;
  const caret = <span className={`level-caret ${typing ? "typing" : ""}`} />;
  return (
    <div className="level-query" dir="ltr" role="img" aria-label={t("welcome.search.levelSearch", { query: roleQuery(role, level) })}>
      {look === "serious" ? <Line d={LINES.find} className="ni-ico level-query-find" /> : <PixelArt className="level-query-find" rows={FIND} />}
      <span>
        {shown && <span className={`level-added ${typing ? "" : "inked"}`}>{[...shown].map((c, i) => <span key={i} className="level-letter">{c}</span>)}</span>}
        {typing && caret}
        {shown && <span className="level-gap" />}
        {role.title}
        {!typing && caret}
      </span>
    </div>
  );
}

// The roles, as a notebook's index: the fields down the start side, the open one in the highlighter, each with how
// many of its roles are chosen, and the open field's roles beside them, a block each in rows of three, green with a
// tick once chosen. A box above them finds roles in the whole list by any of their names, in either language, and
// offers what is typed as a role of one's own when the list has none of that name, which the search then looks for
// as typed (roles.ts). Enter does what the box offers. One's own roles have a field at the end while there are any,
// where a click removes one. All of it fits the panel of the tallest board, as the level's does.
const OWN = "own";
// The most roles the box's finds show: rows of three, one of them taken by the offer of one's own when there is one.
const FOUND_MOST = 9;
// Names compared word by word from the start of a word, whatever stands between the words, so "dev" finds Backend
// Developer and ".net" .NET, but "bi" not Mobile.
const plain = (s: string) => ` ${s.toLowerCase().split(/[\s/.,()\-]+/).filter(Boolean).join(" ")}`;
const LISTED_ROLES = ROLE_FIELDS.flatMap((f) => f.roles);
const namesOf = (r: ListedRole) => [r.title, r.he, r.en, r.hebrew ?? ""].map(plain);
const fieldOf = (r: ListedRole) => ROLE_FIELDS.find((f) => f.roles.includes(r))!.id;

function RolesPicker({ draft, update, missing = false }: { draft: any; update: (fn: (d: any) => void) => void; missing?: boolean }) {
  const { t, lang, look } = useApp();
  // The tick on a role chosen, and the plus on the offer of one's own: pixels on the board, lines in Navira.
  const tick = look === "serious" ? <Line d={LINES.check} /> : <Tick />;
  const roles: Role[] = draft.roles;
  const own = roles.filter((r) => !listedRole(r.id));
  const picked = (id: string) => roles.some((x) => x.id === id);
  const [field, setField] = useState(() => ROLE_FIELDS.find((f) => f.roles.some((r) => picked(r.id)))?.id ?? ROLE_FIELDS[0].id);
  const [query, setQuery] = useState("");
  const typed = plain(query);
  const words = typed.trim() ? typed : "";
  const exact = words ? (matchListed(query, draft.seniority) ?? LISTED_ROLES.find((r) => namesOf(r).includes(words))) : undefined;
  const offer = Boolean(words) && !exact && !own.some((r) => plain(r.query) === words || plain(r.label) === words);
  const found = words ? LISTED_ROLES.filter((r) => namesOf(r).some((n) => n.includes(words))) : [];
  const ownFound = words ? own.filter((r) => plain(r.label).includes(words) || plain(r.query).includes(words)) : [];
  const open = field === OWN && !own.length ? ROLE_FIELDS[0].id : field;
  const index = [
    ...ROLE_FIELDS.map((f) => ({ id: f.id, name: f[lang], n: f.roles.filter((r) => picked(r.id)).length })),
    ...(own.length ? [{ id: OWN, name: t("settings.ownRoles"), n: own.length }] : []),
  ];
  const toggle = (r: ListedRole) => update((d) => {
    d.roles = picked(r.id) ? d.roles.filter((x: Role) => x.id !== r.id) : [...d.roles, fromList(r, d.seniority)];
  });
  const remove = (r: Role) => update((d) => { d.roles = d.roles.filter((x: Role) => x.id || x.query !== r.query); });
  const take = () => {
    const typed = query.trim();
    if (exact) {
      if (!picked(exact.id)) toggle(exact);
      setField(fieldOf(exact));
    } else if (offer) {
      update((d) => { d.roles.push({ label: typed, query: typed }); });
      setField(OWN);
    } else return;
    setQuery("");
  };
  const pick = (r: ListedRole) => (
    <button key={r.id} type="button" className="role-pick" dir="auto" aria-pressed={picked(r.id)} onClick={() => toggle(r)}>
      {picked(r.id) && tick}<span>{r[lang]}</span>
    </button>
  );
  const mine = (r: Role) => (
    <button key={r.query} type="button" className="role-pick" dir="auto" aria-pressed="true" aria-label={`${t("common.remove")} ${r.label}`} onClick={() => remove(r)}>
      {tick}<span>{r.label}</span>
    </button>
  );
  const shown = words
    ? [...found.map(pick), ...ownFound.map(mine)].slice(0, offer ? FOUND_MOST - 3 : FOUND_MOST)
    : open === OWN ? own.map(mine) : ROLE_FIELDS.find((f) => f.id === open)!.roles.map(pick);
  return (
    <div className="roles-picker">
      <div className="role-index" role="group" aria-label={t("welcome.search.tabs.roles")}>
        {index.map((f) => (
          <button key={f.id} type="button" aria-pressed={!words && open === f.id} onClick={() => { setField(f.id); setQuery(""); }}>
            <span>{f.name}</span>{f.n > 0 && <span className="welcome-count on">{f.n}</span>}
          </button>
        ))}
      </div>
      <div className="role-side">
        <label className="role-find">
          <input type="text" dir={query ? "auto" : undefined} maxLength={60} value={query} placeholder={t("welcome.search.rolesFind")} aria-label={t("welcome.search.rolesFind")}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); take(); }
              else if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); }
            }} />
          {look === "serious" ? <Line d={LINES.find} className="ni-ico role-find-icon" /> : <PixelArt className="role-find-icon" rows={FIND} />}
        </label>
        {missing && !roles.length && <p className="error-line" role="alert">{t("welcome.search.noRole")}</p>}
        <div className="role-grid" role="group" aria-label={words ? t("welcome.search.rolesFind") : index.find((f) => f.id === open)!.name}>
          {shown}
          {offer && (
            <button type="button" className="role-pick role-add" onClick={take}>
              {look === "serious" ? <Line d={LINES.plus} /> : <PixelArt className="tick" rows={PLUS} />}<span>{t("welcome.search.addOwn")} <bdi>{query.trim()}</bdi></span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// The industries outside high-tech, as tiles (portals.ts): green while their employers are read, which is every one
// until some are turned off. Lit as the settings have it: in the industries chosen, none meaning all, and outside
// high-tech only while that is on, except defence, which is read either way. A change writes both back: the tiles
// lit as the industries, with high-tech kept among them for the daily run to go on searching it (settings.ts), or
// none for all of them; and outside high-tech on while any tile but defence is lit. With none lit, no employer is.
const TILES = INDUSTRIES.filter((i) => i.id !== "hightech");
const TILE_PICTURES: Record<string, string[]> = {
  health: ["...XXX...", "...X.X...", "XXXX.XXXX", "X.......X", "XXXX.XXXX", "...X.X...", "...XXX..."],
  insurance: ["....X....", "..XXXXX..", ".XXXXXXX.", "XXXXXXXXX", "....X....", "....X....", "..X.X....", "...X....."],
  finance: ["XXXXXXXXX", "X.......X", "X..XXX..X", "X.X...X.X", "X..XXX..X", "X.......X", "XXXXXXXXX"],
  government: ["....X....", "..XX.XX..", "XX.....XX", "XXXXXXXXX", ".X.X.X.X.", ".X.X.X.X.", ".X.X.X.X.", "XXXXXXXXX"],
  local: ["....X....", "...XXX...", "..XX.XX..", ".XX...XX.", "XXXXXXXXX", ".X.....X.", ".X.XXX.X.", ".X.X.X.X."],
  academia: ["XX.....XX", "X.XX.XX.X", "X...X...X", "X...X...X", "X...X...X", "XXX.X.XXX", "...XXX..."],
  telecom: [".X.....X.", "..X...X..", "...X.X...", "XXXXXXXXX", "X.......X", "X.......X", "XXXXXXXXX", ".X.....X."],
  retail: ["XX.......", ".X.......", ".XXXXXXXX", "..X....X.", "..XXXXXX.", "..X......", "..XXXXXX.", "...X..X.."],
  industry: [".......XX", "......XX.", "X..X..XX.", "XX.XX.XX.", "XXXXXXXXX", "X.......X", "X.XX.XX.X", "XXXXXXXXX"],
  energy: ["....XXXX.", "...XXXX..", "..XXXX...", ".XXXXXXX.", "....XXX..", "...XXX...", "..XX.....", ".X......."],
  transport: ["XXXXXXXXX", "X.X.X.X.X", "XXXXXXXXX", "X.......X", "XXXXXXXXX", ".XX...XX."],
  defense: ["XXXXXXXXX", "X...X...X", "X...X...X", "X...X...X", ".X..X..X.", ".X..X..X.", "..X.X.X..", "...XXX..."],
};
// How many of each industry's employers are read, and of them all, in round hundreds once there are a hundred
// ("100+").
const EMPLOYERS: Record<string, number> = Object.fromEntries(TILES.map((i) => [i.id, PORTALS.filter((p) => p.kind === "employer" && p.how === "read" && p.industry === i.id).length]));
const ALL_EMPLOYERS = Object.values(EMPLOYERS).reduce((a, b) => a + b, 0);
const ALL_SAID = ALL_EMPLOYERS >= 100 ? `${Math.floor(ALL_EMPLOYERS / 100) * 100}+` : String(ALL_EMPLOYERS);
const tilesLit = (d: any) => {
  const chosen: string[] = d.industries ?? [];
  return TILES.map((i): string => i.id).filter((id) => (!chosen.length || chosen.includes(id)) && (d.lowTech !== false || id === "defense"));
};
// How long the tiles' wave lasts, coming in or turned over all at once: a step of 35ms between them (styles.css)
// and the last one's hop.
const WAVE_MS = TILES.length * 35 + 340;

// The tiles, under what they are about and a switch of two, all of them or high-tech only. They come in with a wave,
// and the switch turns them over in another (switched), the grid drawn again for it to start over.
function IndustryTiles({ draft, update }: { draft: any; update: (fn: (d: any) => void) => void }) {
  const { t, lang, look } = useApp();
  const navira = look === "serious";
  const lit = tilesLit(draft);
  const [waves, setWaves] = useState(0);
  const [wave, setWave] = useState(true);
  useEffect(() => {
    if (!wave) return;
    const timer = setTimeout(() => setWave(false), WAVE_MS);
    return () => clearTimeout(timer);
  }, [wave, waves]);
  const light = (on: (id: string) => boolean) => update((d) => {
    const ids = TILES.map((i) => i.id).filter(on);
    d.industries = ids.length === TILES.length ? [] : ["hightech", ...ids];
    d.lowTech = ids.some((id) => id !== "defense");
  });
  const all = (on: boolean) => { light(() => on); setWaves((n) => n + 1); setWave(true); };
  return (
    <>
      <div className="ind-head">
        <div className="ind-words">
          <span className="ind-title">{t("settings.lowTech")}</span>
          <span className="ind-note">{t("welcome.search.industriesNote", { n: ALL_SAID })}</span>
        </div>
        <div className={`segmented ${waves ? "moved" : ""}`} role="group" aria-label={t("settings.lowTech")}>
          <button type="button" aria-pressed={lit.length === TILES.length} onClick={() => all(true)}>{t("welcome.search.all")}</button>
          <button type="button" aria-pressed={!lit.length} onClick={() => all(false)}>{t("welcome.search.onlyHightech")}</button>
        </div>
      </div>
      <div key={waves} className={`ind-grid ${wave ? "wave" : ""} ${wave && waves ? "switched" : ""}`} role="group" aria-label={t("welcome.search.tabs.industries")}>
        {TILES.map((i, n) => {
          const on = lit.includes(i.id);
          return (
            <button key={i.id} type="button" className="ind-tile" style={{ "--i": n } as React.CSSProperties} aria-pressed={on}
              aria-label={`${i[lang]}, ${t("welcome.search.employers", { n: EMPLOYERS[i.id] })}`}
              onClick={() => light((id) => (id === i.id ? !on : lit.includes(id)))}>
              <span className="ind-count">{navira ? EMPLOYERS[i.id] : <Digits n={EMPLOYERS[i.id]} />}</span>
              {navira ? <Line d={INDUSTRY_LINES[i.id] ?? LINES.page} className="ni-ico ind-icon" /> : <PixelArt className="ind-icon" rows={TILE_PICTURES[i.id]} />}
              <span className="ind-name">{t(`welcome.search.industry.${i.id}`)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function SearchStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, lang, refresh, look } = useApp();
  const navira = look === "serious";
  const [draft, setDraft] = useState<any>(() => structuredClone(s.settings));
  const saving = useAutoSave(draft, async (d) => { await api("settings", { ...d, language: lang }); await refresh(); });
  const update = (fn: (d: any) => void) => { const n = structuredClone(draft); fn(n); setDraft(n); };
  const [tab, setTab] = useState<SearchTab>("places");
  const at = SEARCH_TABS.indexOf(tab);
  const last = at === SEARCH_TABS.length - 1;
  const [tried, setTried] = useState(false);
  const onward = () => {
    if (!last) return setTab(SEARCH_TABS[at + 1]);
    const missing = !draft.markets.length ? "places" : !draft.roles.length ? "roles" : null;
    if (!missing) return next();
    setTried(true);
    setTab(missing);
  };
  const count = (n: number | string, on: boolean) => <span className={`welcome-count ${on ? "on" : ""}`}>{n}</span>;
  const lit = tilesLit(draft).length;
  const tick = navira ? <Line d={LINES.check} className="ni-ico ni-ok" /> : <Tick />;
  const status: Record<SearchTab, React.ReactNode> = {
    places: draft.markets.length ? tick : null,
    level: tick,
    roles: count(draft.roles.length, draft.roles.length > 0),
    industries: lit === TILES.length ? count(t("welcome.search.all"), false) : count(lit, lit > 0),
  };
  return (
    <>
      <div className="search-tabs" role="tablist" aria-label={t("welcome.search.title")}>
        {SEARCH_TABS.map((x) => (
          <button key={x} type="button" role="tab" id={`search-tab-${x}`} aria-selected={tab === x} aria-controls="search-panel"
            className={`search-tab ${navira ? "s-pill" : ""} ${tab === x ? "here" : ""}`} onClick={() => setTab(x)}>
            {!navira && <PixelArt className="search-tab-picture" rows={TAB_PICTURES[x]} />}{t(`welcome.search.tabs.${x}`)}{status[x]}
          </button>
        ))}
      </div>
      <div key={tab} className="search-panel" id="search-panel" role="tabpanel" aria-labelledby={`search-tab-${tab}`}>
        {/* In Navira its pins, × and + are the site's line icons (not bare), restyled under .ni. */}
        {tab === "places" && <MarketsEditor bare={!navira} quiet={!tried} draft={draft} update={update} title={<h2 className="welcome-sub">{t("settings.markets")}</h2>} />}
        {tab === "level" && (
          <>
            <div className="level-picks" role="group" aria-label={t("settings.seniority")}>
              {LEVELS.map((v) => (
                <button key={v} type="button" className="level-pick" aria-pressed={draft.seniority === v} onClick={() => update((d) => {
                  d.seniority = v;
                  d.roles = d.roles.map((r: any) => (listedRole(r.id) ? fromList(listedRole(r.id)!, v) : r));
                })}>
                  <LevelSteps level={v} />
                  <span className="level-words">
                    <span className="level-name">{t(`settings.levels.${v}`)}</span>
                    <span className="level-who">{t(`welcome.search.levelWho.${v}`)}</span>
                  </span>
                </button>
              ))}
            </div>
            {navira && <span className="ni-kicker ni-q-label">{t("serious.intro.inQuery")}</span>}
            <LevelEffect roles={draft.roles} level={draft.seniority} />
          </>
        )}
        {tab === "roles" && <RolesPicker draft={draft} update={update} missing={tried} />}
        {tab === "industries" && <IndustryTiles draft={draft} update={update} />}
      </div>
      {/* In Navira whether it is saved says so the whole time, at the top of the paper. */}
      <Actions back={() => (at > 0 ? setTab(SEARCH_TABS[at - 1]) : back())} saved={<SaveNote state={saving} all={navira} />}>
        <Go onClick={onward}>{t("welcome.next")}</Go>
      </Actions>
    </>
  );
}

// Google's page for making an app password, and the code that opens it on a phone (public/app-passwords-qr.svg,
// made from this address).
const APP_PASSWORDS = "https://myaccount.google.com/apppasswords";
// Going on to the phone in that window: when the phone's page goes on, the other still falling, and how long it takes
// to go on (page-fall and page-stick in styles.css).
const STICK_AT_MS = 360;
const STICK_MS = 300;
// How long the window takes to go away; matches pop-out in styles.css.
const CLOSE_MS = 240;
// The × on its pages, as the places' in the settings.
const CROSS = ["XX...XX", "XXX.XXX", ".XXXXX.", "..XXX..", ".XXXXX.", "XXX.XXX", "XX...XX"];
// A picture for each of the phone's steps rather than a number, on the board's paper in its colours: the phone with
// the code being scanned, a fingerprint, the keyboard with a key down.
const PHONE_STEPS: { key: "scan" | "confirm" | "type"; rows: string[]; colors: Record<string, string> }[] = [
  {
    key: "scan",
    rows: [
      "...OOOOOOO...", "..OOOwwwOOO..", "..OsssssssO..", "..OsggsggsO..", "..OsgsssgsO..", "..OsssssssO..", "..OrrrrrrrO..",
      "..OsssssssO..", "..OsgsssgsO..", "..OsggsggsO..", "..OsssssssO..", "..OOOOwOOOO..", "...OOOOOOO...",
    ],
    colors: { O: "#3a2414", w: "#a58a6a", s: "#ffffff", g: "#367a32", r: "#d0302f" },
  },
  {
    key: "confirm",
    rows: [
      "....XXXXX....", "..XX.....XX..", ".X..XXXXX..X.", "X..X.....X..X", "X.X..XXX..X.X", "X.X.X...X.X.X", "..X.X.X.X.X.X",
      ".X..X.X.X.X..", ".X.X..X.X..X.", "...X.X..X..X.", "..X..X.X..X..", ".X..X..X.....", "...X..X......",
    ],
    colors: { X: "#367a32" },
  },
  {
    key: "type",
    rows: [
      ".............", ".............", ".OOOOOOOOOOO.", "OkkOkkOkkOkkO", "OddOddOddOddO", "OOOOOOOOOOOOO", "OkkOkkOyyOkkO",
      "OddOddOYYOddO", "OOOOOOOOOOOOO", "OkOkkkkkkkOkO", "OdOdddddddOdO", ".OOOOOOOOOOO.", ".............",
    ],
    colors: { O: "#3a2414", k: "#fffaf0", d: "#ead8b2", y: "#ffc94a", Y: "#c98a1a" },
  },
];

// How to make an app password (MailStep): Google asks to confirm the sign-in with a fingerprint, a face or a passkey,
// which a desktop computer often can't give. So first which computer this is: on one that can, Google's page opens
// at once; otherwise the password is made on the phone, through the code or the address, and typed in here. A small
// board over the step with a ruled page on it, as the board's is; the page's ×, a click outside it or Escape closes
// it. Both pages are on it one over the other, the one not shown hidden, so the board is the same size for each.
// Going on to the phone, the page falls off the board and the phone's is stuck on in its place. However it closes, it
// pops away first, its backdrop with it, and only then goes. With reduced motion all of it just happens.
// In Navira (Sean 2026-11-28, the entry board's app password, option ב "גיליון מהצד") it is a sheet the full height of
// the window from the side of the colour cell, the mail step still in sight on the other: the question is a choice of
// two rows, and the row chosen unrolls in place, the laptop's with the way to Google's page (which opens it and
// closes the sheet), the desktop's with the code, the phone's steps numbered with a drawing each that draws itself,
// the address, and the way back to type the password in. Picking the other row rolls the first back up.
function AppPasswordHelp({ onClose, onTyping }: { onClose: () => void; onTyping: () => void }) {
  const { t, look } = useApp();
  const box = useRef<HTMLDialogElement>(null);
  const phoneView = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState(false);
  // The page falling, and then the phone's going on while it still is.
  const [turn, setTurn] = useState<"" | "fall" | "stick">("");
  const [closing, setClosing] = useState(false);
  // Navira's row chosen, none at first.
  const [way, setWay] = useState<"" | "laptop" | "desktop">("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    box.current?.showModal();
    return () => timers.current.forEach(clearTimeout);
  }, []);
  // Gone, and then what is to happen next, once nothing waits behind the window any more.
  const close = (then?: () => void) => {
    if (closing) return;
    const go = () => { box.current?.close(); then?.(); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    setClosing(true);
    timers.current.push(setTimeout(go, CLOSE_MS));
  };
  if (look === "serious") {
    // A row of the choice, and under it what it unrolls (rolled up and out of the keyboard's way while not chosen).
    const row = (key: "laptop" | "desktop", body: React.ReactNode) => (
      <div className={`ni-way ${way === key ? "on" : ""}`}>
        <button type="button" className="ni-way-row" aria-expanded={way === key} aria-controls={`ni-way-${key}`} onClick={() => setWay(way === key ? "" : key)}>
          <i aria-hidden="true" />{t(`welcome.mail.help.${key}`)}<Line d={LINES.down} className="ni-ico ni-way-chev" />
        </button>
        <div className="ni-roll" id={`ni-way-${key}`} ref={(el) => { if (el) el.inert = way !== key; }}>
          <div className="ni-roll-in">{body}</div>
        </div>
      </div>
    );
    return (
      <dialog ref={box} className={`ni-ask ${closing ? "closing" : ""}`} aria-labelledby="welcome-ask-title"
        onClose={onClose} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === box.current) close(); }}>
        <div className="ni-ask-bar">
          <span className="ni-kicker">{t("serious.intro.help.kicker")}</span>
          <button type="button" className="ni-x" aria-label={t("common.close")} onClick={() => close()}><Line d={LINES.x} /></button>
        </div>
        <div className="ni-ask-in">
          <h2 id="welcome-ask-title">{t("welcome.mail.help.title")}</h2>
          <p>{t("welcome.mail.help.text")}</p>
          <span className="ni-kicker ni-ask-q">{t("welcome.mail.help.question")}</span>
          <div className="ni-ways">
            {row("laptop", (
              <div className="ni-lap">
                <p>{t("serious.intro.help.laptop")}</p>
                <a className="s-next ni-next sm" href={APP_PASSWORDS} target="_blank" rel="noopener noreferrer" onClick={() => close()}>{t("serious.intro.help.google")}{NEXT_ARROW}</a>
              </div>
            ))}
            {row("desktop", (
              <>
                <div className="ni-phone">
                  <img className="ni-qr" src="/app-passwords-qr.svg" width={164} height={164} alt={t("welcome.mail.help.code")} />
                  <ol>
                    {PHONE_STEPS.map((step, i) => (
                      <li key={step.key} style={{ "--i": i } as React.CSSProperties}>
                        <span className="ni-step-mark">
                          <svg className="ni-ico" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d={LINES[({ scan: "phone", confirm: "finger", type: "keys" } as const)[step.key]]} /></svg>
                          <b aria-hidden="true">{i + 1}</b>
                        </span>
                        <span>{t(`welcome.mail.help.${step.key}`)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <p className="ni-addr">{t("welcome.mail.help.address")} <bdi dir="ltr">myaccount.google.com/apppasswords</bdi></p>
                <div className="ni-ask-done"><button type="button" className="s-pill ink" onClick={() => close(onTyping)}>{t("welcome.mail.help.done")}</button></div>
              </>
            ))}
          </div>
        </div>
      </dialog>
    );
  }
  const cross = (
    <button type="button" className="welcome-ask-x" aria-label={t("common.close")} onClick={() => close()}>
      <PixelArt className="welcome-ask-x-art" rows={CROSS} />
    </button>
  );
  const toPhone = () => {
    if (turn) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The phone's page, its button taking the focus from the one pressed, now going.
    const show = () => {
      flushSync(() => { setPhone(true); if (!calm) setTurn("stick"); });
      phoneView.current?.querySelector<HTMLButtonElement>(".welcome-ask-foot button")?.focus();
    };
    if (calm) return show();
    setTurn("fall");
    timers.current.push(setTimeout(show, STICK_AT_MS), setTimeout(() => setTurn(""), STICK_AT_MS + STICK_MS));
  };
  return (
    <dialog ref={box} className={`welcome-ask ${closing ? "closing" : ""}`} aria-labelledby={phone ? "welcome-ask-phone-title" : "welcome-ask-title"}
      onClose={onClose} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === box.current) close(); }}>
      {/* The interface's own words, in its direction: dir="auto" would turn a line starting with Google round. */}
      <div className={`welcome-ask-page ${turn ? "fall" : ""}`} hidden={phone && !turn}>
        <h2 id="welcome-ask-title">{t("welcome.mail.help.title")}</h2>
        {cross}
        <p>{t("welcome.mail.help.text")}</p>
        <p className="welcome-ask-q">{t("welcome.mail.help.question")}</p>
        <div className="welcome-ask-choices">
          <a className="btn" href={APP_PASSWORDS} target="_blank" rel="noopener noreferrer" onClick={() => close()}>{t("welcome.mail.help.laptop")}</a>
          <Btn onClick={toPhone}>{t("welcome.mail.help.desktop")}</Btn>
        </div>
      </div>
      <div className={`welcome-ask-page ${turn === "stick" ? "stick" : ""}`} hidden={!phone} ref={phoneView}>
        <h2 id="welcome-ask-phone-title">{t("welcome.mail.help.phoneTitle")}</h2>
        {cross}
        <div className="welcome-ask-phone">
          <img src="/app-passwords-qr.svg" width={148} height={148} alt={t("welcome.mail.help.code")} />
          {/* Each step a line, its picture at its start, the address to open by hand on a line of its own under them,
              and the button under that, beside the code. */}
          <div className="welcome-ask-steps">
            <ol>
              {PHONE_STEPS.map((step) => (
                <li key={step.key}><Sprite className="welcome-ask-icon" rows={step.rows} colors={step.colors} />{t(`welcome.mail.help.${step.key}`)}</li>
              ))}
            </ol>
            <p className="welcome-ask-or">{t("welcome.mail.help.address")} <span className="welcome-ask-url" dir="ltr">myaccount.google.com/apppasswords</span></p>
            <div className="welcome-ask-foot"><Btn kind="cta" onClick={() => close(onTyping)}>{t("welcome.mail.help.done")}</Btn></div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

// The hours of the day in the strip for the daily email's times (HourStrip), midnight first: the sky at each, and the
// night's, with stars in their sky.
const SKY = [
  "#1a1f52", "#1a1f52", "#1d2360", "#222a6e", "#2f3a8a", "#5b4a96", "#ee9b90", "#f6c28b", "#a9dcef", "#94d2ec", "#86c7e6", "#7fc2e4",
  "#7abfe3", "#7fc2e4", "#86c7e6", "#94cde8", "#a7cfe0", "#f3c26b", "#ef8f5a", "#a8578f", "#5b3f8f", "#33337a", "#262c6e", "#1f2463",
];
const NIGHT = new Set([0, 1, 2, 3, 4, 20, 21, 22, 23]);
// What flies in an hour's sky once it is picked, the moon at midnight and the sun at noon.
const HOUR_MAIL = { rows: ["OOOOOOOOO", "OOpppppOO", "OpOpppOpO", "OppOpOppO", "OpppOpppO", "OpppppppO", "OOOOOOOOO"], colors: { O: "#3a2414", p: "#fffaf0" } };
const MOON = { rows: ["..MMM.", ".MMm..", "MMm...", "MMm...", "MMm...", ".MMm..", "..MMM."], colors: { M: "#fff3c4", m: "#e8d48a" } };
const SUN = { rows: ["..Y.Y..", ".......", "Y.YYY.Y", "..YYY..", "Y.YYY.Y", ".......", "..Y.Y.."], colors: { Y: "#ffc94a" } };
const hourTime = (h: number) => `${String(h).padStart(2, "0")}:00`;

// The daily email's times on the board: a strip of the day's sky in pixels, an hour to each column with its number
// under it, from midnight at the start round to the last hour. An hour pressed lights up, an envelope flying in its
// sky, as many as wanted but one at least: taking the last away, the strip shakes its head. Times saved with minutes
// light their hour. One stop for Tab, the arrows going along it the way it runs on the screen.
// In Navira: 24 cells in fine rules, the night's on the soft grey, the moon at midnight and the sun at noon in lines,
// the hours picked green with an envelope, and the strip shaking its head the same way.
function HourStrip({ times, onChange, labelledBy }: { times: string[]; onChange: (times: string[]) => void; labelledBy: string }) {
  const navira = useNavira();
  const lit = new Set(times.map((x) => parseInt(x, 10)));
  const strip = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(() => (lit.size ? Math.min(...lit) : 9));
  // Its class taken off and put back on, so that it shakes again each time.
  const no = () => {
    const el = strip.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  };
  const toggle = (h: number) => {
    setAt(h);
    if (lit.has(h)) return lit.size > 1 ? onChange(times.filter((x) => parseInt(x, 10) !== h)) : no();
    onChange([...times, hourTime(h)].sort());
  };
  const move = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const by: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    const to = e.key === "Home" ? 0 : e.key === "End" ? 23 : e.key in by ? (at + by[e.key] + 24) % 24 : null;
    if (to === null) return;
    e.preventDefault();
    setAt(to);
    strip.current?.querySelectorAll<HTMLButtonElement>(".hour")[to]?.focus();
  };
  return (
    <div ref={strip} className="hour-strip" role="group" aria-labelledby={labelledBy}
      onAnimationEnd={(e) => { if (e.animationName === "shake" || e.animationName === "ni-shake") e.currentTarget.classList.remove("shake"); }}>
      {SKY.map((sky, h) => (
        <button key={h} type="button" className={`hour ${NIGHT.has(h) ? "night" : ""}`} style={{ "--sky": sky } as React.CSSProperties}
          aria-label={hourTime(h)} aria-pressed={lit.has(h)} tabIndex={h === at ? 0 : -1}
          onClick={() => toggle(h)} onKeyDown={move}>
          {navira ? (
            <>
              <span className="hour-sky">
                {lit.has(h) ? <Line d={LINES.mail} className="ni-ico hour-mail" /> : h === 0 ? <Line d={LINES.moon} /> : h === 12 ? <Line d={LINES.sun} /> : null}
              </span>
              <span className="hour-n">{String(h).padStart(2, "0")}</span>
            </>
          ) : (
            <>
              <span className="hour-sky">
                {lit.has(h) ? <Sprite className="hour-mail" rows={HOUR_MAIL.rows} colors={HOUR_MAIL.colors} />
                  : h === 0 ? <Sprite className="hour-moon" rows={MOON.rows} colors={MOON.colors} />
                  : h === 12 ? <Sprite className="hour-sun" rows={SUN.rows} colors={SUN.colors} /> : null}
              </span>
              <span className="hour-n"><Digits n={h} /></span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

// Claude's quota, in the note under the hours once more are picked than are advised: a battery whose four bars
// drain as more are picked, three of them at four to six hours a day and one fewer every three hours more, in hotter
// colours, empty from thirteen.
const BATTERY = [
  "OOOOOOOOOOOOOOO..", "O.............O..", "O.11.22.33.44.O..", "O.11.22.33.44.OOO", "O.11.22.33.44.OOO",
  "O.11.22.33.44.OOO", "O.11.22.33.44.O..", "O.............O..", "OOOOOOOOOOOOOOO..",
];
const BATTERY_BARS = ["", "#d0302f", "#f39c3c", "#ffc94a"];
const batteryBars = (hours: number) => Math.max(0, 3 - Math.floor((hours - 4) / 3));
// Navira's bars, in its own red, orange and yellow.
const NI_BARS = ["", "#ba080d", "#f5571c", "#fab23a"];
const batteryFor = (hours: number) => BATTERY.map((row) => row.replace(/[1-4]/g, (bar) => (Number(bar) <= batteryBars(hours) ? "l" : ".")));

// The daily email on: an envelope with a green tick, beside that it is on, and when and where it goes.
const MAIL_ON = {
  rows: [
    "OOOOOOOOOOOOOOOOOOOOO...", "OOfffffffffffffffffOO...", "OpOfffffffffffffffOpO...", "OpppOfffffffffffOpppO...", "OppppOfffffffffOppppO...",
    "OpppppOfffffffOpppppO...", "OppppppOfffffOppppppO...", "OpppppppOfffOpppppppO...", "OppppppppOfOppppppppO...", "OpppppppppppppppOOOOO...",
    "OppppppppppppppOGGGGGO..", "OpppppppppppppOGGGGGGwO.", "OppppppppppppOGGGGGGwwGO", "OOOOOOOOOOOOOOGwGGGwwGGO", ".............OGwwGwwGGGO",
    ".............OGGwwwGGGGO", "..............OGGwGGGGO.", "...............OGGGGGO..", "................OOOOO...",
  ],
  colors: { O: "#3a2414", p: "#fffaf0", f: "#ead8b2", G: "#367a32", w: "#ffffff" },
};

// The daily email: the Gmail account it goes out from, and the same address to get it, and at the bottom the hours
// it runs at. Saved, the run is on; it can wait, and the settings screen turns it on later.
function MailStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, lang, err, refresh, look } = useApp();
  const navira = look === "serious";
  const on = Boolean(s.settings.automation?.enabled);
  const [email, setEmail] = useState(String(s.settings.automation?.email ?? ""));
  const [password, setPassword] = useState("");
  const [help, setHelp] = useState(false);
  const passwordBox = useRef<HTMLInputElement>(null);
  const [times, setTimes] = useState<string[]>(() => (s.settings.automation?.runTimes?.length ? s.settings.automation.runTimes : ["09:00"]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("automation/mail", { user: email, password });
      await api("settings", { ...s.settings, automation: { ...s.settings.automation, enabled: true, email, runTimes: times } });
      await refresh();
      next();
    } catch (x) {
      setError(err(x));
    }
    setBusy(false);
  };
  if (on) {
    const when = s.settings.automation.runTimes?.length ? s.settings.automation.runTimes : ["09:00"];
    const hours = new Intl.ListFormat(lang, { type: "conjunction" }).format(when.map((time: string) => t("welcome.mail.atTime", { time })));
    return (
      <>
        <div className="welcome-mail-on" role="status">
          {navira
            ? <svg className="ni-mail-on" viewBox="0 0 64 52" aria-hidden="true"><path pathLength={1} d="M3 7h46v32H3z M4 8l22 17 22-17" /><circle cx="50" cy="38" r="11" /><path pathLength={1} d="M45 38.5l3.5 3.5 6.5-7" /></svg>
            : <Sprite className="welcome-mail-on-art" rows={MAIL_ON.rows} colors={MAIL_ON.colors} />}
          <p><strong>{t("welcome.mail.onTitle")}</strong><span>{t("welcome.mail.onWhen", { times: hours, email: s.settings.automation.email })}</span></p>
        </div>
        <Actions back={back}><Go onClick={next}>{t("welcome.next")}</Go></Actions>
      </>
    );
  }
  return (
    <form id="welcome-mail" className="welcome-form" onSubmit={enable}>
      <div className="fields">
        <Field label={t("settings.gmail")}><input type="email" dir="ltr" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {/* What an app password is shows where it is asked for: how to make one at the other end of its name's line
            (AppPasswordHelp), and, in the box until something is typed, that it is not the usual password. Its
            name labels the box alone, the button beside it outside the label. */}
        <div className="field">
          <span className="field-label">
            <label htmlFor="welcome-app-password">{t("settings.appPassword")}</label>
            <button type="button" className="welcome-help" onClick={() => setHelp(true)}>{t("welcome.mail.how")}</button>
          </span>
          <input id="welcome-app-password" ref={passwordBox} type="password" dir={password ? "ltr" : undefined} autoComplete="off" placeholder={t("welcome.mail.notUsual")}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <span className="field-label" id="welcome-hours">{t("settings.runTimes")}</span>
        <HourStrip times={times} onChange={setTimes} labelledBy="welcome-hours" />
      </div>
      {times.length > RUN_TIMES_ADVISED && (
        <div className="welcome-hours-note" role="status">
          {/* In Navira a battery drawn in lines, its bars filled in the same hotter colours as they drain. */}
          {navira ? (
            <svg className="ni-battery" viewBox="0 0 34 18" aria-hidden="true" style={{ "--bar": NI_BARS[batteryBars(times.length)] } as React.CSSProperties}>
              <path d="M1.5 1.5h27v15h-27z M28.5 6.5h3v5h-3" />
              {[0, 1, 2, 3].map((i) => <rect key={i} className={i < batteryBars(times.length) ? "lit" : ""} x={4 + i * 6} y={4.5} width={4} height={9} />)}
            </svg>
          ) : <Sprite className="welcome-hours-battery" rows={batteryFor(times.length)} colors={{ O: "#3a2414", l: BATTERY_BARS[batteryBars(times.length)] }} />}
          <p><strong>{t("settings.runTimesManyTitle")}</strong><span>{t("settings.runTimesManyWhy")} <b>{t("settings.runTimesManyQuota")}</b></span></p>
        </div>
      )}
      {help && <AppPasswordHelp onClose={() => setHelp(false)} onTyping={() => passwordBox.current?.focus()} />}
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      <Actions back={back} note={<button type="button" className={navira ? "ni-quiet" : "welcome-link"} onClick={next}>{t("welcome.mail.later")}</button>}>
        <Go type="submit" form="welcome-mail" disabled={busy || !email.trim() || !password}>{t(navira ? "serious.intro.enable" : "welcome.mail.enable")}</Go>
      </Actions>
    </form>
  );
}

// Pip's paw stamped in ink at the end, as a real one is and not drawn in the board's pixels: the big pad and four
// toes, their edges ragged, the ink solid but thinner in patches and with the paper showing through in a few specks,
// some spatters, and a faint smear where it slid; the word across the pad in the paper's colour, a little ragged too.
function PawStamp({ word }: { word: string }) {
  return (
    <svg className="welcome-paw-art" viewBox="0 0 140 130">
      <defs>
        <filter id="paw-ink" x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves={2} seed={4} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={7} xChannelSelector="R" yChannelSelector="G" result="ragged" />
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={10} result="grain" />
          <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -1.2" result="specks" />
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={1} seed={22} result="patch" />
          <feColorMatrix in="patch" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.4 0 0 0 0.45" result="density" />
          <feComposite in="ragged" in2="specks" operator="in" result="specked" />
          <feComposite in="specked" in2="density" operator="in" />
        </filter>
        <filter id="paw-word" x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.12" numOctaves={1} seed={6} result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale={1.6} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g filter="url(#paw-ink)" fill="#9e1f16">
        <path opacity={0.25} d="M48 96 C47 74 62 69 75 75 C88 69 104 74 104 96 C104 113 90 119 75 113 C60 119 48 113 48 96 Z" />
        <ellipse cx={32} cy={46} rx={12} ry={15.5} transform="rotate(-24 32 46)" />
        <ellipse cx={56} cy={27} rx={12.5} ry={16} transform="rotate(-8 56 27)" />
        <ellipse cx={84} cy={27} rx={12.5} ry={16} transform="rotate(9 84 27)" />
        <ellipse cx={108} cy={47} rx={12} ry={15.5} transform="rotate(25 108 47)" />
        <path d="M38 90 C37 64 55 59 70 66 C85 59 103 64 102 90 C102 109 86 115 70 109 C54 115 38 109 38 90 Z" />
        {[[16, 70, 3], [22, 80, 1.6], [121, 76, 2.4], [127, 66, 1.4], [70, 4, 1.8], [96, 8, 1.2], [112, 104, 2.8], [118, 112, 1.5]].map(([cx, cy, r]) => (
          <circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} />
        ))}
        <ellipse cx={29} cy={104} rx={4} ry={1.6} transform="rotate(30 29 104)" />
      </g>
      <text className="welcome-paw-word" filter="url(#paw-word)" x={70} y={97} textAnchor="middle" transform="rotate(-6 70 90)">{word}</text>
    </svg>
  );
}

// The board taking the blow as the end's stamp lands: pressed down a little and back up, past where it was, quickly.
const thud = (el: Element) => el.closest(".welcome-board")?.animate(
  [{ translate: "0 0" }, { translate: "0 6px", offset: 0.3 }, { translate: "0 -2px", offset: 0.7 }, { translate: "0 0" }],
  { duration: 260, easing: "ease-out" },
);

type TicketLine = { key: string; rows: string[]; label: string; text: string; quiet?: boolean };

// Words on the ticket in the board's pixel font, which runs the way the page does whatever language they start in;
// their numbers and times in its pixel digits (Digits), as the font's own 0 looks like an 8, read out as they are.
function PixelWords({ text }: { text: string }) {
  return <>{text.split(/(\d+(?::\d+)?)/).map((part, i) => (i % 2 ? <span key={i} className="welcome-ticket-num" role="img" aria-label={part}><Digits n={part} /></span> : part))}</>;
}

// The end's ticket for the road (Welcome, every step done), pinned to the board in the notebook page's place: the
// title, then where Pip is headed, what is packed, who navigates and the postcard home, a line each with the points'
// pictures, coming in one after another (--i) once he holds his bag open (ready), each tossing its picture into it
// as it starts to (toss); on its stub, past the line it tears off along, when it leaves (the next daily run, or now
// with the daily run off, as Pip sets off now), with a barcode; then his paw stamped on it (stamped, once it has come
// down).
function Ticket({ title, lines, leaves, ready, toss, stamped }: {
  title: string; lines: TicketLine[]; leaves: { day: "now" | "today" | "tomorrow"; time: string }; ready: boolean;
  toss: (picture: Element | null) => void; stamped: (paw: Element) => void;
}) {
  const { t } = useApp();
  return (
    <div className={`welcome-ticket ${ready ? "go" : ""}`} role="group" aria-label={t("welcome.done.ticket.label")} style={{ "--n": lines.length } as React.CSSProperties}>
      <div className="welcome-ticket-main">
        <h1 id="welcome-title" dir="auto"><span className="welcome-mark">{title}</span></h1>
        <ul className="welcome-points welcome-ticket-lines">
          {lines.map((line, i) => (
            <li key={line.key} data-point={line.key} className={line.quiet ? "quiet" : ""} style={{ "--i": i } as React.CSSProperties}
              onAnimationStart={(e) => { if (e.target === e.currentTarget) toss(e.currentTarget.querySelector(".welcome-point")); }}>
              <PixelArt className="welcome-point" rows={line.rows} />
              <b>{line.label}</b>
              <span><PixelWords text={line.text} /></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="welcome-ticket-stub">
        <Sprite className="welcome-ticket-notch" rows={NOTCH.rows} colors={NOTCH.colors} />
        <Sprite className="welcome-ticket-notch bottom" rows={NOTCH.rows} colors={NOTCH.colors} />
        <span className="welcome-ticket-leaves">{t("welcome.done.ticket.leaves")}</span>
        <strong dir="auto">{t(`welcome.done.ticket.${leaves.day}`)}</strong>
        {leaves.day !== "now" && <span className="welcome-ticket-time" role="img" aria-label={leaves.time}><Digits n={leaves.time} /></span>}
        <PixelArt className="welcome-ticket-code" rows={BARCODE} />
      </div>
      <span className="welcome-paw" aria-hidden="true" onAnimationEnd={(e) => { if (e.animationName === "paw-down") stamped(e.currentTarget); }}>
        <PawStamp word={t("welcome.done.stamp")} />
      </span>
    </div>
  );
}

// ---------- Navira's frame for the introduction ----------
// The name at the top of the paper, as the site's header has it: the flower, whose leaves sway under the pointer, the
// word, and the beta tag. Not a link, as the site isn't open yet.
const PETAL = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
const PETALS = [[50, 44, 0, 1.25], [54.24, 45.76, 45, 0.8], [56, 50, 90, 1.25], [54.24, 54.24, 135, 0.8], [50, 56, 180, 1.25], [45.76, 54.24, 225, 0.8], [44, 50, 270, 1.25], [45.76, 45.76, 315, 0.8]];
const petals = (path: (d: string, transform: string, i: number) => React.ReactNode) => PETALS.map(([x, y, a, k], i) => path(PETAL, `translate(${x} ${y}) rotate(${a}) scale(${k})`, i));
function IntroLogo() {
  const { t } = useApp();
  return (
    <span className="s-logo ni-logo" role="img" aria-label="Navira">
      <svg className="ni-logo-mark" viewBox="0 0 100 100" aria-hidden="true">
        {petals((d, transform, i) => <g key={i} transform={transform}><path className="s-leaf" d={d} style={{ animationDuration: `${1.5 + (i % 4) * 0.37}s`, animationDelay: `${-0.31 * i}s` }} /></g>)}
      </svg>
      <span className="ni-logo-word" aria-hidden="true">Navira</span>
      <span className="s-logo-tag" aria-hidden="true">{t("brand.beta")}</span>
    </span>
  );
}

// Each step's colour in the cell (the home page's cells' four), never the same twice in a row.
const CELL_TONE: Record<Step, "black" | "green" | "blue" | "yellow"> = {
  download: "black", hello: "green", name: "blue", ai: "yellow", cv: "blue", search: "green", mail: "black", done: "black",
};
// Each step's white line drawing in the cell, on a 120 grid, drawn again whenever the step changes (every path with a
// length of 1, for the stroke to draw itself): the computer with the flower on its screen, a compass for the opening,
// a name badge, the flower's eight leaves for the AI, the CV's page, a pin for where to search, an envelope and a
// clock for the daily email.
const CELL_ART: Record<Exclude<Step, "done">, React.ReactNode> = {
  download: (
    <>
      <path pathLength={1} d="M10 18h100v66H10z M22 30h76v42H22z" /><path pathLength={1} d="M52 84l-4 16h24l-4-16 M36 102h48" />
      <svg className="ni-art-flower" x="46" y="37" width="28" height="28" viewBox="0 0 100 100">{petals((d, transform, i) => <path key={i} d={d} transform={transform} />)}</svg>
    </>
  ),
  hello: <><path pathLength={1} d="M100 60a40 40 0 1 1-80 0a40 40 0 1 1 80 0z" /><path pathLength={1} d="M60 28l10 32-10 32-10-32z M50 60h20" /><path pathLength={1} d="M60 6v8 M60 106v8 M6 60h8 M106 60h8" /></>,
  name: <><path pathLength={1} d="M14 30h92v62H14z M48 22h24v14H48z" /><path pathLength={1} d="M50 58a10 10 0 1 1-20 0a10 10 0 1 1 20 0z M24 84c2-10 9-14 16-14s14 4 16 14" /><path pathLength={1} d="M66 54h28 M66 66h28 M66 78h18" /></>,
  ai: <svg x="4" y="4" width="112" height="112" viewBox="0 0 100 100">{petals((d, transform, i) => <path key={i} pathLength={1} d={d} transform={transform} />)}</svg>,
  cv: <><path pathLength={1} d="M28 10h44l20 20v80H28z M72 10v20h20" /><path pathLength={1} d="M40 50h40 M40 62h40 M40 74h40 M40 86h22" /></>,
  search: <><path pathLength={1} d="M60 96s30-27 30-48a30 30 0 0 0-60 0c0 21 30 48 30 48z" /><path pathLength={1} d="M60 60a12 12 0 1 0 0-24 12 12 0 0 0 0 24z M18 106h84" /></>,
  mail: <><path pathLength={1} d="M10 40h84v58H10z M12 42l40 30 40-30" /><path pathLength={1} className="ni-art-solid" d="M109 34a17 17 0 1 1-34 0a17 17 0 1 1 34 0z" /><path pathLength={1} d="M92 24v10l7 5" /></>,
};

// The steps as eight circles with their names under them, in the cell's foot (and at the end in the strip of ink under
// the four cells): a number, a tick once done, the one open ringed larger; any of them opens its step. The CV's while
// it is read in the background: the flower turning at its corner while at work, a red "!" while the conversation waits.
function Track({ step, done, reading, onStep }: { step: Step; done: Record<Step, boolean>; reading: "" | "work" | "ask"; onStep: (x: Step) => void }) {
  const { t } = useApp();
  return (
    <ol className="ni-trk" aria-label={t("welcome.label")}>
      {STEPS.map((x, i) => (
        <li key={x} className={`${done[x] && x !== step ? "done" : ""} ${x === step ? "now" : ""}`}>
          <button type="button" aria-current={x === step ? "step" : undefined} onClick={() => onStep(x)}
            aria-label={`${i + 1}. ${t(`serious.intro.title.${x}`)}${x === "cv" && reading ? `, ${t(reading === "work" ? "welcome.cv.reading" : "welcome.cv.waiting")}` : ""}`}>
            <i>
              {done[x] && x !== step ? <Line d={LINES.check} /> : i + 1}
              {x === "cv" && reading && (reading === "work"
                ? <span className="ni-trk-mark work"><FlowerLoader size={16} /></span>
                : <span className="ni-trk-mark ask" aria-hidden="true">!</span>)}
            </i>
            <span>{t(`serious.intro.track.${x}`)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

// The colour cell beside a step: which step of how many, the drawing, the number huge and the name under it, and the
// track. Its colour fades to the next step's, and the drawing, the number and the name come in again with it.
function StepCell({ step, at, track }: { step: Exclude<Step, "done">; at: number; track: React.ReactNode }) {
  const { t } = useApp();
  const n = String(at + 1).padStart(2, "0");
  return (
    <aside className={`ni-cell tone-${CELL_TONE[step]}`}>
      <span className="ni-cell-top"><span>{t("serious.intro.stepOf", { n, total: String(STEPS.length).padStart(2, "0") })}</span><span>{t("serious.intro.intro")}</span></span>
      <svg key={`art-${step}`} className="ni-art" viewBox="0 0 120 120" aria-hidden="true">{CELL_ART[step]}</svg>
      <div key={`n-${step}`} className="ni-cell-n" aria-hidden="true">{n}</div>
      <div key={`nm-${step}`} className="ni-cell-name" aria-hidden="true">{t(`serious.intro.cell.${step}`)}</div>
      {track}
    </aside>
  );
}

// At the end the cell splits into four, one for each thing set: what is looked for, the CV, the AI and the daily email,
// each in its colour with a drawing; one still missing is an empty cell in a fine rule saying so, with the way back to
// its step; the daily email off is an empty one too, quieter. The track stays under them, on ink.
type EndCell = { key: string; tone: string; kicker: string; icon: React.ReactNode; title: React.ReactNode; note?: React.ReactNode; hole?: "missing" | "off"; fill?: () => void };
function EndCells({ cells, track }: { cells: EndCell[]; track: React.ReactNode }) {
  const { t } = useApp();
  return (
    <aside className="ni-end">
      {cells.map((c, i) => (
        <div key={c.key} className={`ni-ec ${c.hole ? `hole ${c.hole}` : `tone-${c.tone}`}`} style={{ "--i": i } as React.CSSProperties}>
          <span className="ni-ec-kicker">{c.kicker}{c.hole && ` · ${t(`serious.intro.end.${c.hole}`)}`}</span>
          {!c.hole && c.icon}
          <div>
            <h4>{c.title}</h4>
            {c.note && <p>{c.note}</p>}
            {c.fill && <button type="button" className="s-next ni-next sm" onClick={c.fill}>{t("serious.intro.end.fill")}{NEXT_ARROW}</button>}
          </div>
        </div>
      ))}
      <div className="ni-end-strip">{track}</div>
    </aside>
  );
}
// The ring drawn by hand round the end's word, as the board has it.
const STAMP_RING = "M150 9 C 192 14, 200 52, 158 69 C 118 82, 40 80, 13 57 C -5 38, 22 10, 72 7 C 104 5, 140 8, 174 20";
// The opening's points in lines: a magnifier, bars climbing, a page, an envelope and a paper plane (turned round in
// Hebrew, as it flies on along the line).
const POINT_LINES: Record<string, string> = { search: LINES.find, rank: LINES.rank, cv: LINES.page, mail: LINES.mail, send: LINES.send };

export function Welcome() {
  const { s, t, lang, refresh, look } = useApp();
  const logins = s.aiLogins ?? {};
  const setup = latestSetup(s.sessions);
  const documents = s.intro?.documents ?? { cv: [], linkedin: [] };
  // The CV's step is done once the profile is saved, or while Pip reads the files given him for it: the user's part is
  // done then. A reading that waits for the user, or stopped, needs them again (the track's red mark).
  const readingFiles = Boolean(setup && /--from-documents\b/.test(setup.title) && setup.status === "running" && documents.cv.length + documents.linkedin.length > 0);
  const done: Record<Step, boolean> = {
    // Pip's program is on this computer: it is what shows this.
    download: true,
    hello: Boolean(s.intro?.name),
    name: Boolean(s.intro?.name),
    ai: Boolean(logins.claude || logins.openai),
    cv: s.profileReady || readingFiles,
    search: s.settings.markets?.length > 0 && s.settings.roles?.length > 0,
    mail: Boolean(s.settings.automation?.enabled),
    done: false,
  };
  // It opens where it was left: the first step still to do, or the end with every one done.
  const [step, setStep] = useState<Step>(() => (!done.name ? "hello" : (["ai", "cv", "search", "mail"] as Step[]).find((x) => !done[x]) ?? "done"));
  const at = STEPS.indexOf(step);
  // The end names what is still to do, if anything, with a way back to each; it can still be finished. With every
  // step done it has a ticket for the road instead (Ticket), filled in while Pip packs, and stamped with his paw;
  // then he sets off (useStepChange).
  const missing = (["name", "ai", "cv", "search"] as Step[]).filter((x) => !done[x]);
  const goTo = useStepChange(step, setStep, missing.length ? null : "done");
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);
  // Navira's top bar's end, where whether the step is saved shows.
  const [top, setTop] = useState<HTMLDivElement | null>(null);
  // What the CV step's conversation is, while it shows one: the words over it are about it, not the files.
  const [cvTalk, setCvTalk] = useState("");
  // The conversation the CV step's files were asked for in, so the step opens on them while that is the newest.
  const [cvFiles, setCvFiles] = useState("");
  const go = (i: number) => goTo.to(STEPS[Math.max(0, Math.min(STEPS.length - 1, i))]);
  // When the next search is, for the end's ticket to say (automation.ts nextRun); none while the daily run is off.
  const [nextSearch, setNextSearch] = useState<{ day: "now" | "today" | "tomorrow"; time: string } | null>(null);
  useEffect(() => {
    if (step === "done") api("automation").then((a) => setNextSearch(a.next ?? null)).catch(() => setNextSearch(null));
  }, [step]);
  // The forest's birds while they fly up from round the board, after the end's stamp lands.
  const [birds, setBirds] = useState<Bird[] | null>(null);
  useEffect(() => {
    if (!birds) return;
    const gone = setTimeout(() => setBirds(null), BIRDS_MS);
    return () => clearTimeout(gone);
  }, [birds]);
  const next = () => go(at + 1);
  const back = () => go(at - 1);
  // Finished, the home page in its place, so Back doesn't lead into it again.
  const finish = async () => {
    await api("intro/done", {}).catch(() => {});
    await refresh();
    openPage("/", true);
  };
  const almost = step === "done" && missing.length > 0;
  const ending = step === "done" && !almost;
  const title = t(almost ? "welcome.done.almostTitle" : `welcome.${step}.title`);
  // The opening has its list of points instead, and the end its ticket.
  const text = step === "hello" || ending ? "" : String(t(almost ? "welcome.done.missing" : step === "cv" && cvTalk ? `welcome.cv.talk.${cvTalk}` : `welcome.${step}.text`));
  // What the end's ticket says, a line each: what is looked for, the CV packed, the AI navigating, and the daily email
  // as a postcard home, or quieter that it is off; and on its stub when the next search is, worked out here from the
  // run times when the server doesn't say.
  const roles: string[] = (s.settings.roles ?? []).map((r: Role) => r.label);
  const hours: string[] = s.settings.automation?.runTimes ?? [];
  const mailOn = Boolean(s.settings.automation?.enabled);
  const ai = s.settings.aiPrimary === "openai" || (!logins.claude && logins.openai) ? "ChatGPT" : "Claude";
  const tk = (key: string, vars?: Record<string, string | number>) => String(t(`welcome.done.ticket.${key}`, vars));
  const list = (items: string[]) => new Intl.ListFormat(lang, { type: "conjunction" }).format(items);
  // The same list for Navira's end cells, each item isolated for its own direction (a name in English in a Hebrew
  // line), and a joining word written onto the item after it ("ו-LinkedIn") kept on one line with it; and a text with
  // such a list in it, at {list}.
  const listed = (items: string[]) => {
    const parts = new Intl.ListFormat(lang, { type: "conjunction" }).formatToParts(items);
    const out: React.ReactNode[] = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.type === "element") { out.push(<bdi key={i}>{part.value}</bdi>); continue; }
      const glue = /\S$/.test(part.value) && parts[i + 1] ? part.value.match(/\S+$/)![0] : "";
      out.push(part.value.slice(0, part.value.length - glue.length));
      if (glue) { out.push(<span key={i} className="ni-nw">{glue}<bdi>{parts[i + 1].value}</bdi></span>); i++; }
    }
    return out;
  };
  const withList = (text: string, nodes: React.ReactNode) => { const [before, after = ""] = text.split("\u0001"); return <>{before}{nodes}{after}</>; };
  const mailText = hours.length >= RUN_TIMES ? tk("mailHourly") : hours.length > RUN_TIMES_ADVISED ? tk("mailMany", { n: hours.length })
    : tk("mailText", { hours: list(hours.map((time) => t("welcome.mail.atTime", { time }))) });
  const ticket: TicketLine[] = !ending ? [] : [
    { key: "search", rows: FIND, label: tk("search"), text: roles.length > 2 ? tk("more", { list: roles.slice(0, 2).join(", "), n: roles.length - 2 }) : roles.join(", ") },
    { key: "cv", rows: point("cv"), label: tk("cv"), text: tk("cvText") },
    { key: "ai", rows: SPARK, label: tk("ai"), text: ai },
    mailOn
      ? { key: "mail", rows: point("mail"), label: tk("mail"), text: mailText }
      : { key: "mail", rows: point("mail"), label: tk("mail"), text: tk("mailOff"), quiet: true },
  ];
  const leaves = mailOn ? nextSearch ?? nextFrom(hours) : { day: "now" as const, time: "" };
  // The ticket stamped: the board takes the blow, the forest's birds fly up out of the trees round it (those with
  // room on the screen), and a moment after Pip sets off.
  const stamped = (paw: Element) => {
    thud(paw);
    const b = paw.closest(".welcome-board")?.getBoundingClientRect();
    if (b) {
      setBirds(FLOCK.map((f) => {
        const width = 44 * f.size;
        return { left: f.side < 0 ? b.left - f.x - width : b.right + f.x, top: b.top + f.y, width, dx: f.side * f.out, dy: -f.up, after: f.after };
      }).filter((x) => x.left >= 0 && x.left + x.width <= innerWidth));
    }
    goTo.off(JUMP_AFTER_MS);
  };
  // Pip reading the CV, in the background of the steps after it, until the profile is saved: working while /setup
  // runs, and otherwise waiting for the user (an approval, his questions, or a run that stopped).
  const reading: "" | "work" | "ask" = !setup || s.profileReady ? "" : setup.status === "running" ? "work" : "ask";
  const mood: Mood = step === "hello" ? "wave" : step === "download" ? "happy" : step === "done" ? (missing.length ? "idle" : "happy")
    : reading === "work" ? "work" : reading === "ask" ? "ask" : "idle";
  const navira = look === "serious";
  const body: Record<Step, React.ReactNode> = {
    download: <DownloadStep next={next} />,
    hello: <Actions><Go autoFocus onClick={next}>{t(navira ? "serious.intro.go" : "welcome.hello.go")}</Go></Actions>,
    name: <NameStep next={next} back={back} />,
    ai: <AiStep next={next} back={back} />,
    cv: <CvStep next={next} back={back} onConversation={setCvTalk} filesFor={cvFiles} onFiles={setCvFiles} />,
    search: <SearchStep next={next} back={back} />,
    mail: <MailStep next={next} back={back} />,
    // In Navira the end's paper has the word ringed by hand and when the first search goes out; what was set, or is
    // missing, is in the four cells beside it, and a name still missing, which has no cell, here.
    done: navira ? (
      <>
        {ending ? (
          <div className="ni-end-paper">
            <span className="ni-stamp">{t("serious.intro.stamp")}<svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d={STAMP_RING} /></svg></span>
            <div className="ni-leave">
              <span>{t("serious.intro.leaves")}</span>
              <b>{tk(leaves.day)}{leaves.day !== "now" && <bdi>{leaves.time}</bdi>}</b>
            </div>
          </div>
        ) : !done.name && (
          <p className="ni-miss">
            <span>{t("serious.intro.end.noName")}</span>
            <button type="button" className="s-next ni-next sm" onClick={() => goTo.to("name")}>{t("serious.intro.end.fill")}{NEXT_ARROW}</button>
          </p>
        )}
        <Actions back={back}><Go autoFocus onClick={finish}>{t("welcome.done.go")}</Go></Actions>
      </>
    ) : (
      <>
        {almost ? (
          <div className="chips welcome-missing">
            {missing.map((x) => <button key={x} type="button" className="role-pick" onClick={() => goTo.to(x)}>{t(`welcome.${x}.short`)}</button>)}
          </div>
        ) : (
          <Ticket title={title} lines={ticket} leaves={leaves} ready={goTo.ready} toss={goTo.toss} stamped={stamped} />
        )}
        <Actions back={back}><Btn kind="cta" autoFocus onClick={finish}>{t("welcome.done.go")}</Btn></Actions>
      </>
    ),
  };
  if (navira) {
    const track = <Track step={step} done={done} reading={reading} onStep={goTo.to} />;
    const fill = (x: Step) => () => goTo.to(x);
    const end = (key: string) => String(t(`serious.intro.end.${key}`));
    const markets: any[] = s.settings.markets ?? [];
    const places = listed(markets.map((m) => `${m.city ? `${m.city}, ` : ""}${marketLabel(m, lang, t)}`));
    const roleText = roles.length > 3 ? withList(tk("more", { list: "\u0001", n: roles.length - 2 }), listed(roles.slice(0, 2))) : listed(roles);
    const level = t(`settings.levels.${s.settings.seniority ?? "any"}`);
    const files = [...documents.cv, ...(documents.linkedin.length ? ["LinkedIn"] : [])];
    const other = ai === "Claude" ? "ChatGPT" : "Claude";
    const cells: EndCell[] = step !== "done" ? [] : [
      done.search
        ? { key: "search", tone: "green", kicker: end("search"), icon: <Line d={LINES.find} className="ni-ec-ico" />,
          title: roles.length === 1 ? t("serious.intro.end.oneRole", { level }) : t("serious.intro.end.roles", { n: roles.length, level }), note: <>{roleText} · {places}</> }
        : { key: "search", tone: "", kicker: end("search"), icon: null, hole: "missing", title: markets.length ? end("noRole") : end("noPlace"), fill: fill("search") },
      done.cv
        ? { key: "cv", tone: "blue", kicker: end("cv"), icon: <Line d={LINES.page} className="ni-ec-ico" />,
          title: s.profileReady ? end("built") : end("reading"), note: files.length ? withList(end("from").replace("{list}", "\u0001"), listed(files)) : end("fromTalk") }
        : { key: "cv", tone: "", kicker: end("cv"), icon: null, hole: "missing", title: end("noProfile"), fill: fill("cv") },
      done.ai
        ? { key: "ai", tone: "yellow", kicker: end("ai"), icon: <svg className="ni-ec-ico flower" viewBox="0 0 100 100" aria-hidden="true">{petals((d, transform, i) => <path key={i} d={d} transform={transform} />)}</svg>,
          title: <bdi>{ai}</bdi>, note: logins.claude && logins.openai ? t("serious.intro.end.backup", { name: other }) : undefined }
        : { key: "ai", tone: "", kicker: end("ai"), icon: null, hole: "missing", title: end("needAi"), fill: fill("ai") },
      mailOn
        ? { key: "mail", tone: "black", kicker: end("mail"), icon: <Line d={LINES.mail} className="ni-ec-ico" />, title: mailText, note: <bdi>{t("serious.intro.end.to", { email: s.settings.automation?.email ?? "" })}</bdi> }
        : { key: "mail", tone: "", kicker: end("mail"), icon: null, hole: "off", title: end("mailOff") },
    ];
    const heading = t(`serious.intro.title.${almost ? "almost" : step}`);
    const said = almost ? String(t("serious.intro.missing")) : text;
    return (
      // The lists its boxes open are put here (select.tsx), so they take Navira's look (serious-parts.css).
      <div className="ni" data-popovers="">
        <Foot.Provider value={foot}>
          <Top.Provider value={top}>
            <section className="ni-paper" aria-labelledby="welcome-title">
              <div className="ni-top"><IntroLogo /><div className="ni-top-end" ref={setTop} /></div>
              {/* Each step comes in on the paper with a short rise; what doesn't fit scrolls above the foot, which stays. */}
              <div key={step} className={`ni-body ${step === "cv" && cvTalk ? "fill" : ""}`}>
                <span className="ni-kicker">{t(`serious.intro.kicker.${step}`)}</span>
                <h1 id="welcome-title" className={`ni-h1 ${step === "search" ? "sm" : ending ? "lg" : ""}`}>{heading}</h1>
                {said && <p className="ni-text">{said.split(/(?<=[.!?])\s+/).map((line, i) => <span key={i}>{line}</span>)}</p>}
                {step === "hello" && (
                  <>
                    <ol className="ni-rows ni-points">
                      {POINTS.map((p, i) => (
                        <li key={p.key}><b>{i + 1}</b><Line d={POINT_LINES[p.key]} className={`ni-ico ${p.turn ? "ni-turn" : ""}`} /><span>{t(`serious.intro.points.${p.key}`)}</span></li>
                      ))}
                    </ol>
                    <p className="ni-text ni-start">{t("serious.intro.start")}</p>
                  </>
                )}
                {body[step]}
              </div>
              <div className="ni-foot" ref={setFoot} />
            </section>
            {step === "done" ? <EndCells cells={cells} track={track} /> : <StepCell step={step} at={at} track={track} />}
          </Top.Provider>
        </Foot.Provider>
      </div>
    );
  }
  return (
    // The lists its boxes open are put here, so they take the board's look (select.tsx, styles.css).
    <div className="welcome" data-popovers="">
      <Forest />
      <main className="welcome-stage">
        {/* The board is centred in the window, as tall as its step, with Pip on its top edge; the steps under it are
            fixed on the screen (welcome-track), so they stay where they are from step to step. */}
        <div className={`welcome-center ${WIDTH[step] ?? ""} ${step === "hello" ? "fit" : ""}`}>
          {/* Off the board, so the board's flip leaves Pip as he is; hidden while he jumps (the one in goTo.flying). */}
          <span ref={goTo.perch} className={`welcome-pip ${goTo.flying ? "away" : ""}`}><Pip mood={mood} /></span>
          {/* It pops in when the page opens, like the login's; after that a new step flips it. */}
          <section ref={goTo.board} className={`welcome-board ${goTo.flip}`} aria-labelledby="welcome-title">
            {/* A board of planks with a page of a notebook pinned to it, and at the end a ticket for the road in its
                place (Ticket). The board grows with its step up to a limit;
                what does not fit, the title too, scrolls on the page, above the step's buttons on the wood under it,
                which stay put. Which step this is shows only in the track under the board. */}
            <Foot.Provider value={foot}>
              <div className="welcome-body" ref={goTo.scroller}>
                {/* The title marked over in yellow, as with a highlighter; the end's is on its ticket. */}
                {!ending && <h1 id="welcome-title" dir="auto"><span className="welcome-mark">{title}</span></h1>}
                {step === "hello" ? (
                  <>
                    <ul className="welcome-points">
                      {POINTS.map((p) => (
                        <li key={p.key} data-point={p.key}>
                          <PixelArt className={`welcome-point ${p.turn ? "icon-onward" : ""}`} rows={p.rows} />
                          <span dir="auto">{t(`welcome.hello.points.${p.key}`)}</span>
                        </li>
                      ))}
                    </ul>
                    {/* After a line left empty, the way in, with no picture. */}
                    <p className="welcome-text welcome-start" dir="auto">{t("welcome.hello.start")}</p>
                  </>
                ) : ending ? null : (
                  /* Each sentence on a line of its own. */
                  <p className="welcome-text" dir="auto">{text.split(/(?<=[.!?])\s+/).map((line, i) => <span key={i} className="hero-line">{line}</span>)}</p>
                )}
                {body[step]}
              </div>
            </Foot.Provider>
            <PageBar page={goTo.scroller} />
            <div className="welcome-foot" ref={setFoot} />
          </section>
          <ol className="welcome-track" aria-label={t("welcome.label")}>
            {STEPS.map((x, i) => (
              <li key={x} className={`${done[x] ? "done" : ""} ${x === step ? "here" : ""} ${x === "cv" && reading ? `reading ${reading}` : ""}`}>
                <button type="button" aria-current={x === step ? "step" : undefined} onClick={() => goTo.to(x)}
                  aria-label={`${i + 1}. ${t(`welcome.${x}.title`)}${x === "cv" && reading ? `, ${t(reading === "work" ? "welcome.cv.reading" : "welcome.cv.waiting")}` : ""}`}>
                  <span className="flag">
                    {done[x] && x !== step ? <Tick /> : <Digits n={i + 1} />}
                    {/* The CV's step while Pip reads it: a light blinking while he works, a red mark while he waits. */}
                    {x === "cv" && reading && <span className="welcome-track-mark" aria-hidden="true">{reading === "ask" ? "!" : ""}</span>}
                  </span>
                  <span className="welcome-track-name">{t(`welcome.${x}.short`)}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </main>
      {goTo.flying && (
        <span ref={goTo.flyer} className={`welcome-pip-fly ${goTo.flying.behind ? "behind" : ""} ${goTo.scene} ${goTo.returning ? "back" : ""}`} style={{ left: goTo.flying.left, top: goTo.flying.top, width: goTo.flying.width }}>
          {goTo.scene ? <PipSetsOff scene={goTo.scene} /> : <Pip mood="happy" leaps />}
        </span>
      )}
      {/* The puff of dust he leaves as he runs off. */}
      {goTo.dust && <span className="welcome-dust" style={{ left: goTo.dust.left, top: goTo.dust.top }}><PixelArt className="welcome-dust-art" rows={DUST} /></span>}
      {/* The birds flying up out of the trees round the board as the end's stamp lands, flapping as they go. */}
      {birds?.map((b, i) => (
        <span key={i} className="welcome-bird" aria-hidden="true"
          style={{ left: b.left, top: b.top, width: b.width, animationDelay: `${b.after}ms`, "--dx": `${b.dx}px`, "--dy": `${b.dy}px` } as React.CSSProperties}>
          <svg viewBox="0 0 11 5" shapeRendering="crispEdges">
            <path className="pip-a" d={pixelPath(BIRD_UP)} fill="currentColor" />
            <path className="pip-b" d={pixelPath(BIRD_DOWN)} fill="currentColor" />
          </svg>
        </span>
      ))}
    </div>
  );
}

// One of Pip's jumps (jump.ts), moving el from one offset to another every frame, px the size of one of his
// pixels: in the air he takes his leaping pose (the class air), and his feet stay put as he squashes
// (transform-origin in the CSS). It returns how to stop it.
function leap(el: HTMLElement, from: Point, to: Point, px: number, done: () => void) {
  const path = jump(from, to, px);
  const start = performance.now();
  let frame = 0;
  const draw = (now: number) => {
    const s = (now - start) / 1000;
    const pose = path.at(s);
    el.style.translate = `${Math.round(pose.x)}px ${Math.round(pose.y)}px`;
    el.style.scale = `${pose.sx} ${pose.sy}`;
    el.classList.toggle("air", pose.air);
    if (s < path.length) frame = requestAnimationFrame(draw);
    else done();
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

// Going to another step, as the login's change of language: Pip jumps from his spot on the board down to the ground
// beside it; once he is off it the board narrows to nothing, the new step goes in and it opens again; and once he has
// landed, it is open and LINGER has passed with no other step asked for, he jumps back on, to where his spot is on the
// new step's board (wider for some). A step asked for while he waits on the ground only turns the board again, and
// if its board is wider than where he stands he hops aside first; one asked for while he is in the air or the board
// is turning goes as soon as it can (queued). His ground is the foot of the tallest board, just over the steps'
// track, so a board that grows or shrinks while he waits never leaves him standing in the air. When the board fills
// the width there is no ground beside it, so he jumps down behind it instead, to under the steps, and back up from
// behind it. While he is off the board a copy of him at a fixed place on the screen does the jumping, so the board
// changing size under him moves nothing. With reduced motion the step just changes.
// At the end (end, the last step with every other done) he doesn't jump back on after the change: he stays on the
// ground beside the board and packs to set off and look for jobs (scene). He pulls a backpack out over his head and
// holds it open, and only then does the end's ticket come in (ready), each line tossing its picture down into the bag
// as it does (toss). Once the ticket is stamped (off) he turns round, puts the bag on, and runs off the screen on his
// side of it on his two legs, leaving a puff of dust. Stamped before he is down, he pulls the bag out, holds it up and
// goes; on the board still (the end opened without a change), he jumps down first. Another step asked for brings him
// back to where he landed, to jump on from there. With no room beside the board he stays on it, and the ticket comes
// in at once.
function useStepChange(step: Step, setStep: (s: Step) => void, end: Step | null) {
  const perch = useRef<HTMLSpanElement>(null);
  const board = useRef<HTMLElement>(null);
  const flyer = useRef<HTMLSpanElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // The board pops in when the page opens, and only then: after the first flip it never pops again.
  const [flip, setFlip] = useState<"" | "pop" | "flip-out" | "flip-in">("pop");
  // Where the copy starts (left, top, width), and whether it goes behind the board.
  const [flying, setFlying] = useState<{ left: number; top: number; width: number; behind: boolean } | null>(null);
  // The step on screen, and the last one asked for while it can't go yet (queued), so a click during a change is not
  // lost.
  const current = useRef(step);
  current.current = step;
  const ends = useRef(end);
  ends.current = end;
  const queued = useRef<Step | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useRef(() => {});
  // Pip off the board: the spot on it he left (where his copy starts), where he waits, as an offset from that spot,
  // the size of one of his pixels, whether he is behind the board, and what he is doing.
  const away = useRef<{ from: DOMRect; wait: Point; px: number; behind: boolean; state: "down" | "ground" | "holding" | "up" | "off" } | null>(null);
  const turning = useRef(false);
  const jumpOff = useRef(false);
  const back = useRef<ReturnType<typeof setTimeout>>();
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  const [scene, setScene] = useState<"" | "pull" | "on" | "run">("");
  // Whether he runs back in, the other way (runBack).
  const [returning, setReturning] = useState(false);
  const [dust, setDust] = useState<{ left: number; top: number } | null>(null);
  // Setting off: whether the page is stamped while he can't go yet, and what is under way once he does.
  const wantsOff = useRef(false);
  const offing = useRef<{ timers: ReturnType<typeof setTimeout>[]; run?: Animation } | null>(null);
  // At the end: whether its ticket can come in, held back until he holds the bag open for it (or READY_BY_MS), from
  // the start when it opens there; whether he holds it open now, catching what is tossed; and what is on its way
  // through the air.
  const [ready, setReady] = useState(() => calm || step !== end);
  const readyBy = useRef<ReturnType<typeof setTimeout>>();
  const catching = useRef(false);
  const tossed = useRef(new Set<Element>());
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    clearTimeout(back.current);
    clearTimeout(readyBy.current);
    stop.current();
    offing.current?.timers.forEach(clearTimeout);
    catching.current = false;
    tossed.current.forEach((el) => el.remove());
  }, []);
  const at = (seconds: number, fn: () => void) => { timers.current.push(setTimeout(fn, seconds * 1000)); };
  // Going to the end with room beside the board: the ticket waits for him.
  const awaitBag = () => {
    setReady(false);
    clearTimeout(readyBy.current);
    readyBy.current = setTimeout(() => setReady(true), READY_BY_MS);
  };
  const letIn = () => {
    clearTimeout(readyBy.current);
    setReady(true);
  };

  // Where he waits while the board turns to next, as an offset from the spot on the board he left: beside the wider
  // of the board now and next's (its width is measured by putting its class on for a moment, in between two paints,
  // so it never shows), off its start end, where he stands, on his ground; or, with no room beside it, behind it.
  const spotFor = (next: Step, from: DOMRect) => {
    const b = board.current!.getBoundingClientRect();
    const center = board.current!.parentElement!;
    const was = center.className;
    center.classList.remove("wide", "ticket");
    if (WIDTH[next]) center.classList.add(WIDTH[next]!);
    const n = center.getBoundingClientRect();
    center.className = was;
    const left = Math.min(b.left, n.left);
    const right = Math.max(b.right, n.right);
    const rtl = getComputedStyle(board.current!).direction === "rtl";
    const room = rtl ? innerWidth - right : left;
    const gap = Math.min(GAP, room - from.width - 16);
    const behind = gap < 14;
    const tallest = parseFloat(getComputedStyle(board.current!).maxHeight);
    const ground = Number.isFinite(tallest) ? Math.max(b.bottom, innerHeight / 2 + tallest / 2) : b.bottom;
    const spot = behind
      ? { left: from.left, top: Math.min(innerHeight - from.height, b.bottom + 76) }
      : { left: rtl ? right + gap : left - gap - from.width, top: ground - from.height };
    return { wait: [spot.left - from.left, spot.top - from.top] as Point, behind };
  };

  // The board turning to next, with Pip off it: it narrows to nothing, the new step goes in and it opens again.
  const turn = (next: Step, delay: number) => {
    turning.current = true;
    at(delay, () => setFlip("flip-out"));
    at(delay + FLIP_MS / 1000, () => { setStep(next); setFlip("flip-in"); scroller.current?.scrollTo({ top: 0 }); });
    at(delay + (2 * FLIP_MS) / 1000, () => { setFlip(""); turning.current = false; settle(); });
  };

  // Once the board is open and he is on the ground: a step asked for meanwhile goes now; at the end he stays down and
  // packs (hold), or goes at once if it is stamped already; otherwise he jumps back on after LINGER, unless another
  // is asked for first.
  const settle = () => {
    const a = away.current;
    if (!a || turning.current || a.state !== "ground") return;
    const then = queued.current;
    queued.current = null;
    if (then && then !== current.current) return change(then);
    clearTimeout(back.current);
    if (current.current === ends.current && !a.behind) return wantsOff.current ? setOff() : hold();
    back.current = setTimeout(up, LINGER * 1000);
  };
  // An end that stops being one while he packs for it or waits for it on the ground (a step undone meanwhile): he
  // puts the bag away and jumps back on.
  useEffect(() => {
    if (away.current?.state === "holding" && current.current !== end) comeBack();
    settle();
  }, [end]);

  // What setting off has under way, for comeBack to stop.
  const later = (ms: number, fn: () => void) => {
    offing.current ??= { timers: [] };
    offing.current.timers.push(setTimeout(fn, ms));
  };
  // Down at the end before its ticket is in: he pulls the backpack out and holds it open, and then the ticket comes in.
  const hold = () => {
    away.current!.state = "holding";
    later(PULL_AFTER_MS, () => setScene("pull"));
    later(PULL_AFTER_MS + PACK_OUT_MS, () => {
      catching.current = true;
      letIn();
    });
  };
  // A line of the ticket come in while he holds the bag open: a copy of its picture, in its own colours alone, flies
  // from it in an arc down into the bag, smaller as it goes in, and the bag dips as it lands, with a glint over it.
  // Otherwise nothing: the line is on the ticket all the same.
  const toss = (picture: Element | null) => {
    const pack = flyer.current?.querySelector(".pip-pack");
    if (!picture || !pack || !catching.current) return;
    const from = picture.getBoundingClientRect();
    const to = pack.getBoundingClientRect();
    const copy = picture.cloneNode(true) as SVGElement;
    copy.setAttribute("class", "welcome-toss");
    Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, color: getComputedStyle(picture).color });
    document.body.append(copy);
    tossed.current.add(copy);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top - (from.top + from.height / 2);
    const path = Array.from({ length: 9 }, (_, i) => {
      const s = i / 8;
      return { translate: `${Math.round(dx * s)}px ${Math.round(dy * s - Math.sin(Math.PI * s) * TOSS_RISE)}px`, scale: `${1 - 0.4 * s}` };
    });
    copy.animate(path, { duration: TOSS_MS, easing: "ease-in" }).onfinish = () => {
      copy.remove();
      tossed.current.delete(copy);
      if (!catching.current) return;
      pack.animate([{ translate: "0 0" }, { translate: "0 1px" }, { translate: "0 0" }], { duration: 200, easing: "ease-out" });
      const glint = document.createElement("span");
      glint.className = "welcome-glint";
      const art = document.createElementNS(SVG_NS, "svg");
      art.setAttribute("viewBox", "0 0 3 3");
      art.setAttribute("shape-rendering", "crispEdges");
      const dot = document.createElementNS(SVG_NS, "path");
      dot.setAttribute("d", pixelPath(GLINT));
      dot.setAttribute("fill", "currentColor");
      art.append(dot);
      glint.append(art);
      Object.assign(glint.style, { left: `${to.right - 4}px`, top: `${to.top - 14}px` });
      glint.addEventListener("animationend", () => { glint.remove(); tossed.current.delete(glint); });
      document.body.append(glint);
      tossed.current.add(glint);
    };
  };

  // Down off the board to beside it, from where he stands on it, unless there is no room there.
  const jumpDown = () => {
    const from = perch.current!.getBoundingClientRect();
    const spot = spotFor(current.current, from);
    if (spot.behind) return false;
    away.current = { from, wait: spot.wait, px: from.width / 22, behind: false, state: "down" };
    jumpOff.current = true;
    setFlying({ left: from.left, top: from.top, width: from.width, behind: false });
    return true;
  };
  // Opened at the end, every step done before: once the board has popped in he jumps down beside it and packs, as
  // when it is come to, the ticket waiting for him.
  useEffect(() => {
    if (calm || step !== end) return;
    awaitBag();
    at(DOWN_AFTER_MS / 1000, () => {
      if (away.current || current.current !== ends.current) return;
      if (!perch.current || !board.current || !jumpDown()) letIn();
    });
  }, []);

  // The ticket is stamped: after a moment he puts the bag he holds on and goes; still on the ground from the step's
  // change and not yet packing, he packs and goes; on the board, he jumps down off it to beside it first. Unless
  // another step has come meanwhile.
  const off = (delay: number) => {
    const at0 = current.current;
    at(delay / 1000, () => {
      if (calm || current.current !== at0 || !perch.current || !board.current) return;
      wantsOff.current = true;
      const a = away.current;
      if (a) {
        if (a.state === "holding") putOn();
        else if (a.state === "ground" && !turning.current) settle();
        return;
      }
      if (!jumpDown()) wantsOff.current = false;
    });
  };
  // From where he stands to past the screen's edge on his side, faster as he goes.
  const run = () => {
    const el = flyer.current;
    const a = away.current;
    if (!el || !a) return;
    setScene("run");
    const r = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === "rtl";
    const by = rtl ? innerWidth - r.left + 20 : -(r.right + 20);
    setDust({ left: rtl ? r.left - 24 : r.right - 16, top: r.bottom - 18 });
    later(500, () => setDust(null));
    offing.current!.run = el.animate([{ translate: `${a.wait[0]}px ${a.wait[1]}px` }, { translate: `${a.wait[0] + by}px ${a.wait[1]}px` }],
      { duration: Math.abs(by) / RUN_SPEED, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
  };
  const putOn = () => {
    away.current!.state = "off";
    wantsOff.current = false;
    catching.current = false;
    setScene("on");
    later(PUT_ON_MS, run);
  };
  const setOff = () => {
    away.current!.state = "off";
    wantsOff.current = false;
    later(PULL_AFTER_MS, () => setScene("pull"));
    later(PULL_AFTER_MS + PULL_MS, () => setScene("on"));
    later(PULL_AFTER_MS + PULL_MS + PUT_ON_MS, run);
  };
  // Back from packing or setting off, to where he waited on the ground, as he was there; the ticket no longer waits.
  const comeBack = () => {
    const o = offing.current;
    wantsOff.current = false;
    catching.current = false;
    tossed.current.forEach((el) => el.remove());
    tossed.current.clear();
    letIn();
    if (!o) return;
    o.timers.forEach(clearTimeout);
    o.run?.cancel();
    offing.current = null;
    setScene("");
    setDust(null);
    if (away.current) away.current.state = "ground";
  };
  // Run off the screen at the end, or on his way: another step asked for brings him running back in from where he
  // is, the other way, to beside the board as it turns to it, slowing as he comes; he stops in a puff of dust, the
  // bag put away, and jumps on as from any wait on the ground. With no room beside the board for it, not.
  const runBack = (next: Step) => {
    const a = away.current!;
    const el = flyer.current;
    const o = offing.current!;
    const spot = spotFor(next, a.from);
    if (!el || spot.behind) return false;
    const now = getComputedStyle(el).translate;
    const [x, y = 0] = now === "none" ? [0, 0] : now.split(" ").map(parseFloat);
    o.timers.forEach(clearTimeout);
    o.run?.cancel();
    offing.current = null;
    letIn();
    setDust(null);
    a.state = "down";
    a.wait = spot.wait;
    setReturning(true);
    el.animate([{ translate: `${x}px ${y}px` }, { translate: `${spot.wait[0]}px ${spot.wait[1]}px` }],
      { duration: Math.abs(x - spot.wait[0]) / RUN_SPEED, easing: "cubic-bezier(0, 0, 0.6, 1)" }).onfinish = () => {
      setScene("");
      setReturning(false);
      const r = el.getBoundingClientRect();
      setDust({ left: r.left + r.width / 2 - 20, top: r.bottom - 18 });
      at(0.5, () => setDust(null));
      landed();
    };
    el.style.translate = `${spot.wait[0]}px ${spot.wait[1]}px`;
    turn(next, 0);
    return true;
  };
  const landed = () => {
    if (!away.current) return;
    away.current.state = "ground";
    settle();
  };

  // He is on the ground already: the board turns at once, and if the next step's board is wider than where he
  // stands, he hops aside first, the board waiting until he is off the ground.
  const change = (next: Step) => {
    const a = away.current!;
    clearTimeout(back.current);
    const spot = spotFor(next, a.from);
    const moves = spot.behind !== a.behind || Math.abs(spot.wait[0] - a.wait[0]) > 2 || Math.abs(spot.wait[1] - a.wait[1]) > 2;
    if (moves && flyer.current) {
      const from = a.wait;
      a.wait = spot.wait;
      a.behind = spot.behind;
      a.state = "down";
      if (spot.behind) setFlying((f) => f && { ...f, behind: true });
      stop.current = leap(flyer.current, from, spot.wait, a.px, landed);
    }
    if (next === ends.current && !spot.behind) awaitBag();
    turn(next, moves ? OFF_BOARD : 0);
  };

  // He jumps back on, to his spot on the board as it is now; a step asked for meanwhile goes a moment after, once
  // his copy is gone.
  const up = () => {
    const a = away.current;
    if (!a) return;
    const done = () => {
      setFlying(null);
      away.current = null;
      const then = queued.current;
      queued.current = null;
      if (then) at(0.06, () => to(then));
    };
    const now = perch.current?.getBoundingClientRect();
    if (!flyer.current || !now) return done();
    a.state = "up";
    stop.current = leap(flyer.current, a.wait, [now.left - a.from.left, now.top - a.from.top], a.px, done);
  };

  // The jump down, once the copy is on screen.
  useLayoutEffect(() => {
    const a = away.current;
    if (!flying || !flyer.current || !a || !jumpOff.current) return;
    jumpOff.current = false;
    stop.current = leap(flyer.current, [0, 0], a.wait, a.px, landed);
  }, [flying]);

  const to = (next: Step) => {
    const a = away.current;
    wantsOff.current = false;
    if (a) {
      // Run off at the end: he runs back in for another step, and the end's own leaves him gone.
      if (offing.current?.run && (next === current.current || runBack(next))) return;
      comeBack();
      // Off the board already: from the ground the board turns now; in the air or while it turns, the step waits.
      if (a.state !== "ground" || turning.current) queued.current = next;
      else if (next !== current.current) change(next);
      return;
    }
    if (next === current.current) return;
    if (calm || !perch.current || !board.current) { setStep(next); return; }
    const from = perch.current.getBoundingClientRect();
    const spot = spotFor(next, from);
    // The sprite is 22 of his pixels wide (pip.tsx).
    away.current = { from, wait: spot.wait, px: from.width / 22, behind: spot.behind, state: "down" };
    jumpOff.current = true;
    setFlying({ left: from.left, top: from.top, width: from.width, behind: spot.behind });
    if (next === ends.current && !spot.behind) awaitBag();
    turn(next, OFF_BOARD);
  };
  return { to, off, toss, ready, perch, board, flyer, scroller, flip, flying, scene, returning, dust };
}
