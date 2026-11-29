import { describe, expect, test } from "bun:test";
import { findCouncils, SEATS, seatName, seatPreview, verdictOf } from "./ui/council";

type Ev = Record<string, any> & { t: string };
const answer = (seat: string, verdict: string, why: string) =>
  `SEAT: ${seat}\nVERDICT: ${verdict}\nSCORE: 55\nDECIDED BY: the first lines decided it.\nREASONS (worst first, at most 5):\n1. LINE: "Built a site"\n   WHY: ${why}\n   FIX: lead with the AR station.`;
// The results as the chat keeps them: a Map in the order they came.
const results = (list: [string, Partial<Ev>][]) => new Map(list.map(([id, r]) => [id, { t: "tool_result", id, isError: false, preview: "", ...r } as Ev]));

describe("the hiring panel's track", () => {
  test("a reader's answer, short: a rejection's worst reason, a pass's deciding line", () => {
    expect(seatPreview("REJECT", answer("The Rival", "REJECT", "too minor for this role."))).toBe("REJECT|too minor for this role.");
    expect(seatPreview("PASS", answer("The CEO", "PASS", "fine."))).toBe("PASS|the first lines decided it.");
    // The reasons on one line, as some answers give them.
    expect(seatPreview("REJECT", 'SEAT: The Gate\nVERDICT: REJECT\n1. LINE: "Cut memory" WHY: too minor. FIX: lead with it.')).toBe("REJECT|too minor.");
    expect(verdictOf("VERDICT: **REJECT**")).toBe("REJECT");
    expect(seatName("Your seat: The Hiring Manager.")).toBe("The Hiring Manager");
    expect(seatName("investigate the delegate")).toBe("");
  });

  test("the server's own seats: answered in the order they came, the rest in their seats' order, then the fixes and the Gate again", () => {
    const tools: Ev[] = [
      { t: "tool", id: "draft", name: "DraftCv" },
      ...SEATS.map((seat, i) => ({ t: "tool", id: `wolf-${i}`, name: "PanelSeat", target: seat })),
    ];
    const some = results([["draft", {}], ["wolf-6", { preview: "REJECT|thin final project." }], ["wolf-3", { preview: "PASS|real product." }]]);
    let [c] = findCouncils(tools, some, true);
    expect(c.slots.map((s) => s.seat)).toEqual(["The Interrogator", "The CEO", "The Gate", "The Hiring Manager", "The Rival", "The Recruiter", "The Teammate"]);
    expect(c.slots.slice(0, 2).map((s) => [s.verdict, s.reason])).toEqual([["REJECT", "thin final project."], ["PASS", "real product."]]);
    expect(c.slots[2].answered).toBe(false);
    expect(c.fix).toBe("wait");
    expect(c.hide.has("draft")).toBe(false);

    // All answered, one of them not at all; the writer at work, then done with five fixed and one gap; the Gate again.
    const all = results([["draft", {}], ...SEATS.map((_, i): [string, Partial<Ev>] => [`wolf-${i}`, i === 2 ? { isError: true } : { preview: i % 3 ? "PASS|ok." : "REJECT|no numbers." }])]);
    const more = [...tools, { t: "tool", id: "pack-fix", name: "FixPackReasons" }, { t: "tool", id: "build-0", name: "BuildCv" }, { t: "tool", id: "gate", name: "GateAgain" }];
    [c] = findCouncils(more, all, true);
    expect(c.fix).toBe("run");
    expect(c.slots.find((s) => s.seat === "The Rival")).toMatchObject({ answered: true, verdict: "" });
    all.set("pack-fix", { t: "tool_result", id: "pack-fix", isError: false, preview: "5|1" });
    all.set("gate", { t: "tool_result", id: "gate", isError: false, preview: "PASS" });
    [c] = findCouncils(more, all, false);
    expect(c).toMatchObject({ fix: "done", fixed: 5, gaps: 1, again: { state: "done", verdict: "PASS" } });
    expect([...c.hide].sort()).toEqual(["gate", "pack-fix", ...SEATS.map((_, i) => `wolf-${i}`)].sort());
    // The steps come one by one: until the seventh has, the seats still to come wait in their places.
    const early = findCouncils(tools.slice(0, 3), results([]), true)[0];
    expect(early.slots.map((s) => s.seat)).toEqual(SEATS);
    expect(early.slots.filter((s) => s.id.startsWith("seat:"))).toHaveLength(5);
    expect(findCouncils(tools.slice(0, 3), results([]), false)[0].slots).toHaveLength(2);
    // No reader answered: the server goes on without a writer.
    const none = results(SEATS.map((_, i): [string, Partial<Ev>] => [`wolf-${i}`, { isError: true }]));
    expect(findCouncils([...tools, { t: "tool", id: "build-0", name: "BuildCv" }], none, true)[0].fix).toBe("skip");
  });

  test("/apply's seven helpers: found by their type or their answers, the fixes done once the CV is edited and built, the Gate's second reading folded in", () => {
    const tools: Ev[] = [
      { t: "tool", id: "rev", name: "Agent", target: "Review the draft", subagent: "application-reviewer" },
      ...SEATS.map((seat, i) => ({ t: "tool", id: `a${i}`, name: "Agent", target: `Wolf ${i + 1}`, subagent: "wolf-pack-reviewer", seat })),
      { t: "tool", id: "peek", name: "Read", nested: true, parent: "a1", target: "main.tex" },
    ];
    const got = results([["rev", { preview: "3 notes" }], ["a4", { preview: answer("The Recruiter", "REJECT", "the summary is generic.") }]]);
    let [c] = findCouncils(tools, got, true);
    expect(c.key).toBe("a0");
    expect(c.slots[0]).toMatchObject({ seat: "The Recruiter", verdict: "REJECT", reason: "the summary is generic." });
    expect(c.slots.slice(1).map((s) => s.seat)).toEqual(SEATS.filter((s) => s !== "The Recruiter"));
    expect(c.hide.has("peek")).toBe(true);
    expect(c.hide.has("rev")).toBe(false);
    SEATS.forEach((seat, i) => got.set(`a${i}`, { t: "tool_result", id: `a${i}`, isError: false, preview: answer(seat, i === 4 ? "REJECT" : "PASS", "fine.") }));
    [c] = findCouncils(tools, got, true);
    expect(c.fix).toBe("run");
    const fixing = [...tools, { t: "tool", id: "e", name: "Edit", target: "main.tex" }, { t: "tool", id: "b", name: "Bash", target: "Build the CV" }];
    expect(findCouncils(fixing, got, true)[0].fix).toBe("run");
    got.set("e", { t: "tool_result", id: "e" }); got.set("b", { t: "tool_result", id: "b" });
    expect(findCouncils(fixing, got, true)[0].fix).toBe("done");
    // The Gate sent once more after the build: part of the same council, its verdict kept, its step hidden.
    const again = [...fixing, { t: "tool", id: "g", name: "Agent", target: "The Gate again", subagent: "wolf-pack-reviewer", seat: "The Gate" }];
    got.set("g", { t: "tool_result", id: "g", preview: answer("The Gate", "PASS", "clear.") });
    const all = findCouncils(again, got, false);
    expect(all).toHaveLength(1);
    expect(all[0].again).toEqual({ state: "done", verdict: "PASS" });
    expect(all[0].hide.has("g")).toBe(true);
  });

  test("a conversation saved before steps named their helper's type: known by the answers' form", () => {
    const tools: Ev[] = SEATS.map((_, i) => ({ t: "tool", id: `a${i}`, name: "Agent", target: "Reviewer" }));
    const got = results(SEATS.map((seat, i): [string, Partial<Ev>] => [`a${i}`, { preview: answer(seat, "PASS", "fine.") }]));
    expect(findCouncils(tools, got, false)[0].slots.map((s) => s.seat)).toEqual(SEATS);
    expect(findCouncils([{ t: "tool", id: "x", name: "Agent", target: "Research the company" }], results([["x", { preview: "Founded 2019." }]]), false)).toEqual([]);
  });
});
