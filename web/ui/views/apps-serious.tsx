// The applications page in the serious design (Sean 2026-11-27, option o3 of the boards in
// user/mockups/navira-redesign, "ציר זמן"). The applications by month, on one line through each one's day: the day's
// number and its weekday at the side, a dot on the line in its status's colour, the company small and the role large
// beside it, its documents as green links and what to do next as green words with an arrow; at the row's other end
// its status as a pill that opens the list of statuses, and its two scores, which open the scores in full under it.
// One sent two weeks ago or more and still unanswered has a dashed yellow line under its dot and its days counted. A
// month where every application has closed folds to one line, opened by its pill. At the page's side: the yellow cell
// of who hasn't replied (its reminders), the filter by status, and the recent documents. Everything it does is the
// cute page's (views/apps.tsx): the same tracker, the same status change, the same conversations started.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { shortTitle } from "../job-title";
import { api } from "../kit";
import { useMore } from "../more";
import { APPS_STEP, DocLink, HINTED, inUserFolder, normal, statusLine, STATUSES, TranscriptLinks, type Lens } from "./apps";

type App = Record<string, any>;
type T = ReturnType<typeof useApp>["t"];
type Ats = { score: number | null; missing: string[]; problems: string[] } | null;
type Card = { overall: number | null; lenses: Lens[] } | null;

// The statuses still open, and the ends of the way, as the list of statuses splits them.
const OPEN = ["drafted", "applied", "interview", "offer"];
const ENDED = ["hired", "rejected", "no_response", "offer_declined", "withdrawn"];
// The dot's colour: the home page's for the stages still open, green for an offer and the job, orange for a
// rejection, grey for the other ends; a draft is a ring.
const TONE: Record<string, string> = { drafted: "draft", applied: "sent", interview: "int", offer: "offer", hired: "offer", rejected: "rej" };
type Group = "all" | "drafted" | "applied" | "interview" | "offer" | "closed";
const GROUPS: Group[] = ["all", "drafted", "applied", "interview", "offer", "closed"];
const groupOf = (status: string): Group | "" => (OPEN.includes(status) ? (status as Group) : ENDED.includes(status) ? "closed" : "");
// Sent this many days ago or more and still only sent: nobody has answered (as the home page's yellow cell counts).
const QUIET_DAYS = 14;
// How many of them the yellow cell names.
const QUIET_SHOWN = 4;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
// How long the list of statuses takes to go, the applications to fade before another filter's come, a row to fold
// away when a status takes it out of the filter, and the wait mark to go; they match serious-apps.css.
const MENU_OUT_MS = 180;
const FILTER_OUT_MS = 180;
const ROW_OUT_MS = 300;
const CHIP_OUT_MS = 240;

const ARROW = <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;
const CHEVRON = <svg className="sap-chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 L8 10 L11.5 6.5" /></svg>;
const CHECK = <svg className="sap-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5 L8.5 14.5 L15.5 6" /></svg>;

// A tracker date (2026-11-24) as that day at midnight where the user is; null for one that isn't a date.
function dayOf(date: unknown): Date | null {
  const m = String(date ?? "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000);

type Row = { a: App; key: string; current: string; day: Date | null; quiet: number | null };
function rowOf(a: App, today: Date): Row {
  const current = normal(a.status);
  const day = dayOf(a.date);
  const waited = day ? daysBetween(day, today) : null;
  return { a, key: `${a.date}|${a.company}|${a.role}`, current, day, quiet: current === "applied" && waited !== null && waited >= QUIET_DAYS ? waited : null };
}

// The rows by month, newest first as they come, each with its place in the whole list (for the part shown so far).
type Month = { key: string; label: string; rows: { row: Row; at: number }[] };
function byMonth(rows: Row[], locale: string, t: T): Month[] {
  const out: Month[] = [];
  const year = new Date().getFullYear();
  rows.forEach((row, at) => {
    const key = row.day ? `${row.day.getFullYear()}-${row.day.getMonth()}` : "none";
    let month = out.find((m) => m.key === key);
    if (!month) {
      const label = row.day ? row.day.toLocaleDateString(locale, row.day.getFullYear() === year ? { month: "long" } : { month: "long", year: "numeric" }) : t("serious.apps.undated");
      month = { key, label, rows: [] };
      out.push(month);
    }
    month.rows.push({ row, at });
  });
  return out;
}

// What a recent document is, in words: a CV or a letter by the application it was made for, an interview plan by
// its company, the applications report; else its file's name.
function docOf(path: string, rows: Row[], t: T): React.ReactNode {
  const file = path.split("/").pop() ?? path;
  const pdf = (rel: unknown) => inUserFolder(rel).replace(/\.tex$/i, ".pdf");
  const cv = rows.find((r) => r.a.cv_file && pdf(r.a.cv_file) === path);
  if (cv) return <>{t("serious.apps.docCv")}, <bdi>{String(cv.a.company ?? "")}</bdi></>;
  const letter = rows.find((r) => r.a.cover_letter_file && pdf(r.a.cover_letter_file) === path);
  if (letter) return <>{t("serious.apps.docLetter")}, <bdi>{String(letter.a.company ?? "")}</bdi></>;
  if (path.startsWith("user/reports/")) {
    const base = file.replace(/\.\w+$/, "").toLowerCase();
    if (base.includes("interview")) {
      const firm = rows.find((r) => {
        const word = String(r.a.company ?? "").toLowerCase().match(/[a-z0-9]{3,}/)?.[0];
        return !!word && base.includes(word);
      });
      return <>{t("serious.apps.docPlan")}{firm && <>, <bdi>{String(firm.a.company ?? "")}</bdi></>}</>;
    }
    if (base.includes("tracker")) return t("serious.apps.docTracker");
  }
  return <bdi dir="ltr">{file}</bdi>;
}

// A block that opens to its height as it comes (appear), and folds back to nothing when shut, then says so (onShut);
// opened again while it folds, it turns round from where it is rather than jumping.
function Fold({ shut = false, appear = true, onShut, className, style, children }: { shut?: boolean; appear?: boolean; onShut?: () => void; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const run = useRef<Animation | null>(null);
  const first = useRef(true);
  const done = useRef(onShut);
  done.current = onShut;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const isFirst = first.current;
    first.current = false;
    if (isFirst && (!appear || shut)) return;
    if (still()) {
      if (shut) done.current?.();
      return;
    }
    const from = isFirst ? 0 : el.getBoundingClientRect().height;
    const fromOpacity = isFirst ? 0 : Number(getComputedStyle(el).opacity);
    run.current?.cancel();
    el.style.overflow = "hidden";
    const to = shut ? 0 : el.scrollHeight;
    const a = el.animate([{ height: `${from}px`, opacity: fromOpacity }, { height: `${to}px`, opacity: shut ? 0 : 1 }], {
      duration: shut ? 260 : 420,
      easing: shut ? "cubic-bezier(0.4, 0, 0.7, 0.2)" : "cubic-bezier(0.2, 0.8, 0.3, 1)",
      fill: shut ? "forwards" : "none",
    });
    run.current = a;
    a.onfinish = () => {
      if (shut) done.current?.();
      else el.style.overflow = "";
    };
  }, [shut]);
  useEffect(() => () => run.current?.cancel(), []);
  return <div ref={ref} className={className} style={style}>{children}</div>;
}

// Something that goes with an animation: "in" while on, "out" for a moment after, then nothing.
function useLeaving(on: boolean, ms: number): "" | "in" | "out" {
  const [state, setState] = useState<"" | "in" | "out">(on ? "in" : "");
  useEffect(() => {
    if (on) { setState("in"); return; }
    if (still()) { setState(""); return; }
    setState((now) => (now ? "out" : ""));
    const timer = setTimeout(() => setState(""), ms);
    return () => clearTimeout(timer);
  }, [on]);
  return state;
}

export function AppsSerious() {
  const { s, t, lang, start, refresh, say, err } = useApp();
  const locale = lang === "he" ? "he-IL" : "en-GB";
  const [error, setError] = useState("");
  // The filter chosen, marked at once, and the one the list shows, once the list before it has faded.
  const [chosen, setChosen] = useState<Group>("all");
  const [filter, setFilter] = useState<Group>("all");
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState("");
  // The folded months opened (or folding back).
  const [unfolded, setUnfolded] = useState<Record<string, "open" | "closing">>({});
  // The months shown open in this visit, which a status changed in them never folds away under the pointer.
  const wasOpen = useRef(new Set<string>());
  const filterTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(filterTimer.current), []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const rows = [...s.applications].sort((a, b) => String(b.date).localeCompare(String(a.date))).map((a) => rowOf(a, today));
  const shown = filter === "all" ? rows : rows.filter((r) => groupOf(r.current) === filter);
  const at = useMore(shown.length, APPS_STEP, filter);
  const months = byMonth(shown, locale, t);
  const quiet = rows.filter((r) => r.quiet !== null).sort((x, y) => y.quiet! - x.quiet!);
  const counts = Object.fromEntries(GROUPS.map((g) => [g, g === "all" ? rows.length : rows.filter((r) => groupOf(r.current) === g).length])) as Record<Group, number>;

  // The same change as the cute page's, and the same line said; under a filter it no longer fits, the row folds away
  // first, before the list is taken again.
  const change = async (row: Row, status: string) => {
    setError("");
    try {
      await api("applications/status", { date: row.a.date, company: row.a.company, role: row.a.role, status });
      if (filter !== "all" && groupOf(status) !== filter && !still()) {
        setGone(row.key);
        await pause(ROW_OUT_MS);
      }
      await refresh();
      const said = statusLine(status, String(row.a.company ?? ""), t);
      if (said) say(said[0], said[1]);
    } catch (e) {
      setError(err(e));
    }
    setGone("");
  };
  // Another filter: the list fades out, and the other one's rows rise in.
  const pick = (g: Group) => {
    if (g === chosen) return;
    setChosen(g);
    clearTimeout(filterTimer.current);
    if (still()) { setFilter(g); return; }
    setLeaving(true);
    filterTimer.current = setTimeout(() => { setFilter(g); setLeaving(false); }, FILTER_OUT_MS);
  };
  const unfold = (key: string) => setUnfolded((u) => ({ ...u, [key]: "open" }));
  const refold = (key: string) => setUnfolded(({ [key]: _, ...rest }) => (still() ? rest : { ...rest, [key]: "closing" }));
  const folded = (key: string) => setUnfolded(({ [key]: _, ...rest }) => rest);

  // Since the first application, and over how many months.
  const days = rows.map((r) => r.day).filter((d): d is Date => !!d);
  const first = days.length ? new Date(Math.min(...days.map((d) => d.getTime()))) : null;
  const last = days.length ? new Date(Math.max(...days.map((d) => d.getTime()))) : null;
  const span = first && last ? (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1 : 0;
  const label = first
    ? t("serious.apps.since", { date: first.toLocaleDateString(locale, first.getFullYear() === today.getFullYear() ? { day: "numeric", month: "long" } : { day: "numeric", month: "long", year: "numeric" }) })
    : today.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const told = rows.length === 1 ? t("serious.apps.textOne") : span <= 1 ? t("serious.apps.textMonth", { n: rows.length }) : t("serious.apps.textMany", { n: rows.length, m: span });
  const quietWords = quiet.length ? t(quiet.length === 1 ? "serious.apps.quietOne" : "serious.apps.quietMany", { n: quiet.length }) : t("serious.apps.quietNone");

  return (
    <div className="sap">
      <section className="sap-hero">
        <p className="s-label">{label}</p>
        <h1>{t("apps.title")}</h1>
        <div className="sap-hero-row">
          <p className="s-hero-text">
            {rows.length > 0 && <span>{told}</span>}
            <span>{t("serious.apps.quota")}</span>
          </p>
          <div className="sap-nextw">
            <p className="s-next-label">{quietWords}</p>
            <button type="button" className="s-next" onClick={() => start("/outcome followup")}>{t("apps.noReply")}{ARROW}</button>
          </div>
        </div>
      </section>

      {error && <p className="error-line sap-error" role="alert" dir="auto" data-kind={t("serious.parts.kind.status")}>{error}</p>}

      <div className="sap-cols">
        <div key={filter} className={`sap-tl ${leaving ? "leaving" : ""}`}>
          {!rows.length ? (
            <div className="sap-empty">
              <p>{t("serious.apps.empty")}</p>
              <a className="s-next" href="/jobs">{t("apps.find")}{ARROW}</a>
            </div>
          ) : !shown.length ? (
            <p className="s-empty sap-none">{t("serious.apps.noneHere")}</p>
          ) : months.map((m, mi) => {
            if (m.rows[0].at >= at.shown) return null;
            const foldable = filter === "all" && mi > 0 && !wasOpen.current.has(m.key) && m.rows.every(({ row }) => groupOf(row.current) === "closed");
            if (filter === "all" && !foldable) wasOpen.current.add(m.key);
            const state = unfolded[m.key];
            const n = m.rows.length;
            if (foldable && !state) return (
              <div key={m.key} className="sap-sep">
                <h2>{m.label}</h2>
                <span className="sap-sep-text">{n === 1 ? t("serious.apps.foldOne") : n === 2 ? t("serious.apps.foldTwo") : t("serious.apps.foldMany", { n })}</span>
                <button type="button" className="s-pill" aria-expanded={false} onClick={() => unfold(m.key)}>{t("serious.apps.show")}</button>
              </div>
            );
            return (
              <section key={m.key} className="sap-month">
                <div className="sap-month-head">
                  <h2>{m.label}</h2>
                  <span className="sap-month-end">
                    <span className="s-next-label">{n === 1 ? t("serious.apps.countOne") : t("serious.apps.count", { n })}</span>
                    {foldable && <button type="button" className="s-pill sap-fold" aria-expanded={state === "open"} onClick={() => refold(m.key)}>{t("serious.apps.hide")}</button>}
                  </span>
                </div>
                <Fold className="sap-month-body" appear={foldable} shut={state === "closing"} onShut={() => folded(m.key)}>
                  {m.rows.filter(({ at: i }) => i < at.shown).map(({ row }, i) => (
                    <Event key={row.key} row={row} index={i} gone={gone === row.key} locale={locale} onChange={(status) => change(row, status)} />
                  ))}
                </Fold>
              </section>
            );
          })}
          <div ref={at.end} className="more-end" aria-hidden="true" />
        </div>

        <aside className="sap-aside">
          {rows.length > 0 && <QuietCell quiet={quiet} onGo={() => start("/outcome followup")} />}
          {rows.length > 0 && (
            <div className="sap-box">
              <div className="sap-ah"><h3>{t("serious.apps.byStatus")}</h3><span className="s-next-label">{t("serious.apps.filter")}</span></div>
              <div className="sap-filt" role="radiogroup" aria-label={t("serious.apps.byStatus")}>
                {GROUPS.map((g) => (
                  <button key={g} type="button" role="radio" aria-checked={chosen === g} className={chosen === g ? "on" : ""} disabled={!counts[g] && chosen !== g} onClick={() => pick(g)}>
                    {g !== "all" && <i className={`sap-d ${g === "closed" ? "" : TONE[g]}`} />}
                    <span>{g === "all" ? t("serious.apps.all") : g === "closed" ? t("serious.apps.closed") : t(`status.${g}`)}</span>
                    <b>{counts[g]}</b>
                  </button>
                ))}
              </div>
            </div>
          )}
          {s.files.length > 0 && (
            <div className="sap-box sap-files-box">
              <div className="sap-ah"><h3>{t("apps.recent")}</h3><span className="s-next-label">{Math.min(8, s.files.length)}</span></div>
              <div className="sap-files">
                {s.files.slice(0, 8).map((f) => (
                  <a key={f.path} href={`/file?path=${encodeURIComponent(f.path)}`} target="_blank" rel="noopener">
                    <span className="sap-file-name">{docOf(f.path, rows, t)}</span>
                    <time>{new Date(f.modified).toLocaleDateString(locale, { day: "numeric", month: "numeric" })}</time>
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// The yellow cell: the applications nobody has answered for two weeks, the longest wait first, and the reminders for
// them (the cute page's "who hasn't replied"); with none, the same check all the same.
const CLOCK = ["M100 34 C138 33 166 62 166 100 C167 138 138 166 100 166 C62 167 34 138 34 100 C33 62 62 35 100 34 Z", "M100 64 L100 102 L128 120"];
function QuietCell({ quiet, onGo }: { quiet: Row[]; onGo: () => void }) {
  const { t } = useApp();
  return (
    <div className="s-cell s-yellow light sap-wcell" onClick={onGo}>
      {/* Its hands go round once under the pointer. */}
      <svg className="s-draw sap-clock" viewBox="0 0 200 200" aria-hidden="true"><path d={CLOCK[0]} /><path className="sap-hands" d={CLOCK[1]} /></svg>
      <div className="s-cell-top">
        <span className="s-label s-tag" style={{ color: "inherit" }}><span className="s-tag-mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 12 L12 4 M5.5 4 H12 V10.5" /></svg></span>{t("serious.apps.cellLabel")}</span>
      </div>
      <h3>{quiet.length ? t(quiet.length === 1 ? "serious.apps.cellOne" : "serious.apps.cellMany", { n: quiet.length }) : t("serious.apps.cellNone")}</h3>
      {quiet.length > 0 ? (
        <ul>
          {quiet.slice(0, QUIET_SHOWN).map((r) => <li key={r.key}><bdi>{String(r.a.company ?? "")}</bdi><span>{t("serious.apps.days", { n: r.quiet! })}</span></li>)}
          {quiet.length > QUIET_SHOWN && <li className="sap-wmore">{t("serious.apps.cellMore", { n: quiet.length - QUIET_SHOWN })}</li>}
        </ul>
      ) : <p className="s-cell-meta">{t("serious.apps.cellNoneMeta")}</p>}
      <button type="button" className="s-next" onClick={(e) => { e.stopPropagation(); onGo(); }}>{quiet.length ? t("serious.apps.cellGo") : t("apps.noReply")}{ARROW}</button>
    </div>
  );
}

// One application on the line.
function Event({ row, index, gone, locale, onChange }: { row: Row; index: number; gone: boolean; locale: string; onChange: (status: string) => void }) {
  const { t, start } = useApp();
  const { a, current, day, quiet } = row;
  const [menu, setMenu] = useState<"" | "open" | "closing">("");
  const [xp, setXp] = useState<"" | "open" | "closing">("");
  const side = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const node = useRef<HTMLElement>(null);
  // Its status changed here: the dot on the line swells once as it takes the new colour.
  const was = useRef(current);
  useEffect(() => {
    if (was.current === current) return;
    was.current = current;
    if (!still()) node.current?.animate([{ scale: "1" }, { scale: "1.9" }, { scale: "1" }], { duration: 560, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
  }, [current]);
  // The days nobody has answered, kept while their mark goes.
  const waited = useRef(quiet);
  if (quiet !== null) waited.current = quiet;
  const chip = useLeaving(quiet !== null, CHIP_OUT_MS);

  // The list of statuses: it closes on a click outside, on Escape (back to its pill) and on a choice.
  const close = (back = false) => {
    setMenu((m) => (m === "open" ? (still() ? "" : "closing") : m));
    if (back) pill.current?.focus();
  };
  useEffect(() => {
    if (menu === "closing") {
      const timer = setTimeout(() => setMenu(""), MENU_OUT_MS);
      return () => clearTimeout(timer);
    }
    if (menu !== "open") return;
    const away = (e: PointerEvent) => { if (!side.current?.contains(e.target as Node)) close(); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") close(true); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", escape); };
  }, [menu]);
  const choose = (status: string) => {
    close(true);
    if (status !== current) onChange(status);
  };

  const closed = groupOf(current) === "closed";
  const tone = TONE[current] ?? "";
  const named = (status: string) => {
    const word = t(`status.${status}`);
    return word === `status.${status}` ? status : word;
  };
  const name = inUserFolder(a.cv_file).match(/^user\/cv\/main_([a-z0-9_]+)\.\w+$/)?.[1];
  const ats = (a.ats ?? null) as Ats;
  const card = (a.card ?? null) as Card;
  const company = String(a.company ?? "");
  // What to do next, the step its status calls for first: a reminder for one nobody has answered, the preparation for
  // an interview, else the outcome; the others after it in grey, and all in grey once it has closed.
  const outcome = { label: t("apps.outcome"), run: `/outcome ${a.company} ${a.role}` };
  const prep = { label: t("apps.prep"), run: `/interview ${a.company} ${a.role}` };
  const acts = quiet !== null ? [{ label: t("serious.apps.remind"), run: `/outcome followup ${a.company}` }, outcome, prep] : current === "interview" ? [prep, outcome] : [outcome, prep];
  const scored = [ats && `${t("serious.apps.ats")} ${ats.score ?? ""}`, card && `${t("apps.cols.card")} ${card.overall ?? ""}`].filter(Boolean).join(", ");

  return (
    <Fold shut={gone} appear={false} style={{ "--i": Math.min(index, 12) } as React.CSSProperties}
      className={`sap-ev ${quiet !== null ? "wait" : ""} ${closed ? "closed" : ""} ${menu ? "menu-on" : ""} ${xp ? "xp-on" : ""}`}>
      <div className="sap-when">{day && <><b>{day.getDate()}</b><small>{day.toLocaleDateString(locale, { weekday: "long" }).replace(/^יום\s+/, "")}</small></>}</div>
      <div className="sap-rail" aria-hidden="true"><i className="sap-dash" /><i ref={node} className={`sap-node sap-d ${tone}`} /></div>
      <div className="sap-body">
        <span className="sap-co">
          <bdi>{company}</bdi>
          {chip && <span className={`sap-waitc ${chip === "out" ? "out" : ""}`}><i className="sap-d int" />{t("serious.apps.waited", { n: waited.current ?? 0 })}</span>}
        </span>
        <span className="sap-role"><bdi>{shortTitle(a.role, a)}</bdi></span>
        <div className="sap-line">
          <span className="sap-links">
            <DocLink path={a.cv_file} label={t("apps.cv")} />
            {name && <a href={`/cv/${encodeURIComponent(name)}`}>{t("common.edit")}</a>}
            <DocLink path={a.cover_letter_file} label={t("apps.letter")} />
            {a.asksTranscript && <TranscriptLinks cvFile={a.cv_file} />}
          </span>
          <span className="sap-acts">
            {acts.map((act, i) => (
              <button key={act.run} type="button" className={`sap-go ${i || closed ? "mute" : ""}`} onClick={() => start(act.run)}>{act.label}{ARROW}</button>
            ))}
          </span>
        </div>
      </div>
      <div className="sap-side" ref={side}>
        <span className="sap-sel-wrap">
          <button ref={pill} type="button" className={`sap-sel ${menu === "open" ? "open" : ""}`} aria-haspopup="menu" aria-expanded={menu === "open"} aria-label={`${t("apps.cols.status")}: ${company}`}
            onClick={() => (menu === "open" ? close() : setMenu("open"))}>
            <span key={current} className="sap-sel-now"><i className={`sap-d ${tone}`} />{named(current)}</span>{CHEVRON}
          </button>
          {menu && <StatusMenu current={current} closing={menu === "closing"} named={named} choose={choose} />}
        </span>
        {ats || card ? (
          <button type="button" className={`sap-scores ${xp === "open" ? "open" : ""}`} aria-expanded={xp === "open"} aria-label={`${t("serious.apps.scoresOpen")}: ${scored}`}
            onClick={() => setXp(xp === "open" ? "closing" : "open")}>
            {ats && <span>{t("serious.apps.ats")}<b>{ats.score ?? "·"}</b></span>}
            {card && <span>{t("apps.cols.card")}<b>{card.overall ?? "·"}</b></span>}
            {CHEVRON}
          </button>
        ) : <span className="sap-scores none">{t("serious.apps.notChecked")}</span>}
      </div>
      {xp && (
        <Fold className="sap-xp-fold" shut={xp === "closing"} onShut={() => setXp("")}>
          <Scores ats={ats} card={card} />
        </Fold>
      )}
    </Fold>
  );
}

// The list of statuses, open under its pill: the stages still open at one side, the ends at the other, the one it
// has now ticked. One the tracker has that isn't among them is at the top, ticked.
function StatusMenu({ current, closing, named, choose }: { current: string; closing: boolean; named: (status: string) => string; choose: (status: string) => void }) {
  const { t } = useApp();
  const open = STATUSES.includes(current) ? OPEN : [current, ...OPEN];
  const cols: [string, string[]][] = [[t("serious.apps.stillOpen"), open], [t("serious.apps.ended"), ENDED]];
  let k = 0;
  return (
    <div className={`sap-menu ${closing ? "closing" : ""}`} role="menu">
      {cols.map(([head, list]) => (
        <div key={head} className="sap-menu-col" role="group" aria-label={head}>
          <p className="sap-menu-k" aria-hidden="true">{head}</p>
          {list.map((status) => (
            <button key={status} type="button" role="menuitemradio" aria-checked={status === current} autoFocus={status === current} style={{ "--k": k++ } as React.CSSProperties} onClick={() => choose(status)}>
              <i className={`sap-d ${TONE[status] ?? ""}`} />{named(status)}{status === current && CHECK}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

// The scores in full, under the row: the ATS estimate and the scorecard's overall large, what the ATS found missing
// or wrong, what each is; and each employer's lens with its grade, those with something to fix in orange and what
// it is under them.
function Scores({ ats, card }: { ats: Ats; card: Card }) {
  const { t } = useApp();
  const gaps = ats ? (ats.problems.length ? ats.problems : ats.missing) : [];
  const lensName = (l: Lens) => t(`card.lens.${l.id}`);
  const fails = (card?.lenses ?? []).map((l) => ({ l, failed: l.checks.filter((c) => !c.ok) })).filter(({ l, failed }) => failed.length || l.missing.length);
  return (
    <div className="sap-xp">
      <div>
        <div className="sap-big">
          {ats && <div><b>{ats.score ?? "·"}</b><span>{t("serious.apps.ats")}</span></div>}
          {card && <div><b>{card.overall ?? "·"}</b><span>{t("apps.cols.card")}</span></div>}
        </div>
        {gaps.length > 0 && <p className="sap-warn">{ats!.problems.length ? t("apps.problem") : t("apps.missing")}: <bdi>{gaps.join(", ")}</bdi></p>}
        {ats && <p className="sap-note">{t("apps.atsTip")}</p>}
        {card && <p className="sap-note">{t("card.note")}</p>}
      </div>
      {card && (
        <div>
          <ul className="sap-lens">
            {card.lenses.map((l) => (
              <li key={l.id} className={l.checks.some((c) => !c.ok) || l.missing.length ? "bad" : ""}>
                <span className="sap-lens-name"><bdi>{lensName(l)}</bdi>{HINTED.includes(l.id) && <small>{t(`card.hint.${l.id}`)}</small>}</span>
                <b dir="ltr">{l.score === null ? "·" : l.grade ? `${l.grade} (${l.score})` : l.score}</b>
              </li>
            ))}
          </ul>
          {fails.length > 0 && (
            <ul className="sap-fails">
              {fails.map(({ l, failed }) => (
                <li key={l.id}>
                  <b><bdi>{lensName(l)}</bdi></b> · {[...failed.map((c) => t(`card.check.${c.id}`, { value: c.value ?? "" })), ...(l.missing.length ? [`${t("apps.missing")}: ${l.missing.join(", ")}`] : [])].join(", ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
