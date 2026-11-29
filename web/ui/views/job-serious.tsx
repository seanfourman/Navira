// A job's own page (Sean 2026-11-28, the remaining pages board in user/mockups/navira-redesign:
// job option ב "תאים בצבע", and its states option ב). Read, it opens as the home page does: the title large with
// applying beside it as the next step, then four flat colour cells with what matters for the decision (the score, the
// pay, the workplace and the date to apply by), then a part each for how well it fits, the skills it asks for, its
// details and the posting in its own words. Every other state speaks in one colour cell under the job's line: the AI at
// work in black, a page that couldn't be read in yellow, a job not found in blue, the program to start again in green;
// loading is a large flower on the paper. The job is read with views/job.tsx's hooks: its reading, polling and AI
// analysis; applying, saving and the way back are the lists' own.
import React, { useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { Icon, safeUrl, Words } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { buildIn } from "../build-in";
import { shortTitle } from "../job-title";
import { placeShown } from "../places";
import { unnamed } from "../employer";
import { bandOf, daysTo, JobActions, postedAgo, useSave } from "./jobs";
import {
  aiFailed, autoParts, basicsOf, Blocks, CURRENCY, experienceText, fullDate, isClosedKept, isRead, notReadWhy, partTone, postingDir,
  RAW_LINES, sourceName, useJobView, type Auto, type Basics, type Salary, type Skill, type View,
} from "./job";

type T = ReturnType<typeof useApp>["t"];
type Job = Basics & { date: string };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// A wait shorter than this was never seen (build-in.ts counts it so too): what comes after it only fades in.
const SEEN_WAIT = 250;
// The arrow at the end of the AI's pill, pointing the way the page reads (serious-job.css turns it in Hebrew).
const ARROW = <svg className="sjb-arr" viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9h31M24 2l8 7-8 7" /></svg>;

// Navira's flower standing still, the AI's mark: its eight leaves in the AI's colours.
const LEAF = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
const COLOURS = ["var(--sky-1)", "var(--sky-2)", "var(--sky-3)", "var(--sky-4)", "var(--sky-5)", "var(--sky-6)", "var(--primary)", "var(--sky-3)"];
function Flower({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      {COLOURS.map((colour, i) => {
        const a = (i * Math.PI) / 4;
        return <path key={i} d={LEAF} fill={colour} transform={`translate(${(50 + 6 * Math.sin(a)).toFixed(2)} ${(50 - 6 * Math.cos(a)).toFixed(2)}) rotate(${i * 45}) scale(${i % 2 ? 1.05 : 1.45})`} />;
      })}
    </svg>
  );
}

// The cells' line drawings, in white on their colour (the board's): money, a building, a calendar with a tick, a page
// whose lines didn't come out, a page lost under a magnifier, a computer starting again, and a sign taken down. Each
// stroke has a length of 1, so the page's build draws it in (build-in.ts); a dashed one says its dashes in that length.
type Stroke = string | [string, string];
const DRAWINGS: Record<string, Stroke[]> = {
  pay: ["M10 20h52a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V22a2 2 0 0 1 2-2z", "M43 36a7 7 0 1 1-14 0a7 7 0 1 1 14 0z", "M16 28v16", "M56 28v16"],
  place: ["M12 62V22h26v40", "M38 34h22v28", "M8 62h56", "M19 30h4M27 30h4M19 39h4M27 39h4M19 48h4M27 48h4M45 42h8M45 50h8"],
  deadline: ["M12 16h48a2 2 0 0 1 2 2v42a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V18a2 2 0 0 1 2-2z", "M10 28h52", "M24 10v12M48 10v12", "M27 45l6 6 12-12"],
  page: ["M18 6h26l12 12v48H18z", "M44 6v12h12", "M26 30h22", ["M26 39h8M40 39h8", "0.094 0.3125"], ["M26 48h16", "0.094 0.3125"], ["M26 57h10", "0.15 0.5"]],
  lost: [["M14 6h26l12 12v14", "0.035 0.088"], ["M14 6v58h18", "0.026 0.066"], "M57 46a11 11 0 1 1-22 0a11 11 0 1 1 22 0z", "M54 54l11 11"],
  restart: ["M12 14h48v32H12z", "M4 56h64l-6-10H10z", "M42 30a6 6 0 1 1-2.4-4.8", "M40.5 21.5l-1 4 4 .8"],
  closed: ["M36 8v10", "M14 30l22-12 22 12", "M12 30h48a2 2 0 0 1 2 2v26a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V32a2 2 0 0 1 2-2z", "M22 45h28"],
};
function Drawing({ kind, className = "" }: { kind: keyof typeof DRAWINGS; className?: string }) {
  return (
    <svg className={`s-draw sjb-draw ${className}`} viewBox="0 0 72 72" aria-hidden="true">
      {DRAWINGS[kind].map((s) => (typeof s === "string" ? <path key={s} d={s} pathLength={1} /> : <path key={s[0]} d={s[0]} pathLength={1} strokeDasharray={s[1]} />))}
    </svg>
  );
}

const initialOf = (name: string) => [...name.trim()].find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? "?";
const capital = (s: string) => (s ? `${s[0].toUpperCase()}${s.slice(1)}` : s);

// The employer's name, or one plain word in a lighter grey where the posting doesn't name it (ui/employer.ts), what was
// written there kept as its hover text.
function Company({ name }: { name: string }) {
  const { t } = useApp();
  if (unnamed(name)) return <span className="sjb-co unnamed" title={name?.trim() || undefined}>{t("serious.job.unnamed")}</span>;
  return <span className="sjb-co"><bdi>{name}</bdi></span>;
}

// ---------- the facts, as the page words them ----------

// The years it asks for, as a phrase in the line under the title ("0 עד 2 שנות ניסיון").
function yearsPhrase([min, max]: [number | null, number | null], t: T) {
  if (!min && !max) return t("serious.job.sumYears.none");
  if (min !== null && max !== null) return min === max ? (min === 1 ? t("serious.job.sumYears.one") : t("serious.job.sumYears.exact", { n: min })) : t("serious.job.sumYears.range", { min, max });
  if (min !== null) return min === 1 ? t("serious.job.sumYears.oneUp") : t("serious.job.sumYears.min", { min });
  return t("serious.job.sumYears.max", { max: max ?? 0 });
}
// The years as a fact, "0 עד 2 שנים": a range in words, the rest as experienceText (views/job.tsx) puts them.
const yearsFact = (years: [number | null, number | null], t: T) =>
  years[0] !== null && years[1] !== null && years[0] !== years[1] && (years[0] || years[1]) ? t("serious.job.yearsRange", { min: years[0], max: years[1] }) : experienceText(years, t);

// The pay, its range in words with the currency's sign on each end ("₪14,000 עד ₪18,000"), or as the posting wrote it.
function payText(s: Salary, t: T, lang: string) {
  if (s.text) return s.text;
  const n = (v: number) => new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-GB").format(v);
  const sign = CURRENCY[String(s.currency ?? "").toUpperCase()] ?? s.currency ?? "";
  if (s.min && s.max && s.min !== s.max) return t("serious.job.payRange", { min: `${sign}${n(s.min)}`, max: `${sign}${n(s.max)}` });
  return `${sign}${n(s.min ?? s.max ?? 0)}`;
}

// Every fact the posting gives, each with its key, name and words, in the order a careers page lists them.
function factsOf(view: View, t: T, lang: string): [string, string, string][] {
  const f = view.posting.facts;
  const rows: [string, string, string][] = [];
  if (f.employment) rows.push(["employment", t("job.facts.employment"), t(`job.employment.${f.employment}`)]);
  if (f.workMode) rows.push(["workMode", t("job.facts.workMode"), f.workMode === "hybrid" && f.officeDays ? t("job.workMode.days", { n: f.officeDays }) : t(`job.workMode.${f.workMode}`)]);
  if (f.experience) rows.push(["experience", t("job.facts.experience"), yearsFact(f.experience, t)]);
  if (f.level) rows.push(["level", t("job.facts.level"), t(`job.level.${f.level}`)]);
  if (f.posted) rows.push(["posted", t("job.facts.posted"), fullDate(f.posted, lang)]);
  if (f.deadline) rows.push(["deadline", t("job.facts.deadline"), fullDate(f.deadline, lang)]);
  if (f.salary) rows.push(["salary", t("job.facts.salary"), payText(f.salary, t, lang)]);
  if (f.jobNumber && f.jobNumber.length <= 24) rows.push(["jobNumber", t("job.facts.jobNumber"), f.jobNumber]);
  const source = sourceName(view.job.portal, view.job.url, t);
  if (source) rows.push(["source", t("job.facts.source"), source]);
  return rows;
}

// The line under the title: the kind of job, its level and years; its number and where it was found; when it was posted.
// Only what the posting gives, so a sentence with nothing in it isn't there.
function summaryOf(view: View, t: T, lang: string) {
  const f = view.posting.facts;
  const kind = f.employment ? t(`job.employment.${f.employment}`) : "";
  const levelWord = f.level ? t(`job.level.${f.level}`) : "";
  const level = lang === "he" ? levelWord : levelWord.toLowerCase();
  const what = kind && level ? t("serious.job.sumKindLevel", { kind, level }) : kind || (level ? t("serious.job.sumLevel", { level }) : "");
  const source = sourceName(view.job.portal, view.job.url, t);
  // A Hebrew name joins the letter before it ("באתר החברה"); a Latin one stands a space away ("ב LinkedIn").
  const site = lang === "he" ? (/^[֐-׿]/.test(source) ? source : ` ${source}`) : source.replace(/^The /, "the ");
  return [
    [what, f.experience ? yearsPhrase(f.experience, t) : ""],
    [f.jobNumber && f.jobNumber.length <= 24 ? t("serious.job.sumNumber", { n: f.jobNumber }) : "", source ? t("serious.job.sumFound", { site }) : ""],
    [f.posted ? t("serious.job.sumPosted", { date: fullDate(f.posted, lang) }) : ""],
  ].map((parts) => parts.filter(Boolean).join(", ")).filter(Boolean).map((line) => `${capital(line)}.`);
}

// When the date to apply by comes, in words.
function closesIn(days: number | null, t: T) {
  if (days === null) return "";
  if (days < 0) return t("serious.job.closesPast");
  return days === 0 ? t("serious.job.closesToday") : days === 1 ? t("serious.job.closesTomorrow") : t("serious.job.closesIn", { n: days });
}

// ---------- the page read ----------

// That the user applied, or has a draft for it, from the applications: a short line with its status and the way to them.
function AppliedNote({ applied }: { applied: NonNullable<View["applied"]> }) {
  const { t, lang } = useApp();
  const draft = applied.status === "drafted";
  const date = fullDate(applied.date, lang);
  const status = draft ? "drafted" : applied.status && applied.status !== "applied" ? applied.status : "";
  return (
    <p className="sjb-applied">
      <Icon name={draft ? "file" : "check"} />
      <span>{draft ? t("job.applied.draft") : date ? t("serious.job.applied", { date }) : t("job.applied.done")}</span>
      {status && <span className={`sjb-st ${status}`}>{t(`status.${status}`)}</span>}
      <a href="/apps">{t("job.applied.see")}</a>
    </p>
  );
}

// Applying as the next step, the green pill, with saving and opening it on its site under it as two small ones, and
// under them whether the user applied.
function NextStep({ job, applied }: { job: Job; applied: View["applied"] }) {
  const { t, start } = useApp();
  const { isSaved, toggle } = useSave();
  const href = safeUrl(job.url);
  const on = isSaved(job.url);
  if (!href && !applied) return null;
  return (
    <div className="sjb-next">
      {href && <>
        <p className="sjb-kicker">{t("serious.job.next")}</p>
        <button type="button" className="s-pill on sjb-apply" onClick={() => start(`/apply ${job.url}`)}><Icon name="apply" />{t("jobs.apply")}</button>
        <div className="sjb-pair">
          <button type="button" className={`s-pill sjb-po ${on ? "saved" : ""}`} aria-pressed={on} onClick={() => toggle(job)}>
            <Icon name="saved" filled={on} /><span key={String(on)} className="sjb-swap">{on ? t("jobs.savedOne") : t("jobs.save")}</span>
          </button>
          <a className="s-pill sjb-po op" href={href} target="_blank" rel="noopener noreferrer"><Icon name="open" />{t("jobs.open")}</a>
        </div>
      </>}
      {applied && <AppliedNote applied={applied} />}
    </div>
  );
}

// The opening: the employer, the place and how long ago in a small line, the title very large, the line of its facts in
// grey, and the next step at its side.
function Hero({ view, job }: { view: View; job: Job }) {
  const { t, lang } = useApp();
  const place = view.job.location ? placeShown(view.job.location, lang) : "";
  const posted = view.posting.facts.posted ?? job.date;
  const summary = summaryOf(view, t, lang);
  return (
    <header className="sjb-hero">
      <div className="sjb-hero-text">
        <p className="sjb-line">
          <Company name={view.job.company} />
          {place && <><i aria-hidden="true">·</i><bdi>{place}</bdi></>}
          {posted && <><i aria-hidden="true">·</i><span>{postedAgo(posted, t)}</span></>}
        </p>
        <h1 className="sjb-title"><bdi>{shortTitle(view.job.title, view.job)}</bdi></h1>
        {summary.length > 0 && <p className="sjb-sum">{summary.map((line, i) => <React.Fragment key={i}>{i ? " " : ""}<Words text={line} /></React.Fragment>)}</p>}
      </div>
      <NextStep job={job} applied={view.applied} />
    </header>
  );
}

// Above the level searched for: why it isn't on the list, over the cells.
function Above({ level }: { level: View["level"] }) {
  const { t } = useApp();
  if (level?.verdict !== "FAIL") return null;
  return <p className="sjb-note" role="note"><Icon name="minus" />{level.why === "senior" ? t("job.above.senior") : t("job.above.years", { n: level.years ?? 3 })}</p>;
}

// A colour cell: its label, its drawing, and its words at its foot.
function Cell({ tone, label, drawing, title, meta, titleClass = "" }: { tone: string; label: string; drawing: keyof typeof DRAWINGS; title: string; meta: string; titleClass?: string }) {
  return (
    <div><div className={`s-cell ${tone}`}>
      <div className="s-cell-top"><span className="s-label s-dot">{label}</span></div>
      <Drawing kind={drawing} />
      <div><h3 className={titleClass}><Words text={title} /></h3>{meta && <p className="s-cell-meta"><Words text={meta} /></p>}</div>
    </div></div>
  );
}

// The four cells, each only when the posting gives what it says: the score (the AI's in black with the flower, or before
// it the automatic one on a light cell), the pay in blue, the workplace in yellow, and the date to apply by in green.
function Cells({ view }: { view: View }) {
  const { t, s, lang } = useApp();
  const f = view.posting.facts;
  const cells: React.ReactNode[] = [];
  if (view.match) {
    const band = bandOf(view.match.score);
    cells.push(
      <div key="ai"><div className="s-cell s-black sjb-ai-cell">
        <div className="s-cell-top"><span className="sjb-ai"><Flower className="sjb-fl-mark" />{t("serious.job.aiScore")}</span></div>
        <Flower className="sjb-fl-big" />
        <div>
          <div className="sjb-big" role="img" aria-label={t("jobs.score", { n: view.match.score })}><b aria-hidden="true">{view.match.score}</b><h3 aria-hidden="true">{t(`job.bands.${band}`)}</h3></div>
          <p className="s-cell-meta">{t("job.match.note")}</p>
        </div>
      </div></div>,
    );
  } else if (view.auto) {
    cells.push(
      <div key="auto"><div className="s-cell light sjb-auto-cell">
        <div className="s-cell-top"><span className="sjb-kind">{t("serious.job.autoScore")}</span></div>
        <div>
          <div className="sjb-big" role="img" aria-label={t("jobs.score", { n: view.auto.score })}><b aria-hidden="true">{view.auto.score}</b><h3 aria-hidden="true">{t(`job.bands.${bandOf(view.auto.score)}`)}</h3></div>
          <p className="s-cell-meta">{t("job.auto.note")}</p>
        </div>
      </div></div>,
    );
  }
  if (f.salary) {
    const per = f.salary.unit && ["hour", "day", "week", "month", "year"].includes(f.salary.unit) ? t(`job.per.${f.salary.unit}`) : "";
    cells.push(<Cell key="pay" tone="s-blue" label={t("job.facts.salary")} drawing="pay" title={payText(f.salary, t, lang)} titleClass={f.salary.text ? "" : "sjb-pay"}
      meta={per ? capital(t("serious.job.payAs", { per })) : t("serious.job.payAsNone")} />);
  }
  const place = view.job.location ? placeShown(view.job.location, lang) : "";
  const mode = f.workMode ? (f.workMode === "hybrid" && f.officeDays ? t("job.workMode.days", { n: f.officeDays }) : t(`job.workMode.${f.workMode}`)) : "";
  const tier = view.auto && s.settings.areas?.length ? t(`serious.job.area.${view.auto.tier}`) : "";
  const area = tier.startsWith("serious.") ? "" : tier;
  if (mode || place) cells.push(<Cell key="place" tone="s-yellow light" label={t("job.facts.workMode")} drawing="place" title={mode || place} meta={[mode ? place : "", area].filter(Boolean).join(", ")} />);
  if (f.deadline) cells.push(<Cell key="deadline" tone="s-green" label={t("job.facts.deadline")} drawing="deadline" title={fullDate(f.deadline, lang)} meta={closesIn(daysTo(f.deadline), t)} />);
  if (!cells.length) return null;
  return <div className="s-cells sjb-cells" style={{ "--n": Math.max(cells.length, 2) } as React.CSSProperties}>{cells}</div>;
}

// A part's head: its name large, and a word about it at the line's other end.
function Sec({ title, side }: { title: string; side?: React.ReactNode }) {
  return <div className="sjb-sec"><h2>{title}</h2>{side && <p>{side}</p>}</div>;
}

// Asking the AI: an outlined pill with the flower, turning to ink under the pointer, and under it what it gives, or why
// its last try gave nothing.
function Ask({ title, note, failed, onClick }: { title: string; note: string; failed: boolean; onClick: () => void }) {
  return (
    <div className="sjb-ask-wrap" aria-live="polite">
      <button type="button" className="sjb-ask" onClick={onClick}><Flower className="sjb-fl-ask" />{title}{ARROW}</button>
      <p className={`sjb-ask-note ${failed ? "failed" : ""}`} role={failed ? "alert" : undefined}>{failed && <Icon name="warn" />}<span>{note}</span></p>
    </div>
  );
}

// How the automatic score is made: its four parts, each with a bar that grows to its share.
function Parts({ auto }: { auto: Auto }) {
  const { t, s, lang } = useApp();
  return (
    <dl className="sjb-parts">
      {autoParts(auto, t, lang, Boolean(s.settings.areas?.length)).map(([name, value, part]) => (
        <div key={name} className={partTone(part)}>
          <dt>{name}</dt>
          <dd><Words text={value} /></dd>
          <span className="sjb-bar" aria-hidden="true"><i style={{ inlineSize: `${Math.round(part * 100)}%` }} /></span>
        </div>
      ))}
    </dl>
  );
}

// Numbered rows: why it fits, each with a tick, or what's missing, each with a dash.
function Rows({ label, items, good }: { label: string; items: string[]; good: boolean }) {
  return (
    <div>
      <p className="sjb-lh">{label}</p>
      <ul className={`sjb-rows ${good ? "good" : "gap"}`}>
        {items.map((x, i) => <li key={i}><b>{String(i + 1).padStart(2, "0")}</b><span><Words text={x} /></span><Icon name={good ? "check" : "minus"} /></li>)}
      </ul>
    </div>
  );
}

// How well it fits. Scored by the AI: a line for a place or a language check that didn't pass, then why it fits and
// what's missing side by side. Not yet: what the automatic score is made of, and the AI's pill, which has the AI read the
// job (only when asked).
function Fit({ view, onAnalyze }: { view: View; onAnalyze: () => void }) {
  const { t } = useApp();
  const m = view.match;
  if (!m) {
    const why = aiFailed(view, t);
    return (
      <section className="sjb-part">
        <Sec title={t("job.match.title")} side={t(view.auto ? "serious.job.autoSide" : "serious.job.fitSide")} />
        <div className="sjb-auto">
          {view.auto && <Parts auto={view.auto} />}
          <Ask title={t(view.aiError ? "job.match.again" : "job.match.rank")} note={why || t("job.match.rankNote")} failed={Boolean(why)} onClick={onAnalyze} />
        </div>
      </section>
    );
  }
  const gate = (which: "location" | "language", verdict: string) => verdict !== "PASS" && (
    <p key={which} className={`sjb-gate ${verdict === "FAIL" ? "bad" : ""}`}>
      <Icon name="warn" /><span>{t(`job.gates.${which}${verdict === "FAIL" ? "" : "Flag"}`)}{which === "language" && m.languageNote ? `: ${m.languageNote}` : ""}</span>
    </p>
  );
  const both = m.strengths.length > 0 && m.gaps.length > 0;
  return (
    <section className="sjb-part" aria-label={t("job.match.title")}>
      <Sec title={t("job.match.title")} side={t("serious.job.fitSide")} />
      {gate("location", m.location)}{gate("language", m.language)}
      {(m.strengths.length > 0 || m.gaps.length > 0) && (
        <div className={`sjb-two ${both ? "" : "one"}`}>
          {m.strengths.length > 0 && <Rows label={t("job.match.why")} items={m.strengths} good />}
          {m.gaps.length > 0 && <Rows label={t("job.match.gaps")} items={m.gaps} good={false} />}
        </div>
      )}
    </section>
  );
}

// The skills it asks for, the required ones and the advantages side by side, each saying whether the profile shows it.
function Asks({ skills }: { skills: Skill[] }) {
  const { t } = useApp();
  if (!skills.length) return null;
  const must = skills.filter((k) => k.must);
  const plus = skills.filter((k) => !k.must);
  const list = (label: string, items: Skill[]) => (
    <div>
      <p className="sjb-lh">{label}</p>
      <ul className="sjb-skills">
        {items.map((k) => (
          <li key={k.name} className={k.have ? "have" : ""}>
            <bdi>{k.name}</bdi>
            <span>{k.have ? <><Icon name="check" />{t("serious.job.have")}</> : t("serious.job.notHave")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section className="sjb-part">
      <Sec title={t("job.skills.title")} side={skills.some((k) => k.have) ? <span className="sjb-key"><Icon name="check" />{t("job.skills.key")}</span> : null} />
      <div className={`sjb-two ${must.length && plus.length ? "" : "one"}`}>
        {must.length > 0 && list(t("serious.job.must"), must)}
        {plus.length > 0 && list(t("serious.job.plus"), plus)}
      </div>
    </section>
  );
}

// Its details in a row of columns: those the cells don't already show (the pay, the workplace and the date to apply by
// are there when the posting gives them).
function FactsRow({ view }: { view: View }) {
  const { t, lang } = useApp();
  const rows = factsOf(view, t, lang).filter(([key]) => !["workMode", "deadline", "salary"].includes(key));
  if (!rows.length) return null;
  return (
    <section className="sjb-part">
      <Sec title={t("serious.job.facts")} side={t("serious.job.factsSide")} />
      {/* A third of the row at the least, so one or two facts don't stretch across the page. */}
      <dl className="sjb-facts" style={{ "--n": Math.max(rows.length, 3) } as React.CSSProperties}>
        {rows.map(([key, name, value]) => <div key={key}><dt>{name}</dt><dd><Words text={value} /></dd></div>)}
      </dl>
    </section>
  );
}

// The posting in its own words: its parts in two columns, each under its heading. Before the AI has read it, the page's
// words as they came, under a note that they aren't tidied yet, fading out, and the rest on asking ("להמשך הקריאה"),
// unrolling down. kept: what a closed job kept, in one column beside its facts.
function About({ posting, kept = false }: { posting: View["posting"]; kept?: boolean }) {
  const { t } = useApp();
  const [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const from = useRef(0);
  const { lines, sections } = posting;
  const raw = !sections.length && posting.source === "page";
  const cut = raw && !all && lines.length > RAW_LINES;
  // The rest unrolls down from where the cut ended.
  useLayoutEffect(() => {
    const el = box.current;
    if (!all || !el || !from.current || still() || typeof el.animate !== "function") return;
    el.animate([{ height: `${from.current}px`, overflow: "hidden" }, { height: `${el.scrollHeight}px`, overflow: "hidden" }], { duration: 520, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    from.current = 0;
  }, [all]);
  if (!lines.length) return null;
  const shown = cut ? lines.slice(0, RAW_LINES) : lines;
  const dir = postingDir(posting);
  const words = sections.length ? sections.map((s, i) => (
    <section key={i} className="sjb-desc-part">
      {s.title && <h3 dir="auto">{s.title.replace(/\s*[:：]\s*$/, "")}</h3>}
      <Blocks lines={lines.slice(s.from, s.to + 1)} list={s.list} />
    </section>
  )) : <Blocks lines={shown} />;
  const more = () => { from.current = box.current?.offsetHeight ?? 0; setAll(true); };
  const rawText = (
    <>
      <p className="sjb-raw-note"><Icon name="minus" />{t("job.rawNote")}</p>
      <div ref={box} className={`sjb-desc sjb-raw-text ${cut ? "cut" : ""}`} dir={dir}>{words}</div>
      {cut && <button type="button" className="sjb-more" onClick={more}>{t("job.rawMore")}<Icon name="down" /></button>}
    </>
  );
  if (kept) return <><h2 className="sjb-kept-h">{t("job.about")}</h2>{raw ? rawText : <div className="sjb-desc kept" dir={dir}>{words}</div>}</>;
  if (raw) {
    return (
      <section className="sjb-raw">
        <div><p className="sjb-cap">{t("serious.job.rawCap")}</p><h2>{t("job.about")}</h2></div>
        <div>{rawText}</div>
      </section>
    );
  }
  return (
    <section className="sjb-part">
      <Sec title={t("job.about")} side={t("serious.job.aboutSide")} />
      <div className="sjb-desc two" dir={dir}>{words}</div>
    </section>
  );
}

// ---------- the page's other states ----------

// The job as its row had it, over a state: the employer's initial in a thin ring, the employer and place, the title,
// how long ago it was posted and whether it closes soon, and its round buttons (save, open, apply), unless it is closed.
function StateHead({ view, basics, actions }: { view: View | null; basics?: Basics; actions: boolean }) {
  const { t, lang } = useApp();
  const job = view?.job ?? { ...basics!, key: "", portal: "", status: "" };
  const posted = view?.posting.facts.posted ?? basics?.date;
  const days = daysTo(view?.posting.facts.deadline);
  const place = job.location ? placeShown(job.location, lang) : "";
  return (
    <header className="sjb-head">
      <span className="sjb-ini" aria-hidden="true">{initialOf((!unnamed(job.company) && job.company) || job.title || "?")}</span>
      <div className="sjb-head-text">
        <p className="sjb-head-co"><Company name={job.company} />{place && <><i aria-hidden="true">·</i><bdi>{place}</bdi></>}</p>
        <h1><bdi>{shortTitle(job.title, job)}</bdi></h1>
        <div className="sjb-chips">
          {posted && <span className="sjb-chip">{postedAgo(posted, t)}</span>}
          {days !== null && days >= 0 && days <= 7 && (
            <span className="sjb-chip warn">{days === 0 ? t("jobs.flags.closesToday") : days === 1 ? t("jobs.flags.closesTomorrow") : t("jobs.flags.closesIn", { n: days })}</span>
          )}
        </div>
      </div>
      {actions && <JobActions job={{ url: job.url, title: job.title, company: job.company, location: job.location, date: basics?.date ?? posted ?? "" }} />}
    </header>
  );
}

// While the page is opened: the flower large on the paper, what is happening, and grey bars where the page will be.
// While the AI reads it: the same words in a black cell, the flower turning in it.
function Waiting({ stage }: { stage: "page" | "ai" }) {
  const { t } = useApp();
  if (stage === "ai") {
    return (
      <div className="sjb-frame"><div className="sjb-ai-wait" aria-live="polite">
        <FlowerLoader size={104} />
        <div><span className="s-label s-dot">{t("serious.job.aiLabel")}</span><strong>{t("job.reading.ai")}</strong><small>{t("job.reading.note")}</small></div>
      </div></div>
    );
  }
  return (
    <div className="sjb-frame"><div className="sjb-wait" aria-live="polite">
      <FlowerLoader size={112} />
      <strong>{t("job.reading.page")}</strong>
      <small>{t("job.reading.note")}</small>
      <div className="sjb-skel" aria-hidden="true">
        <div><i className="h" style={{ width: "30%" }} /><i className="chip" /><i className="chip" /><i className="chip" /><i className="chip" /><i className="h g" style={{ width: "18%" }} /><i style={{ width: "94%" }} /><i style={{ width: "86%" }} /><i style={{ width: "60%" }} /></div>
        <div><i className="pill" /><i className="g" /><i /><i /></div>
      </div>
    </div></div>
  );
}

// A state said in one colour cell: its label, a large thin line, the words under it, its actions, and its drawing.
function StateCell({ tone, label, title, text, drawing, children }: { tone: string; label: string; title: string; text?: string; drawing: keyof typeof DRAWINGS; children?: React.ReactNode }) {
  return (
    <div className="sjb-frame"><div className={`sjb-cell ${tone}`}>
      <div>
        <span className="s-label s-dot">{label}</span>
        <div>
          <h2>{title}</h2>
          {text && <p>{text}</p>}
          {children && <div className="sjb-acts">{children}</div>}
        </div>
      </div>
      <Drawing kind={drawing} className="big" />
    </div></div>
  );
}

// Opening the job on its site, as a pill: in ink on a light cell, outlined on a dark one.
function OpenOnSite({ url, ink = false }: { url: string; ink?: boolean }) {
  const { t } = useApp();
  if (!safeUrl(url)) return null;
  return <a className={`s-pill ${ink ? "sjb-ink" : "sjb-out"} op`} href={url} target="_blank" rel="noopener noreferrer"><Icon name="open" />{t("job.notRead.open")}</a>;
}

// A posting that couldn't be read: why, in yellow, with the way to its page on its site and a try again. Closed on its
// site with nothing kept of it: a black line saying so, and the way to its page.
function NotRead({ view, onAgain }: { view: View; onAgain: () => void }) {
  const { t } = useApp();
  if (view.posting.status === "expired") {
    return (
      <div className="sjb-frame"><div className="sjb-band gone">
        <Drawing kind="closed" /><p>{t("job.notRead.closed")}</p><OpenOnSite url={view.job.url} />
      </div></div>
    );
  }
  return (
    <StateCell tone="s-yellow light" label={t("serious.job.notReadLabel")} title={t("job.notRead.title")} text={notReadWhy(view, t)} drawing="page">
      <OpenOnSite url={view.job.url} ink />
      <button type="button" className="s-pill sjb-out again" onClick={onAgain}><Icon name="refresh" />{t("job.notRead.again")}</button>
    </StateCell>
  );
}

// Closed on its site, with its words kept from before: a black line saying so, then what was kept, the skills and the
// words in the main column and every fact beside them, with no way to apply and no score.
function Closed({ view }: { view: View }) {
  const { t, lang } = useApp();
  const skills = view.posting.skills;
  const facts = factsOf(view, t, lang);
  return (
    <>
      <div className="sjb-band" role="note"><Drawing kind="closed" /><p>{t("job.closedNote")}</p></div>
      <div className="sjb-kept">
        <div>
          {skills.length > 0 && <>
            <h2 className="sjb-kept-h">{t("job.skills.title")}</h2>
            <ul className="sjb-kept-skills">
              {skills.map((k) => (
                <li key={k.name} className={`${k.have ? "have" : ""} ${k.must ? "must" : ""}`}>
                  {k.have && <Icon name="check" />}<bdi>{k.name}</bdi>{!k.must && <small>{t("job.skills.plus")}</small>}
                </li>
              ))}
            </ul>
          </>}
          <About posting={view.posting} kept />
        </div>
        {facts.length > 0 && <dl className="sjb-kept-facts">{facts.map(([key, name, value]) => <div key={key}><dt>{name}</dt><dd><Words text={value} /></dd></div>)}</dl>}
      </div>
    </>
  );
}

// The page goes from state to state as it is read: the first page after a wait that was seen (the flower) builds itself
// in, its frame and then its words (build-in.ts); any other change fades in quickly. The AI's black cell, asked for from
// far down the page, is brought into sight, as the page above it is all that is left.
function useEntrance(root: React.RefObject<HTMLElement>, phase: string) {
  const was = useRef({ phase, since: performance.now() });
  useLayoutEffect(() => {
    const before = was.current;
    if (before.phase === phase) return;
    was.current = { phase, since: performance.now() };
    if (phase === "wait-ai") document.getElementById("main")?.scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
    const el = root.current;
    if (!el || still() || typeof el.animate !== "function") return;
    if (before.phase.startsWith("wait") && performance.now() - before.since >= SEEN_WAIT) buildIn(el);
    else el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  }, [phase]);
}

function JobSerious({ id, onBack }: { id: string; onBack: () => void }) {
  const { view, error, outdated, again, analyze } = useJobView(id);
  const basics = basicsOf.get(id);
  const read = isRead(view);
  const closed = isClosedKept(view);
  const missing = !view && !basics && Boolean(error);
  const phase = missing ? "missing" : !view && outdated ? "outdated" : !view || view.reading ? `wait-${view?.reading ?? "page"}` : read ? "read" : closed ? "closed" : "notread";
  const root = useRef<HTMLDivElement>(null);
  useEntrance(root, phase);
  const job = view ? { ...view.job, date: basics?.date ?? view.posting.facts.posted ?? "" } : null;
  return (
    <div className="sjb" ref={root} aria-busy={!view || Boolean(view.reading)}>
      <Back onBack={onBack} />
      {missing ? <Missing />
        : read && view && job ? <>
          <Hero view={view} job={job} />
          <Above level={view.level} />
          <Cells view={view} />
          <Fit view={view} onAnalyze={analyze} />
          <Asks skills={view.posting.skills} />
          <FactsRow view={view} />
          <About posting={view.posting} />
        </> : <>
          {(view || basics) && <StateHead view={view} basics={basics} actions={!closed} />}
          {view?.applied && <AppliedNote applied={view.applied} />}
          {phase === "outdated" ? <Outdated url={basics?.url ?? ""} />
            : !view || view.reading ? <Waiting stage={view?.reading ?? "page"} />
            : closed ? <Closed view={view} />
            : <NotRead view={view} onAgain={again} />}
        </>}
      {error && view && <p className="sjb-error" role="alert"><Icon name="warn" />{error}</p>}
    </div>
  );
}

// The way back to the list the job was opened from, as far down as it was.
function Back({ onBack }: { onBack: () => void }) {
  const { t } = useApp();
  return <button type="button" className="sjb-back" onClick={onBack}><Icon name="back" /><span>{t("job.back")}</span></button>;
}

function Missing() {
  const { t } = useApp();
  return <StateCell tone="s-blue" label={t("serious.job.missingLabel")} title={t("serious.job.missingTitle")} text={t("serious.job.missingText")} drawing="lost" />;
}

// The program on the computer from before job pages: what to do, in green, and the job on its site meanwhile.
function Outdated({ url }: { url: string }) {
  const { t } = useApp();
  return (
    <StateCell tone="s-green" label={t("serious.job.outdatedLabel")} title={t("serious.job.outdatedTitle")} text={t("serious.job.outdatedText")} drawing="restart">
      {safeUrl(url) && <OpenOnSite url={url} />}
    </StateCell>
  );
}

// The page at /job/<id> (JobPage in views/job.tsx switches to it), with the way back.
export function JobPageSerious({ id, onBack }: { id: string; onBack: () => void }) {
  if (id) return <JobSerious key={id} id={id} onBack={onBack} />;
  return <div className="sjb"><Back onBack={onBack} /><Missing /></div>;
}
