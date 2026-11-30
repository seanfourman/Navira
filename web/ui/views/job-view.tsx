// A job's own page. Read, it is the job page board's option 1 "שורת עובדות" (Sean 2026-11-30, the board in
// user/mockups/navira-redesign/pages/jobpage.html): the title large with applying beside it as the next step, then one
// dense line of the facts that matter for the decision between ink rules (the score, the pay, the workplace and the
// date to apply by), colour only in a small square at each, and then a part each, its heading at its side, for how well
// it fits, the skills it asks for, its details and the posting in its own words. Every other state (the job states
// option ב of 2026-11-28) speaks in one colour cell under the job's line: the AI at work in black, a page that couldn't
// be read in yellow, a job not found in blue, the program to start again in green; loading is a large flower on the
// paper. The job is read with views/job.tsx's hooks: its reading, polling and AI analysis; applying, saving and the way
// back are the lists' own.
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
// The arrow at the end of the AI's pill, pointing the way the page reads (navira-job.css turns it in Hebrew).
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

// The states' line drawings, in white on their colour (the board's): a page whose lines didn't come out, a page lost
// under a magnifier, a computer starting again, and a sign taken down. Each stroke has a length of 1, so the page's
// build draws it in (build-in.ts); a dashed one says its dashes in that length.
type Stroke = string | [string, string];
const DRAWINGS: Record<string, Stroke[]> = {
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
  if (unnamed(name)) return <span className="sjb-co unnamed" title={name?.trim() || undefined}>{t("navira.job.unnamed")}</span>;
  return <span className="sjb-co"><bdi>{name}</bdi></span>;
}

// ---------- the facts, as the page words them ----------

// The years it asks for, as a phrase in the line under the title ("0 עד 2 שנות ניסיון").
function yearsPhrase([min, max]: [number | null, number | null], t: T) {
  if (!min && !max) return t("navira.job.sumYears.none");
  if (min !== null && max !== null) return min === max ? (min === 1 ? t("navira.job.sumYears.one") : t("navira.job.sumYears.exact", { n: min })) : t("navira.job.sumYears.range", { min, max });
  if (min !== null) return min === 1 ? t("navira.job.sumYears.oneUp") : t("navira.job.sumYears.min", { min });
  return t("navira.job.sumYears.max", { max: max ?? 0 });
}
// The years as a fact, "0 עד 2 שנים": a range in words, the rest as experienceText (views/job.tsx) puts them.
const yearsFact = (years: [number | null, number | null], t: T) =>
  years[0] !== null && years[1] !== null && years[0] !== years[1] && (years[0] || years[1]) ? t("navira.job.yearsRange", { min: years[0], max: years[1] }) : experienceText(years, t);

// The pay, its range in words with the currency's sign on each end ("₪14,000 עד ₪18,000"), or as the posting wrote it.
function payText(s: Salary, t: T, lang: string) {
  if (s.text) return s.text;
  const n = (v: number) => new Intl.NumberFormat(lang === "he" ? "he-IL" : "en-GB").format(v);
  const sign = CURRENCY[String(s.currency ?? "").toUpperCase()] ?? s.currency ?? "";
  if (s.min && s.max && s.min !== s.max) return t("navira.job.payRange", { min: `${sign}${n(s.min)}`, max: `${sign}${n(s.max)}` });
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
  const what = kind && level ? t("navira.job.sumKindLevel", { kind, level }) : kind || (level ? t("navira.job.sumLevel", { level }) : "");
  const source = sourceName(view.job.portal, view.job.url, t);
  // A Hebrew name joins the letter before it ("באתר החברה"); a Latin one stands a space away ("ב LinkedIn").
  const site = lang === "he" ? (/^[֐-׿]/.test(source) ? source : ` ${source}`) : source.replace(/^The /, "the ");
  return [
    [what, f.experience ? yearsPhrase(f.experience, t) : ""],
    [f.jobNumber && f.jobNumber.length <= 24 ? t("navira.job.sumNumber", { n: f.jobNumber }) : "", source ? t("navira.job.sumFound", { site }) : ""],
    [f.posted ? t("navira.job.sumPosted", { date: fullDate(f.posted, lang) }) : ""],
  ].map((parts) => parts.filter(Boolean).join(", ")).filter(Boolean).map((line) => `${capital(line)}.`);
}

// When the date to apply by comes, in words.
function closesIn(days: number | null, t: T) {
  if (days === null) return "";
  if (days < 0) return t("navira.job.closesPast");
  return days === 0 ? t("navira.job.closesToday") : days === 1 ? t("navira.job.closesTomorrow") : t("navira.job.closesIn", { n: days });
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
      <span>{draft ? t("job.applied.draft") : date ? t("navira.job.applied", { date }) : t("job.applied.done")}</span>
      {status && <span className={`sjb-st ${status}`}>{t(`status.${status}`)}</span>}
      <a href="/apps">{t("job.applied.see")}</a>
    </p>
  );
}

// A small square mark: a white tick on green for what the profile has, an outlined dash for what it doesn't. With a
// label it says so to a screen reader too.
function Tick({ no = false, label }: { no?: boolean; label?: string }) {
  return (
    <span className={`sjb-t ${no ? "no" : ""}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <Icon name={no ? "minus" : "check"} />
    </span>
  );
}

// A row of small squares, the first of them filled: the line of facts' little counts (the reasons for and against,
// the days in the office). They fill one after another as the page comes.
function Bits({ on, of, tone }: { on: number; of: number; tone: "y" | "d" }) {
  return (
    <span className="sjb-bits" aria-hidden="true">
      {Array.from({ length: of }, (_, i) => <i key={i} className={i < on ? tone : ""} style={{ "--i": i } as React.CSSProperties} />)}
    </span>
  );
}

// Applying as the next step, the large green button, with saving and opening it on its site under it side by side, and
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
        <p className="sjb-kicker">{t("navira.job.next")}</p>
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

// Above the level searched for: why it isn't on the list, over the line of facts.
function Above({ level }: { level: View["level"] }) {
  const { t } = useApp();
  if (level?.verdict !== "FAIL") return null;
  return <p className="sjb-note" role="note"><Icon name="minus" />{level.why === "senior" ? t("job.above.senior") : t("job.above.years", { n: level.years ?? 3 })}</p>;
}

// One fact in the line: its key, its share of the line's width, the colour of its small square (and of the bar drawn
// over it under the pointer), its mark and name, its value large, and a short line under it.
type Fact = { key: string; fr: number; acc: string; mark: React.ReactNode; label: string; value: React.ReactNode; sub?: React.ReactNode; nowrap?: boolean };

// The line of facts, each only when the posting gives what it says: the score (the AI's with the flower and its reasons
// for and against as small squares, or before it the automatic one with an outlined square), the pay with a blue
// square, the workplace with a yellow one and its days in the office as squares, and the date to apply by with a green
// one. Their widths are the board's.
function Ledger({ view }: { view: View }) {
  const { t, s, lang } = useApp();
  const f = view.posting.facts;
  const out: Fact[] = [];
  const square = <i className="sjb-sq" aria-hidden="true" />;
  const scored = view.match ?? view.auto;
  if (scored) {
    const n = scored.score;
    const value = <span className="sjb-score" role="img" aria-label={t("jobs.score", { n })}><b aria-hidden="true">{n}</b><small aria-hidden="true">{t(`job.bands.${bandOf(n)}`)}</small></span>;
    if (view.match) {
      const good = view.match.strengths.length;
      const all = good + view.match.gaps.length;
      out.push({ key: "ai", fr: 1.05, acc: "var(--ink)", mark: <Flower className="sjb-fl-mark" />, label: t("navira.job.aiScore"), value,
        sub: all ? <><Bits on={Math.min(good, 10)} of={Math.min(all, 10)} tone="y" /><span>{t("navira.job.reasons", { good, bad: all - good })}</span></> : <span>{t("job.match.note")}</span> });
    } else {
      out.push({ key: "auto", fr: 1.05, acc: "var(--ink-3)", mark: <i className="sjb-sq out" aria-hidden="true" />, label: t("navira.job.autoScore"), value, sub: <span>{t("navira.job.autoSub")}</span> });
    }
  }
  if (f.salary) {
    const per = f.salary.unit && ["hour", "day", "week", "month", "year"].includes(f.salary.unit) ? t(`job.per.${f.salary.unit}`) : "";
    out.push({ key: "pay", fr: 1.3, acc: "var(--sky-3)", mark: square, label: t("job.facts.salary"), value: <span><Words text={payText(f.salary, t, lang)} /></span>, nowrap: !f.salary.text,
      sub: <span>{per ? capital(t("navira.job.payAs", { per })) : t("navira.job.payAsNone")}</span> });
  }
  const place = view.job.location ? placeShown(view.job.location, lang) : "";
  const modeWord = f.workMode ? t(`job.workMode.${f.workMode}`) : "";
  const mode = modeWord.startsWith("job.") ? "" : modeWord;
  const tier = view.auto && s.settings.areas?.length ? t(`navira.job.area.${view.auto.tier}`) : "";
  const area = tier.startsWith("navira.") ? "" : tier;
  const days = f.workMode === "hybrid" && f.officeDays ? Math.max(1, Math.round(f.officeDays)) : 0;
  if (place || mode) {
    const said = [days ? (days === 1 ? t("navira.job.officeDay") : t("navira.job.officeDays", { n: days })) : "", area].filter(Boolean).join(", ");
    out.push({ key: "place", fr: 1, acc: "var(--sky-4)", mark: square, label: t("job.facts.workMode"), value: <span><Words text={[place, mode].filter(Boolean).join(", ")} /></span>,
      sub: said ? <>{days > 0 && <Bits on={Math.min(days, 5)} of={5} tone="d" />}<span>{said}</span></> : undefined });
  }
  if (f.deadline) {
    const when = closesIn(daysTo(f.deadline), t);
    out.push({ key: "deadline", fr: 0.85, acc: "var(--primary)", mark: square, label: t("job.facts.deadline"), value: <span>{fullDate(f.deadline, lang)}</span>, sub: when ? <span>{when}</span> : undefined });
  }
  if (!out.length) return null;
  // Fewer than three facts keep the widths three would have, so one or two don't stretch across the page.
  const cols = [...out.map((c) => `minmax(0, ${c.fr}fr)`), ...Array(Math.max(0, 3 - out.length)).fill("minmax(0, 1fr)")].join(" ");
  return (
    <div className="sjb-ledger" style={{ "--cols": cols } as React.CSSProperties}>
      {out.map((c) => (
        <div key={c.key} className={`sjb-lc ${c.key}`} style={{ "--acc": c.acc } as React.CSSProperties}>
          <p className="sjb-lab">{c.mark}{c.label}</p>
          <div className={`sjb-val ${c.nowrap ? "nowrap" : ""}`}>{c.value}</div>
          {c.sub && <p className="sjb-lsub">{c.sub}</p>}
        </div>
      ))}
    </div>
  );
}

// A part of the page: its name large at its side with a word about it under it, and what it holds beside them.
function Part({ title, side, children }: { title: string; side?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sjb-part">
      <div className="sjb-sec"><h2>{title}</h2>{side && <p>{side}</p>}</div>
      <div className="sjb-body">{children}</div>
    </section>
  );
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

// Numbered rows under their name and count: why it fits, each with a green tick, or what's missing, each with a dash.
function Rows({ label, items, good }: { label: string; items: string[]; good: boolean }) {
  return (
    <div>
      <p className="sjb-lh"><span>{label}</span><span>{items.length}</span></p>
      <ul className={`sjb-rows ${good ? "good" : "gap"}`}>
        {items.map((x, i) => <li key={i}><b>{String(i + 1).padStart(2, "0")}</b><span><Words text={x} /></span><Tick no={!good} /></li>)}
      </ul>
    </div>
  );
}

// How well it fits. Scored by the AI: a line for a place or a language check that didn't pass, then why it fits and
// what's missing side by side. Not yet: what the automatic score is made of, and the AI's button, which has the AI read
// the job (only when asked).
function Fit({ view, onAnalyze }: { view: View; onAnalyze: () => void }) {
  const { t } = useApp();
  const m = view.match;
  const ai = <><Flower className="sjb-fl-mark" />{t("navira.job.fitSide")}</>;
  if (!m) {
    const why = aiFailed(view, t);
    return (
      <Part title={t("job.match.title")} side={view.auto ? t("navira.job.autoSide") : ai}>
        <div className="sjb-auto">
          {view.auto && <Parts auto={view.auto} />}
          <Ask title={t(view.aiError ? "job.match.again" : "job.match.rank")} note={why || t("job.match.rankNote")} failed={Boolean(why)} onClick={onAnalyze} />
        </div>
      </Part>
    );
  }
  const gate = (which: "location" | "language", verdict: string) => verdict !== "PASS" && (
    <p key={which} className={`sjb-gate ${verdict === "FAIL" ? "bad" : ""}`}>
      <Icon name="warn" /><span>{t(`job.gates.${which}${verdict === "FAIL" ? "" : "Flag"}`)}{which === "language" && m.languageNote ? `: ${m.languageNote}` : ""}</span>
    </p>
  );
  const both = m.strengths.length > 0 && m.gaps.length > 0;
  return (
    <Part title={t("job.match.title")} side={ai}>
      {gate("location", m.location)}{gate("language", m.language)}
      {(m.strengths.length > 0 || m.gaps.length > 0) && (
        <div className={`sjb-two ${both ? "" : "one"}`}>
          {m.strengths.length > 0 && <Rows label={t("job.match.why")} items={m.strengths} good />}
          {m.gaps.length > 0 && <Rows label={t("job.match.gaps")} items={m.gaps} good={false} />}
        </div>
      )}
    </Part>
  );
}

// The skills it asks for: a row for the required ones and one for the advantages, each with how many of them the
// profile has, and the skills as square tags, a green tick on those it has and a dashed frame on those it doesn't.
function Asks({ skills }: { skills: Skill[] }) {
  const { t } = useApp();
  if (!skills.length) return null;
  const group = (label: string, items: Skill[]) => items.length > 0 && (
    <div className="sjb-sk">
      <p className="sjb-skl">{label}<b>{t("navira.job.skillsOf", { have: items.filter((k) => k.have).length, n: items.length })}</b></p>
      <ul className="sjb-tags">
        {items.map((k) => (
          <li key={k.name} className={k.have ? "" : "no"}><Tick no={!k.have} label={t(k.have ? "navira.job.have" : "navira.job.notHave")} /><bdi>{k.name}</bdi></li>
        ))}
      </ul>
    </div>
  );
  return (
    <Part title={t("job.skills.title")} side={skills.some((k) => k.have) ? <><Tick />{t("job.skills.key")}</> : null}>
      {group(t("navira.job.must"), skills.filter((k) => k.must))}
      {group(t("navira.job.plus"), skills.filter((k) => !k.must))}
    </Part>
  );
}

// Its details, three to a row: those the line of facts doesn't already show (the pay, the workplace and the date to
// apply by are there when the posting gives them). The job's number in the typewriter letters.
function FactsRow({ view }: { view: View }) {
  const { t, lang } = useApp();
  const rows = factsOf(view, t, lang).filter(([key]) => !["workMode", "deadline", "salary"].includes(key));
  if (!rows.length) return null;
  return (
    <Part title={t("navira.job.facts")} side={t("navira.job.factsSide")}>
      <dl className="sjb-facts">
        {/* A long one (a site's address) takes a whole row on a phone, where two to a row would break it mid word. */}
        {rows.map(([key, name, value]) => <div key={key} className={value.length > 14 ? "wide" : undefined}><dt>{name}</dt><dd className={key === "jobNumber" ? "mono" : ""}><Words text={value} /></dd></div>)}
      </dl>
    </Part>
  );
}

// The posting in its own words: its opening part across the column in larger letters, and the parts after it in two
// columns, each under its heading. Before the AI has read it, the page's words as they came, under a note that they
// aren't tidied yet, fading out, and the rest on asking ("להמשך הקריאה"), unrolling down. kept: what a closed job kept,
// in one column beside its facts.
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
  const part = (s: (typeof sections)[number], i: number) => (
    <section key={i} className="sjb-desc-part">
      {s.title && <h3 dir="auto">{s.title.replace(/\s*[:：]\s*$/, "")}</h3>}
      <Blocks lines={lines.slice(s.from, s.to + 1)} list={s.list} />
    </section>
  );
  const words = sections.length ? sections.map(part) : <Blocks lines={shown} />;
  const more = () => { from.current = box.current?.offsetHeight ?? 0; setAll(true); };
  const rawText = (
    <>
      <p className="sjb-raw-note"><Icon name="minus" />{t("job.rawNote")}</p>
      <div ref={box} className={`sjb-desc sjb-raw-text ${cut ? "cut" : ""}`} dir={dir}>{words}</div>
      {cut && <button type="button" className="sjb-more" onClick={more}>{t("job.rawMore")}<Icon name="down" /></button>}
    </>
  );
  if (kept) return <><h2 className="sjb-kept-h">{t("job.about")}</h2>{raw ? rawText : <div className="sjb-desc kept" dir={dir}>{words}</div>}</>;
  if (raw) return <Part title={t("job.about")} side={t("navira.job.rawCap")}>{rawText}</Part>;
  // An opening part in sentences (not a list) leads, when parts follow it.
  const lead = sections.length > 1 && !sections[0].list;
  const rest = lead ? sections.slice(1) : sections;
  return (
    <Part title={t("job.about")} side={t("navira.job.aboutSide")}>
      <div className="sjb-desc" dir={dir}>
        {!sections.length ? <div className="sjb-grid one">{words}</div> : <>
          {lead && <div className="sjb-lead">{part(sections[0], 0)}</div>}
          <div className={`sjb-grid ${rest.length > 1 ? "" : "one"}`}>{rest.map((s, i) => part(s, i + (lead ? 1 : 0)))}</div>
        </>}
      </div>
    </Part>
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
        <div><span className="s-label s-dot">{t("navira.job.aiLabel")}</span><strong>{t("job.reading.ai")}</strong><small>{t("job.reading.note")}</small></div>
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
    <StateCell tone="s-yellow light" label={t("navira.job.notReadLabel")} title={t("job.notRead.title")} text={notReadWhy(view, t)} drawing="page">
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

function OneJob({ id, onBack }: { id: string; onBack: () => void }) {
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
          <Ledger view={view} />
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
  return <StateCell tone="s-blue" label={t("navira.job.missingLabel")} title={t("navira.job.missingTitle")} text={t("navira.job.missingText")} drawing="lost" />;
}

// The program on the computer from before job pages: what to do, in green, and the job on its site meanwhile.
function Outdated({ url }: { url: string }) {
  const { t } = useApp();
  return (
    <StateCell tone="s-green" label={t("navira.job.outdatedLabel")} title={t("navira.job.outdatedTitle")} text={t("navira.job.outdatedText")} drawing="restart">
      {safeUrl(url) && <OpenOnSite url={url} />}
    </StateCell>
  );
}

// The page at /job/<id> (JobPage in views/job.tsx switches to it), with the way back.
export function JobView({ id, onBack }: { id: string; onBack: () => void }) {
  if (id) return <OneJob key={id} id={id} onBack={onBack} />;
  return <div className="sjb"><Back onBack={onBack} /><Missing /></div>;
}
