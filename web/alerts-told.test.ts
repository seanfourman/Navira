import { describe, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AlertJob } from "./alerts";
import { markToldOpened, markToldSeen, recordTold, toldJobs } from "./alerts-told";

const job = (n: number): AlertJob => ({ title: `Junior Developer ${n}`, company: `Acme ${n}`, url: `https://jobs.example/${n}`, location: "Tel Aviv", group: "other" });
const fresh = () => path.join(mkdtempSync(path.join(os.tmpdir(), "told-")), "told.json");

describe("the jobs the live alerts told", () => {
  test("keeps each job once, newest first, with when it was told", () => {
    const file = fresh();
    expect(recordTold([job(1), job(2)], { now: 1000, file }).length).toBe(2);
    expect(recordTold([job(2), job(3)], { now: 2000, file }).map((j) => j.title)).toEqual(["Junior Developer 3"]);
    const { jobs } = toldJobs({ now: 3000, file });
    expect(jobs.map((j) => j.title)).toEqual(["Junior Developer 3", "Junior Developer 1", "Junior Developer 2"]);
    expect(jobs.find((j) => j.title.endsWith("2"))?.toldAt).toBe(1000);
  });

  test("drops what is older than 30 days", () => {
    const file = fresh();
    recordTold([job(1)], { now: 0, file });
    recordTold([job(2)], { now: 31 * 86_400_000, file });
    expect(toldJobs({ now: 31 * 86_400_000, file }).jobs.map((j) => j.title)).toEqual(["Junior Developer 2"]);
  });

  test("remembers when the user last looked", () => {
    const file = fresh();
    recordTold([job(1)], { now: 1000, file });
    expect(toldJobs({ now: 1500, file }).seenAt).toBe(0);
    markToldSeen({ now: 2000, file });
    expect(toldJobs({ now: 2500, file }).seenAt).toBe(2000);
  });

  test("an empty or broken file reads as nothing told", () => {
    const file = fresh();
    expect(toldJobs({ file })).toEqual({ seenAt: 0, jobs: [], opened: [] });
    markToldSeen({ file });
    expect(toldJobs({ file }).seenAt).toBe(0);
  });

  test("a job opened one by one is no longer new, by its link even with tracking words on it", () => {
    const file = fresh();
    recordTold([job(1), { ...job(2), url: "https://jobs.example/2?utm_source=x" }], { now: 1000, file });
    expect(markToldOpened("https://jobs.example/1", { file })).toBe(true);
    expect(markToldOpened("https://www.jobs.example/2", { file })).toBe(true);
    // Opened again, or a link that was never told, changes nothing.
    expect(markToldOpened("https://jobs.example/1", { file })).toBe(false);
    expect(markToldOpened("https://jobs.example/9", { file })).toBe(false);
    expect(toldJobs({ now: 2000, file }).opened).toEqual(["https://jobs.example/1", "https://jobs.example/2?utm_source=x"]);
  });

  test("marking all read clears the ones opened one by one, and a job told before then can't be opened anew", () => {
    const file = fresh();
    recordTold([job(1)], { now: 1000, file });
    markToldOpened(job(1).url, { file });
    markToldSeen({ now: 2000, file });
    expect(toldJobs({ now: 2500, file }).opened).toEqual([]);
    expect(markToldOpened(job(1).url, { file })).toBe(false);
    recordTold([job(2)], { now: 3000, file });
    expect(markToldOpened(job(2).url, { file })).toBe(true);
    expect(toldJobs({ now: 3500, file })).toMatchObject({ seenAt: 2000, opened: [job(2).url] });
  });
});
