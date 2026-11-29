// The hiring panel ("ועדת קבלה") in a conversation, as its track (Sean's pick on the council board, 2026-11-29, option
// ב "המסלול", user/mockups/navira-redesign/pages/council.html): seven stations on one line from the draft to "ready".
// The CV hops from station to station, the line it has passed turning green behind it; each station turns green for a
// pass or orange for a rejection, its word under it, and the rejections' reasons gather under the track. Once the
// fixes are written the orange ones are wiped green, the end fills, and the result shows: how many read and how many
// reasons were fixed. The head carries the name, seven small marks filling as the verdicts come, and how it stands.
// The seven really read at once: the stations not yet answered wait in a quiet running state, and each answer as it
// comes moves the CV on to the next station, so the verdicts play along the track one after another, a beat apart,
// even when several come together. What was there when the track first showed (a conversation opened again) stands at
// rest, never replayed. Which steps it stands for and how they stand is ui/council.ts; its look is
// public/serious-council.css.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../app";
import { type Council, SEAT_KEYS, type Slot } from "../council";

// The board's own line drawings for the seats, and for the draft and the end.
const PATHS: Record<string, string> = {
  gate: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8.5v7M11 8.5v7M13.5 8.5v7M16 8.5v7",
  manager: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  rival: "M9 3h10v13H9zM6 7v14h10M12 7h4M12 10h4",
  ceo: "M4 20h16M5 15l5-5 3 3 6-6M15 7h4v4",
  recruiter: "M7 3h10M7 21h10M8 3l8 9-8 9M16 3l-8 9 8 9",
  teammate: "M9 8l-4 4 4 4M15 8l4 4-4 4M13.5 5.5l-3 13",
  interrogator: "M8 9V5h8v6h-4v3M12 18v1.5",
  draft: "M6 3h9l3 3v15H6zM9 9h6M9 12h6M9 15h4",
  flag: "M5 21V4h12l-2 4 2 4H5",
};
const Drawing = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[k] ?? PATHS.draft} /></svg>;
const TICK = <svg className="t" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" /></svg>;
const CROSS = <svg className="x" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" /></svg>;

// The beats: the CV's hop to a station, its reading there, the pause before the next. Barely any when motion is
// reduced: the states change at once, one after another.
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const TIMES = { move: 650, read: 520, hold: 260, wipe: 380 };
const QUICK = { move: 20, read: 120, hold: 60, wipe: 60 };

// Where the track stands as shown: how many readers are placed in the order they answered (placed; the rest wait in
// their seats' order), how many verdicts show (played), where the CV is (cv: -1 the draft, a station, or the end at
// the number of stations), which station it reads at (reading), how many rejections are wiped green (wiped), and
// whether the result shows (done).
type View = { placed: number; played: number; cv: number; reading: number; wiped: number; done: boolean };
const finished = (fix: Council["fix"]) => fix === "done" || fix === "failed" || fix === "skip";

function restView(c: Council): View {
  const n = c.slots.length;
  const a = c.slots.filter((s) => s.answered).length;
  const atEnd = a === n && (c.fix === "run" || finished(c.fix));
  const rejected = c.slots.filter((s) => s.verdict === "REJECT").length;
  return { placed: a, played: a, cv: atEnd ? n : a - 1, reading: -1, wiped: c.fix === "done" ? rejected : 0, done: a === n && finished(c.fix) };
}

// The next beat from here, and how long to wait before it; null when the track has caught up.
function nextBeat(v: View, c: Council, t: typeof TIMES): [View, number] | null {
  const n = c.slots.length;
  const a = c.slots.filter((s) => s.answered).length;
  if (v.reading >= 0) return [{ ...v, reading: -1, played: v.reading + 1 }, t.read];
  if (v.played < a) {
    if (v.cv !== v.played) return [{ ...v, placed: Math.max(v.placed, v.played + 1), cv: v.played }, v.cv < 0 ? 160 : t.hold];
    return [{ ...v, reading: v.played }, t.move];
  }
  if (v.played < n) return null;
  if (v.cv !== n && (c.fix === "run" || finished(c.fix))) return [{ ...v, cv: n }, t.hold];
  if (v.cv !== n) return null;
  const toWipe = c.fix === "done" ? c.slots.filter((s) => s.verdict === "REJECT").length : 0;
  if (v.wiped < toWipe) return [{ ...v, wiped: v.wiped + 1 }, v.wiped === 0 ? t.move : t.wipe];
  if (finished(c.fix) && !v.done) return [{ ...v, done: true }, 320];
  return null;
}

// Words that change in place: the new ones rise in as the old ones leave. Those there at first are simply there.
function Swap({ text, className }: { text: string; className: string }) {
  const [shown, setShown] = useState<{ now: { n: number; text: string }; gone?: { n: number; text: string } }>({ now: { n: 0, text } });
  useEffect(() => {
    setShown((s) => (s.now.text === text ? s : { now: { n: s.now.n + 1, text }, gone: s.now }));
  }, [text]);
  useEffect(() => {
    if (!shown.gone) return;
    const end = setTimeout(() => setShown(({ now }) => ({ now })), 320);
    return () => clearTimeout(end);
  }, [shown.gone]);
  return (
    <span className={`cn-swap ${className}`}>
      {shown.gone && <span key={shown.gone.n} className="out">{shown.gone.text}</span>}
      <span key={shown.now.n} className={shown.now.n === 0 ? "still" : ""}>{shown.now.text}</span>
    </span>
  );
}

// A number in the result, larger and in green, as the board has it.
const Counted = ({ text }: { text: string }) => <>{text.split(/(\d+)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>;

export function CouncilTrack({ council, working }: { council: Council; working: boolean }) {
  const { t } = useApp();
  const T = (key: string, params?: Record<string, string | number>) => t(`serious.chat.council.${key}`, params) as string;
  const { slots, fix, again } = council;
  const n = slots.length;
  const [view, setView] = useState(() => restView(council));
  // Shown already done: nothing in it comes in again.
  const [settled] = useState(() => view.done);
  // The rejections there when it first showed; any that come after them open into place.
  const first = useRef<Set<string>>();
  const known = (first.current ??= new Set(slots.slice(0, view.played).map((s) => s.id)));
  // The CV hops only once it has moved; standing where it was first shown, it simply stands there.
  const moved = useRef(false);

  // One beat at a time: the next is set once the last has played, from where the track stands then.
  const timer = useRef(0);
  useEffect(() => {
    if (timer.current) return;
    const beat = nextBeat(view, council, still() ? QUICK : TIMES);
    if (!beat) return;
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      if (beat[0].cv !== view.cv) moved.current = true;
      setView(beat[0]);
    }, beat[1]);
  });
  useEffect(() => () => { clearTimeout(timer.current); timer.current = 0; }, []);

  // The readers in their places: those placed in the order they answered, then those still to come in their seats'
  // order.
  const order = useMemo(() => [...slots.slice(0, view.placed), ...slots.slice(view.placed).sort((x, y) => x.rank - y.rank)], [slots, view.placed]);
  const rejectedIds = order.slice(0, view.played).filter((s) => s.verdict === "REJECT").map((s) => s.id);
  const wiped = new Set(rejectedIds.slice(0, view.wiped));
  const stopped = !working && !view.done && !finished(fix);
  const stateOf = (s: Slot, k: number) => {
    if (k === view.reading) return "on";
    if (k >= view.played) return stopped ? "idle" : "wait";
    const base = s.verdict === "PASS" ? "pass" : s.verdict === "REJECT" ? "rej" : "none";
    return wiped.has(s.id) ? `${base} fixed` : base;
  };
  const label = (s: Slot) => (s.seat ? T(`seats.${SEAT_KEYS[s.seat]}`) : T("reader"));
  const phase = view.done ? "done" : stopped ? "stopped" : view.cv === n ? "fix" : "run";

  const stat = view.done ? T("done") : stopped ? T("stopped") : phase === "fix" ? T("fixing")
    : view.cv < 0 ? T("reading") : T("of", { k: Math.min(n, view.cv + 1), n });

  // The result: how many read and how many reasons were fixed; under it how they voted, the gaps left, and the
  // Gate's second reading.
  const answered = slots.filter((s) => s.verdict).length;
  const passed = slots.filter((s) => s.verdict === "PASS").length;
  const rejected = slots.filter((s) => s.verdict === "REJECT").length;
  const silent = slots.filter((s) => s.answered && !s.verdict).length;
  const sum = fix === "skip" || !answered ? T("sumNobody")
    : fix === "failed" ? T("sumNoFix", { n: answered })
    : council.fixed === null ? T(rejected ? "sumFixed" : "sumClean", { n: answered })
    : council.fixed === 1 ? T("sumOne", { n: answered })
    : council.fixed === 0 && !rejected ? T("sumClean", { n: answered })
    : T("sum", { n: answered, k: council.fixed });
  const counts = [
    passed ? (passed === 1 ? T("passedOne") : T("passed", { n: passed })) : "",
    rejected ? (rejected === 1 ? T("rejectedOne") : T("rejected", { n: rejected })) : "",
    silent ? (silent === 1 ? T("silentOne") : T("silent", { n: silent })) : "",
    council.gaps ? (council.gaps === 1 ? T("gapsOne") : T("gaps", { n: council.gaps })) : "",
  ].filter(Boolean).join(", ");
  const second = again.state === "done" ? T("again", { verdict: again.verdict === "PASS" ? T("pass") : again.verdict === "REJECT" ? T("rej") : T("none") })
    : again.state === "run" ? T("againRun") : "";
  const sub = [counts, second].filter(Boolean).join(" · ");

  const rows = order.slice(0, view.played).filter((s) => s.verdict === "REJECT");
  return (
    <section
      className={`cn${settled ? " cn-rest" : ""}`} data-ph={phase} {...(view.reading >= 0 ? { "data-reading": "" } : {})}
      aria-label={T("kicker")} style={{ "--cols": n + 2, "--cv": view.cv + 1 } as React.CSSProperties}
    >
      <div className="cn-head">
        <span className="cn-mark" aria-hidden="true">{order.map((s, k) => <i key={s.seat || s.id} className={stateOf(s, k)} />)}</span>
        <div className="cn-name">
          <span className="cn-kick">{T("kicker")}</span>
          <p className="cn-ttl">{n === 7 ? T("title") : T("titleN", { n })}</p>
        </div>
        <Swap className="cn-stat" text={stat} />
      </div>
      <div className="cn-stage">
        <div className="cn-trk" />
        <div className="cn-prog" />
        <span className="cn-box draft"><Drawing k="draft" /></span>
        <span className="cn-endlab draft">{T("draft")}</span>
        <span className="cn-box fin"><Drawing k="flag" /></span>
        <span className="cn-endlab fin">{T("ready")}</span>
        {order.map((s, k) => (
          <div key={s.seat || s.id} className={`cn-seat ${stateOf(s, k)}`} style={{ "--k": k } as React.CSSProperties} title={k < view.played && s.reason ? s.reason : undefined}>
            <span className="cn-stn"><Drawing k={SEAT_KEYS[s.seat] ?? "draft"} /></span>
            <span className="cn-nm">{label(s)}</span>
            <span className="cn-vd"><span className="p">{T("pass")}</span><span className="r">{T("rej")}</span><span className="f">{T("fixed")}</span><span className="n">{T("none")}</span></span>
          </div>
        ))}
        <span className="cn-cv" aria-hidden="true">
          <span key={view.cv} className={`cn-pg${moved.current ? " hop" : ""}`}><i className="n" /><i /><i className="s" /><i /><i style={{ width: "80%" }} /><i className="s" /><i /></span>
        </span>
      </div>
      {rows.length > 0 && (
        <ol className="cn-why" aria-label={T("reasons")}>
          {rows.map((s) => (
            <li key={s.id} className={`cn-r${wiped.has(s.id) ? " fixed" : ""}${known.has(s.id) ? " still" : ""}`}>
              <div className="cn-r-in">
                <span className="cn-r-mark">{CROSS}{TICK}</span>
                <span className="cn-r-who">{label(s)}</span>
                {s.reason && <bdi className="cn-r-why" dir="auto">{s.reason}</bdi>}
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="cn-end">
        <div>
          <div className="cn-sumrow">
            <p className="cn-sum"><Counted text={sum} /></p>
            {sub && <p className="cn-sub"><Swap className="" text={sub} /></p>}
          </div>
        </div>
      </div>
    </section>
  );
}
