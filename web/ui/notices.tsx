// The new jobs the live alerts tell, in the site itself (Sean 2026-11-29, his picks of the notifications boards in
// user/mockups/navira-redesign/pages): the bell in the header (notif-bell, option א's square bell with its count, its
// panel as option ג's with option ב's line at an unread row's side), the band that unrolls from the header when a new
// job is told while the site is on screen (notif-toast, option ב, without its close and with "פתיחה" and "שמירה"), and
// what the page of new jobs at /new reads (views/new-jobs.tsx). Their look is public/navira-notif.css.
//
// The jobs come from the server's list of what was told (alerts-told.ts, /api/alerts/told), asked every 20 seconds
// while the page is on screen and at once when it comes back into sight. A job the page didn't know comes down in the
// band (when the settings' alerts.site is on), unless it was told while the page was out of sight, when the computer's
// own notice told it instead (server.ts tellAlerts); what the page knew as it loaded never comes down. A job is new
// until it is opened, or all are marked read.
import React, { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useApp } from "./app";
import { ActLabel, api, goTo } from "./kit";
import { jobId } from "./jobid";
import { shortTitle } from "./job-title";
import { placeShown } from "./places";
import { playBubble } from "./sounds";
import { openJob, sendOpen } from "./views/job";
import { useSave } from "./views/jobs";

export type SiteGroup = "hitech" | "known" | "other";
export type ToldJob = { id: string; url: string; title: string; company: string; location: string; posted?: string; toldAt: number; group: SiteGroup; asks: string[] };
export type Told = { seenAt: number; opened: string[]; jobs: ToldJob[]; alerts: { enabled: boolean; every: number; checkedAt: string } | null };
// What the band shows at one time: one job, or several told at once (more than BAND_EACH) as one.
export type BandItem = { key: string; jobs: ToldJob[]; sound: boolean };
type T = (key: string, params?: Record<string, string | number>) => any;

const POLL_MS = 20_000;
// Up to this many told at once come down one after another; more come down as one band that says how many.
const BAND_EACH = 3;

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- what the page knows ----------

type State = {
  loaded: boolean; told: Told;
  // The band's queue, and the jobs in it, which the bell, its panel and the page count only once the band has gone.
  band: BandItem[]; held: Set<string>;
};
let state: State = { loaded: false, told: { seenAt: 0, opened: [], jobs: [], alerts: null }, band: [], held: new Set() };
const listeners = new Set<() => void>();
const put = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useTold = () => useSyncExternalStore(subscribe, () => state);

// A job is new to the user until they open it or mark them all read.
export const isNew = (j: ToldJob, told: Told) => j.toldAt > told.seenAt && !told.opened.includes(j.id);
// The jobs shown (all but those still in the band), and how many of them are new.
export const shownJobs = (s: State) => s.told.jobs.filter((j) => !s.held.has(j.id));
export const newCount = (s: State) => shownJobs(s).filter((j) => isNew(j, s.told)).length;

const GROUPS: SiteGroup[] = ["hitech", "known", "other"];
// The list as the server gives it, an older server's too (no groups, lines or state of the alerts).
function readTold(raw: any): Told {
  const jobs = (Array.isArray(raw?.jobs) ? raw.jobs : []).filter((j: any) => j && typeof j.url === "string").map((j: any): ToldJob => ({
    id: String(j.id ?? j.url), url: j.url, title: String(j.title ?? ""), company: String(j.company ?? ""), location: String(j.location ?? ""),
    posted: j.posted ? String(j.posted) : undefined, toldAt: Number(j.toldAt) || 0,
    group: GROUPS.includes(j.group) ? j.group : j.group === "known" ? "known" : "other", asks: Array.isArray(j.asks) ? j.asks.map(String) : [],
  }));
  const alerts = raw?.alerts ? { enabled: raw.alerts.enabled === true, every: Number(raw.alerts.every) || 15, checkedAt: String(raw.alerts.checkedAt ?? "") } : null;
  return { seenAt: Number(raw?.seenAt) || 0, opened: Array.isArray(raw?.opened) ? raw.opened.map(String) : [], jobs, alerts };
}

// Every job the page has known since it loaded, so each comes down once.
const known = new Set<string>();
// When this page was out of sight: then the computer's notice told what came, and the band leaves it be.
const away: [number, number][] = [];
let awayFrom = 0;
const toldAway = (at: number) => (awayFrom > 0 && at >= awayFrom) || away.some(([from, to]) => at >= from && at <= to);
// Read marks made while a question was out: its answer, from before them, doesn't undo them.
let marks = 0;
let asking = false;
let askAgain = false;

async function ask(siteOn: boolean) {
  if (asking) { askAgain = true; return; }
  asking = true;
  const before = marks;
  try {
    const shown = document.visibilityState === "visible";
    const told = readTold(await api(`alerts/told?page=${shown ? "shown" : "hidden"}`));
    if (before !== marks) {
      told.seenAt = Math.max(told.seenAt, state.told.seenAt);
      told.opened = [...new Set([...told.opened, ...state.told.opened])];
    }
    const first = !state.loaded;
    const fresh = told.jobs.filter((j) => !known.has(j.id));
    for (const j of told.jobs) known.add(j.id);
    let { band, held } = state;
    const down = first || !siteOn || !shown ? [] : fresh.filter((j) => isNew(j, told) && !toldAway(j.toldAt)).sort((a, b) => a.toldAt - b.toldAt);
    if (down.length) {
      const items: BandItem[] = down.length > BAND_EACH
        ? [{ key: down.map((j) => j.id).join(" "), jobs: [...down].reverse(), sound: true }]
        : down.map((j, i) => ({ key: j.id, jobs: [j], sound: i === 0 }));
      band = [...band, ...items];
      held = new Set([...held, ...down.map((j) => j.id)]);
    }
    put({ loaded: true, told, band, held });
  } finally {
    asking = false;
    if (askAgain) { askAgain = false; ask(siteOn).catch(() => {}); }
  }
}

// Asking, from the frame (app.tsx's Header), for as long as the user is signed in.
export function useToldWatch() {
  const { s } = useApp();
  const siteOn = useRef(true);
  siteOn.current = s.settings?.alerts?.site !== false;
  useEffect(() => {
    const go = () => { ask(siteOn.current).catch(() => {}); };
    if (document.visibilityState !== "visible" && !awayFrom) awayFrom = Date.now();
    go();
    const timer = setInterval(() => { if (document.visibilityState === "visible") go(); }, POLL_MS);
    const sight = () => {
      if (document.visibilityState === "visible") {
        if (awayFrom) { away.push([awayFrom, Date.now()]); awayFrom = 0; }
        if (away.length > 50) away.splice(0, away.length - 50);
        go();
      } else {
        awayFrom = Date.now();
        api("alerts/told?page=hidden").catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", sight);
    addEventListener("focus", go);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", sight); removeEventListener("focus", go); };
  }, []);
}

// ---------- what the user does ----------

// All marked read: none of them is new any more, here at once and on the server.
export function markAllRead() {
  marks++;
  const latest = Math.max(Date.now(), ...state.told.jobs.map((j) => j.toldAt));
  put({ told: { ...state.told, seenAt: latest, opened: [] } });
  api("alerts/told/seen", {}).catch(() => {});
}

function markOpened(j: ToldJob) {
  if (!isNew(j, state.told)) return;
  marks++;
  put({ told: { ...state.told, opened: [...state.told.opened, j.id] } });
  api("alerts/told/seen", { id: j.id }).catch(() => {});
}

// A told job opened: its page in the site, as a list's row opens it (views/job.tsx), and no longer new. A click that
// asks for a new tab lets the link go there, the server told of it first (tellOpened, also for the middle button).
const basicsOf = (j: ToldJob) => ({ url: j.url, title: j.title, company: j.company, location: j.location, date: j.posted });
export function tellOpened(j: ToldJob) {
  markOpened(j);
  if (jobId(j.url)) sendOpen(basicsOf(j));
}
export function openTold(j: ToldJob, e?: React.MouseEvent) {
  if (e && (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) { tellOpened(j); return; }
  markOpened(j);
  if (!jobId(j.url)) return;
  e?.preventDefault();
  openJob(basicsOf(j));
}

// The band has gone: its jobs are counted now.
function bandDone(key: string) {
  const item = state.band.find((b) => b.key === key);
  if (!item) return;
  const held = new Set(state.held);
  for (const j of item.jobs) held.delete(j.id);
  put({ band: state.band.filter((b) => b !== item), held });
}

// ---------- words ----------

// How long ago a job was told: now, minutes, hours, yesterday, days.
export function agoText(at: number, t: T, now = Date.now()) {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return t("navira.notif.ago.now");
  if (min < 2) return t("navira.notif.ago.minute");
  if (min < 60) return t("navira.notif.ago.minutes", { n: min });
  const hours = Math.floor(min / 60);
  if (hours < 2) return t("navira.notif.ago.hour");
  if (hours < 3) return t("navira.notif.ago.twoHours");
  if (hours < 24) return t("navira.notif.ago.hours", { n: hours });
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const days = Math.ceil((day.getTime() - at) / 86_400_000);
  return days <= 1 ? t("navira.notif.ago.yesterday") : t("navira.notif.ago.days", { n: days });
}

// A job's company and place, as its rows show them.
export const placeOf = (j: ToldJob, lang: string) => (j.location ? placeShown(j.location, lang) : "");
export const titleOf = (j: ToldJob) => shortTitle(j.title, j) || j.title;

// The bell, drawn as on the board, and the footer's arrow, which points the way the page reads.
const BELL = (
  <svg className="snb-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z" /><path d="M10 21h4M12 3.5v2" /></svg>
);
export const ARROW = <svg className="snb-arrow" viewBox="0 0 22 12" aria-hidden="true"><path d="M21 6H1M6 1L1 6l5 5" /></svg>;
export const CHECK = <svg className="snt-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
// Two ticks, the second ahead of the first: all of them read.
const CHECK_ALL = <svg className="snb-all-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 12l4.5 4.5 9-9" /><path d="M12.5 15l1.5 1.5 9-9" /></svg>;

// ---------- the bell ----------

// A number that rolls as it rises: the old one up and out, the new one up from under it. Falling it simply changes,
// and at none the count square shrinks away with the last number in it.
function Roll({ n }: { n: number }) {
  const [items, setItems] = useState<{ v: number; k: number; how: "" | "in" | "out" }[]>(() => [{ v: n, k: 0, how: "" }]);
  const seq = useRef(0);
  const shown = items[items.length - 1].v;
  useLayoutEffect(() => {
    if (n === 0 || n === shown) return;
    const k = ++seq.current;
    if (n < shown || still()) { setItems([{ v: n, k, how: "" }]); return; }
    setItems((cur) => [...cur.filter((i) => i.how !== "out").map((i) => ({ ...i, how: "out" as const })), { v: n, k, how: "in" }]);
    const timer = setTimeout(() => setItems((cur) => cur.filter((i) => i.how !== "out")), 320);
    return () => clearTimeout(timer);
  }, [n]);
  return <span className="snb-roll">{items.map((i) => <i key={i.k} className={i.how}>{i.v}</i>)}</span>;
}

const SWING: Keyframe[] = [
  { transform: "rotate(0deg)" }, { transform: "rotate(18deg)", offset: 0.15 }, { transform: "rotate(-14deg)", offset: 0.32 }, { transform: "rotate(9deg)", offset: 0.48 },
  { transform: "rotate(-5deg)", offset: 0.64 }, { transform: "rotate(2deg)", offset: 0.8 }, { transform: "rotate(0deg)" },
];
// How many rows the panel shows; one more is kept folded under them, so a new one coming in at the top folds the
// last one away rather than cutting it off.
const PANEL_ROWS = 6;
// The least the panel keeps from the window's sides, as the other menus do.
const PAN_EDGE = 8;

// The bell in the header, just before the account (Sean's pick, option א): a 40 pixel square with the bell, and on its
// corner a green square with how many jobs are new; as one more is counted the bell swings and the number rolls up.
// It opens the panel of the latest jobs hanging from it, its top rule on the bell's bottom one and its end edge on the
// bell's, kept on the screen, unrolling out of the bell (Sean 2026-11-30: "צמוד לריבוע שזה יוצא ממנו"; it hung from
// the header's line before, away from the bell); a click outside it, Escape or a page opened closes it. On the page of
// new jobs it stays pressed, as its page.
export function Bell() {
  const { t, view } = useApp();
  const st = useTold();
  const id = useId();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const pan = useRef<HTMLDivElement>(null);
  const count = newCount(st);

  // One more counted (not the first count as the page loads): the bell swings and its count jumps a little.
  const last = useRef<number | null>(null);
  useLayoutEffect(() => {
    const was = last.current;
    last.current = st.loaded ? count : null;
    if (was === null || count <= was || still()) return;
    btn.current?.querySelector(".snb-ic")?.animate(SWING, { duration: 900, easing: "cubic-bezier(0.3, 0.7, 0.4, 1)" });
    btn.current?.querySelector(".snb-cnt")?.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 500, delay: 100, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
  }, [count, st.loaded]);

  useEffect(() => { setOpen(false); }, [view]);
  // Placed under the bell as it opens, and again as the window changes size; it keeps its place as it closes.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const b = btn.current, el = pan.current, box = el?.offsetParent;
      if (!b || !el || !box) return;
      const at = b.getBoundingClientRect(), row = box.getBoundingClientRect(), w = el.offsetWidth;
      const rtl = getComputedStyle(b).direction === "rtl";
      const left = Math.max(PAN_EDGE, Math.min(innerWidth - w - PAN_EDGE, rtl ? at.left : at.right - w));
      Object.assign(el.style, { left: `${Math.round(left - row.left)}px`, top: `${Math.round(at.bottom - 1 - row.top)}px` });
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const at = e.target as Node;
      if (!pan.current?.contains(at) && !btn.current?.contains(at)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus({ preventScroll: true }); } };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", key); };
  }, [open]);

  const toggle = (e: React.MouseEvent) => {
    const next = !open;
    setOpen(next);
    // Opened with the keys: the focus goes into it.
    if (next && e.detail === 0) requestAnimationFrame(() => pan.current?.querySelector<HTMLElement>("button:not(:disabled), a")?.focus({ preventScroll: true }));
  };
  const label = count === 0 ? t("navira.notif.bell") : count === 1 ? t("navira.notif.bellOne") : t("navira.notif.bellNew", { n: count });
  return (
    <>
      <button ref={btn} type="button" className={`snb-ctl${view === "new" ? " here" : ""}`} aria-label={label} aria-expanded={open} aria-controls={id} onClick={toggle}>
        {BELL}
        <span className={`snb-cnt${count === 0 ? " zero" : ""}`} aria-hidden="true"><Roll n={count} /></span>
      </button>
      <Panel id={id} open={open} panel={pan} onClose={() => setOpen(false)} />
    </>
  );
}

// Whether a list has drawn once: a row that comes after that is new, and comes in.
function useDrawn() {
  const drawn = useRef(false);
  useEffect(() => { drawn.current = true; }, []);
  return drawn;
}
// A row that comes in: folded at first, opening on the next frames.
export function useEnter(fresh: boolean) {
  const [entering, setEntering] = useState(fresh && !still());
  useEffect(() => {
    if (!entering) return;
    let second = 0;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setEntering(false)); });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, []);
  return entering;
}
// All marked read: the marks go one after another, down the list, for a moment.
export function useSweep(): [boolean, () => void] {
  const [sweep, setSweep] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  return [sweep, () => {
    clearTimeout(timer.current);
    setSweep(true);
    markAllRead();
    timer.current = setTimeout(() => setSweep(false), 1400);
  }];
}

// The panel (option ג's): its head, small, just its name, with the way to mark them all read as two ticks at its other
// side, named in the page's floating label (Sean 2026-11-30: "צריך לרשום פשוט התראות... או אייקון במקום זה גם
// פשוט עם TOOLTIP"; the count is on the bell already); then the latest jobs, each its title in the serif and under it the company and place after its group's colour
// square, how long ago at the other side, an unread one marked by a green line at its side (option ב's); and at its
// foot, in ink, the way to the page of all of them. Opening it marks nothing read; a row opened, or all marked, does.
function Panel({ id, open, panel, onClose }: { id: string; open: boolean; panel: React.RefObject<HTMLDivElement>; onClose: () => void }) {
  const { t, lang } = useApp();
  const st = useTold();
  const drawn = useDrawn();
  const [sweep, readAll] = useSweep();
  const jobs = shownJobs(st);
  const count = jobs.filter((j) => isNew(j, st.told)).length;
  const off = st.told.alerts && !st.told.alerts.enabled;
  return (
    <div ref={panel} id={id} className={`snb-pan${open ? " open" : ""}`} role="dialog" aria-label={t("navira.notif.bell")} aria-hidden={!open} data-no-build="" {...{ inert: open ? undefined : "" }}>
      <div className="snb-ph">
        <h4 className="snb-head">{t("navira.notif.bell")}</h4>
        <button type="button" className="snb-all" aria-label={t("navira.notif.readAll")} disabled={count === 0} onClick={readAll}>{CHECK_ALL}<ActLabel>{t("navira.notif.readAll")}</ActLabel></button>
      </div>
      <ul className={`snb-list${sweep ? " sweep" : ""}`}>
        {jobs.slice(0, PANEL_ROWS + 1).map((j, i) => (
          <PanelRow key={j.id} j={j} i={i} unread={isNew(j, st.told)} gone={i >= PANEL_ROWS} fresh={drawn.current} t={t} lang={lang} onOpen={onClose} />
        ))}
      </ul>
      {!jobs.length && <p className="snb-empty">{t(off ? "navira.notif.emptyOff" : "navira.notif.empty")}</p>}
      <a className="snb-foot" href="/new" onClick={onClose}>{t("navira.notif.toPage")}{ARROW}</a>
    </div>
  );
}

function PanelRow({ j, i, unread, gone, fresh, t, lang, onOpen }: { j: ToldJob; i: number; unread: boolean; gone: boolean; fresh: boolean; t: T; lang: string; onOpen: () => void }) {
  const entering = useEnter(fresh);
  const id = jobId(j.url);
  const place = placeOf(j, lang);
  // The time ago, kept fresh as the minutes pass while it is open.
  const [, tick] = useState(0);
  useEffect(() => { const timer = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(timer); }, []);
  return (
    <li className={`snb-it${unread ? " unread" : ""}${gone ? " gone" : ""}${entering ? " enter" : ""}`} data-g={j.group} style={{ "--i": i } as React.CSSProperties}>
      <div className="snb-in">
        <a className="snb-row" href={id ? `/job/${id}` : j.url} tabIndex={gone ? -1 : undefined}
          onClick={(e) => { openTold(j, e); if (e.defaultPrevented) onOpen(); }}
          onAuxClick={(e) => { if (e.button === 1) tellOpened(j); }}>
          <span className="snb-tx">
            <span className="snb-t" dir="auto">{titleOf(j)}</span>
            <span className="snb-m"><span><bdi>{j.company}</bdi>{place && <> · <bdi>{place}</bdi></>}</span></span>
          </span>
          <span className="snb-ago">{agoText(j.toldAt, t)}</span>
        </a>
      </div>
    </li>
  );
}

// ---------- the band from the header ----------

// How long the band stays (its line counting down, held while the pointer or the focus is on it), how long it takes to
// roll back up, and the pause before the next.
const HOLD_MS = 5600;
const STEP_MS = 100;
const BAND_OUT_MS = 420;
const BAND_GAP_MS = 500;

// The band (Sean's pick, option ב): an ink band as wide as the page that unrolls down from the header's line when a
// new job is told while the site is on screen, the job in one row (a green tag that says so, the title, the company
// and place, its group and "now") and at its end "פתיחה" and "שמירה"; after a few seconds it rolls back up, and the
// bell counts it as it goes. Several told at once come one after another, or as one band that says how many. The
// bubble sounds as it comes down (sounds.ts), once for those told together.
export function LiveBand() {
  const { t, lang } = useApp();
  const st = useTold();
  const { isSaved, toggle } = useSave();
  const next = st.band[0];
  const [shown, setShown] = useState<BandItem | null>(null);
  const [phase, setPhase] = useState<"" | "in" | "out">("");
  const [want, setWant] = useState<boolean | null>(null);
  const bar = useRef<HTMLElement>(null);
  const hold = useRef({ pointer: false, focus: false });
  const goneAt = useRef(0);

  // The next in the queue comes down once the band is free, a moment after the last went.
  useEffect(() => {
    if (!next || shown) return;
    const timer = setTimeout(() => {
      setShown(next);
      setWant(null);
      setPhase("in");
      if (next.sound) playBubble();
    }, Math.max(30, goneAt.current + BAND_GAP_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [next, shown]);

  // Counting down in small steps, held while the pointer or the focus is on it.
  useEffect(() => {
    if (phase !== "in") return;
    let left = HOLD_MS;
    bar.current?.style.setProperty("--left", "1");
    let timer = setTimeout(function step() {
      if (!hold.current.pointer && !hold.current.focus) left -= STEP_MS;
      bar.current?.style.setProperty("--left", Math.max(0, left / HOLD_MS).toFixed(3));
      if (left <= 0) setPhase("out");
      else timer = setTimeout(step, STEP_MS);
    }, 600);
    return () => clearTimeout(timer);
  }, [phase, shown]);

  // Rolled back up: counted, and the band is free for the next.
  useEffect(() => {
    if (phase !== "out" || !shown) return;
    const timer = setTimeout(() => {
      bandDone(shown.key);
      goneAt.current = Date.now();
      hold.current = { pointer: false, focus: false };
      setShown(null);
      setPhase("");
    }, still() ? 0 : BAND_OUT_MS);
    return () => clearTimeout(timer);
  }, [phase, shown]);

  const one = shown && shown.jobs.length === 1 ? shown.jobs[0] : null;
  const saved = one ? want ?? isSaved(one.url) : false;
  if (one && want !== null && want === isSaved(one.url)) setWant(null);
  const open = () => {
    if (one) openTold(one);
    else goTo("/new");
    setPhase("out");
  };
  const save = () => {
    if (!one) return;
    setWant(!saved);
    toggle({ url: one.url, title: one.title, company: one.company, location: one.location, date: one.posted ?? new Date(one.toldAt).toISOString().slice(0, 10) });
  };
  const place = one ? placeOf(one, lang) : "";
  const names = shown && !one ? [...new Set(shown.jobs.map((j) => j.company).filter(Boolean))] : [];
  return (
    <div className={`snt${phase === "in" ? " show" : ""}`} role="status" aria-label={t("navira.notif.band")} data-no-build="" {...{ inert: phase === "in" ? undefined : "" }}
      onPointerEnter={() => { hold.current.pointer = true; }} onPointerLeave={() => { hold.current.pointer = false; }}
      onFocus={() => { hold.current.focus = true; }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) hold.current.focus = false; }}>
      {shown && (
        <>
          <span className="snt-tag"><i className="snt-live" aria-hidden="true" /><span className="snt-tag-w">{t(one ? "navira.notif.tag" : "navira.notif.tagMany")}</span></span>
          <span className="snt-t" dir={one ? "auto" : undefined}>{one ? titleOf(one) : t("navira.notif.many", { n: shown.jobs.length })}</span>
          {one ? (
            <span className="snt-m"><bdi>{one.company}</bdi>{place && <> · <bdi>{place}</bdi></>}</span>
          ) : (
            <span className="snt-m"><bdi>{names.slice(0, 2).join(", ")}</bdi>{names.length > 2 && <> {t("navira.notif.more", { n: names.length - 2 })}</>}</span>
          )}
          {one && <span className="snt-g" data-g={one.group}>{t(`navira.notif.groups.${one.group}`)}</span>}
          <span className="snt-ago">{t("navira.notif.ago.now")}</span>
          <span className="snt-gap" />
          <button type="button" className="snt-b op" onClick={open}>{t("navira.notif.open")}</button>
          {one && (
            <button type="button" className={`snt-b sv${saved ? " done" : ""}`} aria-pressed={saved} onClick={save}>
              {CHECK}<span key={String(saved)} className="snt-sw">{t(saved ? "navira.notif.saved" : "navira.notif.save")}</span>
            </button>
          )}
        </>
      )}
      <i ref={bar} className="snt-bar" aria-hidden="true" />
    </div>
  );
}
