import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp, type AppState } from "../app";
import { ActLabel, api, Icon, safeUrl, ThinBar } from "../kit";
import { SaveNote, useAutoSave } from "../autosave";
import { useMore } from "../more";
import { roleLabel, type Role } from "../../roles";
import { jobId } from "../jobid";
import { shortTitle } from "../job-title";
import { placeShown } from "../places";
import { FlowerLoader } from "../flower-loader";
import { LOOT, ROOMS, treasure, type Loot, type Room, type Treasure } from "../loot";
import { MAKERS, useFirstAi } from "./chat";
import { openJob, sendOpen } from "./job";
import { areaName, AreasEditor, marketLabel, MarketsEditor } from "./settings";
import { SavedSerious } from "./saved-serious";

// score is the AI's, when the user asked for one; auto the automatic one (match.ts), by the job's posting, or by its title
// alone while its posting isn't read (autoBasis).
export type Job = { id?: string; key?: string; title: string; company: string; location: string; tier: string; date: string; url: string; score?: number | null; auto?: number | null; autoBasis?: string; verdict?: string; status?: string };

// A job's score as its row shows it: the AI's, when the user asked for one, else its automatic one; and which it is.
export const shownScore = (j: Pick<Job, "score" | "auto">) => (typeof j.score === "number" ? j.score : typeof j.auto === "number" ? j.auto : null);
// A score firm enough to rank a job by on its own, as the home page does: the AI's, else the automatic one from its
// posting; never a guess from its title alone.
export const firmScore = (j: Pick<Job, "score" | "auto" | "autoBasis">) => (typeof j.score === "number" ? j.score : j.autoBasis === "posting" && typeof j.auto === "number" ? j.auto : null);
export type ScoreKind = "ai" | "auto" | "title";
export const scoreKind = (j: Pick<Job, "score" | "autoBasis">): ScoreKind => (typeof j.score === "number" ? "ai" : j.autoBasis === "posting" ? "auto" : "title");

// How many jobs a list of them shows at first, and how many more each time its end comes near the bottom of the
// screen (ui/more.tsx): each row has its own live AI button.
export const JOBS_STEP = 20;
// A row's place for its rise in one after another (--i): the first rows' own, and 0 for those that come as the list is
// scrolled down, which come at once rather than after the rows before them, mostly out of sight.
export const rising =(i: number) => (i < JOBS_STEP ? i : 0);

// Kept between visits to the screen, so leaving and coming back does not lose the results.
// round counts the searches, so each one's results rise in afresh; chosen is whether the user's saved choices of
// days, market, mode and areas have been taken in yet.
const search = { q: null as string | null, days: "14", market: "all", mode: "", areas: "relevant", results: null as Job[] | null, failed: [] as string[], busy: false, round: 0, chosen: false };

export const TIER_TONE: Record<string, string> = { near: "good", ok: "good", edge: "warn", far: "bad", unknown: "" };

// Whether a job is among those the user saved, and a click that saves it or takes it off (saved.ts).
export function useSave() {
  const { s, refresh } = useApp();
  const urls = new Set((s.saved ?? []).map((j) => j.url));
  const toggle = (job: Pick<Job, "url" | "title" | "company" | "location" | "date">) =>
    api("saved", { url: job.url, title: job.title, company: job.company, location: job.location, date: job.date, save: !urls.has(job.url) }).then(() => refresh()).catch(() => {});
  return { isSaved: (url: string) => urls.has(url), toggle };
}

// How long ago a job was posted, in words: today, yesterday, so many days or weeks ago; past two months, the date.
export function postedAgo(date: string, t: (key: string, params?: Record<string, string | number>) => string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  if (!m) return date ?? "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - new Date(+m[1], +m[2] - 1, +m[3]).getTime()) / 86_400_000);
  if (days < 0 || days > 60) return date;
  if (days === 0) return t("jobs.when.today");
  if (days === 1) return t("jobs.when.yesterday");
  if (days === 2) return t("jobs.when.twoDays");
  if (days < 7) return t("jobs.when.days", { n: days });
  if (days < 14) return t("jobs.when.week");
  if (days < 21) return t("jobs.when.twoWeeks");
  return t("jobs.when.weeks", { n: Math.floor(days / 7) });
}

// A job's round buttons, on its row and on its own page: save it, open its posting on its site, rank it (a found job
// not ranked yet, on its row), and apply.
export function JobActions({ job, rank }: { job: Pick<Job, "url" | "title" | "company" | "location" | "date">; rank?: { busy: boolean; onRank: () => void } }) {
  const { t, start } = useApp();
  const { isSaved, toggle } = useSave();
  const on = isSaved(job.url);
  const href = safeUrl(job.url);
  if (!href) return null;
  return (
    <div className="result-actions">
      <button type="button" className={`result-act save ${on ? "on" : ""}`} aria-pressed={on} aria-label={`${on ? t("jobs.unsave") : t("jobs.save")}: ${job.title}`} onClick={() => toggle(job)}>
        <Icon name="saved" filled={on} /><ActLabel>{on ? t("jobs.savedOne") : t("jobs.save")}</ActLabel>
      </button>
      <a className="result-act" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${t("jobs.open")}: ${job.title}`}>
        <Icon name="open" /><ActLabel>{t("jobs.open")}</ActLabel>
      </a>
      {rank && (
        <button type="button" className={`result-act rank-one ${rank.busy ? "busy" : ""}`} aria-label={`${t(rank.busy ? "jobs.rankingOne" : "jobs.rankOne")}: ${job.title}`}
          aria-busy={rank.busy} disabled={rank.busy} onClick={rank.onRank}>
          {rank.busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="gauge" />}
          <ActLabel>{t(rank.busy ? "jobs.rankingOne" : "jobs.rankOne")}</ActLabel>
        </button>
      )}
      <button type="button" className="result-act apply" aria-label={`${t("jobs.apply")}: ${job.title}`} onClick={() => start(`/apply ${job.url}`)}>
        <span className="apply-rim" aria-hidden="true" /><Icon name="apply" /><ActLabel>{t("jobs.apply")}</ActLabel>
      </button>
    </div>
  );
}

// The jobs found that are still worth a look, in the areas wanted, the best scored first (the AI's score, else the
// automatic one): not what was skipped, nor one left out by a check (its place, its language, or the years or the
// level it asks: Sean 2026-11-22, "אל תראה משרות לא רלוונטיות בכלל"), nor one closed or past its deadline.
export const pipFound = (jobs: Record<string, any>[]) => {
  const today = new Date().toLocaleDateString("en-CA");
  return jobs.filter((j) => j.tier !== "far" && !j.veto && j.status !== "skipped" && j.status !== "expired" && !(j.deadline && String(j.deadline).slice(0, 10) < today))
    .sort((a, b) => (shownScore(b) ?? -1) - (shownScore(a) ?? -1) || String(b.date).localeCompare(String(a.date)));
};

// How long the where sheet takes to slide back out to its side (wsh-out in serious-parts.css).
const SHEET_OUT_MS = 260;
// Where to search, changed right on the jobs page rather than on the settings screen (Sean's pick of 2026-11-28,
// "טבלת דירוג מהצד"): a tall sheet that slides in from the page's side over the paper laid on the page, its title large
// under a small line, whether all is saved by it (SaveNote, the whole time) and a round ×; the markets as round tags,
// and the areas' ratings as a table, a coloured head over each rating's column and one round mark chosen in each area's
// row (AreasEditor's table); at its foot, that each change saves at once, and the way back to the jobs. Each change is
// saved on its own a moment later (and at once if the sheet closes first). A native modal dialog, so Escape, the × and
// a click outside close it and the rest of the page waits behind; however it closes, it slides back out first.
function WhereDialog({ onClose }: { onClose: () => void }) {
  const { s, t, lang, refresh } = useApp();
  const [draft, setDraft] = useState(() => structuredClone(s.settings));
  const [closing, setClosing] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>();
  const title = useId();
  useEffect(() => {
    box.current?.showModal();
    return () => clearTimeout(closeTimer.current);
  }, []);
  const close = () => {
    if (closing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { onClose(); return; }
    setClosing(true);
    closeTimer.current = setTimeout(onClose, SHEET_OUT_MS);
  };
  const update = (fn: (d: any) => void) => { const next = structuredClone(draft); fn(next); setDraft(next); };
  // Each change saves itself a moment later, the rest of the settings as they are.
  const saving = useAutoSave({ markets: draft.markets, areas: draft.areas }, async (where) => {
    await api("settings", { ...s.settings, ...where, language: lang });
    await refresh();
  });
  return (
    <dialog ref={box} className={`wsh ${closing ? "closing" : ""}`} aria-labelledby={title}
      onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="wsh-sheet">
        <header className="wsh-head">
          <div className="wsh-top">
            <span className="wsh-kicker">{t("serious.parts.where.kicker")}</span>
            <SaveNote state={saving} all />
            <button type="button" className="wsh-close" aria-label={t("common.close")} onClick={close}><Icon name="close" /></button>
          </div>
          <h2 id={title}>{t("jobs.whereTitle")}</h2>
        </header>
        <div className="wsh-scroll">
          <div ref={body} className="wsh-body">
            <section className="wsh-sec wsh-markets">
              <MarketsEditor draft={draft} update={update} title={<h3 className="wsh-kicker">{t("jobs.whereMarkets")}</h3>} />
            </section>
            <section className="wsh-sec wsh-areas">
              <h3 className="wsh-kicker">{t("settings.areas")}</h3>
              <AreasEditor draft={draft} update={update} />
            </section>
          </div>
          <ThinBar target={body} />
        </div>
        <footer className="wsh-foot">
          <span className="wsh-foot-note">{t("serious.parts.where.note")}</span>
          <button type="button" className="s-next wsh-back" onClick={close}>
            {t("serious.parts.where.back")}<svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H32 M24 2 L32 9 L24 16" /></svg>
          </button>
        </footer>
      </div>
    </dialog>
  );
}

// The jobs page (Sean 2026-11-27, option B of the boards in user/mockups/navira-redesign: "כותרת גדולה, הכל גלוי"),
// the search on its own page. It opens as the home page does: the date, the question as a very large thin heading, a line of
// grey under it, and at the other side the smart search as the home page's next step, a green word and an arrow,
// which asks there (Confirm and Cancel) before it starts, as it takes from the AI's quota. The search is one thin
// line with large words and a green Search pill at its end; the user's roles are pills under it, each searching for
// itself; and the search's settings are a row of cells always in sight:
// where (opening the where window), the market, how recent, the work type, the area filter, each choice dropping
// open under its cell as a block of ink. The results are the home page's rows, turning to ink under the pointer,
// each with the company's initial, its place, how long ago, its area's rating and its round buttons; under them, the
// way it ended, as the home page's "the way so far": all of them, how many, and how many the area filter hid, with
// a link to show those too. The search is kept in the search object above, so its results are kept between visits.
type Drop = "" | "market" | "days" | "mode" | "areas";
// How long a cell's choices take to roll back up, and each extra role to fold away and the wait between them; they
// match sj-drop-out and sj-pop-out in serious.css.
const DROP_OUT_MS = 220;
const ROLE_OUT_MS = 300;
const ROLE_OUT_STEP = 70;
export function Jobs() {
  const { s, t, lang, err, run: inBackground, refresh } = useApp();
  const [, paint] = useState(0);
  const repaint = () => paint((n) => n + 1);
  const { markets = [], roles = [], workMode = "any", areas: myAreas = [] } = s.settings;
  search.q ??= "";
  const [q, setQ] = useState(search.q ?? "");
  const [drop, setDrop] = useState<Drop>("");
  const [whereOpen, setWhereOpen] = useState(false);
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A cell's choices that close roll back up first (shut) rather than vanishing (Sean 2026-11-27).
  const [shut, setShut] = useState<Drop>("");
  const [lastDrop, setLastDrop] = useState<Drop>("");
  if (lastDrop !== drop) {
    setLastDrop(drop);
    setShut(lastDrop && !still() ? lastDrop : "");
  }
  useEffect(() => {
    if (!shut) return;
    const timer = setTimeout(() => setShut(""), DROP_OUT_MS);
    return () => clearTimeout(timer);
  }, [shut]);
  // The roles past the first few: they pop in one after another as they open, and fold away in the other order as
  // they close, before they go (closing); the button for them glides to where it ends up rather than jumping there.
  const [rolesOpen, setRolesOpen] = useState<"" | "open" | "closing">("");
  const toggleRef = useRef<HTMLButtonElement>(null);
  const rolesRow = useRef<HTMLDivElement>(null);
  const toggleAt = useRef<DOMRect | null>(null);
  const rolesTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(rolesTimer.current), []);
  useLayoutEffect(() => {
    const before = toggleAt.current, el = toggleRef.current;
    toggleAt.current = null;
    if (!before || !el || still()) return;
    const now = el.getBoundingClientRect();
    const dx = before.left - now.left, dy = before.top - now.top;
    if (dx || dy) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 460, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  }, [rolesOpen]);
  const strip = useRef<HTMLDivElement>(null);
  const input = useId();
  // The smart search: asked about where its link is, then started in the background, in a conversation of its own.
  const ai = MAKERS[useFirstAi()].name;
  const [asking, setAsking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const smart = () => {
    setStarting(true);
    setStartError("");
    inBackground("/job-scraper").then(() => setAsking(false)).catch((e) => setStartError(err(e))).finally(() => setStarting(false));
  };
  // A cell's choices close on a click outside the row of cells, or on Escape.
  useEffect(() => {
    if (!drop) return;
    const away = (e: PointerEvent) => { if (!strip.current?.contains(e.target as Node)) setDrop(""); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setDrop(""); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", escape); };
  }, [drop]);

  const noMarket = !markets.length;
  // The choices are the user's, kept in the saved settings.
  const saved = s.settings.quickSearch;
  if (!search.chosen && saved) Object.assign(search, { days: saved.days, market: saved.market, mode: saved.mode, areas: saved.areas, chosen: true });
  search.mode ||= workMode;
  if (search.market !== "all" && !markets.some((m: any) => m.code === search.market)) search.market = "all";
  const excluded = myAreas.filter((a: any) => a.tier === "far").map((a: any) => areaName(a.name, lang));
  const where = markets.map((m: any) => (m.city ? `${m.city}, ${marketLabel(m, lang, t)}` : marketLabel(m, lang, t)));

  const run = async (query = q) => {
    const words = query.trim();
    if (!words || noMarket) return;
    setDrop("");
    search.q = words;
    setQ(words);
    search.busy = true;
    search.round++;
    repaint();
    try {
      const data = await api(`search?q=${encodeURIComponent(words)}&days=${search.days}&market=${search.market}&mode=${search.mode}`);
      search.results = data.results;
      search.failed = data.failed;
    } catch (e) {
      search.results = [];
      search.failed = [err(e)];
    }
    search.busy = false;
    repaint();
  };
  const set = (key: "days" | "market" | "mode" | "areas") => (value: string) => {
    search[key] = value;
    setDrop("");
    repaint();
    const quickSearch = { days: search.days, market: search.market, mode: search.mode, areas: search.areas };
    api("settings", { ...s.settings, quickSearch, language: lang }).then(() => refresh()).catch(() => {});
  };
  const results = search.results ?? [];
  const shown = results.filter((j) => {
    if (search.areas === "all") return true;
    if (search.areas === "listed" && myAreas.length) return ["near", "ok", "edge"].includes(j.tier);
    return j.tier !== "far";
  });
  const hidden = results.length - shown.length;
  const at = useMore(shown.length, JOBS_STEP, `${search.round}|${search.areas}`);
  const today = new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });

  // The settings' cells: what each is called, its choices, and the one picked.
  const cells: { key: Exclude<Drop, "">; label: string; options: [string, string][] }[] = noMarket ? [] : [
    ...(markets.length > 1 ? [{ key: "market" as const, label: t("serious.jobs.market"), options: [["all", t("jobs.allMarkets")], ...markets.map((m: any): [string, string] => [m.code, marketLabel(m, lang, t)])] as [string, string][] }] : []),
    { key: "days", label: t("jobs.posted"), options: ["1", "7", "14", "30"].map((v): [string, string] => [v, t(`jobs.days.d${v}`)]) },
    { key: "mode", label: t("jobs.mode"), options: ["any", "remote", "hybrid", "onsite"].map((v): [string, string] => [v, t(`modes.${v}`)]) },
    ...(myAreas.length ? [{ key: "areas" as const, label: t("jobs.areaFilter"), options: ["relevant", "listed", "all"].map((v): [string, string] => [v, t(`jobs.areas.${v}`)]) }] : []),
  ];
  const FEW = 4;
  const extra = roles.slice(FEW) as Role[];
  const toggleRoles = () => {
    clearTimeout(rolesTimer.current);
    if (rolesOpen === "open") {
      if (still()) { setRolesOpen(""); return; }
      // Each folds its own width away as it goes (sj-fold, from the width it has now), so the button moves back with
      // every one that goes, rather than waiting for the last (Sean 2026-11-27).
      for (const pill of rolesRow.current?.querySelectorAll<HTMLElement>(".sj-role-extra") ?? []) pill.style.setProperty("--w", `${pill.offsetWidth}px`);
      setRolesOpen("closing");
      rolesTimer.current = setTimeout(() => {
        toggleAt.current = toggleRef.current?.getBoundingClientRect() ?? null;
        setRolesOpen("");
      }, ROLE_OUT_MS + ROLE_OUT_STEP * Math.max(0, extra.length - 1));
    } else {
      toggleAt.current = toggleRef.current?.getBoundingClientRect() ?? null;
      setRolesOpen("open");
    }
  };
  const roleButton = (role: Role, cls = "", style?: React.CSSProperties) => (
    <button key={role.query} type="button" className={`s-pill ${cls} ${search.q === role.query && search.results !== null ? "on" : ""}`} style={style} dir="auto" onClick={() => run(role.query)}>
      {roleLabel(role, lang)}
    </button>
  );
  const arrow = <svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H32 M24 2 L32 9 L24 16" /></svg>;

  return (
    <div className="sj">
      {whereOpen && <WhereDialog onClose={() => setWhereOpen(false)} />}
      <section className="sj-hero">
        <div className="sj-hero-main">
          <p className="s-label">{today}</p>
          <h1>{t("jobs.prompt")}</h1>
          <p className="s-hero-text">{t("serious.jobs.text")}</p>
        </div>
        {/* The smart search, as the home page's next step; pressed, it asks right there. */}
        <div className="sj-smart" aria-live="polite">
          <p className="s-next-label">{t("jobs.ai", { ai })}</p>
          {asking ? (
            <div key="ask" className="sj-ask">
              <p className="sj-ask-q">{t("jobs.aiAsk")}</p>
              <div className="sj-ask-acts">
                <button type="button" className="s-pill on" autoFocus disabled={starting} onClick={smart}>{t("jobs.aiGo")}</button>
                <button type="button" className="s-pill" onClick={() => { setAsking(false); setStartError(""); }}>{t("account.cancel")}</button>
              </div>
            </div>
          ) : (
            <button key="go" type="button" className="s-next" onClick={() => setAsking(true)}>{t("serious.jobs.smartGo")}{arrow}</button>
          )}
          {startError
            ? <p className="sj-smart-note error-line" role="alert" data-kind={t("serious.parts.kind.search")}>{startError}</p>
            : <p className="sj-smart-note">{t(roles.length === 1 ? "serious.jobs.smartOne" : "serious.jobs.smartMany", { n: roles.length, ai })}</p>}
        </div>
      </section>

      {/* The words: one thin line, large, and the green pill at its end. */}
      <form className="sj-field" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label className="s-next-label" htmlFor={input}>{t("jobs.query")}</label>
        <div className="sj-line">
          <Icon name="jobs" />
          <input id={input} type="search" value={q} placeholder={t("serious.jobs.hint")} dir={q ? "auto" : undefined} disabled={noMarket}
            onChange={(e) => { setQ(e.target.value); search.q = e.target.value; }} />
          <button type="submit" className="s-pill on sj-go" disabled={!q.trim() || search.busy || noMarket}><Icon name="jobs" />{t("serious.jobs.go")}</button>
        </div>
      </form>

      {noMarket ? (
        <p className="sj-note">{t("jobs.needMarket")} <a href="/settings">{t("jobs.toSettings")}</a></p>
      ) : roles.length > 0 && (
        <div className="sj-roles">
          <span className="s-next-label">{t("serious.jobs.myRoles")}</span>
          <div className="s-tabs" ref={rolesRow}>
            {(roles.slice(0, FEW) as Role[]).map((role) => roleButton(role))}
            {rolesOpen !== "" && extra.map((role, i) => roleButton(role, `sj-role-extra ${rolesOpen === "closing" ? "out" : ""}`,
              { "--k": rolesOpen === "closing" ? extra.length - 1 - i : i } as React.CSSProperties))}
            {extra.length > 0 && (
              <button ref={toggleRef} type="button" className="s-pill sj-roles-toggle" aria-expanded={rolesOpen === "open"} onClick={toggleRoles}>
                <span key={rolesOpen === "open" ? "less" : "more"} className="sj-toggle-mark"><Icon name={rolesOpen === "open" ? "minus" : "plus"} /></span>
                {rolesOpen === "open" ? t("serious.jobs.fewerRoles") : t("jobs.moreRoles", { n: extra.length })}
              </button>
            )}
          </div>
        </div>
      )}

      {/* The search's settings, always in sight: where, then a cell for each choice, its choices dropping open under it. */}
      {!noMarket && (
        <div className="sj-strip" ref={strip} style={{ "--cells": cells.length } as React.CSSProperties}>
          <button type="button" className="sj-cell sj-where" onClick={() => { setDrop(""); setWhereOpen(true); }}>
            <span className="s-next-label">{t("serious.jobs.where")}</span>
            <b dir="auto">{where.join(", ")}</b>
            {excluded.length > 0 && <small>{t("jobs.hidden", { names: excluded.join(", ") })}</small>}
            <span className="sj-change">{t("jobs.change")}<Icon name="onward" /></span>
          </button>
          {cells.map((cell) => {
            const value = search[cell.key];
            const open = drop === cell.key;
            return (
              <div key={cell.key} className={`sj-cell ${open ? "open" : ""}`}>
                <button type="button" className="sj-cell-btn" aria-expanded={open} onClick={() => setDrop(open ? "" : cell.key)}>
                  <span className="s-next-label">{cell.label}</span>
                  <b>{cell.options.find(([v]) => v === value)?.[1] ?? value}<Icon name="down" /></b>
                </button>
                {(open || shut === cell.key) && (
                  <div className={`sj-drop ${open ? "" : "closing"}`} role="radiogroup" aria-label={cell.label}>
                    {cell.options.map(([v, text]) => (
                      <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => set(cell.key)(v)}>
                        {text}{v === value && <Icon name="check" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {search.busy && (
        <div className="sj-busy">
          <FlowerLoader size={46} label={t("serious.jobs.searching", { q: search.q ?? "" })} />
        </div>
      )}

      {search.results !== null && !search.busy && (
        <div key={search.round} className="sj-results">
          <div className="s-sec">
            <div className="sj-sec-head">
              <h2>{t("jobs.count", { n: shown.length })}</h2>
              {search.q && <span className="s-hero-text">{t("serious.jobs.for", { q: search.q })}</span>}
            </div>
            {search.failed.length > 0 && <p className="sj-failed"><Icon name="warn" />{t("jobs.failed", { list: search.failed.join(", ") })}</p>}
          </div>
          {shown.length > 0 ? (
            <div className="sj-rows">
              {shown.slice(0, at.shown).map((j, i) => <ResultRow key={j.id ?? j.url} job={j} index={rising(i)} />)}
              <div ref={at.end} className="more-end" aria-hidden="true" />
            </div>
          ) : (
            <p className="s-empty">{t("serious.jobs.none")}</p>
          )}
          <div className="s-road sj-end">
            <div><b>{shown.length ? "✓" : "0"}</b><span>{t(shown.length ? "serious.jobs.endAll" : "serious.jobs.endNone")}</span></div>
            <div><b>{shown.length}</b><span>{t("serious.jobs.inList")}</span></div>
            <div>
              <b>{hidden}</b><span>{t("serious.jobs.hiddenByArea")}</span>
              {hidden > 0 && <button type="button" className="sj-change" onClick={() => set("areas")("all")}>{t("serious.jobs.showHidden")}<Icon name="onward" /></button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// A result as the home page's rows have it: the company's initial in a thin ring, the title and the company under
// it, its place, how long ago, its area's rating, and its round buttons. The title opens the job's own page, and so
// does a click anywhere on the row but its buttons.
function ResultRow({ job, index }: { job: Job; index: number }) {
  const { t, s, lang } = useApp();
  const id = jobId(job.url);
  const basics = { url: job.url, title: job.title, company: job.company, location: job.location, date: job.date };
  const initial = [...(job.company || job.title || "?").trim()].find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? "?";
  const showTier = !(job.tier === "unknown" && !s.settings.areas?.length);
  const open = (e: React.MouseEvent) => {
    if (!id || (e.target as HTMLElement).closest("button, a")) return;
    openJob(basics);
  };
  return (
    <article className={`sj-row ${id ? "opens" : ""}`} style={{ "--i": Math.min(index, 12) } as React.CSSProperties} onClick={open}>
      <span className="sj-ini" aria-hidden="true">{initial}</span>
      <span className="sj-name">
        {id ? (
          <a className="sj-title" href={`/job/${id}`}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { sendOpen(basics); return; }
              e.preventDefault();
              openJob(basics);
            }}
            onAuxClick={() => sendOpen(basics)}><bdi>{shortTitle(job.title, job)}</bdi></a>
        ) : <span className="sj-title"><bdi>{shortTitle(job.title, job)}</bdi></span>}
        {/* In a line of the page's direction, so an English name sits under the title too, at the page's side. */}
        <span className="sj-co"><bdi>{job.company}</bdi></span>
      </span>
      <span className="sj-meta"><bdi>{job.location ? placeShown(job.location, lang) : ""}</bdi></span>
      <span className="sj-meta">{job.date ? postedAgo(job.date, t) : ""}</span>
      <span>{showTier && <span className={`sj-tier ${TIER_TONE[job.tier] ?? ""}`}>{t(`tiers.${job.tier}`)}</span>}</span>
      <JobActions job={job} />
    </article>
  );
}

// ---------- the saved jobs page ----------

type Saved = AppState["saved"][number];
// A job the searches found: gate is the check it failed when it was left out: its place or its language (the ranking's), or the
// years it asks (years) or its senior title, above a junior search; portal is where it was found (seen_jobs.json).
// group: a high-tech company's or a known employer's ("known"), or another's (groups.ts).
// industry: its employer's (portals.ts), and home: whether it is in the home base's area, for the collections (ui/loot.ts).
export type Found = Job & { key: string; deadline?: string; veto?: boolean; gate?: string; years?: number | null; portal?: string; fit?: string; group?: "known" | "other"; industry?: string; home?: boolean };

// The background runs the page waits on, by their conversations' titles (server.ts).
const RANK = "/rank";
export const SMART = "/job-scraper";

// The bands for a score (BANDS in tools/rank_state.py): a strong fit from 75, a good one from 60, a fair one from
// 45, and less below that.
export const bandOf = (score: number) => (score >= 75 ? "strong" : score >= 60 ? "good" : score >= 45 ? "fair" : "low");

// The groups the found list is shown in, in this order: the strong fits; the good and fair ones; the rest; and those with
// nothing to go on yet (those left out by a check aren't on it, pipFound). A job goes by its score, the AI's or the
// automatic one; one with neither (found before the scores were) by the fit the smart search gave it as it was found
// (scraper.ts: high, medium, low), so the list is in its order, the best first.
export const GROUPS = ["strong", "worth", "less", "waiting"] as const;
export function groupOf(job: Found): (typeof GROUPS)[number] {
  const score = shownScore(job);
  if (score === null) return job.fit === "high" ? "strong" : job.fit === "medium" ? "worth" : job.fit === "low" ? "less" : "waiting";
  const band = bandOf(score);
  return band === "strong" ? "strong" : band === "low" ? "less" : "worth";
}

// Days from today to a date given as YYYY-MM-DD, or null without one.
export function daysTo(date: string | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  if (!m) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(+m[1], +m[2] - 1, +m[3]).getTime() - today.getTime()) / 86_400_000);
}

// The scores seen on this visit, and those just come in (a job's AI score, or its automatic one once its posting is
// read), for a moment, so each pops up as it lands. None the first time round, which is only what was there already.
export function useFreshScores(jobs: Found[]) {
  const seen = useRef<Map<string, string>>();
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const mark = (j: Found) => (typeof j.score === "number" ? "ai" : j.autoBasis === "posting" ? "auto" : "");
  const sign = jobs.map((j) => `${j.key}:${mark(j)}`).join("|");
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(jobs.map((j) => [j.key, mark(j)]));
    if (!before) return;
    const landed = jobs.filter((j) => before.has(j.key) && mark(j) !== "" && before.get(j.key) !== mark(j)).map((j) => j.key);
    if (!landed.length) return;
    setFresh(new Set(landed));
    const timer = setTimeout(() => setFresh(new Set()), 1600);
    return () => clearTimeout(timer);
  }, [sign]);
  return fresh;
}

// The saved list as it shows while the page is open: a job taken off it stays where it was, faded, so the same
// button saves it again; a job newly saved comes in at the top. Once the page is left, those taken off are gone.
export function useKeptList(list: Saved[]) {
  const [shown, setShown] = useState(list);
  const sign = list.map((j) => j.url).join("\n");
  useEffect(() => {
    setShown((old) => {
      const now = new Map(list.map((j) => [j.url, j]));
      const added = list.filter((j) => !old.some((o) => o.url === j.url));
      return [...added, ...old.map((j) => now.get(j.url) ?? j)];
    });
  }, [sign]);
  return shown;
}

// ---------- what the lists are filtered by ----------

// The found list and the saved one, each filtered on its own: words in a job's title, company or place; then, for the
// found list, how well it fits (its group), its area, how lately it was posted, where it was found, whether it closes
// within the week, and the order. Kept for the visit, as the search's results are, so the page left and come back to
// keeps them. loot: one of the collections (ui/loot.ts), or all the jobs found.
export type Filters = { q: string; loot: string; fit: string; company: string; area: string; days: string; source: string; closing: string; sort: string };
export const NO_FILTERS: Filters = { q: "", loot: "all", fit: "all", company: "all", area: "all", days: "all", source: "all", closing: "all", sort: "fit" };
export const MINE_DEFAULT: Filters = { ...NO_FILTERS, sort: "new" };
const filtersKept: Record<"found" | "mine", Filters> = { found: { ...NO_FILTERS }, mine: { ...MINE_DEFAULT } };

// Where a job was found, by the portal its list names (seen_jobs.json): a job site by its name, an employer's own
// page among the companies' sites, anything else as another.
export const SOURCE_NAMES: Record<string, string> = {
  "linkedin-search": "LinkedIn", "freehire-search": "freehire", "alljobs-search": "AllJobs", "drushim-search": "Drushim", "jobmaster-search": "JobMaster",
};
export const sourceOf =(job: Found) => (SOURCE_NAMES[job.portal ?? ""] ? job.portal! : job.portal === "careers-page" ? "careers" : "other");

// Days since a date given as YYYY-MM-DD, or null without one.
const ageOf = (date: string | undefined) => {
  const days = daysTo(date);
  return days === null ? null : -days;
};
const within = (n: number | null, most: number) => n !== null && n >= 0 && n <= most;
const has = (words: string, ...texts: string[]) => !words || texts.join(" ").toLowerCase().includes(words);

function filterFound(jobs: Found[], f: Filters) {
  const words = f.q.trim().toLowerCase();
  const list = jobs.filter((j) => has(words, j.title, j.company, j.location)
    && (f.fit === "all" || groupOf(j) === f.fit)
    && (f.company === "all" || (j.group ?? "other") === f.company)
    && (f.area === "all" || j.tier === f.area)
    && (f.days === "all" || within(ageOf(j.date), Number(f.days)))
    && (f.source === "all" || sourceOf(j) === f.source)
    && (f.closing === "all" || within(daysTo(j.deadline), 7)));
  return f.sort === "new" ? [...list].sort((a, b) => String(b.date).localeCompare(String(a.date))) : list;
}

// The found list as its filters leave it: the collection asked for, or all of it, filtered as above.
export function foundShown(found: Found[], loot: Treasure<Found>, f: Filters) {
  return filterFound(f.loot === "all" ? found : loot.piles[f.loot as Loot] ?? [], f);
}

export function filterMine(jobs: Saved[], f: Filters) {
  const words = f.q.trim().toLowerCase();
  const list = jobs.filter((j) => has(words, j.title, j.company, j.location) && (f.days === "all" || within(ageOf(j.date), Number(f.days))));
  return f.sort === "posted" ? [...list].sort((a, b) => String(b.date).localeCompare(String(a.date))) : list;
}

type Option = [string, string, number?];
export type Filter ={ key: keyof Filters; label: string; options: Option[] };

// The filters a list has, each a row of choices, with how many jobs each would leave for the collections, groups and
// areas.
function useFilters(tab: "found" | "mine", jobs: Found[], loot: Treasure<Found>): Filter[] {
  const { t } = useApp();
  const days: Filter = { key: "days", label: t("jobs.filters.posted"), options: [["all", t("jobs.filters.anyTime")], ...["1", "7", "14", "30"].map((v): Option => [v, t(`jobs.days.d${v}`)])] };
  if (tab === "mine") return [days, { key: "sort", label: t("jobs.filters.sort"), options: [["new", t("jobs.filters.bySaved")], ["posted", t("jobs.filters.byPosted")]] }];
  const count = (test: (j: Found) => boolean) => jobs.filter(test).length;
  const sources = [...new Set(jobs.map(sourceOf))].sort((a, b) => (a === "other" ? 1 : b === "other" ? -1 : a.localeCompare(b)));
  return [
    { key: "loot", label: t("loot.filter"), options: [["all", t("jobs.filters.all")], ...LOOT.map((id): Option => [id, t(`loot.piles.${id}.name`), loot.piles[id].length]).filter((o) => o[2])] },
    { key: "fit", label: t("jobs.filters.fit"), options: [["all", t("jobs.filters.all")], ...GROUPS.map((g): Option => [g, t(`jobs.groups.${g}`), count((j) => groupOf(j) === g)]).filter((o) => o[2])] },
    { key: "company", label: t("jobs.filters.company"), options: [["all", t("jobs.filters.all")], ["known", t("jobs.filters.known"), count((j) => j.group === "known")], ["other", t("jobs.filters.unknown"), count((j) => j.group !== "known")]] },
    { key: "area", label: t("jobs.filters.area"), options: [["all", t("jobs.filters.all")], ...(["near", "ok", "edge", "unknown"] as const).map((a): Option => [a, t(`tiers.${a}`), count((j) => j.tier === a)]).filter((o) => o[2])] },
    days,
    { key: "source", label: t("jobs.filters.source"), options: [["all", t("jobs.filters.all")], ...sources.map((s): Option => [s, SOURCE_NAMES[s] ?? t(`jobs.filters.${s}`)])] },
    { key: "closing", label: t("jobs.filters.closing"), options: [["all", t("jobs.filters.all")], ["week", t("jobs.filters.thisWeek")]] },
    { key: "sort", label: t("jobs.filters.sort"), options: [["fit", t("jobs.filters.byFit")], ["new", t("jobs.filters.byNew")]] },
  ];
}

// A found job ranked on its own, its button turning from the click until its score is in: the server ranks one
// run at a time and puts a job asked for meanwhile next (server.ts), so the button turns while any ranking runs, or
// for a moment after the click before that ranking shows. A job that couldn't be ranked (its page wouldn't open)
// stops turning once no ranking runs. Kept for the visit, so leaving the page and coming back keeps it turning.
const rankAsked = new Map<string, number>();
export function useRankOne() {
  const { s, refresh, err, say } = useApp();
  const [, redraw] = useState(0);
  const running = s.sessions.some((x) => x.title === RANK && x.status === "running");
  const busy = (key: string) => {
    const at = rankAsked.get(key);
    return at !== undefined && (running || Date.now() - at < 8000);
  };
  // Asked once more, so the moment after the click ends and the button settles, as no refresh may come by then.
  useEffect(() => {
    if (!rankAsked.size) return;
    const timer = setTimeout(() => redraw((n) => n + 1), 8200);
    return () => clearTimeout(timer);
  });
  const rank = (key: string) => {
    rankAsked.set(key, Date.now());
    redraw((n) => n + 1);
    api("rank", { keys: [key] }).then(() => refresh()).catch((e) => {
      rankAsked.delete(key);
      redraw((n) => n + 1);
      say(err(e));
    });
  };
  return { busy, rank };
}

// My jobs (views/saved-serious.tsx): the three lists, all the jobs found, the jobs the user saved and the collected
// jobs, the open list's filters and its rows, on the state kept here. The open list is the page's own, not the
// address's (which stays /saved): all the jobs found, unless an address from a link names another, and changed only
// by the page, so saving or removing a job never switches it.
export type SavedTab = "found" | "mine" | "loot";
export function SavedJobs() {
  const { s, arg } = useApp();
  const mine = s.saved ?? [];
  const found = useMemo(() => pipFound(s.jobs) as Found[], [s.jobs]);
  const loot = useMemo(() => treasure(found, firmScore, { studentJobs: s.settings.studentJobs }), [found, s.settings.studentJobs]);
  const [tab, setTab] = useState<SavedTab>(arg === "mine" || arg === "loot" ? arg : "found");
  const [room, setRoom] = useState<Room>("gold");
  const [, redraw] = useState(0);
  // The list the search and filters are for: the collected jobs have none of their own, so they keep the found list's.
  const list = tab === "mine" ? "mine" : "found";
  const f = filtersKept[list];
  const change = (next: Filters) => { filtersKept[list] = next; redraw((n) => n + 1); };
  const clear = () => change({ ...(list === "mine" ? MINE_DEFAULT : NO_FILTERS) });
  const filters = useFilters(list, found, loot);
  const shown = list === "found" ? foundShown(found, loot, f).length : filterMine(mine, f).length;
  const haul = useMemo(() => new Set(ROOMS.flatMap((r) => loot.rooms[r].map((j) => j.key))).size, [loot]);
  useLayoutEffect(() => { if (location.pathname !== "/saved") history.replaceState(null, "", "/saved"); }, []);
  return <SavedSerious tab={tab} onTab={setTab} room={room} onRoom={setRoom} f={f} onChange={change} onClear={clear} filters={filters} found={found} loot={loot} haul={haul} shown={shown} />;
}
