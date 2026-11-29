// A job's own page at /job/<id>, like the page a careers site has for it: what the job is, whether the user applied,
// how well it fits (the score, the reasons for it and what's missing), its facts, the skills it asks for, and the
// posting in its own words, divided as it divides (postings.ts reads it and keeps it). A job's row opens it. The page
// itself is views/job-serious.tsx; here is what it reads the job with.
import React, { useEffect, useLayoutEffect, useState } from "react";
import { useApp } from "../app";
import { api, goTo, safeUrl, Words } from "../kit";
import { JOB_ID, jobId } from "../jobid";
import { roleLabel } from "../../roles";
import { JobPageSerious } from "./job-serious";

export type Basics = { url: string; title: string; company: string; location: string; date?: string };
type Section = { title: string; from: number; to: number; list: boolean };
export type Skill = { name: string; must: boolean; have: boolean };
export type Salary = { text?: string; min?: number; max?: number; currency?: string; unit?: string };
type Facts = { employment?: string; workMode?: string; officeDays?: number; experience?: [number | null, number | null]; level?: string; posted?: string; deadline?: string; salary?: Salary; jobNumber?: string };
// The automatic score (match.ts): from 0 to 100, and its four parts, each from 0 to 1.
export type Auto = {
  score: number; basis: "posting" | "title"; parts: { skills: number; years: number; role: number; place: number };
  skills: { have: number; of: number; mustHave: number; mustOf: number } | null; years: number | null; role: { id?: string; label: string } | null; tier: string;
};
export type View = {
  id: string; reading: "page" | "ai" | null; aiError: string;
  job: { url: string; title: string; company: string; location: string; key: string; portal: string; status: string };
  match: { score: number; verdict: string; location: string; language: string; languageNote: string; strengths: string[]; gaps: string[]; at: string } | null;
  // Whether it is above the level searched for (the program from before them has none).
  level?: { verdict: "PASS" | "FAIL"; why?: "senior" | "years"; years?: number };
  posting: { status: "read" | "unreachable" | "expired" | null; error: string; source: string; guard: string; at: string; lines: string[]; sections: Section[]; skills: Skill[]; facts: Facts };
  applied: { status: string; date: string } | null;
  // Its automatic score, from its words with no AI (the program from before them has none).
  auto?: Auto | null;
};
type T = (key: string, params?: Record<string, string | number>) => string;

// While the job is being read, the page asks how it stands this often.
const POLL_MS = 1200;
// A page that isn't read by the AI shows this many of its lines until asked for all of them.
export const RAW_LINES = 14;

// Jobs opened on this visit: what their list knew of them (a page loaded again asks by its id alone), and the last
// answer, so a job opened again shows at once while it is asked again.
export const basicsOf = new Map<string, Basics>();
const views = new Map<string, View>();

// The list page a job's page was opened from, and how far down it was, to go back to.
let cameFrom: { path: string; top: number } | null = null;

// A job opened from its row: its page.
export function openJob(job: Basics) {
  const id = jobId(job.url);
  if (!id) return;
  basicsOf.set(id, job);
  cameFrom = { path: location.pathname, top: document.getElementById("main")?.scrollTop ?? 0 };
  goTo(`/job/${id}`);
}
// A job opened in a new tab: told to the server now, so its page has it there.
export function sendOpen(job: Basics) {
  const id = jobId(job.url);
  if (!id) return;
  basicsOf.set(id, job);
  api("job/open", job).catch(() => {});
}

// The job's page as the server has it: opened (read if it needs to be, with no AI), then asked again while it is read.
// again reads a page that wouldn't open again; analyze has the AI read the job, only when the user asks.
export function useJobView(id: string) {
  const { err } = useApp();
  const [view, setView] = useState<View | null>(() => views.get(id) ?? null);
  const [error, setError] = useState("");
  // The program on the computer is from before job pages (it has nowhere to open one): until it is started again.
  const [outdated, setOutdated] = useState(false);
  const [round, setRound] = useState<{ n: number; what: "again" | "ai" }>({ n: 0, what: "again" });
  useEffect(() => {
    let on = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let misses = 0;
    setError("");
    const take = (v: View) => {
      if (!on) return;
      views.set(id, v);
      setView(v);
      if (v.reading) timer = setTimeout(ask, POLL_MS);
    };
    const fail = (e: unknown, opening = false) => {
      if (!on) return;
      const missing = (e as { status?: number })?.status === 404;
      if (missing && opening) { setOutdated(true); return; }
      // A page opened in a new tab can ask before the job reaches the server; it asks twice more.
      if (missing && misses++ < 2) { timer = setTimeout(ask, 1000); return; }
      setError(err(e));
    };
    const ask = () => api<View>(`job/${id}`).then(take, (e) => fail(e));
    const basics = basicsOf.get(id);
    if (round.n) api<View>(`job/${id}/${round.what}`, {}).then(take, (e) => fail(e));
    else if (basics) api<View>("job/open", basics).then(take, (e) => fail(e, true));
    else ask();
    return () => { on = false; clearTimeout(timer); };
  }, [id, round]);
  return { view, error, outdated, again: () => setRound((r) => ({ n: r.n + 1, what: "again" })), analyze: () => setRound((r) => ({ n: r.n + 1, what: "ai" })) };
}

export const fullDate = (iso: string | undefined, lang: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return "";
  const date = new Date(+m[1], +m[2] - 1, +m[3]);
  return new Intl.DateTimeFormat(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", ...(date.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }).format(date);
};

export function experienceText([min, max]: [number | null, number | null], t: T) {
  if (!min && !max) return t("job.experience.none");
  if (min !== null && max !== null) return min === max ? t("job.experience.exact", { n: min }) : t("job.experience.range", { min, max });
  if (min !== null) return min === 1 ? t("job.experience.oneUp") : t("job.experience.min", { min });
  return t("job.experience.max", { max: max ?? 0 });
}

export const CURRENCY: Record<string, string> = { ILS: "₪", NIS: "₪", USD: "$", EUR: "€", GBP: "£" };

// Where the job was found: the job site's name, or the employer's own site.
const SITES: Record<string, string> = { "linkedin-search": "LinkedIn", "alljobs-search": "AllJobs", "jobmaster-search": "JobMaster", "freehire-search": "freehire", "drushim-search": "drushim" };
export function sourceName(portal: string, url: string, t: T) {
  if (portal === "drushim-search") return t("job.sites.drushim");
  if (SITES[portal]) return SITES[portal];
  if (portal.startsWith("telegram")) return t("job.sites.telegram");
  if (portal === "careers-page") return t("job.sites.careers");
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

// Why the AI's last try at a job gave no score, in words, or nothing when it didn't fail.
export function aiFailed(view: View, t: T) {
  const said = view.aiError ? t(`job.aiErrors.${view.aiError}`) : "";
  return said && !said.startsWith("job.") ? said : view.aiError ? t("job.aiErrors.other") : "";
}

// The automatic score's four parts, each its name, what it says, and how much of it there is (0 to 1); areas is whether
// the user has chosen areas, without which the area says so.
export function autoParts(auto: Auto, t: T, lang: "he" | "en", areas: boolean): [string, string, number][] {
  const k = auto.skills;
  const role = auto.role ? roleLabel({ id: auto.role.id, label: auto.role.label, query: auto.role.label }, lang) : "";
  return [
    [t("job.auto.skills"), !k ? t("job.auto.skillsNone") : k.mustOf && k.mustOf < k.of ? t("job.auto.skillsMust", { have: k.have, of: k.of, mustHave: k.mustHave, mustOf: k.mustOf }) : t("job.auto.skillsHave", { have: k.have, of: k.of }), auto.parts.skills],
    [t("job.auto.years"), auto.years === null ? t("job.auto.yearsNone") : experienceText([auto.years, null], t), auto.parts.years],
    [t("job.auto.role"), role ? t(auto.parts.role >= 0.99 ? "job.auto.roleFits" : "job.auto.roleNear", { role }) : t(auto.parts.role >= 0.4 ? "job.auto.roleField" : "job.auto.roleNone"), auto.parts.role],
    [t("job.auto.place"), t(areas ? `tiers.${auto.tier}` : "tiers.unset"), auto.parts.place],
  ];
}
// A part's tone, for the colour of its bar.
export const partTone = (n: number) => (n >= 0.75 ? "good" : n >= 0.45 ? "fair" : "low");

// A line of the posting as it is written; a web address written out in it can be followed, in a new tab.
const LINK = /(https?:\/\/[^\s<>"')\]]+)/;
function Linked({ text }: { text: string }) {
  return <>{text.split(LINK).map((part, i) => (i % 2 && safeUrl(part) ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow">{part}</a> : <Words key={i} text={part} />))}</>;
}

// Lines as the page has them: a "## " line a heading, "• " lines a list (every line, in a part that is a list), the
// rest a paragraph each. A heading or paragraph takes its own direction; a list keeps the posting's, so its bullets
// stay on one side.
export function Blocks({ lines, list = false }: { lines: string[]; list?: boolean }) {
  const out: React.ReactNode[] = [];
  let items: string[] = [];
  const flush = (at: number) => {
    if (items.length) out.push(<ul key={`list-${at}`}>{items.map((item, i) => <li key={i}><Linked text={item} /></li>)}</ul>);
    items = [];
  };
  lines.forEach((line, i) => {
    if (line.startsWith("## ")) { flush(i); out.push(<h4 key={i} dir="auto">{line.slice(3)}</h4>); return; }
    if (list || line.startsWith("• ")) { items.push(line.replace(/^• /, "")); return; }
    flush(i);
    out.push(<p key={i} dir="auto"><Linked text={line} /></p>);
  });
  flush(lines.length);
  return <>{out}</>;
}

// The posting in its own language's direction, its lists' bullets on their side; a line in the other language keeps
// its own (dir="auto").
export function postingDir({ lines, sections }: View["posting"]) {
  const words = sections.length ? sections.flatMap((s) => lines.slice(s.from, s.to + 1)) : lines;
  const first = words.join(" ").match(/[A-Za-z֐-׿؀-ۿ]/)?.[0] ?? "";
  return /[A-Za-z]/.test(first) ? "ltr" : first ? "rtl" : undefined;
}

// Why a posting couldn't be read, in words, when it says (none for one that is closed).
export function notReadWhy(view: View, t: T) {
  const error = view.posting.error;
  const code = /HTTP (\d{3})/.exec(error)?.[1];
  return view.posting.status === "expired" ? "" : /robots/i.test(error) ? t("job.notRead.robots") : code ? t("job.notRead.http", { code }) : /no text|no posting/i.test(error) ? t("job.notRead.empty") : "";
}

// Whether the job's page is read and done with.
export const isRead = (view: View | null) => Boolean(view && !view.reading && view.posting.status === "read");
// Closed on its site, with its words kept from before: they show, under a note that it is closed, and nothing to
// apply with (Sean 2026-11-27: "אם שמרת ב CACHE את המידע על המשרה אתה יכול להראות אותו ולעשות הערה כזאת שכאילו
// המשרה סגורה").
export const isClosedKept = (view: View | null) => Boolean(view && !view.reading && view.posting.status === "expired" && view.posting.lines.length);

// The page at /job/<id>, with the way back to the list it was opened from, as far down as it was.
export function JobPage() {
  const { arg } = useApp();
  const id = arg && JOB_ID.test(arg) ? arg : "";
  useLayoutEffect(() => { document.getElementById("main")?.scrollTo({ top: 0 }); }, [id]);
  const back = () => {
    const to = cameFrom;
    if (!to) { goTo("/saved"); return; }
    cameFrom = null;
    history.back();
    // The list draws its rows again first.
    setTimeout(() => document.getElementById("main")?.scrollTo({ top: to.top }), 60);
  };
  return <JobPageSerious id={id} onBack={back} />;
}
