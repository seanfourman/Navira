// The home page (Sean 2026-11-26, from the mockups he approved): the next step as one very large
// sentence with a company's name underlined by hand, four small cells in flat colours with a drawing each, the best jobs as rows
// between thin rules, and the way so far as one row of numbers. Its look is in public/navira.css.
import React, { useEffect, useState } from "react";
import { friendlyTitle, useApp, type AppState } from "../app";
import { appliedCheck, HOME_DAYS, homeJobs, homeJobsFrom } from "../home-jobs";
import { placeShown } from "../places";
import { jobId } from "../jobid";
import { shortTitle } from "../job-title";
import { api, goTo, Icon } from "../kit";
import { HillsJourney } from "./home-hills";
import { openJob, sendOpen } from "./job";
import { firmScore, postedAgo } from "./jobs";

// The applications that reached each stage, a later stage counting the earlier ones.
const SENT = ["applied", "rejected", "no_response", "no response", "withdrawn", "interview", "offer", "hired", "offer_declined", "offer declined"];
const INTERVIEW = ["interview", "offer", "hired", "offer_declined", "offer declined"];
const OFFER = ["offer", "hired", "offer_declined", "offer declined"];

function appStats(s: AppState) {
  const reached = (set: string[]) => s.applications.filter((a) => set.includes(String(a.status ?? "").toLowerCase())).length;
  return { drafted: reached(["drafted"]), sent: reached(SENT), interview: reached(INTERVIEW), offer: reached(OFFER) };
}

function nextStep(s: AppState, t: ReturnType<typeof useApp>["t"], start: (p: string) => void) {
  const go = (path: string) => () => goTo(path);
  const step = (name: string, run: () => void, params = {}) => ({
    title: t(`next.${name}Title`, params), text: t(`next.${name}Text`, params), label: t(`next.${name}Label`, params), run,
  });
  const status = (a: Record<string, any>) => String(a.status ?? "").toLowerCase();
  const waiting = s.sessions.find((x) => x.status === "waiting");
  if (waiting) return step("waiting", go(`/chat/${waiting.id}`));
  // The introduction builds the profile; put aside, it opens again from here.
  if (!s.profileReady) return step("profile", go("/welcome"));
  if (!s.settings.markets?.length) return step("markets", go("/settings"));
  const interview = s.applications.find((a) => status(a) === "interview");
  if (interview) return step("interview", () => start(`/interview ${interview.company} ${interview.role}`), { company: interview.company });
  const drafted = s.applications.find((a) => status(a) === "drafted");
  if (drafted) return step("drafted", go("/apps"), { company: drafted.company });
  // The best job not applied to yet: one applied to is never offered again.
  const sent = appliedCheck(s.applications);
  const top = s.jobs.filter((j) => (j.status === "ranked" || j.status === "new") && firmScore(j) !== null && j.tier !== "far" && !j.veto && j.url && !sent(j)).sort((a, b) => firmScore(b)! - firmScore(a)!)[0];
  if (top) return step("top", () => start(`/apply ${top.url}`), { title: shortTitle(top.title, top), company: top.company, score: firmScore(top)! });
  const fresh = s.jobs.filter((j) => j.status === "new" || j.status === "unreachable").length;
  if (fresh) return step("fresh", go("/saved/found"), { n: fresh });
  return step("start", go("/jobs"));
}

// A later stage counts the earlier ones as passed, because someone can apply to a job they found on their own.
function journey(s: AppState, t: ReturnType<typeof useApp>["t"]) {
  const st = appStats(s);
  const ready = s.profileReady && s.settings.markets?.length > 0;
  const made = st.drafted + st.sent;
  const stage = (key: string, n: number, reached: boolean, href: string, done?: string) => ({
    label: t(`home.stages.${key}`), hint: reached ? (done ?? t(`home.stages.${key}Done`, { n })) : t(`home.stages.${key}Todo`), reached, href,
  });
  const stages = [
    stage("meet", 0, ready, "/profile", t("home.stages.meetReady")),
    stage("find", s.jobs.length, s.jobs.length > 0, "/jobs"),
    stage("cv", made, made > 0, "/apps"),
    stage("send", st.sent, st.sent > 0, "/apps"),
    stage("interview", st.interview, st.interview > 0, "/apps"),
    stage("offer", st.offer, st.offer > 0, "/apps"),
  ];
  const furthest = stages.reduce((last, x, i) => (x.reached ? i : last), -1);
  return { stages, current: Math.min(furthest + 1, stages.length - 1), finished: st.offer > 0 };
}

// The hand-drawn line under the name: a little uneven, as a pen would draw it.
const LINE = "M1.5 4.4C10 3.1 19 3 30 3.8S52 5.2 64 4.3 86 2.9 98.5 4.5";
// The line drawings in the cells, loose strokes in a 200 by 200 box.
const DRAWINGS = {
  sparkle: ["M100 26 C104 70 118 90 172 100 C122 108 106 124 100 174 C94 126 80 110 28 100 C80 92 96 72 100 26 Z", "M160 30 L160 56 M147 43 L173 43"],
  chat: ["M30 56 C70 50 112 52 128 60 C134 84 132 104 124 116 C96 120 74 120 58 118 L36 138 L42 114 C32 104 28 82 30 56 Z", "M142 84 C158 86 170 90 172 98 C176 118 174 136 168 146 L176 168 L156 152 C134 156 116 154 102 146"],
  briefcase: ["M38 74 C80 71 124 71 164 74 C165 102 166 130 166 158 C122 161 80 161 36 158 C37 130 37 102 38 74 Z", "M78 72 L80 52 C94 50 108 50 122 52 L124 72", "M38 108 C80 113 122 113 164 108", "M92 106 L92 122 L110 122 L110 106"],
  plane: ["M22 106 C70 84 126 58 176 34 C160 80 142 126 124 170 C114 152 104 134 96 116 Z", "M96 116 C122 88 150 60 176 34", "M96 116 L92 152 L112 136", "M16 152 C34 146 52 150 70 136"],
};
// The drawing named, for the move it makes under the pointer (navira.css).
// Each stroke measured as 1, for the plane's trail to be taken in and drawn out (navira.css). The briefcase has a page behind it, hidden above the cell until it drops in, and its body is filled with the cell's colour so the page goes in behind
// its front.
const PAGE = ["M74 26 L128 26 L128 98 L74 98 Z", "M86 44 L116 44", "M86 58 L116 58", "M86 72 L106 72"];
const Drawing = ({ kind }: { kind: keyof typeof DRAWINGS }) => (
  <svg className={`s-draw s-draw-${kind}`} viewBox="0 0 200 200" aria-hidden="true">
    {kind === "briefcase" && <g className="s-page">{PAGE.map((d) => <path key={d} d={d} />)}</g>}
    {DRAWINGS[kind].map((d, i) => <path key={d} d={d} pathLength={1} className={kind === "briefcase" && i === 0 ? "s-case" : undefined} />)}
  </svg>
);

// The sentence with the first of these names in it underlined, if one short enough is there, on a line of its own with
// the word before it ("ב-", "at"); else as it is. The line draws itself once the page is on screen (go): at once when
// the page is opened from another, and, when the site opens on it, as the page fades in from the loading screen
// (boot), not unseen behind it.
function Marked({ text, names, go, boot }: { text: string; names: string[]; go: boolean; boot: boolean }) {
  const name = names.filter((n) => n && n.length <= 24 && text.includes(n)).sort((a, b) => b.length - a.length)[0];
  if (!name) return <>{text}</>;
  const at = text.indexOf(name);
  const before = text.slice(0, at);
  const cut = before.trimEnd().lastIndexOf(" ");
  return (
    <>
      {cut > 0 ? <>{before.slice(0, cut)}<br />{before.slice(cut + 1)}</> : before}
      <span className={`s-mark ${go ? "go" : ""} ${boot ? "s-late" : ""} ${/[\u0590-\u05FF]/.test(name) ? "rtl" : ""}`}><bdi>{name}</bdi><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d={LINE} pathLength={1} /></svg></span>
      {text.slice(at + name.length)}
    </>
  );
}

// A cell: a link in a flat colour, a label at its top start after a dot that becomes an arrow under the pointer, a word that comes under the pointer at its end, a
// drawing, and at its foot a title (or a big number) and a line.
function Cell({ href, run, tone, drawing, label, go, title, titleDir, big, meta }: { href: string; run?: () => void; tone: string; drawing: keyof typeof DRAWINGS; label: React.ReactNode; go: string; title?: React.ReactNode; titleDir?: "ltr" | "rtl"; big?: number; meta: React.ReactNode }) {
  // run: what a plain click does in place of opening href (a new tab still opens href).
  const click = run ? (e: React.MouseEvent) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); run(); } : undefined;
  return (
    <div>
      <a className={`s-cell ${tone}`} href={href} onClick={click}>
        <Drawing kind={drawing} />
        <div className="s-cell-top"><span className="s-label s-tag" style={{ color: "inherit" }}><span className="s-tag-mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M4 12 L12 4 M5.5 4 H12 V10.5" /></svg></span>{label}</span><span className="s-go">{go}</span></div>
        <div>
          {/* At the side the page reads from, an English title too (it comes in its own <bdi>). */}
          {big !== undefined ? <p className="s-cell-big">{big}</p> : <h2 dir={titleDir}>{title}</h2>}
          <p className="s-cell-meta"><bdi>{meta}</bdi></p>
        </div>
      </a>
    </div>
  );
}

// The yellow cell, what waits for the user: a conversation waiting for an answer; with none, applications sent two weeks
// ago or more with no reply yet (a click starts /outcome followup, the reminders), then saved jobs not applied to, then
// the last conversation to go on with, and only then a new one (Sean 2026-11-26: "יש לך משהו אחר להראות פה אם זה על 0").
const QUIET_DAYS = 14;
function waitingCell(s: AppState, t: ReturnType<typeof useApp>["t"], start: (prompt: string) => void) {
  const waiting = s.sessions.filter((x) => x.status === "waiting" && !x.auto);
  if (waiting.length) return { href: `/chat/${waiting[0].id}`, label: t("navira.waitLabel"), title: waiting.length === 1 ? t("navira.waitOne") : t("navira.waitMany", { n: waiting.length }), meta: waiting.map((x) => x.title).slice(0, 2).join(", ") };
  const since = Date.now() - QUIET_DAYS * 86_400_000;
  const quiet = s.applications.filter((a) => {
    const sent = Date.parse(String(a.date ?? ""));
    return String(a.status ?? "").toLowerCase() === "applied" && !Number.isNaN(sent) && sent <= since;
  });
  if (quiet.length) return { href: "/apps", run: () => start("/outcome followup"), label: t("navira.noReplyLabel"), title: quiet.length === 1 ? t("navira.noReplyOne") : t("navira.noReplyMany", { n: quiet.length }), meta: t("navira.noReplyMeta") };
  const applied = appliedCheck(s.applications);
  const unsent = s.saved.filter((j) => !applied(j));
  if (unsent.length) return { href: "/saved/mine", label: t("navira.savedLabel"), title: unsent.length === 1 ? t("navira.savedOne") : t("navira.savedMany", { n: unsent.length }), meta: unsent.slice(0, 2).map((j, i) => <React.Fragment key={j.url}>{i ? ", " : ""}<bdi>{shortTitle(j.title, j)}</bdi></React.Fragment>) };
  const last = s.sessions.filter((x) => !x.auto && !x.temporary && !x.archived).sort((a, b) => b.createdAt - a.createdAt)[0];
  if (last) return { href: `/chat/${last.id}`, label: t("navira.lastLabel"), title: <bdi>{friendlyTitle(last.title, t)}</bdi>, meta: t("navira.lastMeta") };
  return { href: "/chat/new", label: t("navira.waitLabel"), title: t("navira.waitNone"), meta: t("navira.waitNoneMeta") };
}

export function HomeView() {
  const { s, t, lang, start, refresh, shown } = useApp();
  // Whether the page was still behind the loading screen when it was made: the site opening on it.
  const [boot] = useState(() => !shown);
  const next = nextStep(s, t, start);
  const st = appStats(s);
  const { stages, current } = journey(s, t);
  // The jobs, as the settings choose them (home-jobs.ts); the pills under the heading pick how far back, shown at once
  // before the settings saved with it come back.
  const saved = homeJobsFrom(s.settings.homeJobs);
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => setDays(null), [saved.days]);
  const choice = { ...saved, days: (days ?? saved.days) as typeof saved.days };
  const pickDays = (d: number) => {
    setDays(d);
    api("settings", { ...s.settings, homeJobs: { ...saved, days: d } }).then(refresh, () => setDays(null));
  };
  // The state's jobs are loose records; these are the fields the page reads.
  type ShownJob = { url: string; title: string; company: string; location: string; date: string; status?: string; tier?: string; veto?: boolean; score?: number | null; auto?: number | null; autoBasis?: string };
  const { shown: top, total } = homeJobs(s.jobs as ShownJob[], s.applications, choice, firmScore);
  const scored = s.jobs.some((j) => firmScore(j) !== null);
  const sent = appliedCheck(s.applications);
  const best = [...s.jobs].filter((j) => firmScore(j) !== null && j.tier !== "far" && !j.veto && !sent(j)).sort((a, b) => firmScore(b)! - firmScore(a)!)[0];
  const fresh = s.jobs.filter((j) => j.status === "new").length;
  const wait = waitingCell(s, t, start);
  const today = new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  const names = [...s.applications.map((a) => String(a.company ?? "")), ...s.jobs.slice(0, 50).map((j) => String(j.company ?? ""))];
  const counts = [null, s.jobs.length, st.drafted + st.sent, st.sent, st.interview, st.offer];
  const open = (job: (typeof top)[number]) => (e: React.MouseEvent) => {
    const basics = { url: job.url, title: job.title, company: job.company, location: job.location, date: job.date };
    if (!jobId(job.url)) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { sendOpen(basics); return; }
    e.preventDefault();
    openJob(basics);
  };
  return (
    <>
    <div className="s-home">
      <section className="s-hero">
        <p className="s-label">{today}</p>
        {/* Its entrance is its own (navira.css .s-hero h1), so the page's build (build-in.ts) leaves it alone. */}
        <h1 key={next.title} dir="auto" data-no-build=""><Marked text={next.title} names={names} go={shown} boot={boot} /></h1>
        <div className="s-hero-row">
          <p className="s-hero-text" dir="auto">
            {next.text.split(/(?<=[.!?])\s+/).map((line: string, i: number) => <span key={i}>{line}</span>)}
          </p>
          <div className="s-next-wrap">
            <p className="s-next-label">{t("navira.nextLabel")}</p>
            <button type="button" className="s-next" onClick={next.run}>
              {next.label}
              <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>
            </button>
          </div>
        </div>
      </section>

      <div className="s-cells">
        <Cell href="/saved/found" tone="s-black" drawing="sparkle" label={t("navira.freshLabel")} go={t("navira.open")}
          title={fresh ? t("navira.freshTitle", { n: fresh }) : t("navira.freshNone")} meta={t("navira.freshMeta")} />
        <Cell href={wait.href} run={wait.run} tone="s-yellow light" drawing="chat" label={wait.label} go={t("navira.open")} title={wait.title} meta={wait.meta} />
        <Cell href={best && jobId(best.url) ? `/job/${jobId(best.url)}` : "/jobs"} tone="s-blue" drawing="briefcase" label={best ? t("navira.bestLabel", { n: firmScore(best)! }) : t("navira.bestNoneLabel")} go={t("navira.open")}
          title={best ? <bdi>{shortTitle(best.title, best)}</bdi> : t("navira.bestNone")} titleDir={best && !/[\u0590-\u05FF]/.test(shortTitle(best.title, best)) ? "ltr" : undefined} meta={best ? `${best.company}${best.location ? `, ${placeShown(best.location, lang)}` : ""}` : t("navira.bestNoneMeta")} />
        <Cell href="/apps" tone="s-green" drawing="plane" label={t("navira.appsLabel")} go={t("navira.open")}
          big={st.sent} meta={t("navira.appsMeta", { interview: st.interview, offer: st.offer })} />
      </div>

      <div className="s-sec">
        <h2>{t(choice.order === "new" ? "home.newJobs" : "home.topJobs")}</h2>
        {scored && (
          <div className="s-tabs" role="group" aria-label={t("settings.homeJobs.days")}>
            {HOME_DAYS.map((d) => <button key={d} type="button" className="s-pill" aria-pressed={choice.days === d} onClick={() => pickDays(d)}>{t(`home.tabs.${d}`)}</button>)}
          </div>
        )}
      </div>
      <div className="s-jobs" key={choice.days}>
        {top.map((job, i) => {
          const id = jobId(job.url);
          const when = job.date ? postedAgo(job.date, t) : "";
          return (
            <a key={job.url} className="s-job" href={id ? `/job/${id}` : "/saved/found"} onClick={open(job)} style={{ "--i": i } as React.CSSProperties}>
              <span className="s-job-score">{firmScore(job)}</span>
              {/* Each in its own direction inside the row's, so English and Hebrew ones line up at the same side. */}
              <span><span className="s-job-title"><bdi>{shortTitle(job.title, job)}</bdi></span><span className="s-job-co"><bdi>{job.company}</bdi></span></span>
              <span className="s-job-place"><bdi>{job.location ? placeShown(job.location, lang) : ""}</bdi></span>
              <span className="s-job-when">{when}</span>
              <Icon name="onward" />
            </a>
          );
        })}
        {!top.length && <p className="s-empty">{scored ? t("home.noneLately", { when: t(`home.window.${choice.days}`).toLowerCase() }) : t("home.noJobs")}</p>}
      </div>
      <div className="s-more-jobs">
        <a className="s-pill" href={top.length ? "/saved/found" : "/jobs"} onClick={(e) => { e.preventDefault(); goTo(top.length ? "/saved/found" : "/jobs"); }}>
          {top.length ? t(total > top.length ? "home.toList" : "home.allJobs") : t("home.toJobs")}
        </a>
        {total > top.length && <small>{t("home.moreJobs", { n: total - top.length })}</small>}
      </div>

      {/* The way so far: on a phone, a plain row of the stages; wider, the hills at the page's end (HillsJourney). */}
      <div className="s-sec hj-fallback"><h2>{t("navira.journey")}</h2></div>
      <ol className="s-road hj-fallback" aria-label={t("home.journey")}>
        {stages.map((stage, i) => (
          <li key={i} className={i === current ? "now" : stage.reached ? "" : "todo"} aria-current={i === current ? "step" : undefined}>
            <a href={stage.href}>
              <b>{counts[i] === null ? (stage.reached ? "✓" : "·") : counts[i]}</b>
              <span>{stage.label}, {stage.hint}</span>
            </a>
          </li>
        ))}
      </ol>
    </div>
    <HillsJourney title={t("navira.journey")} label={t("home.journey")} stages={stages} counts={counts} current={current} />
    </>
  );
}
