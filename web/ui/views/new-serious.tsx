// The page of new jobs at /new (Sean 2026-11-29, option ב of the board user/mockups/navira-redesign/pages/
// notif-page.html, "שורות כמו בטבלה"): every job the live alerts told in the last thirty days, what Telegram and the
// email get, reached from the bell in the header (ui/notices.tsx). Its head says when the alerts last checked; the
// filters by the job's group, with how many each has, how many aren't opened yet and the way to mark them all read;
// then a heading per day (today, yesterday, earlier) over thin rules, each job one row like the site's tables: its
// time (green, with a green square, until it is opened), the title and the company with the first things its posting
// asks under them, the place, the group and "פתיחה" and "שמירה". Under the pointer a row turns to ink. A filter folds
// away what it leaves out, a day with nothing left folding too; a job told while the page is open comes in at the top
// of today. Opening the page marks nothing read; opening a job, or marking them all, does. Its look is in
// public/serious-notif.css.
import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../app";
import { goTo } from "../kit";
import { jobId } from "../jobid";
import { FlowerLoader } from "../flower-loader";
import { CHECK, isNew, openTold, placeOf, shownJobs, tellOpened, titleOf, useEnter, useSweep, useTold, type SiteGroup, type ToldJob } from "../notices";
import { useSave } from "./jobs";

type T = (key: string, params?: Record<string, string | number>) => any;
type Filter = "all" | SiteGroup;
const FILTERS: Filter[] = ["all", "hitech", "known", "other"];
type DayKey = "today" | "yesterday" | "earlier";
const DAYS: DayKey[] = ["today", "yesterday", "earlier"];

const startOfDay = (at: number) => { const d = new Date(at); d.setHours(0, 0, 0, 0); return d.getTime(); };
function dayOf(at: number, now: number): DayKey {
  const today = startOfDay(now);
  if (at >= today) return "today";
  return at >= today - 86_400_000 ? "yesterday" : "earlier";
}
const locale = (lang: string) => (lang === "he" ? "he-IL" : "en-GB");
const clock = (at: number, lang: string) => new Date(at).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit", hour12: false });
// A row's time: the hour today and yesterday; before then its weekday too within the week, and else its date.
function timeOf(at: number, day: DayKey, lang: string, t: T, now: number) {
  if (day !== "earlier") return clock(at, lang);
  if (startOfDay(now) - startOfDay(at) < 7 * 86_400_000) return `${(t("serious.notif.weekdays") as string[])[new Date(at).getDay()]} ${clock(at, lang)}`;
  return `${new Date(at).toLocaleDateString(locale(lang), { day: "2-digit", month: "2-digit" })} ${clock(at, lang)}`;
}
// A day's date beside its name: the day itself, or for the earlier ones the days they run between.
function dateOf(jobs: ToldJob[], day: DayKey, lang: string, t: T, now: number) {
  const full = (at: number) => new Date(at).toLocaleDateString(locale(lang), { weekday: "long", day: "numeric", month: "long" });
  if (day === "today") return full(now);
  if (day === "yesterday") return full(startOfDay(now) - 43_200_000);
  if (!jobs.length) return "";
  const newest = jobs[0].toldAt, oldest = jobs[jobs.length - 1].toldAt;
  if (startOfDay(newest) === startOfDay(oldest)) return full(newest);
  const short = (at: number) => new Date(at).toLocaleDateString(locale(lang), { day: "numeric", month: "long" });
  return t("serious.notif.range", { from: short(oldest), to: short(newest) });
}
const dayCount = (n: number, t: T) => (n === 0 ? t("serious.notif.dayNone") : n === 1 ? t("serious.notif.dayOne") : t("serious.notif.dayMany", { n }));

// When the alerts last checked, and how often they do, or that they are off.
function checkedLine(alerts: { enabled: boolean; every: number; checkedAt: string } | null, t: T, lang: string, now: number) {
  if (!alerts) return "";
  if (!alerts.enabled) return t("serious.notif.off");
  const at = Date.parse(alerts.checkedAt);
  const every = alerts.every;
  if (!at) return t("serious.notif.checkedSoon");
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return t("serious.notif.checkedNow", { every });
  if (min < 2) return t("serious.notif.checkedMinute", { every });
  if (min < 60) return t("serious.notif.checkedMinutes", { n: min, every });
  return t("serious.notif.checkedAt", { time: clock(at, lang), every });
}

export function NewJobs() {
  const { t, lang } = useApp();
  const st = useTold();
  const [filter, setFilter] = useState<Filter>("all");
  const [sweep, readAll] = useSweep();
  const { isSaved, toggle } = useSave();
  // The clock the times and the days are read by, kept fresh while the page is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer); }, []);
  // A row that comes after the page first drew is new, and comes in.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { if (st.loaded) setDrawn(true); }, [st.loaded]);

  const jobs = shownJobs(st);
  const byDay = useMemo(() => {
    const out: Record<DayKey, ToldJob[]> = { today: [], yesterday: [], earlier: [] };
    for (const j of jobs) out[dayOf(j.toldAt, now)].push(j);
    return out;
  }, [jobs, now]);

  if (!st.loaded) {
    return <div className="snp-wait" role="status" aria-label={t("serious.notif.loading")}><FlowerLoader size={46} /></div>;
  }

  const counts: Record<Filter, number> = { all: jobs.length, hitech: 0, known: 0, other: 0 };
  for (const j of jobs) counts[j.group]++;
  const fits = (j: ToldJob) => filter === "all" || j.group === filter;
  const unread = jobs.filter((j) => isNew(j, st.told)).length;
  const alerts = st.told.alerts;
  const off = Boolean(alerts && !alerts.enabled);
  const checked = checkedLine(alerts, t, lang, now);
  // The rows' places down the page, for the marks going one after another as all are marked read.
  let index = 0;
  return (
    <div className="snp">
      <header className="snp-hd">
        <div className="snp-title">
          {checked && <p className={`s-label snp-chk${off ? " off" : ""}`}><i className="snp-live" aria-hidden="true" />{checked}</p>}
          <h1>{t("serious.notif.title")}</h1>
        </div>
        <p className="snp-text">
          {t(off ? "serious.notif.offText" : "serious.notif.text")}
          {off && <> <a className="snp-go" href="/settings#alerts" onClick={(e) => { e.preventDefault(); goTo("/settings#alerts"); }}>{t("serious.notif.toSettings")}</a></>}
        </p>
      </header>

      {jobs.length > 0 && (
        <div className="snp-fbar">
          <div className="snp-chips" role="radiogroup" aria-label={t("serious.notif.title")}>
            {FILTERS.map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} className={`snp-chip${filter === f ? " on" : ""}`} data-f={f} onClick={() => setFilter(f)}>
                {t(`serious.notif.filters.${f}`)}<b>{counts[f]}</b>
              </button>
            ))}
          </div>
          <span key={unread === 0 ? "none" : "some"} className={`snp-unr${unread === 0 ? " none" : ""}`}>
            {unread === 0 ? t("serious.notif.unreadNone") : unread === 1 ? t("serious.notif.unreadOne") : t("serious.notif.unreadMany", { n: unread })}
          </span>
          <button type="button" className="snp-all" disabled={unread === 0} onClick={readAll}>{t("serious.notif.readAll")}</button>
        </div>
      )}

      {jobs.length === 0 ? (
        <div className="snp-empty">
          <h2>{t("serious.notif.emptyTitle")}</h2>
          <p>{t(off ? "serious.notif.offText" : "serious.notif.emptyText")}</p>
        </div>
      ) : (
        <div className={`snp-days${sweep ? " sweep" : ""}`}>
          {DAYS.map((day) => {
            const all = byDay[day];
            const shown = all.filter(fits).length;
            return (
              <section key={day} className={`snp-day${shown === 0 ? " empty" : ""}`} aria-label={t(`serious.notif.days.${day}`)}>
                <div className="snp-din">
                  <div className="snp-dh">
                    <h2>{t(`serious.notif.days.${day}`)}</h2>
                    <span className="snp-dd">{dateOf(all, day, lang, t, now)}</span>
                    <span className="snp-dc">{dayCount(shown, t)}</span>
                  </div>
                  <div className="snp-list">
                    {all.map((j) => (
                      <Row key={j.id} j={j} day={day} now={now} unread={isNew(j, st.told)} out={!fits(j)} fresh={drawn} i={fits(j) ? index++ : 0} t={t} lang={lang}
                        saved={isSaved(j.url)} onSave={toggle} />
                    ))}
                  </div>
                </div>
              </section>
            );
          })}
          <p className={`snp-none${counts[filter] === 0 ? " on" : ""}`}><span>{t("serious.notif.noneOfKind")}</span></p>
        </div>
      )}
    </div>
  );
}

// A job's row. The title and a click anywhere on the row but its buttons open the job's page; "שמירה" saves it as the
// site's other save buttons do.
type Save = ReturnType<typeof useSave>["toggle"];
function Row({ j, day, now, unread, out, fresh, i, t, lang, saved: on, onSave }: {
  j: ToldJob; day: DayKey; now: number; unread: boolean; out: boolean; fresh: boolean; i: number; t: T; lang: string; saved: boolean; onSave: Save;
}) {
  const entering = useEnter(fresh);
  const [glow, setGlow] = useState(fresh);
  useEffect(() => { if (!glow) return; const timer = setTimeout(() => setGlow(false), 2800); return () => clearTimeout(timer); }, []);
  // Saved or not as clicked, until the saved list says so too.
  const [want, setWant] = useState<boolean | null>(null);
  const saved = want ?? on;
  if (want !== null && want === on) setWant(null);
  const id = jobId(j.url);
  const place = placeOf(j, lang);
  const save = () => {
    setWant(!saved);
    onSave({ url: j.url, title: j.title, company: j.company, location: j.location, date: j.posted ?? new Date(j.toldAt).toISOString().slice(0, 10) });
  };
  const rowOpen = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    openTold(j);
  };
  return (
    <div className={`snp-it${unread ? " unread" : ""}${out ? " out" : ""}${entering ? " enter" : ""}${glow ? " fresh" : ""}`} data-g={j.group} style={{ "--i": i } as React.CSSProperties}>
      <div className="snp-in">
        <article className={`snp-rw${id ? " opens" : ""}`} onClick={rowOpen}>
          <span className="snp-tm"><i aria-hidden="true" /><span className="snp-time">{timeOf(j.toldAt, day, lang, t, now)}</span></span>
          <div className="snp-main">
            <a className="snp-t" href={id ? `/job/${id}` : j.url} tabIndex={out ? -1 : undefined} onClick={(e) => openTold(j, e)} onAuxClick={(e) => { if (e.button === 1) tellOpened(j); }}>
              <bdi>{titleOf(j)}</bdi>
            </a>
            <span className="snp-co"><bdi>{j.company}</bdi></span>
            {j.asks.length > 0 && <ul className="snp-ln">{j.asks.map((a, k) => <li key={k}><bdi>{a}</bdi></li>)}</ul>}
          </div>
          <span className="snp-loc"><bdi>{place}</bdi></span>
          <span className="snp-g">{t(`serious.notif.groups.${j.group}`)}</span>
          <div className="snp-act">
            <button type="button" className="snp-b op" tabIndex={out ? -1 : undefined} onClick={() => openTold(j)}>{t("serious.notif.open")}</button>
            <button type="button" className={`snp-b sv${saved ? " done" : ""}`} aria-pressed={saved} tabIndex={out ? -1 : undefined} onClick={save}>
              {CHECK}<span key={String(saved)} className="snt-sw">{t(saved ? "serious.notif.saved" : "serious.notif.save")}</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
