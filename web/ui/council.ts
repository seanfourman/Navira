// The hiring panel in a conversation ("ועדת קבלה", Sean 2026-11-29; once the Wolf Pack): seven readers who each try to
// reject a drafted CV from a seat of their own (.claude/agents/wolf-pack-reviewer.md), then a writer who fixes every
// reason they gave. It is found among a turn's steps two ways. The server's own application (applier.ts) reports
// each seat as a step of its own, "PanelSeat", its seat as its target and its answer as "<VERDICT>|<reason>"
// (seatPreview), then the fixes as "FixPackReasons" and the Gate's second reading as "GateAgain". /apply run by
// Claude starts seven helpers whose type is wolf-pack-reviewer (agent.ts puts the type and the seat on the step),
// each answering in the definition's form, then edits and builds the CV and sends the Gate once more. The server
// writes the short line with this file and the chat (views/council.tsx) reads both kinds with it.

export const SEATS = ["The Gate", "The Hiring Manager", "The Rival", "The CEO", "The Recruiter", "The Teammate", "The Interrogator"];
// Each seat's key in the words (serious.chat.council.seats).
export const SEAT_KEYS: Record<string, string> = {
  "The Gate": "gate", "The Hiring Manager": "manager", "The Rival": "rival", "The CEO": "ceo", "The Recruiter": "recruiter", "The Teammate": "teammate", "The Interrogator": "interrogator",
};
export type Verdict = "PASS" | "REJECT" | "";

// A seat named anywhere in some words ("Your seat: The Rival.", "SEAT: The CEO", a helper's description), as the
// definition names it; "" when none is.
const SEAT_WORDS = /\b(?:the\s+)?(gate|hiring manager|rival|ceo|recruiter|teammate|interrogator)\b/i;
export function seatName(words: unknown) {
  const m = String(words ?? "").match(SEAT_WORDS);
  return m ? SEATS.find((s) => s.toLowerCase() === `the ${m[1].toLowerCase()}`) ?? "" : "";
}

const VERDICT_WORDS = /VERDICT:\s*\**\s*(PASS|REJECT)\b/i;
export function verdictOf(text: unknown): Verdict {
  const v = String(text ?? "").match(VERDICT_WORDS)?.[1]?.toUpperCase();
  return v === "PASS" || v === "REJECT" ? v : "";
}

// What a reader said, short and on one line: for a rejection its worst reason's WHY, for a pass what decided it.
export function seatReason(verdict: Verdict, text: unknown) {
  const said = String(text ?? "");
  const why = said.match(/WHY:\s*(.+?)(?=\s+(?:FIX|GAP):|\n|$)/)?.[1];
  const decided = said.match(/DECIDED BY:\s*(.+?)(?=\n|$)/)?.[1];
  const line = (verdict === "PASS" ? decided || why : why || decided) ?? "";
  return line.replace(/\s+/g, " ").trim().slice(0, 240);
}
// A seat's step's answer as the server reports it: its verdict and its reason, between a bar.
export const seatPreview = (verdict: Verdict, text: string) => `${verdict}|${seatReason(verdict, text)}`;

type Ev = Record<string, any> & { t: string };
// One reader: its step, its seat (one of SEATS, or "" when nothing names it), whether it has answered, its verdict
// and reason, and its place among the seats (rank) for those still reading.
export type Slot = { id: string; seat: string; rank: number; answered: boolean; verdict: Verdict; reason: string };
// How the fixes stand: waiting for every reader, under way, done, failed, never made (no reader answered), or the
// turn stopped before them.
export type Fix = "wait" | "run" | "done" | "failed" | "skip" | "stopped";
export type Council = {
  // The first reader's step, which stays the same as the turn goes on.
  key: string;
  // Every reader, those that answered in the order they did, then those still reading.
  slots: Slot[];
  fix: Fix;
  // How many reasons the writer fixed and how many stayed gaps, when it said (the server's own application).
  fixed: number | null; gaps: number;
  // The Gate reading the final CV again, after the fixes.
  again: { state: "none" | "run" | "done"; verdict: Verdict };
  // The steps the track stands for, left out of the steps' line.
  hide: Set<string>;
};

const isHelper = (ev: Ev) => ev.name === "Agent" || ev.name === "Task";
export function isSeatStep(ev: Ev, result?: Ev) {
  if (ev.name === "PanelSeat") return true;
  if (!isHelper(ev)) return false;
  if (ev.subagent === "wolf-pack-reviewer" || /wolf.?pack.?reviewer/i.test(String(ev.target ?? ""))) return true;
  // Saved before steps named their helper's type: known by its answer's form.
  const said = String(result?.preview ?? "");
  return /^\s*SEAT:/m.test(said) && VERDICT_WORDS.test(said);
}

// The seat a step reads from: the server's step names it; a helper's says it in its answer, or was started with it.
function seatOf(ev: Ev, result?: Ev) {
  if (ev.name === "PanelSeat") return seatName(ev.target);
  return seatName(String(result?.preview ?? "").match(/^\s*SEAT:\s*(.+)$/m)?.[1]) || seatName(ev.seat) || seatName(ev.target);
}

function slotOf(ev: Ev, result: Ev | undefined): Slot {
  const said = String(result?.preview ?? "");
  const seat = seatOf(ev, result);
  const bar = ev.name === "PanelSeat" ? said.indexOf("|") : -1;
  const verdict = bar >= 0 ? verdictOf(`VERDICT: ${said.slice(0, bar)}`) : verdictOf(said);
  const reason = bar >= 0 ? said.slice(bar + 1).replace(/\s+/g, " ").trim() : seatReason(verdict, said);
  return { id: String(ev.id), seat, rank: seat ? SEATS.indexOf(seat) : SEATS.length, answered: Boolean(result), verdict, reason };
}

// The councils among a turn's steps, each with its readers in the order they answered (the order their results came
// in, which a Map of them keeps), its fixes and the Gate's second reading. working: the turn is still under way.
export function findCouncils(tools: Ev[], results: Map<string, Ev>, working: boolean): Council[] {
  const seats = tools.filter((ev) => isSeatStep(ev, results.get(String(ev.id))));
  if (!seats.length) return [];
  // Seven to a council; a seat named twice starts the next.
  const groups: Ev[][] = [];
  for (const ev of seats) {
    const group = groups[groups.length - 1];
    const seat = seatOf(ev, results.get(String(ev.id)));
    if (!group || group.length >= SEATS.length || (seat && group.some((x) => seatOf(x, results.get(String(x.id))) === seat))) groups.push([ev]);
    else group.push(ev);
  }
  const arrival = new Map([...results.keys()].map((k, i) => [String(k), i]));
  const at = (ev: Ev) => tools.indexOf(ev);
  const out: Council[] = [];
  groups.forEach((group, g) => {
    // One or two readers after a whole council are the Gate reading the final CV again (/apply's Step 4c.4).
    const last = out[out.length - 1];
    if (last && group.length <= 2 && last.slots.length >= 5) {
      const r = results.get(String(group[0].id));
      last.again = { state: r ? "done" : working ? "run" : "none", verdict: verdictOf(r?.preview) };
      // It is sent once the CV is built, so the fixes were done.
      if (last.slots.every((s) => s.answered) && (last.fix === "run" || last.fix === "stopped")) last.fix = "done";
      group.forEach((x) => last.hide.add(String(x.id)));
      return;
    }
    const from = at(group[group.length - 1]);
    const next = groups[g + 1] ? at(groups[g + 1][0]) : tools.length;
    const after = tools.slice(from + 1, next);
    const answered = group.filter((x) => results.has(String(x.id))).sort((x, y) => (arrival.get(String(x.id)) ?? 0) - (arrival.get(String(y.id)) ?? 0));
    const reading = group.filter((x) => !results.has(String(x.id)));
    const slots = [...answered, ...reading].map((x) => slotOf(x, results.get(String(x.id))));
    // The seven start together, but their steps come one by one: until the last has come, the seats still to come
    // stand waiting in their places, so the track doesn't grow from one station to seven.
    if (working && g === groups.length - 1 && group.length < SEATS.length && slots.every((s) => s.seat)) {
      for (const seat of SEATS) if (!slots.some((s) => s.seat === seat)) slots.push({ id: `seat:${seat}`, seat, rank: SEATS.indexOf(seat), answered: false, verdict: "", reason: "" });
    }
    const all = slots.every((s) => s.answered);
    const hide = new Set(group.map((x) => String(x.id)));
    let fix: Fix = "wait";
    let fixed: number | null = null;
    let gaps = 0;
    let again: Council["again"] = { state: "none", verdict: "" };
    const gate = after.find((x) => x.name === "GateAgain");
    if (gate) {
      const r = results.get(String(gate.id));
      again = { state: r ? "done" : working ? "run" : "none", verdict: verdictOf(`VERDICT: ${r?.preview ?? ""}`) };
      hide.add(String(gate.id));
    }
    const writer = after.find((x) => x.name === "FixPackReasons");
    if (writer) {
      // The server's writer: its answer is how many reasons it fixed and how many stayed gaps ("5|1"; once just the
      // list's length).
      hide.add(String(writer.id));
      const r = results.get(String(writer.id));
      fix = !r ? (working ? "run" : "stopped") : r.isError ? "failed" : "done";
      const [a, b] = String(r?.preview ?? "").split("|").map((n) => Number.parseInt(n, 10));
      if (Number.isFinite(a)) { fixed = a; gaps = Number.isFinite(b) ? b : 0; }
    } else if (group.some((x) => x.name === "PanelSeat")) {
      // The server goes on without a writer only when no reader answered.
      fix = all && (after.length > 0 || !working) ? "skip" : !working ? "stopped" : "wait";
    } else if (all) {
      // /apply's own fixes: the CV edited, then built (or the Gate sent again, which comes after the build).
      const edited = after.findIndex((x) => x.name === "Edit" || x.name === "Write" || x.name === "MultiEdit");
      const built = edited >= 0 && after.slice(edited + 1).some((x) => x.name === "Bash" && results.has(String(x.id)));
      // Ended with nothing edited: done when there was nothing to fix, stopped otherwise.
      fix = again.state !== "none" || built ? "done" : working ? "run" : edited >= 0 || !slots.some((s) => s.verdict === "REJECT") ? "done" : "stopped";
    } else if (!working) fix = "stopped";
    out.push({ key: String(group[0].id), slots, fix, fixed, gaps, again, hide });
  });
  // A helper's own steps go with it.
  for (const c of out) for (const ev of tools) if (ev.nested && c.hide.has(String(ev.parent))) c.hide.add(String(ev.id));
  return out;
}
