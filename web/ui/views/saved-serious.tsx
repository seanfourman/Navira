// My jobs in the serious design (Sean 2026-11-27, option o2 of the boards in user/mockups/navira-redesign, "a table with
// columns"): the three lists as three big numbers at the top, the open list as a table scanned across, its columns
// sorting it as their heads are clicked, and its filters as a line of words over it, each opening its own choices; the
// collections open with their colour squares and counts. Everything is the cute page's (SavedJobs in views/jobs.tsx):
// the same lists, filters, ranking and buttons, and the same state, passed in, so switching designs keeps it all.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { Icon } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { useMore } from "../more";
import { jobId } from "../jobid";
import { shortTitle } from "../job-title";
import { unnamed } from "../employer";
import { placeShown } from "../places";
import { LOOT, type Loot, type Treasure } from "../loot";
import { ROOMS, type Room } from "../vault";
import { MAKERS, useFirstAi } from "./chat";
import { openJob, sendOpen } from "./job";
import {
  bandOf, daysTo, filterMine, foundShown, groupOf, GROUPS, JobActions, JOBS_STEP, MINE_DEFAULT, NO_FILTERS, postedAgo, rising, scoreKind,
  shownScore, SMART, SOURCE_NAMES, sourceOf, TIER_TONE, useFreshScores, useKeptList, useRankOne, useSave,
  type Filter, type Filters, type Found, type Job, type SavedTab,
} from "./jobs";

type T = ReturnType<typeof useApp>["t"];
// What a row is sorted by, either list's: a found job has a tier and a portal, a saved one doesn't.
type SortJob = { title: string; company: string; location: string; date: string; tier?: string; portal?: string; score?: number | null; auto?: number | null };

// The columns a table sorts by. The found list's score and posted, and the saved list's saved and posted, are its
// filters' own order (Filters.sort, the cute page's too); the rest are this page's, kept here for the visit as the
// filters are, with whether the order is turned round (up). The collections keep their own order until a column is
// clicked.
type Col = "score" | "company" | "area" | "posted" | "source" | "saved";
const colKept: Record<SavedTab, { by: Col | null; up: boolean }> = { found: { by: null, up: false }, mine: { by: null, up: false }, loot: { by: null, up: false } };
const OWN_SORT: Partial<Record<SavedTab, Record<string, string>>> = { found: { score: "fit", posted: "new" }, mine: { saved: "new", posted: "posted" } };
type Sort = { col: Col | null; up: boolean; by: (c: Col) => void };

const TABS: readonly SavedTab[] = ["found", "mine", "loot"];
// The four main collections' colours (the home page's cells), as small squares where they are named.
const PILE_TONE: Record<string, string> = { gold: "s-black", gems: "s-yellow", hightech: "s-blue", lowtech: "s-green" };
// The third list's three rooms are three of the collections: the top picks, high-tech and beyond it (ui/loot.ts).
const ROOM_PILE: Record<Room, Loot> = { gold: "gold", tech: "hightech", low: "lowtech" };
// An area's order in its column: the preferred first.
const TIER_ORDER: Record<string, number> = { near: 0, ok: 1, edge: 2, unknown: 3 };
// How long a filter's choices take to roll back up (sv-drop-out in serious-saved.css).
const DROP_OUT_MS = 200;
const ARROW = <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A list sorted by a column of this page's own (by), and turned round (up); with no column, as it comes.
function arrange<J extends SortJob>(list: J[], by: Col | null, up: boolean, lang: string, t: T): J[] {
  let rows = list;
  if (by) {
    const words = new Intl.Collator(lang === "he" ? "he" : "en", { sensitivity: "base", numeric: true });
    const place = (j: SortJob) => placeShown(j.location ?? "", lang);
    const source = (j: SortJob) => sourceName(sourceOf(j as Found), t);
    const cmp: Record<Col, (a: J, b: J) => number> = {
      score: (a, b) => (shownScore(b) ?? -1) - (shownScore(a) ?? -1),
      posted: (a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")),
      saved: () => 0,
      company: (a, b) => words.compare(a.company ?? "", b.company ?? ""),
      area: (a, b) => (TIER_ORDER[a.tier ?? ""] ?? 4) - (TIER_ORDER[b.tier ?? ""] ?? 4) || words.compare(place(a), place(b)),
      source: (a, b) => words.compare(source(a), source(b)),
    };
    rows = [...list].sort(cmp[by]);
  }
  return up ? [...rows].reverse() : rows;
}

// Rows that stay as others leave or come (words typed, a score landing, a job moving to another group) glide to their
// new places rather than jumping there; a new order or filter (sig) rises in afresh instead, as does a table drawn anew.
// The rows and groups' names say who they are (data-k).
export function useGlide(order: string, sig: string) {
  const body = useRef<HTMLDivElement>(null);
  const seen = useRef<{ el: HTMLElement | null; sig: string; at: Map<string, number> }>({ el: null, sig: "", at: new Map() });
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const rows = [...el.querySelectorAll<HTMLElement>("[data-k]")];
    const at = new Map(rows.map((r) => [r.dataset.k!, r.offsetTop]));
    const before = seen.current;
    seen.current = { el, sig, at };
    if (before.el !== el || before.sig !== sig || still()) return;
    for (const r of rows) {
      const was = before.at.get(r.dataset.k!);
      const shift = was === undefined ? 0 : was - at.get(r.dataset.k!)!;
      if (Math.abs(shift) > 1) r.animate([{ translate: `0 ${shift}px` }, { translate: "0 0" }], { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    }
  }, [order, sig]);
  return body;
}

// Where a job was found, in its column: a job site by its name, else an employer's own site, or another.
const sourceName = (source: string, t: T) => SOURCE_NAMES[source] ?? t(`serious.saved.src.${source === "careers" ? "careers" : "other"}`);
// The day a job was saved, here, from the moment the server kept (saved.ts).
const localDay = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-CA");
};

export function SavedSerious({ tab, onTab, room, onRoom, f, onChange, onClear, filters, found, loot, haul, shown }: {
  tab: SavedTab; onTab: (t: SavedTab) => void; room: Room; onRoom: (r: Room) => void; f: Filters; onChange: (f: Filters) => void; onClear: () => void;
  filters: Filter[]; found: Found[]; loot: Treasure<Found>; haul: number; shown: number;
}) {
  const { s, t, lang } = useApp();
  const [, redraw] = useState(0);
  const mine = s.saved ?? [];
  const list = tab === "mine" ? "mine" : "found";
  const total = list === "mine" ? mine.length : found.length;
  const today = new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });

  const kept = colKept[tab];
  const col: Col | null = kept.by ?? (tab === "found" ? (f.sort === "new" ? "posted" : "score") : tab === "mine" ? (f.sort === "posted" ? "posted" : "saved") : null);
  // A column's head clicked: its order, or the other way round when it is already the one.
  const sortBy = (c: Col) => {
    if (c === col) { kept.up = !kept.up; redraw((n) => n + 1); return; }
    kept.up = false;
    const own = OWN_SORT[tab]?.[c];
    kept.by = own ? null : c;
    if (own) onChange({ ...f, sort: own });
    else redraw((n) => n + 1);
  };
  const sort: Sort = { col, up: kept.up, by: sortBy };
  const clear = () => { colKept[list] = { by: null, up: false }; onClear(); };

  // The arrow keys go from number to number, as the cute page's buttons.
  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.key === "ArrowLeft") === (getComputedStyle(e.currentTarget).direction === "rtl") ? 1 : -1;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    onTab(next);
    requestAnimationFrame(() => document.getElementById(`sv-tab-${next}`)?.focus());
  };
  const counts: Record<SavedTab, [string, number]> = { found: [t("jobs.tabFound"), found.length], mine: [t("jobs.tabMine"), mine.length], loot: [t("jobs.tabLoot"), haul] };

  return (
    <div className="sv">
      <header className="sv-head">
        <div className="sv-title">
          <p className="s-label">{today}</p>
          <h1>{t("jobs.savedTitle")}</h1>
        </div>
        <div className="sv-tabs" role="tablist" aria-label={t("jobs.savedTitle")} onKeyDown={keys}>
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" id={`sv-tab-${id}`} aria-controls="sv-panel" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1}
              className={`sv-tab ${tab === id ? "on" : ""}`} onClick={() => onTab(id)}>
              {/* A count that changes comes up afresh. */}
              <b key={counts[id][1]}>{counts[id][1]}</b><span>{counts[id][0]}</span>
            </button>
          ))}
        </div>
      </header>

      <div id="sv-panel" key={tab} role="tabpanel" aria-labelledby={`sv-tab-${tab}`} className="sv-panel">
        {tab === "loot" ? <LootTable loot={loot} room={room} onRoom={onRoom} sort={sort} /> : <>
          {total > 0 && (
            <Tools tab={list} filters={filters} f={f} onChange={onChange} onClear={clear} shown={shown} total={total} haul={haul}
              sorted={kept.by !== null || kept.up} />
          )}
          {tab === "mine" ? <MineTable f={f} onClear={clear} sort={sort} /> : <FoundTable f={f} onClear={clear} found={found} loot={loot} sort={sort} />}
        </>}
      </div>
    </div>
  );
}

// ---------- over the table: the words that filter it ----------

// Which filter's choices are open: one at a time, closing on a click outside the row or on Escape. One that closes,
// for another or for none, rolls back up before it goes (shut), never vanishing.
function useDrop(box: React.RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState("");
  const [shut, setShut] = useState<string[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const go = (next: string) => {
    if (open && open !== next && !still()) {
      const was = open;
      clearTimeout(timers.current.get(was));
      setShut((list) => [...list.filter((w) => w !== was), was]);
      timers.current.set(was, setTimeout(() => setShut((list) => list.filter((w) => w !== was)), DROP_OUT_MS));
    }
    setOpen(next);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) go(""); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") go(""); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", escape); };
  });
  return { open, toggle: (w: string) => go(open === w ? "" : w), close: () => go(""), showing: (w: string) => open === w || shut.includes(w) };
}
type Drop = ReturnType<typeof useDrop>;

// The row over the table: the search in the jobs' titles, companies and places as it is typed, then the filters as
// words, each with what is picked in it and its own choices; the collections last, at the row's far end. Under it,
// how many jobs are left of how many, a way to clear it all, and the key to the scores.
function Tools({ tab, filters, f, onChange, onClear, shown, total, haul, sorted }: {
  tab: "found" | "mine"; filters: Filter[]; f: Filters; onChange: (f: Filters) => void; onClear: () => void; shown: number; total: number; haul: number; sorted: boolean;
}) {
  const { t } = useApp();
  const box = useRef<HTMLDivElement>(null);
  const drop = useDrop(box);
  const base = tab === "mine" ? MINE_DEFAULT : NO_FILTERS;
  const pick = (key: keyof Filters) => (v: string) => { onChange({ ...f, [key]: v }); drop.close(); };
  const used = filters.filter((x) => f[x.key] !== base[x.key]);
  const narrowed = used.some((x) => x.key !== "sort") || Boolean(f.q.trim());
  const pile = filters.find((x) => x.key === "loot");
  const count = narrowed ? t("jobs.filters.left", { n: shown, all: total }) : total === 1 ? t("serious.saved.countOne") : t("serious.saved.count", { n: total });
  const clearing = used.length > 0 || Boolean(f.q) || sorted;
  return (
    <>
      <div className="sv-tools" ref={box}>
        <div className="sv-find">
          <Icon name="find" />
          <input type="search" value={f.q} placeholder={t(tab === "found" ? "jobs.filters.findFound" : "jobs.filters.findMine")} aria-label={t("jobs.filters.find")}
            dir={f.q ? "auto" : undefined} onChange={(e) => onChange({ ...f, q: e.target.value })} />
          <button type="button" className={`sv-x ${f.q ? "on" : ""}`} tabIndex={f.q ? 0 : -1} aria-hidden={!f.q} aria-label={t("jobs.filters.clearWords")}
            onClick={() => onChange({ ...f, q: "" })}><Icon name="close" /></button>
        </div>
        <span className="sv-sep" aria-hidden="true" />
        <div className="sv-words">
          {filters.filter((x) => x.key !== "loot" && x.key !== "sort").map((x) => (
            <Word key={x.key} filter={x} value={f[x.key]} on={used.includes(x)} drop={drop} onPick={pick(x.key)} />
          ))}
          {pile && <PileWord filter={pile} value={f.loot} on={used.includes(pile)} drop={drop} onPick={pick("loot")} total={total} haul={haul} />}
        </div>
      </div>
      <div className="sv-status">
        <div className="sv-status-l">
          <span key={count} className="sv-count">{count}</span>
          <button type="button" className={`sv-link sv-clear ${clearing ? "on" : ""}`} tabIndex={clearing ? 0 : -1} aria-hidden={!clearing} onClick={onClear}>{t("jobs.filters.clear")}</button>
        </div>
        {tab === "found" && <Legend />}
      </div>
    </>
  );
}

// A filter as a word: its name, what is picked in it once something is, and a chevron that turns as its choices open
// under it, each with how many jobs it would leave where the cute page says so.
function Word({ filter, value, on, drop, onPick }: { filter: Filter; value: string; on: boolean; drop: Drop; onPick: (v: string) => void }) {
  const open = drop.open === filter.key;
  const picked = filter.options.find(([v]) => v === value)?.[1] ?? "";
  // A choice made, the keyboard is back on the word, as its choices roll up.
  const word = useRef<HTMLButtonElement>(null);
  const choose = (v: string) => { onPick(v); word.current?.focus({ preventScroll: true }); };
  return (
    <div className="sv-slot">
      <button ref={word} type="button" className={`sv-w ${on ? "on" : ""} ${open ? "open" : ""}`} aria-expanded={open} onClick={() => drop.toggle(filter.key)}>
        {filter.label}{on && <>:<b>{picked}</b></>}<Icon name="down" />
      </button>
      {drop.showing(filter.key) && (
        <div className={`sv-drop ${open ? "" : "closing"}`} role="radiogroup" aria-label={filter.label}>
          {filter.options.map(([v, text, n], k) => (
            <button key={v} type="button" role="radio" aria-checked={v === value} className="sv-it" style={{ "--k": k } as React.CSSProperties} onClick={() => choose(v)}>
              <span className="sv-it-mark">{v === value && <Icon name="check" />}</span>
              <strong>{text}</strong>
              <span className="sv-n">{n ?? ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// The collections as the row's last word: their menu in two columns, each with its colour square where it has one
// and how many jobs it holds, and under them what the one under the pointer (or the one picked) is.
function PileWord({ filter, value, on, drop, onPick, total, haul }: { filter: Filter; value: string; on: boolean; drop: Drop; onPick: (v: string) => void; total: number; haul: number }) {
  const { t } = useApp();
  const [hover, setHover] = useState("");
  const open = drop.open === "loot";
  const piles = filter.options.filter(([v]) => v !== "all");
  const name = (id: string) => (id === "all" ? t("serious.saved.all") : t(`serious.saved.piles.${id}.name`));
  const noted = hover && hover !== "all" ? hover : value !== "all" ? value : piles[0]?.[0] ?? "";
  const items: [string, number][] = [["all", total], ...piles.map(([v, , n]): [string, number] => [v, n ?? 0])];
  const word = useRef<HTMLButtonElement>(null);
  const choose = (v: string) => { onPick(v); word.current?.focus({ preventScroll: true }); };
  return (
    <div className="sv-slot sv-slot-end">
      <button ref={word} type="button" className={`sv-w ${on ? "on" : ""} ${open ? "open" : ""}`} aria-expanded={open} onClick={() => drop.toggle("loot")}>
        {filter.label}{on && <>:<b>{name(value)}</b></>}<Icon name="down" />
      </button>
      {drop.showing("loot") && (
        <div className={`sv-drop sv-drop-wide ${open ? "" : "closing"}`} role="radiogroup" aria-label={filter.label} onPointerLeave={() => setHover("")}>
          <p className="sv-drop-head"><span>{filter.label}</span><span>{t("serious.saved.lootHead", { n: haul, k: piles.length })}</span></p>
          <div className="sv-drop-list">
            {items.map(([v, n], k) => (
              <button key={v} type="button" role="radio" aria-checked={v === value} className="sv-it" style={{ "--k": k } as React.CSSProperties}
                onPointerEnter={() => setHover(v)} onFocus={() => setHover(v)} onClick={() => choose(v)}>
                <span className="sv-it-mark">{v === value ? <Icon name="check" /> : PILE_TONE[v] && <span className={`sv-sq ${PILE_TONE[v]}`} />}</span>
                <strong>{name(v)}</strong>
                <span className="sv-n">{n}</span>
              </button>
            ))}
          </div>
          {noted && <p key={noted} className="sv-drop-note"><b>{name(noted)}</b>{t(`serious.saved.piles.${noted}.note`)}</p>}
        </div>
      )}
    </div>
  );
}

// The key to the three kinds of score.
function Legend() {
  const { t } = useApp();
  return (
    <div className="sv-legend">
      <span className="ai">{t("serious.saved.legend.ai")}</span>
      <span className="auto">{t("serious.saved.legend.auto")}</span>
      <span className="title">{t("serious.saved.legend.title")}</span>
    </div>
  );
}

// ---------- the table ----------

// The columns' heads, those that sort as buttons: the one sorted by with its arrow, the way round it goes; the others
// with a pair of arrows.
function Head({ tab, sort }: { tab: SavedTab; sort: Sort }) {
  const { t } = useApp();
  const cell = (c: Col | null, label: string) => {
    if (!c) return <span className="sv-th">{label}</span>;
    const on = sort.col === c;
    return (
      <span className="sv-th can">
        <button type="button" className={`sv-sort ${on ? "on" : ""} ${on && sort.up ? "up" : ""}`} aria-pressed={on} aria-label={t("serious.saved.sortBy", { col: label })} onClick={() => sort.by(c)}>
          {label}
          <svg key={on ? "on" : "off"} className="sv-sort-mark" viewBox="0 0 20 20" aria-hidden="true">
            <path d={on ? "M10 4v12M6 12l4 4 4-4" : "M7 4v12M4 13l3 3 3-3M13 16V4M10 7l3-3 3 3"} />
          </svg>
        </button>
      </span>
    );
  };
  const mine = tab === "mine";
  return (
    <div className="sv-thead">
      {mine ? <span className="sv-th" /> : cell("score", t("serious.saved.cols.score"))}
      {cell(null, t("serious.saved.cols.job"))}
      {cell("company", t("serious.saved.cols.company"))}
      {cell("area", t("serious.saved.cols.area"))}
      {cell("posted", t("serious.saved.cols.posted"))}
      {mine ? cell("saved", t("serious.saved.cols.saved")) : cell("source", t("serious.saved.cols.source"))}
      <span className="sv-th"><span className="sv-hide">{t("serious.saved.cols.acts")}</span></span>
    </div>
  );
}

// A group's name over its rows, with how many it has, and what it holds where that is worth saying. Its name is a mark
// on the page's scrollbar (data-scroll-mark, FloatBar).
function Band({ i, title, n, note }: { i: number; title: string; n: number; note?: string }) {
  return (
    <div className="sv-band" data-k={`band:${title}`} data-scroll-mark={title} style={{ "--i": Math.min(rising(i), 12) } as React.CSSProperties}>
      <h3>{title}</h3><small>{n}</small>{note && <p>{note}</p>}
    </div>
  );
}

// A score: the number, large and thin, and whose it is under it (the AI's, the automatic one, or a guess from the
// title), amber for a fair fit and grey below that or once ruled out; one just come in pops up.
export function Score({ job, fresh }: { job: Found; fresh: boolean }) {
  const { t } = useApp();
  const score = shownScore(job)!;
  const kind = scoreKind(job);
  const out = Boolean(job.veto);
  return (
    <span className={`sv-score ${kind} ${out ? "out" : bandOf(score)} ${fresh ? "fresh" : ""}`} role="img" aria-label={`${t("jobs.score", { n: score })}, ${t(`jobs.scoreKind.${kind}`)}`}>
      <b>{score}</b><i>{t(`serious.saved.kind.${kind}`)}</i>
    </span>
  );
}

// The company's name, or one plain word where the posting doesn't name it (unnamed), what was written there kept for
// the pointer's tooltip.
function CoName({ name }: { name: string }) {
  const { t } = useApp();
  if (unnamed(name)) return <span className="sv-co-name unnamed" title={name?.trim() || undefined}>{t("serious.saved.unnamed")}</span>;
  return <bdi className="sv-co-name">{name}</bdi>;
}

// With no score, the company's initial in a thin ring (the title's where the company isn't named).
function Initial({ name }: { name: string }) {
  const initial = [...name.trim()].find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? "?";
  return <span className="sv-init" aria-hidden="true">{initial}</span>;
}

// A job as a row: what leads it, the title with its marks under it, the company, the place, when it was posted, the
// last column (where it was found, or when it was saved), and its round buttons. It turns to ink under the pointer, as
// the home page's rows do. The title opens the job's own page, and so does a click anywhere on the row but its buttons.
function Row({ k, job, index, lead, flags, co, place, when, last, rank, off = false }: {
  k: string; job: Pick<Job, "url" | "title" | "company" | "location" | "date">; index: number; lead: React.ReactNode; flags: React.ReactNode[];
  co: React.ReactNode; place: React.ReactNode; when: string; last: React.ReactNode; rank?: { busy: boolean; onRank: () => void }; off?: boolean;
}) {
  const id = jobId(job.url);
  const basics = { url: job.url, title: job.title, company: job.company, location: job.location, date: job.date };
  const open = (e: React.MouseEvent) => {
    if (!id || (e.target as HTMLElement).closest("button, a")) return;
    openJob(basics);
  };
  const title = <bdi>{shortTitle(job.title, job)}</bdi>;
  return (
    <article className={`sv-tr ${id ? "opens" : ""} ${off ? "off" : ""}`} data-k={k} style={{ "--i": Math.min(index, 12) } as React.CSSProperties} onClick={open}>
      {lead}
      <div className="sv-name">
        {id ? (
          <a className="sv-job" href={`/job/${id}`}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { sendOpen(basics); return; }
              e.preventDefault();
              openJob(basics);
            }}
            onAuxClick={() => sendOpen(basics)}>{title}</a>
        ) : <span className="sv-job">{title}</span>}
        {flags.length > 0 && <div className="sv-sub">{flags}</div>}
      </div>
      <div className="sv-co">{co}</div>
      <div className="sv-place">{place}</div>
      <div className="sv-when">{when}</div>
      <div className="sv-src">{last}</div>
      <JobActions job={job} rank={rank} />
    </article>
  );
}

// A found job's row: its score (or the company's initial), its marks (a top pick, a hidden find, a page that wouldn't
// open, why the ranking left it out, closing within the week), whether its company is high-tech or known, its area's
// rating under its place, where it was found, and, until the AI has scored it, a button to rank it now.
export function FoundRow({ job, index, fresh = false, rankOne, marks }: { job: Found; index: number; fresh?: boolean; rankOne: ReturnType<typeof useRankOne>; marks?: Loot[] }) {
  const { t, s, lang } = useApp();
  const score = shownScore(job);
  const days = daysTo(job.deadline);
  const showTier = Boolean(job.tier) && !(job.tier === "unknown" && !s.settings.areas?.length);
  const flags: React.ReactNode[] = [];
  if (marks?.includes("gold")) flags.push(<span key="gold" className="sv-flag pick">{t("serious.saved.flags.gold")}</span>);
  if (marks?.includes("gems")) flags.push(<span key="gems" className="sv-flag gem">{t("serious.saved.flags.gems")}</span>);
  if (job.status === "unreachable") flags.push(<span key="reach" className="sv-flag warn">{t("jobs.flags.unreachable")}</span>);
  if (job.veto && (job.gate === "location" || job.gate === "language" || job.gate === "senior")) flags.push(<span key="gate" className="sv-flag bad">{t(`jobs.flags.${job.gate}`)}</span>);
  if (job.veto && job.gate === "years") flags.push(<span key="gate" className="sv-flag bad">{typeof job.years === "number" ? t("jobs.flags.years", { n: job.years }) : t("jobs.flags.yearsSome")}</span>);
  if (days !== null && days >= 0 && days <= 7) {
    flags.push(<span key="closes" className="sv-flag warn">{days === 0 ? t("jobs.flags.closesToday") : days === 1 ? t("jobs.flags.closesTomorrow") : t("jobs.flags.closesIn", { n: days })}</span>);
  }
  return (
    <Row k={job.key} job={job} index={index} flags={flags}
      lead={score !== null ? <Score job={job} fresh={fresh} /> : <Initial name={(!unnamed(job.company) && job.company) || job.title || "?"} />}
      co={<><CoName name={job.company} />{job.group === "known" && <small>{t("jobs.knownChip")}</small>}</>}
      place={<><bdi>{job.location ? placeShown(job.location, lang) : ""}</bdi>{showTier && <small className={TIER_TONE[job.tier] ?? ""}>{t(`tiers.${job.tier}`)}</small>}</>}
      when={job.date ? postedAgo(job.date, t) : ""}
      last={<bdi>{sourceName(sourceOf(job), t)}</bdi>}
      rank={typeof job.score === "number" ? undefined : { busy: rankOne.busy(job.key), onRank: () => rankOne.rank(job.key) }} />
  );
}

// How many more rows come as the table is scrolled down.
function More({ n }: { n: number }) {
  const { t } = useApp();
  if (n <= 0) return null;
  return <p className="sv-end">{n === 1 ? t("serious.saved.moreOne") : t("serious.saved.more", { n })}</p>;
}

// The found list: by score, in groups by how well each fits, best first (or the other way round), each under its name
// and count; a collection picked, one group under its name and what it holds; by another column, one list. The rows
// of a new order or filter rise in afresh.
function FoundTable({ f, onClear, found, loot, sort }: { f: Filters; onClear: () => void; found: Found[]; loot: Treasure<Found>; sort: Sort }) {
  const { t, lang } = useApp();
  const fresh = useFreshScores(found);
  const rankOne = useRankOne();
  const kept = colKept.found;
  const list = foundShown(found, loot, f);
  const pile = f.loot !== "all" && (LOOT as readonly string[]).includes(f.loot) ? (f.loot as Loot) : null;
  const grouped = sort.col === "score" && !kept.by && !pile;
  let groups: [string, Found[]][] = grouped
    ? GROUPS.map((g): [string, Found[]] => [g, list.filter((j) => groupOf(j) === g)]).filter(([, l]) => l.length > 0)
    : [[pile ?? "all", arrange(list, kept.by, false, lang, t)]];
  if (sort.up) groups = [...groups].reverse().map(([g, l]): [string, Found[]] => [g, [...l].reverse()]);
  const ordered = groups.flatMap(([g, l]) => l.map((job) => [g, job] as const));
  const sig = `${JSON.stringify({ ...f, q: "" })}|${sort.col}|${sort.up}`;
  const at = useMore(ordered.length, JOBS_STEP, `${f.q}|${sig}`);
  const rows = ordered.slice(0, at.shown);
  const body = useGlide(rows.map(([g, j]) => `${g}:${j.key}`).join("|"), sig);
  if (!found.length) return <FoundNone />;
  if (!list.length) return <NoneLeft onClear={onClear} />;
  let index = 0;
  return (
    <div className="sv-table">
      <Head tab="found" sort={sort} />
      <div key={sig} className="sv-body" ref={body}>
        {groups.map(([g, l]) => {
          const mine = rows.filter(([gg]) => gg === g);
          if (!mine.length) return null;
          const first = index;
          return (
            <section key={g} aria-label={grouped ? t(`jobs.groups.${g}`) : undefined}>
              {grouped && <Band i={first} title={t(`jobs.groups.${g}`)} n={l.length} />}
              {pile && <Band i={first} title={t(`serious.saved.piles.${pile}.name`)} n={l.length} note={t(`serious.saved.piles.${pile}.note`)} />}
              {mine.map(([, job]) => <FoundRow key={job.key} job={job} index={rising(index++)} fresh={fresh.has(job.key)} rankOne={rankOne} marks={loot.marks.get(job.key)} />)}
            </section>
          );
        })}
      </div>
      <More n={ordered.length - rows.length} />
      <div ref={at.end} className="more-end" aria-hidden="true" />
    </div>
  );
}

// The saved list: newest saved first unless another column is asked for, each led by its company's initial, and
// when it was saved in the last column. One taken off stays, faded, until the page is left, so the same button saves
// it again.
function MineTable({ f, onClear, sort }: { f: Filters; onClear: () => void; sort: Sort }) {
  const { s, t, lang } = useApp();
  const { isSaved } = useSave();
  const all = useKeptList(s.saved ?? []);
  const kept = colKept.mine;
  const rows = arrange(filterMine(all, f), kept.by, sort.up, lang, t);
  const sig = `${JSON.stringify({ ...f, q: "" })}|${sort.col}|${sort.up}`;
  const at = useMore(rows.length, JOBS_STEP, `${f.q}|${sig}`);
  const body = useGlide(rows.slice(0, at.shown).map((j) => j.url).join("|"), sig);
  if (!all.length) return <MineNone />;
  if (!rows.length) return <NoneLeft onClear={onClear} />;
  return (
    <div className="sv-table">
      <Head tab="mine" sort={sort} />
      <div key={sig} className="sv-body" ref={body}>
        {rows.slice(0, at.shown).map((job, i) => {
          const off = !isSaved(job.url);
          return (
            <Row key={job.url} k={job.url} job={job} index={rising(i)} off={off}
              lead={<Initial name={(!unnamed(job.company) && job.company) || job.title || "?"} />}
              flags={off ? [<span key="off" className="sv-flag plain">{t("jobs.flags.removed")}</span>] : []}
              co={<CoName name={job.company} />}
              place={<bdi>{job.location ? placeShown(job.location, lang) : ""}</bdi>}
              when={job.date ? postedAgo(job.date, t) : ""}
              last={<span className="sv-date">{job.saved ? postedAgo(localDay(job.saved), t) : ""}</span>} />
          );
        })}
      </div>
      <More n={rows.length - Math.min(rows.length, at.shown)} />
      <div ref={at.end} className="more-end" aria-hidden="true" />
    </div>
  );
}

// The collected jobs, the third list: its three rooms as words over the table (the top picks, high-tech and beyond
// it), each with its colour square and count, the arrow keys going from one to the next; the room's jobs in its own
// order, best first with a company's next ones further down, until a column is clicked.
function LootTable({ loot, room, onRoom, sort }: { loot: Treasure<Found>; room: Room; onRoom: (r: Room) => void; sort: Sort }) {
  const { t, lang } = useApp();
  const rankOne = useRankOne();
  const kept = colKept.loot;
  const jobs = arrange(loot.rooms[room], kept.by, kept.up, lang, t);
  const sig = `${room}|${kept.by}|${kept.up}`;
  const at = useMore(jobs.length, JOBS_STEP, sig);
  const body = useGlide(jobs.slice(0, at.shown).map((j) => j.key).join("|"), sig);
  const pile = ROOM_PILE[room];
  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.key === "ArrowLeft") === (getComputedStyle(e.currentTarget).direction === "rtl") ? 1 : -1;
    const next = ROOMS[(ROOMS.indexOf(room) + step + ROOMS.length) % ROOMS.length];
    onRoom(next);
    requestAnimationFrame(() => document.getElementById(`sv-room-${next}`)?.focus());
  };
  return (
    <>
      <div className="sv-tools sv-rooms" role="tablist" aria-label={t("serious.saved.rooms")} onKeyDown={keys}>
        {ROOMS.map((r) => (
          <button key={r} type="button" role="tab" id={`sv-room-${r}`} aria-controls="sv-room" aria-selected={room === r} tabIndex={room === r ? 0 : -1}
            className={`sv-w sv-room ${room === r ? "on" : ""}`} onClick={() => onRoom(r)}>
            <span className={`sv-sq ${PILE_TONE[ROOM_PILE[r]]}`} />{t(`serious.saved.piles.${ROOM_PILE[r]}.name`)}<span className="sv-n">{loot.rooms[r].length}</span>
          </button>
        ))}
      </div>
      <div className="sv-status">
        <div className="sv-status-l">
          <span key={jobs.length} className="sv-count">{jobs.length === 1 ? t("serious.saved.countOne") : t("serious.saved.count", { n: jobs.length })}</span>
        </div>
        {jobs.length > 0 && <Legend />}
      </div>
      <section id="sv-room" key={room} role="tabpanel" aria-labelledby={`sv-room-${room}`} className="sv-table">
        {jobs.length > 0 ? <>
          <Head tab="loot" sort={sort} />
          <div key={sig} className="sv-body" ref={body}>
            <Band i={0} title={t(`serious.saved.piles.${pile}.name`)} n={jobs.length} note={t(`serious.saved.piles.${pile}.note`)} />
            {jobs.slice(0, at.shown).map((job, i) => (
              <FoundRow key={job.key} job={job} index={rising(i)} rankOne={rankOne} marks={room === "gold" ? undefined : loot.marks.get(job.key)} />
            ))}
          </div>
          <More n={jobs.length - Math.min(jobs.length, at.shown)} />
        </> : <p className="sv-none">{t("serious.saved.roomEmpty")}</p>}
        <div ref={at.end} className="more-end" aria-hidden="true" />
      </section>
    </>
  );
}

// ---------- empty lists ----------

// Nothing found yet: the smart search as a green link with an arrow, what it takes under it; while it runs (in the
// background, run in app.tsx), the AI's colours running along a thin band. Why it couldn't start shows under it.
function FoundNone() {
  const { s, t, run, err } = useApp();
  const ai = MAKERS[useFirstAi()].name;
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const busy = s.sessions.some((x) => x.title === SMART && x.status === "running") || starting;
  const go = () => {
    setStarting(true);
    setError("");
    run(SMART).catch((e) => setError(err(e))).finally(() => setStarting(false));
  };
  return (
    <div className="sv-empty" aria-live="polite">
      <h2 key={busy ? "busy" : "idle"}>{t(busy ? "jobs.smartRunningTitle" : "jobs.foundEmptyTitle")}</h2>
      <p>{busy ? t("serious.saved.emptyRunning") : t("jobs.foundEmpty")}</p>
      {busy ? <FlowerLoader size={46} /> : <button type="button" className="s-next" onClick={go}>{t("jobs.runSmart")}{ARROW}</button>}
      {!busy && <small>{t("jobs.aiQuota", { ai })}</small>}
      {error && <small className="error-line" role="alert" data-kind={t("serious.parts.kind.search")}>{error}</small>}
    </div>
  );
}

// Nothing saved yet: the way to the search, where every job has a save button.
function MineNone() {
  const { t } = useApp();
  return (
    <div className="sv-empty">
      <h2>{t("jobs.mineEmptyTitle")}</h2>
      <p>{t("serious.saved.mineEmpty")}</p>
      <a className="s-next" href="/jobs">{t("serious.saved.toJobs")}{ARROW}</a>
    </div>
  );
}

// Nothing left once filtered: what to do about it.
function NoneLeft({ onClear }: { onClear: () => void }) {
  const { t } = useApp();
  return (
    <div className="sv-empty sv-empty-small">
      <h2>{t("jobs.filters.noneTitle")}</h2>
      <p>{t("serious.saved.noneText")}</p>
      <button type="button" className="s-next" onClick={onClear}>{t("jobs.filters.clear")}{ARROW}</button>
    </div>
  );
}
