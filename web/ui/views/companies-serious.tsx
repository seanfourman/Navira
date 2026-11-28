// Companies hiring now in the serious design (Sean 2026-11-28, option ב of the remaining pages board in
// user/mockups/navira-redesign, "שורות כמו בדף הבית"): one row per company as the home page's rows are, its best fit as a
// big number at its start, its name in mono with its industry under it, where its jobs are and how many, under a big
// search on one line. A company opened turns its row into an ink band that stays at the top, and its jobs open under it
// as the saved page's rows (FoundRow), joined to it by a line. The jobs whose employer isn't named are one entry, "לא
// ידוע", in a lighter grey. Everything is the cute page's (Companies in views/companies.tsx): the same companies,
// search and open company, passed in, so switching designs keeps them.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../app";
import { External, Icon } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { placeShown } from "../places";
import { treasure, type Loot } from "../loot";
import { INDUSTRIES } from "../../portals";
import { MAKERS, useFirstAi } from "./chat";
import { firmScore, SMART, useFreshScores, useRankOne, type Found } from "./jobs";
import { FoundRow, Score, useGlide } from "./saved-serious";
import type { Company } from "./companies";

type T = ReturnType<typeof useApp>["t"];

// How long what goes takes to fade before the next view comes (cp-out in serious-companies.css), and how long a row
// come back to stays in ink before it turns back to paper.
const OUT_MS = 200;
const BACK_INK_MS = 420;
const EASE = "cubic-bezier(0.2, 0.8, 0.3, 1)";
const ARROW = <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const scroller = () => document.getElementById("main");

// Where a company's jobs are, each place by its one name in the page's language, each once.
const placesOf = (company: Company, lang: string) =>
  [...new Set(company.jobs.flatMap((j) => placeShown(j.location ?? "", lang).split(/\s*,\s*/)).filter(Boolean))];
// A company's industry, as the employers' list has it (portals.ts), in the page's language.
function industryOf(company: Company, lang: string) {
  const id = company.portal?.industry ?? company.jobs.find((j) => j.industry)?.industry;
  const hit = INDUSTRIES.find((i) => i.id === id);
  return hit ? (lang === "en" ? hit.en : hit.he) : "";
}
const jobCount = (n: number, t: T) => (n === 1 ? t("companies.oneJob") : t("companies.jobs", { n }));

export function CompaniesSerious({ companies, shown, found, query, onQuery, open, onOpen, searching }: {
  companies: Company[]; shown: Company[]; found: Found[]; query: string; onQuery: (q: string) => void; open: string; onOpen: (key: string) => void; searching: boolean;
}) {
  const { s, t, lang } = useApp();
  const company = companies.find((c) => c.key === open);
  const fresh = useFreshScores(found);
  // The top picks and hidden finds, for their marks on a company's jobs, as on the saved page.
  const loot = useMemo(() => treasure(found, firmScore, { studentJobs: s.settings.studentJobs }), [found, s.settings.studentJobs]);

  // Going from one view to the other: what goes fades first (leaving), then the other comes. Opening, the row clicked
  // stays in ink while the rest fades, and its place is kept for the band to grow from; back, the row of the company
  // left comes back in ink and turns back to paper (back).
  const [leaving, setLeaving] = useState("");
  const [back, setBack] = useState("");
  const from = useRef<DOMRect | null>(null);
  const again = useRef(false);
  const band = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const openCompany = (key: string, row: HTMLElement) => {
    if (leaving) return;
    clearTimeout(timer.current);
    if (still()) { onOpen(key); return; }
    setLeaving(key);
    timer.current = setTimeout(() => {
      from.current = row.getBoundingClientRect();
      setLeaving("");
      onOpen(key);
    }, OUT_MS);
  };
  const close = () => {
    if (leaving) return;
    clearTimeout(timer.current);
    again.current = true;
    if (still()) { setBack(open); onOpen(""); return; }
    setLeaving(open);
    timer.current = setTimeout(() => {
      setLeaving("");
      setBack(open);
      onOpen("");
    }, OUT_MS);
  };

  useLayoutEffect(() => {
    const main = scroller();
    if (company) {
      // The band at the top of the page, grown from the row clicked: from its place and its height to its own. The
      // keyboard goes on from the way back, as the row it was on is gone.
      if (main) main.scrollTop = 0;
      const el = band.current;
      el?.querySelector<HTMLElement>(".cp-back")?.focus({ preventScroll: true });
      const was = from.current;
      from.current = null;
      if (!el || !was || still()) return;
      const now = el.getBoundingClientRect();
      el.animate([{ translate: `0 ${was.top - now.top}px`, clipPath: `inset(0 0 ${Math.max(0, now.height - was.height)}px 0)` }, { translate: "0 0", clipPath: "inset(0 0 0 0)" }],
        { duration: 520, easing: EASE });
      return;
    }
    if (!back) return;
    // Back on the list: at the row of the company left, the keyboard on it, which turns back to paper a moment later.
    const row = document.querySelector<HTMLElement>(`.cp-row[data-key="${CSS.escape(back)}"]`);
    if (main) main.scrollTop = 0;
    if (row && main && row.getBoundingClientRect().bottom > main.clientHeight) row.scrollIntoView({ block: "center" });
    row?.focus({ preventScroll: true });
    const done = setTimeout(() => setBack(""), BACK_INK_MS);
    return () => clearTimeout(done);
  }, [open, back]);

  if (company) {
    return (
      <div className="cp">
        <CompanyOpen company={company} fresh={fresh} marks={loot.marks} band={band} leaving={leaving === company.key} onBack={close} />
      </div>
    );
  }

  const named = companies.filter((c) => !c.unnamed).length;
  const jobs = companies.reduce((n, c) => n + c.jobs.length, 0);
  const title = !named ? t("nav.companies") : named === 1 ? t("companies.titleOne") : t("companies.title", { n: named });
  const today = new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className={`cp ${again.current ? "again" : ""} ${leaving ? "leaving" : ""}`}>
      <section className="cp-hero">
        <div>
          <p className="s-label">{today}</p>
          <h1>{title}</h1>
          {jobs > 0 && <p className="cp-sub">{jobs === 1 ? t("serious.companies.subOne") : t("serious.companies.sub", { n: jobs })}{companies.length > 1 && <> {t("serious.companies.order")}</>}</p>}
        </div>
        {jobs > 0 && <div className="cp-total"><span>{t("serious.companies.allJobs")}</span><b key={jobs}>{jobs}</b></div>}
      </section>
      {companies.length > 0 && <Search query={query} onQuery={onQuery} />}
      {!companies.length ? <NoneYet searching={searching} />
        : shown.length ? <List shown={shown} fresh={fresh} leaving={leaving} back={back} onOpen={openCompany} />
        : <NoMatch query={query} onClear={() => onQuery("")} />}
    </div>
  );
}

// The search: one big line, the words typed in the headings' letters, and a little cross that grows in once there are
// words, to clear them.
function Search({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const { t } = useApp();
  const input = useRef<HTMLInputElement>(null);
  return (
    <label className="cp-search">
      <Icon name="find" />
      <input ref={input} type="search" value={query} placeholder={t("companies.search")} aria-label={t("companies.search")} dir={query ? "auto" : undefined}
        onChange={(e) => onQuery(e.target.value)} />
      <button type="button" className={`cp-x ${query ? "on" : ""}`} tabIndex={query ? 0 : -1} aria-hidden={!query} aria-label={t("jobs.filters.clearWords")}
        onClick={() => { onQuery(""); input.current?.focus({ preventScroll: true }); }}><Icon name="close" /></button>
    </label>
  );
}

// The companies, a row each under the columns' names: the best fit, the name and what it does, where, how many jobs.
// Rows that stay as the search narrows the list glide to their new places (useGlide, the saved page's).
function List({ shown, fresh, leaving, back, onOpen }: { shown: Company[]; fresh: Set<string>; leaving: string; back: string; onOpen: (key: string, row: HTMLElement) => void }) {
  const { t, lang } = useApp();
  const body = useGlide(shown.map((c) => c.key).join("|"), "");
  return (
    <div className="cp-list">
      <div className="cp-cols" aria-hidden="true">
        <span>{t("serious.companies.cols.fit")}</span><span>{t("serious.companies.cols.company")}</span><span>{t("serious.companies.cols.where")}</span><span>{t("serious.companies.cols.jobs")}</span><span />
      </div>
      <div className="cp-rows" ref={body}>
        {shown.map((c, i) => {
          const sub = c.unnamed ? t("serious.companies.unnamedNote") : [industryOf(c, lang), c.best ? "" : t("serious.companies.noScore")].filter(Boolean).join(" · ");
          return (
            <button key={c.key} type="button" data-k={c.key} data-key={c.key} style={{ "--i": Math.min(i, 14) } as React.CSSProperties}
              className={`cp-row ${c.unnamed ? "unnamed" : ""} ${leaving === c.key || back === c.key ? "on" : ""}`} onClick={(e) => onOpen(c.key, e.currentTarget)}>
              {c.best && c.top && !c.unnamed ? <Score job={c.top} fresh={fresh.has(c.top.key)} /> : <span className="cp-none" aria-hidden="true" />}
              <span className="cp-who">
                {/* In a line of the page's direction, so an English name sits at the page's side too. */}
                <span className="cp-name">{c.unnamed ? t("serious.saved.unnamed") : <bdi>{c.name}</bdi>}</span>
                {sub && <span className="cp-ind">{sub}</span>}
              </span>
              <span className="cp-where"><bdi>{placesOf(c, lang).slice(0, 3).join(", ")}</bdi></span>
              <span className="cp-n">{jobCount(c.jobs.length, t)}</span>
              <Icon name="onward" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// A company opened: an ink band with the way back, its best fit, its name, what it does and where, and a link to its
// own jobs page; under it, joined to it by a line, its jobs as the saved page's rows, each with its round buttons.
function CompanyOpen({ company, fresh, marks, band, leaving, onBack }: {
  company: Company; fresh: Set<string>; marks: Map<string, Loot[]>; band: React.RefObject<HTMLDivElement>; leaving: boolean; onBack: () => void;
}) {
  const { t, lang } = useApp();
  const rankOne = useRankOne();
  const industry = industryOf(company, lang);
  const places = placesOf(company, lang).slice(0, 4);
  return (
    <section className={`cp-open ${leaving ? "leaving" : ""}`} aria-labelledby="cp-name">
      <div className="cp-band" ref={band}>
        <button type="button" className="cp-back" onClick={onBack}>{ARROW}<span>{t("companies.back")}</span></button>
        <div className="cp-band-row">
          {company.best && company.top && !company.unnamed ? <Score job={company.top} fresh={fresh.has(company.top.key)} /> : <span className="cp-none" aria-hidden="true" />}
          <div className="cp-band-who">
            <h1 id="cp-name" className={company.unnamed ? "unnamed" : ""}>{company.unnamed ? t("serious.saved.unnamed") : <bdi>{company.name}</bdi>}</h1>
            {(industry || places.length > 0) && (
              <div className="cp-tags">
                {industry && <span>{industry}</span>}
                {places.map((place) => <span key={place}><bdi>{place}</bdi></span>)}
              </div>
            )}
          </div>
          {company.portal?.url && <External url={company.portal.url} className="s-next cp-site">{t("companies.site")}{ARROW}</External>}
        </div>
      </div>
      <div className="cp-nest">
        {company.jobs.map((job, i) => <FoundRow key={job.key} job={job} index={i} fresh={fresh.has(job.key)} rankOne={rankOne} marks={marks.get(job.key)} />)}
      </div>
    </section>
  );
}

// Nothing found yet: the flower, what to do about it, and at the row's end the smart search as a green link with an
// arrow and what it takes; while it runs (in the background, run in app.tsx), the flower lights up leaf by leaf. Why it
// couldn't start shows under it.
function NoneYet({ searching }: { searching: boolean }) {
  const { t, run, err } = useApp();
  const ai = MAKERS[useFirstAi()].name;
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const busy = searching || starting;
  const go = () => {
    setStarting(true);
    setError("");
    run(SMART).catch((e) => setError(err(e))).finally(() => setStarting(false));
  };
  return (
    <div className="cp-erows" aria-live="polite">
      <div className="cp-erow">
        <span className="cp-lead"><FlowerLoader size={46} className={busy ? "" : "cp-still"} /></span>
        <div key={busy ? "busy" : "idle"} className="cp-etext">
          <h2>{t(busy ? "jobs.smartRunningTitle" : "jobs.foundEmptyTitle")}</h2>
          <p>{busy ? t("serious.companies.runningText") : t("jobs.foundEmpty")}</p>
        </div>
        <div key={busy ? "busy-side" : "idle-side"} className="cp-side">
          {busy ? <span className="cp-mono">{t("serious.companies.runningSide")}</span> : <>
            <span className="cp-ai">{t("serious.companies.aiTag", { ai })}</span>
            <button type="button" className="s-next cp-go" onClick={go}>{t("jobs.runSmart")}{ARROW}</button>
            <span className="cp-note">{t("jobs.aiQuota", { ai })}</span>
          </>}
        </div>
      </div>
      {error && <small className="error-line" role="alert" data-kind={t("serious.parts.kind.search")}>{error}</small>}
    </div>
  );
}

// No company by the name searched: a big grey nought, what was searched, and the way to clear it.
function NoMatch({ query, onClear }: { query: string; onClear: () => void }) {
  const { t } = useApp();
  return (
    <div className="cp-erows">
      <div className="cp-erow">
        <span className="cp-lead"><b>0</b></span>
        <div className="cp-etext">
          <h2>{t("companies.none")}</h2>
          <p>{t("serious.companies.searched")} <bdi>{query}</bdi></p>
        </div>
        <div className="cp-side">
          <button type="button" className="cp-back cp-clear" onClick={onClear}>{ARROW}<span>{t("serious.companies.clear")}</span></button>
        </div>
      </div>
    </div>
  );
}
