import { describe, expect, test } from "bun:test";
import { translate } from "./ui/i18n";
import { agoText, isNew, newCount, type Told, type ToldJob } from "./ui/notices";

const t = (key: string, params?: Record<string, string | number>) => translate("he", key, params);
const job = (id: string, toldAt: number): ToldJob => ({ id, url: `https://jobs.example/${id}`, title: "Junior Developer", company: "Acme", location: "Tel Aviv", toldAt, group: "other", asks: [] });

describe("the new jobs in the site", () => {
  test("say how long ago a job was told, in plain words", () => {
    const now = new Date(2026, 10, 29, 15, 0).getTime();
    const ago = (ms: number) => agoText(now - ms, t, now);
    expect(ago(20_000)).toBe("עכשיו");
    expect(ago(90_000)).toBe("לפני דקה");
    expect(ago(25 * 60_000)).toBe("לפני 25 דקות");
    expect(ago(65 * 60_000)).toBe("לפני שעה");
    expect(ago(150 * 60_000)).toBe("לפני שעתיים");
    expect(ago(6 * 3_600_000)).toBe("לפני 6 שעות");
    expect(agoText(new Date(2026, 10, 28, 9, 0).getTime(), t, now)).toBe("אתמול");
    expect(agoText(new Date(2026, 10, 25, 9, 0).getTime(), t, now)).toBe("לפני 4 ימים");
  });

  test("a job is new until it is opened or all are marked read, and the bell leaves out those still in the band", () => {
    const told: Told = { seenAt: 1000, opened: ["b"], jobs: [job("a", 3000), job("b", 2000), job("c", 500)], alerts: null };
    expect(told.jobs.map((j) => isNew(j, told))).toEqual([true, false, false]);
    expect(newCount({ loaded: true, told, band: [], held: new Set() })).toBe(1);
    expect(newCount({ loaded: true, told, band: [], held: new Set(["a"]) })).toBe(0);
  });
});
