// The profile's shared parts: what a part of user/profile/01-candidate-profile.md is called, how much of a list shows
// before "show more", how a role's length and an address are put, and a part edited as text in its place (PartEditor).
// The page itself is views/profile-serious.tsx.
import React, { useRef, useState } from "react";
import { useApp } from "../app";
import { SaveNote, useAutoSave } from "../autosave";
import { api, Btn } from "../kit";
import { dirOf, parts } from "../profile-parse";
import { type Doc } from "./docs";
import { ProfileSerious } from "./profile-serious";

type T = (key: string, params?: Record<string, string | number>) => string;

// A card shows this many of a list before "show more".
export const SKILLS_SHOWN = 14;
export const BULLETS_SHOWN = 3;

// The part of the file each card edits, by its heading there (the template's), and what to call it when the file
// has no such part yet.
export const PART ={ who: "Identity", skills: "Technical Skills", roles: "Professional Experience", education: "Education", projects: "Independent Projects", awards: "Awards", publications: "Publications", references: "References" };

// How long a role lasted, in words: 4 months, a year and 4 months, two years.
export function lasted(months: number, t: T) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const year = y === 0 ? "" : y === 1 ? t("profile.dur.year") : y === 2 ? t("profile.dur.twoYears") : t("profile.dur.years", { n: y });
  if (!m) return year || t("profile.dur.months", { n: 0 });
  const month = m === 1 ? t("profile.dur.month") : m === 2 ? t("profile.dur.twoMonths") : t("profile.dur.months", { n: m });
  if (!year) return month;
  return m === 1 ? t("profile.dur.andMonth", { a: year }) : m === 2 ? t("profile.dur.andTwoMonths", { a: year }) : t("profile.dur.and", { a: year, n: m });
}
// The way a line on its own runs: a Hebrew one from the right, an English one from the left.
const lineDir = (text: string) => dirOf(text) ?? undefined;
export const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
// A profile's address without its "https://" and "www.", as people write it: linkedin.com/in/name.
export const short = (value: string) => value.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
export const href = (value: string) => (/^https?:\/\//i.test(value) ? value : /^[\w.-]+\.[a-z]{2,}\//i.test(value) ? `https://${value}` : "");

// A card's part of the file as text, each change saving itself a moment later into the whole file, in place of the
// part it was (found again by its heading, which may change), from the version last saved.
export function PartEditor({ part, doc, onSaved, onDone }: { part: string; doc: Doc; onSaved: (doc: Doc) => void; onDone: () => void }) {
  const { t } = useApp();
  const at = parts(doc.text).find((p) => p.title === part);
  const [text, setText] = useState(() => (at ? doc.text.slice(at.start, at.end).replace(/\s+$/, "") : `## ${part}\n`));
  const latest = useRef(doc);
  latest.current = doc;
  const heading = useRef(part);
  const saving = useAutoSave(text, async (next) => {
    const title = /^## +(.+?)\s*$/.exec(next.trimStart().split("\n")[0])?.[1];
    if (!title) throw new Error(t("profile.needsHeading"));
    const cur = latest.current;
    const here = parts(cur.text).find((p) => p.title === heading.current);
    const body = `${next.trim()}\n\n`;
    const full = here ? cur.text.slice(0, here.start) + body + cur.text.slice(here.end) : `${cur.text.replace(/\s+$/, "")}\n\n${body}`;
    const saved = await api<Doc>("profile", { text: full, base: cur.version });
    heading.current = title;
    onSaved(saved);
  }, { wait: 1000 });
  return (
    <div className="prof-editor">
      <textarea className="code-box" dir="ltr" rows={Math.min(24, Math.max(8, text.split("\n").length + 2))} value={text} onChange={(e) => setText(e.target.value)} aria-label={part} autoFocus />
      <div className="row spread" dir={lineDir(t("common.backToView"))}>
        <Btn onClick={onDone}>{t("common.backToView")}</Btn>
        <SaveNote state={saving} />
      </div>
    </div>
  );
}

export const ProfilePage = ProfileSerious;
