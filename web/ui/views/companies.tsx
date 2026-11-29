// Companies hiring now (Sean 2026-11-12, after Sequoia's jobs board and JobSpace's companies): the jobs found, by
// company, with each company's industry and own jobs page when it is among the employers read (portals.ts), and a
// search by name; the page itself is views/companies-serious.tsx. All read from the jobs found: no AI.
import React, { useMemo, useState } from "react";
import { useApp } from "../app";
import { unnamed } from "../employer";
import { type Found, pipFound, scoreKind, type ScoreKind, shownScore } from "./jobs";
import { CompaniesSerious } from "./companies-serious";
import { PORTALS, type Portal } from "../../portals";

// top: the job its best score is from. unnamed: the one entry for the jobs whose posting doesn't name its employer.
export type Company = { key: string; name: string; jobs: Found[]; best: { score: number; kind: ScoreKind } | null; top: Found | null; places: string[]; portal?: Portal; unnamed?: boolean };

// A company's name as compared: lower case, letters and digits only, without a country or a company form after it, so
// "NVIDIA Israel" is "NVIDIA" and "monday.com" is "mondaycom" either way.
const plain = (name: string) => name.toLowerCase().replace(/\b(israel|ltd|inc|il|group)\b/g, "").replace(/[^\p{L}\p{N}]/gu, "");
// The employers read (portals.ts), by name in either language, for a company's industry and its own jobs page.
const EMPLOYERS = new Map(PORTALS.filter((p) => p.kind === "employer").flatMap((p) => [[plain(p.en), p], [plain(p.he), p]] as [string, Portal][]));
// The unnamed entry's key, which no name gives (plain keeps only letters and digits).
const UNNAMED_KEY = "?";

// The jobs found by company: each company's jobs as found (the best scored first), its best score (the AI's or the
// automatic one, and whose), the places its jobs are in, and its entry in the portals; the companies with the most jobs
// first, then the best fit, then by name. The jobs whose employer isn't named (unnamed, ui/employer.ts) are one entry
// at the end (Sean 2026-11-28: "לא ידוע").
function byCompany(found: Found[]): Company[] {
  const groups = new Map<string, Found[]>();
  for (const job of found) {
    const key = unnamed(job.company) ? UNNAMED_KEY : plain(job.company || "");
    if (key) groups.set(key, [...(groups.get(key) ?? []), job]);
  }
  return [...groups.entries()].map(([key, jobs]) => {
    const top = jobs.filter((j) => !j.veto).reduce<Found | null>((best, j) => ((shownScore(j) ?? -1) > (best ? shownScore(best) ?? -1 : -1) ? j : best), null);
    const places = [...new Set(jobs.map((j) => String(j.location ?? "").split(",")[0].trim()).filter(Boolean))];
    const best = top && shownScore(top) !== null ? { score: shownScore(top)!, kind: scoreKind(top) } : null;
    const none = key === UNNAMED_KEY;
    return { key, name: none ? "" : jobs[0].company, jobs, best, top, places, portal: none ? undefined : EMPLOYERS.get(key), unnamed: none };
  }).sort((a, b) => Number(a.unnamed) - Number(b.unnamed) || b.jobs.length - a.jobs.length || (b.best?.score ?? -1) - (a.best?.score ?? -1) || a.name.localeCompare(b.name));
}

export function Companies() {
  const { s, t } = useApp();
  const found = useMemo(() => pipFound(s.jobs) as Found[], [s.jobs]);
  const companies = useMemo(() => byCompany(found), [found]);
  const [query, setQuery] = useState("");
  // The company open, the page's own (not an address), as the lists of "המשרות שלי" are.
  const [open, setOpen] = useState("");
  const searching = s.sessions.some((x) => x.title === "/job-scraper" && x.status === "running");
  const q = plain(query);
  // The unnamed entry is found by the word it shows.
  const shown = q ? companies.filter((c) => plain(c.unnamed ? t("serious.saved.unnamed") : c.name).includes(q)) : companies;
  return <CompaniesSerious companies={companies} shown={shown} found={found} query={query} onQuery={setQuery} open={open} onOpen={setOpen} searching={searching} />;
}
