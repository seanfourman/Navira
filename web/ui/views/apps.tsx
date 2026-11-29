import React from "react";
import { useApp } from "../app";
import { AppsSerious } from "./apps-serious";
import { TRANSCRIPT_FILE } from "./settings";

// The applications' shared parts: the statuses, the line said when one changes, the documents' links, and how many
// rows show at a time. The page itself is views/apps-serious.tsx.

export const STATUSES = ["drafted", "applied", "interview", "offer", "hired", "rejected", "no_response", "offer_declined", "withdrawn"];
export const normal = (status: unknown) => String(status ?? "").toLowerCase().replace(" ", "_");

// What the notice says when an application's status changes (pip.status in i18n.ts), from each status's groups of
// lines: rejected has two, the rest one. A draft says nothing.
const SAYS: Record<string, string[]> = {
  applied: ["applied"],
  interview: ["interview"],
  offer: ["offer"],
  hired: ["hired"],
  rejected: ["rejected", "theirLoss"],
  no_response: ["noResponse"],
  offer_declined: ["declined"],
  withdrawn: ["withdrawn"],
};
// The line said last, which isn't said twice running.
let lastSaid = "";
// A company's name set apart in the line (Unicode's first-strong isolate), so a Latin name in a Hebrew line keeps
// its own "." or "!" by it, and the line's own go where the line's direction puts them.
const apart = (name: string) => String.fromCodePoint(0x2068) + name + String.fromCodePoint(0x2069);
// A line for the status, picked at random from all its groups; none for a status with nothing to say.
export function statusLine(status: string, company: string, t: (key: string, params?: Record<string, string | number>) => any): string | null {
  const lines = (SAYS[status] ?? []).flatMap((key) =>
    (t(`pip.status.${key}`) as string[]).map((_, i): string => t(`pip.status.${key}.${i}`, { company: apart(company) })));
  const fresh = lines.filter((line) => line !== lastSaid);
  const pool = fresh.length ? fresh : lines;
  if (!pool.length) return null;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  lastSaid = picked;
  return picked;
}

export type Lens = { id: string; score: number | null; grade: string | null; checks: { id: string; ok: boolean; value?: number }[]; missing: string[] };
// The lenses whose names need a word on what they are; the companies' names say it.
export const HINTED = ["workday", "systems", "ats", "pip"];

// A tracker path, in user/: an older row gives it without the user's folder (cv/main_x.tex), as data.ts reads it.
export const inUserFolder = (rel: unknown) => {
  const clean = String(rel ?? "").trim().replaceAll("\\", "/").replace(/^\.\//, "");
  return /^(cv|cover_letters)\//.test(clean) ? `user/${clean}` : clean;
};

// Only finished documents in the output folders open, as the server allows.
export function DocLink({ path, label }: { path: unknown; label: string }) {
  const { s } = useApp();
  const clean = inUserFolder(path).replace(/\.tex$/i, ".pdf");
  if (!/^user\/(cv|cover_letters)\/[^/]+\.pdf$/i.test(clean) || !s.files.some((f) => f.path === clean)) return null;
  return <a href={`/file?path=${encodeURIComponent(clean)}`} target="_blank" rel="noopener">{label}</a>;
}

// For a job whose posting asks for a grade sheet (data.ts): the one kept in the settings, on its own and, once the
// CV is built, joined to it in one file (transcript.ts); with none kept yet, the way to the settings to put one.
export function TranscriptLinks({ cvFile }: { cvFile: unknown }) {
  const { s, t } = useApp();
  if (!s.transcript) return <a href="/settings">{t("apps.addTranscript")}</a>;
  const cv = inUserFolder(cvFile).replace(/\.tex$/i, ".pdf");
  const built = /^user\/cv\/[^/]+\.pdf$/i.test(cv) && s.files.some((f) => f.path === cv);
  return (
    <>
      <a href={TRANSCRIPT_FILE} target="_blank" rel="noopener">{t("apps.transcript")}</a>
      {built && s.transcript.joinable && <a href={`/file?path=${encodeURIComponent(cv)}&with=transcript`} target="_blank" rel="noopener">{t("apps.joined")}</a>}
    </>
  );
}

// How many applications the table shows at first, and how many more each time its end comes near the bottom of the
// screen (ui/more.tsx).
export const APPS_STEP = 25;

export const Apps = AppsSerious;
