// The jobs the live alerts told (alerts.ts, server.ts tellAlerts), kept for the site's own place for them (Sean
// 2026-11-29: "מקום של התראות... לראות את כל המשרות שפורסמו בזמן האחרון, כאילו מה שזה שולח לי בטלגרם ובמייל"): each job
// as it was told, when, and when the user last looked, so the site can say what is new to them, and the ones opened
// one by one since then. A job told again (the same link) stays once, at its first telling. Kept for 30 days, and no
// more than 500.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { AlertJob } from "./alerts";
import { plainUrl } from "./ui/jobid";
import { APP_DIR } from "./user";

export type ToldJob = AlertJob & { id: string; toldAt: number };
// opened: the jobs told after seenAt that were opened one by one since (their ids), so they aren't new any more either.
type Kept = { seenAt: number; jobs: ToldJob[]; opened: string[] };

const FILE = path.join(APP_DIR, "alerts-told.json");
const KEEP_MS = 30 * 86_400_000;
const KEEP_MOST = 500;

function load(file: string): Kept {
  try {
    const kept = JSON.parse(readFileSync(file, "utf8"));
    const opened = Array.isArray(kept?.opened) ? kept.opened.filter((id: unknown) => typeof id === "string") : [];
    return { seenAt: Number(kept?.seenAt) || 0, jobs: Array.isArray(kept?.jobs) ? kept.jobs : [], opened };
  } catch {
    return { seenAt: 0, jobs: [], opened: [] };
  }
}

// The opened ones still worth keeping: still in the list, and told after the user last looked.
const stillOpened = (kept: Kept) => {
  const after = new Set(kept.jobs.filter((j) => j.toldAt > kept.seenAt).map((j) => j.id));
  return [...new Set(kept.opened)].filter((id) => after.has(id));
};

// Written whole beside the file and moved over it, so a reader never meets half of it.
function save(file: string, kept: Kept) {
  mkdirSync(path.dirname(file), { recursive: true });
  const next = `${file}.next`;
  writeFileSync(next, JSON.stringify(kept));
  renameSync(next, file);
}

// A job's id: its link, which is what makes two tellings the same job.
const idOf = (j: { url: string }) => j.url;

// The jobs just told, kept with the time, newest first; older ones past the keeping drop off. Gives back the ones that
// were new to the list.
export function recordTold(jobs: AlertJob[], o: { now?: number; file?: string } = {}): ToldJob[] {
  const now = o.now ?? Date.now();
  const file = o.file ?? FILE;
  const kept = load(file);
  const have = new Set(kept.jobs.map((j) => j.id));
  const fresh = jobs.filter((j) => j.url && !have.has(idOf(j))).map((j) => ({ ...j, id: idOf(j), toldAt: now }));
  if (!fresh.length) return [];
  kept.jobs = [...fresh, ...kept.jobs].filter((j) => now - j.toldAt < KEEP_MS).slice(0, KEEP_MOST);
  save(file, kept);
  return fresh;
}

// The jobs told lately, newest first, when the user last looked, and those opened one by one since.
export function toldJobs(o: { now?: number; file?: string } = {}): Kept {
  const now = o.now ?? Date.now();
  const kept = load(o.file ?? FILE);
  return { seenAt: kept.seenAt, jobs: kept.jobs.filter((j) => now - j.toldAt < KEEP_MS), opened: stillOpened(kept) };
}

// The user has looked (marked them all read): everything told until now is no longer new to them.
export function markToldSeen(o: { now?: number; file?: string } = {}) {
  const file = o.file ?? FILE;
  if (!existsSync(file)) return;
  const kept = load(file);
  kept.seenAt = o.now ?? Date.now();
  kept.opened = [];
  save(file, kept);
}

// One job opened (from the site's bell, its page of new jobs, or any list, by its link): no longer new to them. Gives
// back whether it was one of the jobs told and new until now.
export function markToldOpened(url: string, o: { file?: string } = {}) {
  const file = o.file ?? FILE;
  const plain = plainUrl(url);
  if (!plain || !existsSync(file)) return false;
  const kept = load(file);
  const job = kept.jobs.find((j) => j.id === url || plainUrl(j.url) === plain);
  if (!job || job.toldAt <= kept.seenAt || kept.opened.includes(job.id)) return false;
  kept.opened = [...stillOpened(kept), job.id];
  save(file, kept);
  return true;
}
