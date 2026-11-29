// The introduction: what a new user goes through once. Its first step is the program itself on the computer, done here
// by being here (the site waits for it). Then it asks for what everything else needs: the name employers see, an AI to
// work with, the CV the profile is built from (/setup reads it, in a conversation shown on the paper), where to search,
// and whether to get the daily email. A step can be left and come back to, and the track shows which are done.
// Finishing it marks it done (server.ts), with or without every step; the home page opens it again while there is no
// profile.
// The window is split in two (Sean 2026-11-28, the entry board's introduction, option ג "תא צבע לכל שלב"): the step on
// paper, and beside it a big cell of one flat colour with a white line drawing, the step's huge number and its name,
// and the track as eight circles at its foot; going to another step changes the colour and draws the line again, and
// at the end the cell splits into four that sum up what was set. Its styles are public/serious-intro.css, under .ni.
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useApp } from "../app";
import { api, Field, goTo } from "../kit";
import { SaveNote, useAutoSave } from "../autosave";
import { FlowerLoader } from "../flower-loader";
import { ENGLISH_NAME, englishOnly } from "../../names";
import { INDUSTRIES, PORTALS } from "../../portals";
import { fromList, type Level, type ListedRole, listedRole, matchListed, type Role, ROLE_FIELDS, roleQuery } from "../../roles";
import { Conversation, readBase64 } from "./chat";
import { AiKeys, marketLabel, MarketsEditor, RUN_TIMES, RUN_TIMES_ADVISED } from "./settings";

const STEPS = ["download", "hello", "name", "ai", "cv", "search", "mail", "done"] as const;
type Step = (typeof STEPS)[number];
// What the server takes into the documents folder (user.ts).
const DOC_ACCEPT = ".pdf,.docx,.doc,.txt,.md,.rtf";
// The files a drop names; the rest it counts, on a tag of their own with a plus where the others have their tick.
const SHOWN_FILES = 3;
// The opening's list of what Navira does, a line each with its drawing: a magnifier, bars climbing, a page, an envelope
// and a paper plane (turned round in Hebrew, as it flies on along the line; POINT_LINES). Sean keeps it short: only what
// a new user must hear (he took out lines on the portals and on checking CVs as too much), so ask him before adding
// one; a line goes here, in serious-text/intro.ts (points, both languages) and its drawing in POINT_LINES.
const POINTS: { key: string; turn?: boolean }[] = [{ key: "search" }, { key: "rank" }, { key: "cv" }, { key: "mail" }, { key: "send", turn: true }];
// The next of the day's run times from now, today's or else tomorrow's first: what automation.ts nextRun says when
// no run is due, for a server that doesn't say.
const nextFrom = (times: string[], now = new Date()) => {
  const sorted = [...times].sort();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const later = sorted.find((x) => x > time);
  return later ? { day: "today" as const, time: later } : { day: "tomorrow" as const, time: sorted[0] ?? "09:00" };
};

// The small drawings, lines in the colour of the words with round ends, each on a 24 grid (Line).
const LINES = {
  check: "M5 12.5l4.5 4.5L19 7",
  plus: "M12 5v14M5 12h14",
  x: "M7 7l10 10M17 7L7 17",
  find: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M15.5 15.5L20 20",
  down: "M6 9l6 6 6-6",
  chev: "M14 6l-6 6 6 6",
  expand: "M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
  shrink: "M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5",
  get: "M12 3v11 M7.5 9.5L12 14l4.5-4.5 M4 15v5h16v-5",
  page: "M7 3h7l4 4v14H7z M14 3v4h4 M10 12h5 M10 16h5",
  link: "M10 14a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7l-1.1 1.1 M14 10a4 4 0 0 0-5.7 0L5 13.3a4 4 0 0 0 5.7 5.7l1.1-1.1",
  mail: "M3 6h18v12H3z M3.5 6.5L12 13l8.5-6.5",
  rank: "M4 20h16 M6 20v-6h3v6 M10.5 20V9h3v11 M15 20v-8h3v8",
  send: "M21 3L10 14 M21 3l-7 18-4-7-7-4z",
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4",
  phone: "M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z M9.5 7.5h5v5h-5z M11 18h2",
  finger: "M6.5 8.5A6.5 6.5 0 0 1 18 9.5 M5.5 13v-1.5 M18.5 13v-1 M8.5 19.5a10 10 0 0 0 .7-3.5v-5a2.8 2.8 0 0 1 5.6 0v2 M12 11v4.5c0 2-.4 3.7-1.1 5.2 M14.8 16c0 1.6-.3 3.2-.8 4.6",
  keys: "M3 6.5h18v11H3z M6.5 10h.01 M9.5 10h.01 M12.5 10h.01 M15.5 10h.01 M18 10h.01 M7.5 14h9",
} as const;
// The industries' tiles, a drawing each (portals.ts INDUSTRIES).
const INDUSTRY_LINES: Record<string, string> = {
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  insurance: "M3 12a9 9 0 0 1 18 0z M12 12v6.5a2 2 0 0 1-4 0",
  finance: "M3 9l9-5 9 5z M5 10v8 M10 10v8 M14 10v8 M19 10v8 M3 20.5h18",
  government: "M12 3v3 M8 10a4 4 0 0 1 8 0 M4.5 10h15 M6 10v9 M10 13v6 M14 13v6 M18 10v9 M3.5 20.5h17",
  local: "M3 11l9-7 9 7 M5 9.5V20h14V9.5 M10 20v-6h4v6",
  academia: "M2 9l10-5 10 5-10 5z M6 11v5c3 2.2 9 2.2 12 0v-5 M22 9v5",
  telecom: "M12 11v10 M8.5 21h7 M8.5 7a5 5 0 0 0 0 7 M15.5 7a5 5 0 0 1 0 7 M5.6 4a9 9 0 0 0 0 13 M18.4 4a9 9 0 0 1 0 13 M12 11.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  retail: "M3 4h2.2l2.4 11h10.6l2-8H6.3 M9 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M17 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
  industry: "M3 20.5V10l5 3v-3l5 3v-3l5 3V4h3v16.5z M7 17h2 M12 17h2",
  energy: "M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z",
  transport: "M5 4h14v13H5z M5 11.5h14 M7.5 20v-3 M16.5 20v-3 M8.5 14.5h.01 M15.5 14.5h.01",
  defense: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
};
function Line({ d, className = "ni-ico" }: { d: string; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
}
// The big green words' arrow (.s-next, serious.css, turned round in Hebrew there), and the way back's.
const NEXT_ARROW = <svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H33 M25 2 L33 9 L25 16" /></svg>;
const BACK_ARROW = <svg className="ni-back-arrow" viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6 H21 M16 1 L21 6 L16 11" /></svg>;
// The way on: the big green words with their arrow, as the home page's "לשיחה ←".
function Go({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="s-next ni-next" {...rest}>{children}{NEXT_ARROW}</button>;
}

// The paper's foot under the step, where each step puts its Actions, and the end of the paper's top bar (Top), where
// whether it is saved shows.
const Foot = createContext<HTMLElement | null>(null);
const Top = createContext<HTMLElement | null>(null);

// A step's buttons: back as grey words with their arrow on the start side, another way beside it (note), what is under
// way in the middle (status, a StatusPlate), and the big green words at the end. They go in the paper's foot, so they
// stay in sight and nothing scrolls under them; a form's submit button there names its form (the form attribute).
// saved: whether what was chosen is saved, at the end of the paper's top bar, as the board has it.
function Actions({ back, note, status, saved, children }: {
  back?: () => void; note?: React.ReactNode; status?: React.ReactNode; saved?: React.ReactNode; children?: React.ReactNode;
}) {
  const { t } = useApp();
  const foot = useContext(Foot);
  const top = useContext(Top);
  if (!foot) return null;
  return (
    <>
      {createPortal(
        <div className="ni-actions">
          {back && <button type="button" className="ni-back" onClick={back}>{BACK_ARROW}{t("welcome.back")}</button>}
          {note}
          <span className="ni-mid">{status}</span>
          {children}
        </div>,
        foot,
      )}
      {saved && top && createPortal(saved, top)}
    </>
  );
}

// What is under way while the user may go on, a line in the foot's middle: the flower turning while at work (busy), a
// yellow light breathing while it waits for the user (ask), a red one once it stopped (stop).
function StatusPlate({ kind, children }: { kind: "busy" | "ask" | "stop"; children: React.ReactNode }) {
  return (
    <p className={`ni-status ${kind}`} role="status" dir="auto">
      {kind === "busy" ? <FlowerLoader size={18} /> : <i className={`ni-dot ${kind === "ask" ? "wait" : "stop"}`} aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
}

// The first step: the program on the computer, as the three little steps to it, only what to do (whether the file
// came down or was opened can't be known here, only whether the program is on), and under them whether it is on.
// Here, in the program, it is: the program is what shows this, so it says so and moves on. On the site (on false),
// before the program is found, it waits, and the way on is the download. The computer is the colour cell's drawing
// (StepCell); here are the three steps as ruled rows, a number, a drawing and the words, ticked once the program is
// on, and under them its light and what it says.
const DOWNLOAD_STEPS = ["get", "open", "link"] as const;
const DOWNLOAD_LINES: Record<string, string> = { get: LINES.get, open: LINES.page, link: LINES.link };

function DownloadStep({ on = true, next, download }: { on?: boolean; next?: () => void; download?: string }) {
  const { t } = useApp();
  return (
    <>
      <ol className="ni-rows ni-dl">
        {DOWNLOAD_STEPS.map((key, i) => (
          <li key={key}>
            <b>{i + 1}</b><Line d={DOWNLOAD_LINES[key]} /><span dir="auto">{t(`welcome.download.steps.${key}`)}</span>
            {on && <Line d={LINES.check} className="ni-ico ni-ok" />}
          </li>
        ))}
      </ol>
      <p className={`ni-conn ${on ? "on" : ""}`} role="status">
        <i className={`ni-dot ${on ? "on" : "wait"}`} aria-hidden="true" />
        <b>{on ? t("serious.intro.connected") : t("welcome.download.waiting")}</b>
        <span>{t(on ? "welcome.download.onWhy" : "welcome.download.waitingWhy")}</span>
      </p>
      <Actions>
        {on ? <Go autoFocus onClick={next}>{t("welcome.next")}</Go>
          : download && <a className="s-next ni-next" href={download}>{t("welcome.download.get")}{NEXT_ARROW}</a>}
      </Actions>
    </>
  );
}

function NameStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, err, refresh } = useApp();
  const [name, setName] = useState(String(s.intro?.name ?? ""));
  // The name is in English letters only, as on the CV: anything else typed or pasted is dropped, with a word on why.
  const [foreign, setForeign] = useState(() => Boolean(name.trim()) && !ENGLISH_NAME.test(name.trim()));
  const [error, setError] = useState("");
  const type = (typed: string) => {
    const kept = englishOnly(typed);
    setForeign(kept !== typed);
    setName(kept);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("intro/name", { name });
      await refresh();
      next();
    } catch (x) {
      setError(err(x));
    }
  };
  return (
    <form id="welcome-name" className="welcome-form" onSubmit={save}>
      <Field label={t("welcome.name.label")}>
        <input type="text" dir="ltr" lang="en" autoFocus autoComplete="name" autoCapitalize="words" spellCheck={false} placeholder="Dana Cohen"
          value={name} onChange={(e) => type(e.target.value)} />
      </Field>
      {foreign && <p className="note" role="status" dir="auto">{t("welcome.name.english")}</p>}
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      <Actions back={back}><Go type="submit" form="welcome-name" disabled={!ENGLISH_NAME.test(name.trim())}>{t("welcome.next")}</Go></Actions>
    </form>
  );
}

function AiStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, refresh } = useApp();
  const logins = s.aiLogins ?? {};
  const any = Boolean(logins.claude || logins.openai);
  const primary = async (id: string) => {
    await api("settings", { ...s.settings, aiPrimary: id }).catch(() => {});
    await refresh();
  };
  return (
    <>
      <AiKeys primary={String(s.settings.aiPrimary ?? "claude")} onPrimary={primary} />
      {!any && <p className="note" role="status">{t("welcome.ai.need")}</p>}
      <Actions back={back}><Go disabled={!any} onClick={next}>{t("welcome.next")}</Go></Actions>
    </>
  );
}

// A place to drop documents, or click to pick them: a dashed frame that turns solid under the pointer or a file held
// over it, a folder drawn in lines with the arrow dropping into it, "drop here", what goes in, and what it takes (the
// kinds of file, or LinkedIn's way to save one); once something is there, the files as round tags with a tick, from the
// left as their names read (the first few, then how many more). The flower turns beside its name while they go in.
function Drop({ label, takes, files, busy, onFiles }: { label: string; takes: React.ReactNode; files: string[]; busy: boolean; onFiles: (f: FileList | null) => void }) {
  const { t } = useApp();
  const [over, setOver] = useState(false);
  return (
    <label
      className={`ni-drop ${over ? "over" : ""} ${files.length ? "has" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); }}
    >
      <input type="file" accept={DOC_ACCEPT} multiple className="welcome-file" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      <svg className="ni-fold" viewBox="0 0 58 50" aria-hidden="true"><path d="M3 12V6h16l4 5h32v35H3z" /><path className="ni-fold-arrow" d="M29 -10v20 M22 4l7 7 7-7" /></svg>
      <strong className="ni-drop-what">{label}{busy && <FlowerLoader size={16} />}</strong>
      {!files.length && <><span className="ni-drop-call">{t("welcome.cv.dropHere")}</span><span className="ni-drop-note">{t("welcome.cv.orPick")}</span></>}
      {files.length ? (
        <span className="ni-files" dir="ltr">
          {files.slice(0, SHOWN_FILES).map((f) => <span key={f} className="ni-file"><Line d={LINES.check} /><bdi>{f}</bdi></span>)}
          {files.length > SHOWN_FILES && (
            <span className="ni-file rest">
              <Line d={LINES.plus} />
              <bdi dir="auto">{files.length - SHOWN_FILES === 1 ? t("welcome.cv.oneMore") : t("welcome.cv.nMore", { n: files.length - SHOWN_FILES })}</bdi>
            </span>
          )}
        </span>
      ) : null}
      {takes}
    </label>
  );
}

// The CV step's conversation box, a panel in a fine rule on the paper, its bar in small mono letters with a round pill
// to make it big: the box itself leaves the paper for nearly the whole window, in an ink rule over the step dimmed with
// the paper (never blurred), and comes back, keeping its frame and bar and the one conversation in it, which fills each
// size as the box grows and shrinks, so nothing in it is drawn again. While it is out, an empty room of the same size
// keeps its place on the paper, and Escape, or a click anywhere outside it, brings it back.
function ConversationBox({ id }: { id: string }) {
  const { t } = useApp();
  const [big, setBig] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  const place = (r: DOMRect) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
  const timing = { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
  const resize = async (toBig: boolean) => {
    const el = box.current;
    if (!el || moving.current) return;
    if (calm) return setBig(toBig);
    moving.current = true;
    const start = el.getBoundingClientRect();
    if (toBig) {
      flushSync(() => setBig(true));
      shade.current?.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      await el.animate([place(start), place(el.getBoundingClientRect())], timing).finished.catch(() => {});
    } else {
      const end = room.current!.getBoundingClientRect();
      shade.current?.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: "forwards" });
      const back = el.animate([place(start), place(end)], { ...timing, fill: "forwards" });
      await back.finished.catch(() => {});
      flushSync(() => setBig(false));
      back.cancel();
    }
    moving.current = false;
  };
  useEffect(() => {
    if (!big) return;
    const shut = (e: KeyboardEvent) => { if (e.key === "Escape") resize(false); };
    addEventListener("keydown", shut);
    return () => removeEventListener("keydown", shut);
  });
  return (
    <>
      {big && <div className="ni-shade" ref={shade} onClick={() => resize(false)} />}
      {big && <div className="ni-convo-room" ref={room} />}
      <div className={`ni-convo ${big ? "big" : ""}`} ref={box} data-popovers="" role={big ? "dialog" : undefined} aria-modal={big || undefined} aria-label={big ? t("serious.intro.convo") : undefined}>
        <div className="ni-convo-bar">
          <span>{t("serious.intro.convo")}</span>
          <button type="button" className="ni-big" onClick={() => resize(!big)}>
            {t(big ? "welcome.cv.smaller" : "welcome.cv.bigger")}<Line d={big ? LINES.shrink : LINES.expand} />
          </button>
        </div>
        <Conversation key={id} id={id} bare />
      </div>
    </>
  );
}

// The introduction's /setup conversations work at automatic access: the profile's files, the user's instructions and
// the roles are written without asking for each (policy.ts), everything else still asks. Sean asked for it, so that
// the reading of the CV doesn't stop for every file while the introduction goes on (2026-11-09).
const SETUP_ACCESS = "auto";

// The newest /setup conversation, the one the CV step and the track are about.
const latestSetup = (sessions: any[]) => sessions.filter((x) => /^\/setup\b/.test(x.title)).sort((a, b) => b.createdAt - a.createdAt)[0];

// The CV and a LinkedIn PDF go into the documents folder, and the way on starts /setup reading them in the
// background: the introduction goes on, the reading at work on every step and the track marking this one until the
// profile is saved, and the step shows the conversation when it is back to (it asks there what it needs). Without a CV the
// red button interviews instead, here, or goes back to the interview already under way. The step opens on the
// conversation while it goes, before the profile is saved, or once the interview was started here (talk), unless the
// files were asked for in it (filesFor, the conversation's id, kept by Welcome so coming back to the step keeps
// them). From the conversation the way to the files and the way on are always there, whatever it is doing, so the
// step never holds anyone in it. Shown, it tells the introduction what it is (onConversation), for the words over it,
// and it can be made big (ConversationBox).
function CvStep({ next, back, onConversation, filesFor, onFiles }: {
  next: () => void; back: () => void; onConversation: (kind: string) => void; filesFor: string; onFiles: (id: string) => void;
}) {
  const { s, t, err, refresh } = useApp();
  const docs = s.intro?.documents ?? { cv: [], linkedin: [] };
  const setup = latestSetup(s.sessions);
  const working = setup?.status === "running" || setup?.status === "waiting";
  const [talk, setTalk] = useState(false);
  // On the way on from the files: they stay on the paper as it turns, rather than the reading that starts.
  const [leaving, setLeaving] = useState(false);
  const shown = Boolean(setup && !leaving && filesFor !== setup.id && (talk || working || !s.profileReady));
  const kind = !shown ? "" : /--interview\b/.test(setup!.title) ? "interview" : /--from-documents\b/.test(setup!.title) ? "reading" : "other";
  useEffect(() => { onConversation(kind); }, [kind, onConversation]);
  useEffect(() => () => onConversation(""), [onConversation]);
  // Files added on this visit, which the way on reads even with a profile saved already.
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const any = docs.cv.length + docs.linkedin.length > 0;
  const upload = async (kind: "cv" | "linkedin", files: FileList | null) => {
    if (!files?.length) return;
    setBusy(kind);
    setError("");
    try {
      for (const f of Array.from(files)) await api("intro/document", { kind, name: f.name, data: await readBase64(f) });
      await refresh();
      setAdded(true);
    } catch (x) {
      setError(err(x));
    }
    setBusy("");
  };
  // On, when there is something to read that nothing reads yet (files added now, or files with no profile from them
  // and no conversation at work): the reading starts here, in sight, the step showing its conversation, so that one
  // that can't start (no AI signed in that works) shows at once and not behind the next steps; from there the way on
  // goes on while it reads. A conversation still at work is stopped first. Nothing to read, it goes on at once.
  const onward = async () => {
    if (any && (added || (!s.profileReady && !working))) {
      setError("");
      setLeaving(true);
      try {
        if (setup && working) await api(`sessions/${setup.id}/interrupt`, {}).catch(() => {});
        await api("sessions", { prompt: "/setup --from-documents", access: SETUP_ACCESS });
        await refresh();
        onFiles("");
        setAdded(false);
      } catch (x) {
        setError(err(x));
      }
      setLeaving(false);
      return;
    }
    next();
  };
  // The interview: the one under way goes on where it was (unless it stopped with an error, or the profile is saved
  // and this is to make it again); otherwise a new one.
  const interview = async () => {
    if (setup && /--interview\b/.test(setup.title) && setup.status !== "error" && !s.profileReady) {
      onFiles("");
      setTalk(true);
      return;
    }
    setError("");
    try {
      await api("sessions", { prompt: "/setup --interview", access: SETUP_ACCESS });
      await refresh();
      onFiles("");
      setTalk(true);
    } catch (x) {
      setError(err(x));
    }
  };
  if (setup && shown) {
    // In the middle of the foot, what the conversation is doing: reading at work (an interview at work shows it in
    // the conversation itself), waiting for the user, or stopped before the profile was saved.
    const plate = setup.status === "running" ? (kind === "reading" && <StatusPlate kind="busy">{t("serious.intro.working")}</StatusPlate>)
      : setup.status === "error" ? (!s.profileReady && <StatusPlate kind="stop">{t("welcome.cv.stuck")}</StatusPlate>)
      : (setup.status === "waiting" || !s.profileReady) && <StatusPlate kind="ask">{t("serious.intro.asks")}</StatusPlate>;
    const again = () => { setTalk(false); onFiles(setup.id); };
    return (
      <>
        <ConversationBox id={setup.id} />
        <Actions back={back} status={plate || undefined}
          note={<button type="button" className="s-pill ni-pill" onClick={again}>{t(s.profileReady ? "welcome.cv.newCv" : "welcome.cv.upload")}</button>}>
          <Go onClick={next}>{t("welcome.next")}</Go>
        </Actions>
      </>
    );
  }
  // What each drop takes, under it: the kinds of file, or LinkedIn's way to save one as a PDF, its steps with the
  // arrow between them.
  const kinds = t("welcome.cv.kinds").split("|");
  const path = t("welcome.cv.linkedinSteps").split("|").map((step: string, i: number) => (
    <React.Fragment key={step}>{i > 0 && <Line d={LINES.chev} className="ni-ico ni-onward" />}<span>{step}</span></React.Fragment>
  ));
  return (
    <>
      <div className="ni-drops">
        <Drop label={t("welcome.cv.cv")} files={docs.cv} busy={busy === "cv"} onFiles={(f) => upload("cv", f)}
          takes={<span className="ni-drop-note">{kinds.map((k: string, i: number) => <React.Fragment key={k}>{i > 0 && " · "}<bdi>{k}</bdi></React.Fragment>)}</span>} />
        <Drop label={t("welcome.cv.linkedin")} files={docs.linkedin} busy={busy === "linkedin"} onFiles={(f) => upload("linkedin", f)}
          takes={<span className="ni-path">{path}</span>} />
      </div>
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      {/* Without a CV file, the step's other way, quiet words underlined beside the way back, starts the interview
          instead, straight away. */}
      <Actions back={back} note={<button type="button" className="ni-quiet" onClick={interview}>{t("welcome.cv.none")}</button>}>
        <Go disabled={!any && !s.profileReady} onClick={onward}>{t("welcome.next")}</Go>
      </Actions>
    </>
  );
}

// Where to search, as on the settings screen, in tabs: the markets, the level, the roles from the ready-made list, and
// the industries, one at a time on a panel under the tabs, each tab with what is chosen on it so far. The way on and
// back go from tab to tab before they leave the step, which needs a market and a role: the way on from the last tab
// with one missing opens its tab instead, which says then what is missing (tried), and not before. /setup may have
// chosen roles already; they show here picked.
const SEARCH_TABS = ["places", "level", "roles", "industries"] as const;
type SearchTab = (typeof SEARCH_TABS)[number];
const LEVELS: Level[] = ["any", "junior", "middle", "senior"];
// A level's picture, three bars climbing in thin lines: its own lit and the others in outline, all of them lit for any
// level (bright green on the card picked, which is ink).
const BAR_X = [28, 15, 2];
const BAR_H = [12, 20, 28];
function LevelSteps({ level }: { level: Level }) {
  const lit = (step: number) => level === "any" || LEVELS.indexOf(level) === step + 1;
  return (
    <svg className="ni-bars" viewBox="0 0 40 30" aria-hidden="true">
      {BAR_H.map((h, i) => <rect key={i} className={lit(i) ? "lit" : ""} x={BAR_X[i]} y={29 - h} width={10} height={h} />)}
    </svg>
  );
}

// How long the level's word takes to type into the search box, a letter at a time, and to delete, and the pause
// before its first letter.
const TYPE_MS = 85;
const DELETE_MS = 45;
const TYPE_START_MS = 260;

// The word as the box shows it at the moment: the one before deleted a letter at a time, and the new one typed in
// the same way, from the tab's opening too; all at once for those who ask for less motion.
function useTyped(word: string) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (shown === word) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(word); return; }
    const typing = word.startsWith(shown);
    const timer = setTimeout(() => setShown(typing ? word.slice(0, shown.length + 1) : shown.slice(0, -1)),
      typing ? (shown ? TYPE_MS : TYPE_START_MS) : DELETE_MS);
    return () => clearTimeout(timer);
  }, [shown, word]);
  return shown;
}

// What the level does to the search: one of the roles chosen from the list, or Backend before any is, searched as
// it will be, in a box like a search's. The word the level adds is typed in as it changes, each letter dropping into
// place, the caret where the letters go meanwhile and at the end after; once typed, the highlighter is drawn over
// it. The tab has no heading, for all of it to fit without scrolling: the cards say what the level is.
function LevelEffect({ roles, level }: { roles: any[]; level: Level }) {
  const { t } = useApp();
  const role = roles.map((r) => listedRole(r.id)).find((r) => r && !r.fixed) ?? listedRole("backend")!;
  const added = roleQuery(role, level).slice(0, -role.title.length).trim();
  const shown = useTyped(added);
  const typing = shown !== added;
  const caret = <span className={`level-caret ${typing ? "typing" : ""}`} />;
  return (
    <div className="level-query" dir="ltr" role="img" aria-label={t("welcome.search.levelSearch", { query: roleQuery(role, level) })}>
      <Line d={LINES.find} className="ni-ico level-query-find" />
      <span>
        {shown && <span className={`level-added ${typing ? "" : "inked"}`}>{[...shown].map((c, i) => <span key={i} className="level-letter">{c}</span>)}</span>}
        {typing && caret}
        {shown && <span className="level-gap" />}
        {role.title}
        {!typing && caret}
      </span>
    </div>
  );
}

// The roles, as an index: the fields down the start side, the open one in the highlighter, each with how
// many of its roles are chosen, and the open field's roles beside them, a block each in rows of three, green with a
// tick once chosen. A box above them finds roles in the whole list by any of their names, in either language, and
// offers what is typed as a role of one's own when the list has none of that name, which the search then looks for
// as typed (roles.ts). Enter does what the box offers. One's own roles have a field at the end while there are any,
// where a click removes one. All of it fits the panel of the tallest step, as the level's does.
const OWN = "own";
// The most roles the box's finds show: rows of three, one of them taken by the offer of one's own when there is one.
const FOUND_MOST = 9;
// Names compared word by word from the start of a word, whatever stands between the words, so "dev" finds Backend
// Developer and ".net" .NET, but "bi" not Mobile.
const plain = (s: string) => ` ${s.toLowerCase().split(/[\s/.,()\-]+/).filter(Boolean).join(" ")}`;
const LISTED_ROLES = ROLE_FIELDS.flatMap((f) => f.roles);
const namesOf = (r: ListedRole) => [r.title, r.he, r.en, r.hebrew ?? ""].map(plain);
const fieldOf = (r: ListedRole) => ROLE_FIELDS.find((f) => f.roles.includes(r))!.id;

function RolesPicker({ draft, update, missing = false }: { draft: any; update: (fn: (d: any) => void) => void; missing?: boolean }) {
  const { t, lang } = useApp();
  // The tick on a role chosen.
  const tick = <Line d={LINES.check} />;
  const roles: Role[] = draft.roles;
  const own = roles.filter((r) => !listedRole(r.id));
  const picked = (id: string) => roles.some((x) => x.id === id);
  const [field, setField] = useState(() => ROLE_FIELDS.find((f) => f.roles.some((r) => picked(r.id)))?.id ?? ROLE_FIELDS[0].id);
  const [query, setQuery] = useState("");
  const typed = plain(query);
  const words = typed.trim() ? typed : "";
  const exact = words ? (matchListed(query, draft.seniority) ?? LISTED_ROLES.find((r) => namesOf(r).includes(words))) : undefined;
  const offer = Boolean(words) && !exact && !own.some((r) => plain(r.query) === words || plain(r.label) === words);
  const found = words ? LISTED_ROLES.filter((r) => namesOf(r).some((n) => n.includes(words))) : [];
  const ownFound = words ? own.filter((r) => plain(r.label).includes(words) || plain(r.query).includes(words)) : [];
  const open = field === OWN && !own.length ? ROLE_FIELDS[0].id : field;
  const index = [
    ...ROLE_FIELDS.map((f) => ({ id: f.id, name: f[lang], n: f.roles.filter((r) => picked(r.id)).length })),
    ...(own.length ? [{ id: OWN, name: t("settings.ownRoles"), n: own.length }] : []),
  ];
  const toggle = (r: ListedRole) => update((d) => {
    d.roles = picked(r.id) ? d.roles.filter((x: Role) => x.id !== r.id) : [...d.roles, fromList(r, d.seniority)];
  });
  const remove = (r: Role) => update((d) => { d.roles = d.roles.filter((x: Role) => x.id || x.query !== r.query); });
  const take = () => {
    const typed = query.trim();
    if (exact) {
      if (!picked(exact.id)) toggle(exact);
      setField(fieldOf(exact));
    } else if (offer) {
      update((d) => { d.roles.push({ label: typed, query: typed }); });
      setField(OWN);
    } else return;
    setQuery("");
  };
  const pick = (r: ListedRole) => (
    <button key={r.id} type="button" className="role-pick" dir="auto" aria-pressed={picked(r.id)} onClick={() => toggle(r)}>
      {picked(r.id) && tick}<span>{r[lang]}</span>
    </button>
  );
  const mine = (r: Role) => (
    <button key={r.query} type="button" className="role-pick" dir="auto" aria-pressed="true" aria-label={`${t("common.remove")} ${r.label}`} onClick={() => remove(r)}>
      {tick}<span>{r.label}</span>
    </button>
  );
  const shown = words
    ? [...found.map(pick), ...ownFound.map(mine)].slice(0, offer ? FOUND_MOST - 3 : FOUND_MOST)
    : open === OWN ? own.map(mine) : ROLE_FIELDS.find((f) => f.id === open)!.roles.map(pick);
  return (
    <div className="roles-picker">
      <div className="role-index" role="group" aria-label={t("welcome.search.tabs.roles")}>
        {index.map((f) => (
          <button key={f.id} type="button" aria-pressed={!words && open === f.id} onClick={() => { setField(f.id); setQuery(""); }}>
            <span>{f.name}</span>{f.n > 0 && <span className="welcome-count on">{f.n}</span>}
          </button>
        ))}
      </div>
      <div className="role-side">
        <label className="role-find">
          <input type="text" dir={query ? "auto" : undefined} maxLength={60} value={query} placeholder={t("welcome.search.rolesFind")} aria-label={t("welcome.search.rolesFind")}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); take(); }
              else if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); }
            }} />
          <Line d={LINES.find} className="ni-ico role-find-icon" />
        </label>
        {missing && !roles.length && <p className="error-line" role="alert">{t("welcome.search.noRole")}</p>}
        <div className="role-grid" role="group" aria-label={words ? t("welcome.search.rolesFind") : index.find((f) => f.id === open)!.name}>
          {shown}
          {offer && (
            <button type="button" className="role-pick role-add" onClick={take}>
              <Line d={LINES.plus} /><span>{t("welcome.search.addOwn")} <bdi>{query.trim()}</bdi></span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// The industries outside high-tech, as tiles (portals.ts): green while their employers are read, which is every one
// until some are turned off. Lit as the settings have it: in the industries chosen, none meaning all, and outside
// high-tech only while that is on, except defence, which is read either way. A change writes both back: the tiles
// lit as the industries, with high-tech kept among them for the daily run to go on searching it (settings.ts), or
// none for all of them; and outside high-tech on while any tile but defence is lit. With none lit, no employer is.
const TILES = INDUSTRIES.filter((i) => i.id !== "hightech");
// How many of each industry's employers are read, and of them all, in round hundreds once there are a hundred
// ("100+").
const EMPLOYERS: Record<string, number> = Object.fromEntries(TILES.map((i) => [i.id, PORTALS.filter((p) => p.kind === "employer" && p.how === "read" && p.industry === i.id).length]));
const ALL_EMPLOYERS = Object.values(EMPLOYERS).reduce((a, b) => a + b, 0);
const ALL_SAID = ALL_EMPLOYERS >= 100 ? `${Math.floor(ALL_EMPLOYERS / 100) * 100}+` : String(ALL_EMPLOYERS);
const tilesLit = (d: any) => {
  const chosen: string[] = d.industries ?? [];
  return TILES.map((i): string => i.id).filter((id) => (!chosen.length || chosen.includes(id)) && (d.lowTech !== false || id === "defense"));
};
// How long the tiles' wave lasts, coming in or turned over all at once: a step of 35ms between them (styles.css)
// and the last one's hop.
const WAVE_MS = TILES.length * 35 + 340;

// The tiles, under what they are about and a switch of two, all of them or high-tech only. They come in with a wave,
// and the switch turns them over in another (switched), the grid drawn again for it to start over.
function IndustryTiles({ draft, update }: { draft: any; update: (fn: (d: any) => void) => void }) {
  const { t, lang } = useApp();
  const lit = tilesLit(draft);
  const [waves, setWaves] = useState(0);
  const [wave, setWave] = useState(true);
  useEffect(() => {
    if (!wave) return;
    const timer = setTimeout(() => setWave(false), WAVE_MS);
    return () => clearTimeout(timer);
  }, [wave, waves]);
  const light = (on: (id: string) => boolean) => update((d) => {
    const ids = TILES.map((i) => i.id).filter(on);
    d.industries = ids.length === TILES.length ? [] : ["hightech", ...ids];
    d.lowTech = ids.some((id) => id !== "defense");
  });
  const all = (on: boolean) => { light(() => on); setWaves((n) => n + 1); setWave(true); };
  return (
    <>
      <div className="ind-head">
        <div className="ind-words">
          <span className="ind-title">{t("settings.lowTech")}</span>
          <span className="ind-note">{t("welcome.search.industriesNote", { n: ALL_SAID })}</span>
        </div>
        <div className={`segmented ${waves ? "moved" : ""}`} role="group" aria-label={t("settings.lowTech")}>
          <button type="button" aria-pressed={lit.length === TILES.length} onClick={() => all(true)}>{t("welcome.search.all")}</button>
          <button type="button" aria-pressed={!lit.length} onClick={() => all(false)}>{t("welcome.search.onlyHightech")}</button>
        </div>
      </div>
      <div key={waves} className={`ind-grid ${wave ? "wave" : ""} ${wave && waves ? "switched" : ""}`} role="group" aria-label={t("welcome.search.tabs.industries")}>
        {TILES.map((i, n) => {
          const on = lit.includes(i.id);
          return (
            <button key={i.id} type="button" className="ind-tile" style={{ "--i": n } as React.CSSProperties} aria-pressed={on}
              aria-label={`${i[lang]}, ${t("welcome.search.employers", { n: EMPLOYERS[i.id] })}`}
              onClick={() => light((id) => (id === i.id ? !on : lit.includes(id)))}>
              <span className="ind-count">{EMPLOYERS[i.id]}</span>
              <Line d={INDUSTRY_LINES[i.id] ?? LINES.page} className="ni-ico ind-icon" />
              <span className="ind-name">{t(`welcome.search.industry.${i.id}`)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function SearchStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, lang, refresh } = useApp();
  const [draft, setDraft] = useState<any>(() => structuredClone(s.settings));
  const saving = useAutoSave(draft, async (d) => { await api("settings", { ...d, language: lang }); await refresh(); });
  const update = (fn: (d: any) => void) => { const n = structuredClone(draft); fn(n); setDraft(n); };
  const [tab, setTab] = useState<SearchTab>("places");
  const at = SEARCH_TABS.indexOf(tab);
  const last = at === SEARCH_TABS.length - 1;
  const [tried, setTried] = useState(false);
  const onward = () => {
    if (!last) return setTab(SEARCH_TABS[at + 1]);
    const missing = !draft.markets.length ? "places" : !draft.roles.length ? "roles" : null;
    if (!missing) return next();
    setTried(true);
    setTab(missing);
  };
  const count = (n: number | string, on: boolean) => <span className={`welcome-count ${on ? "on" : ""}`}>{n}</span>;
  const lit = tilesLit(draft).length;
  const tick = <Line d={LINES.check} className="ni-ico ni-ok" />;
  const status: Record<SearchTab, React.ReactNode> = {
    places: draft.markets.length ? tick : null,
    level: tick,
    roles: count(draft.roles.length, draft.roles.length > 0),
    industries: lit === TILES.length ? count(t("welcome.search.all"), false) : count(lit, lit > 0),
  };
  return (
    <>
      <div className="search-tabs" role="tablist" aria-label={t("welcome.search.title")}>
        {SEARCH_TABS.map((x) => (
          <button key={x} type="button" role="tab" id={`search-tab-${x}`} aria-selected={tab === x} aria-controls="search-panel"
            className={`search-tab s-pill ${tab === x ? "here" : ""}`} onClick={() => setTab(x)}>
            {t(`welcome.search.tabs.${x}`)}{status[x]}
          </button>
        ))}
      </div>
      <div key={tab} className="search-panel" id="search-panel" role="tabpanel" aria-labelledby={`search-tab-${tab}`}>
        {/* Its pins, × and + are the site's line icons (not bare), restyled under .ni. */}
        {tab === "places" && <MarketsEditor quiet={!tried} draft={draft} update={update} title={<h2 className="welcome-sub">{t("settings.markets")}</h2>} />}
        {tab === "level" && (
          <>
            <div className="level-picks" role="group" aria-label={t("settings.seniority")}>
              {LEVELS.map((v) => (
                <button key={v} type="button" className="level-pick" aria-pressed={draft.seniority === v} onClick={() => update((d) => {
                  d.seniority = v;
                  d.roles = d.roles.map((r: any) => (listedRole(r.id) ? fromList(listedRole(r.id)!, v) : r));
                })}>
                  <LevelSteps level={v} />
                  <span className="level-words">
                    <span className="level-name">{t(`settings.levels.${v}`)}</span>
                    <span className="level-who">{t(`welcome.search.levelWho.${v}`)}</span>
                  </span>
                </button>
              ))}
            </div>
            <span className="ni-kicker ni-q-label">{t("serious.intro.inQuery")}</span>
            <LevelEffect roles={draft.roles} level={draft.seniority} />
          </>
        )}
        {tab === "roles" && <RolesPicker draft={draft} update={update} missing={tried} />}
        {tab === "industries" && <IndustryTiles draft={draft} update={update} />}
      </div>
      {/* Whether it is saved says so the whole time, at the top of the paper. */}
      <Actions back={() => (at > 0 ? setTab(SEARCH_TABS[at - 1]) : back())} saved={<SaveNote state={saving} all />}>
        <Go onClick={onward}>{t("welcome.next")}</Go>
      </Actions>
    </>
  );
}

// Google's page for making an app password, and the code that opens it on a phone (public/app-passwords-qr.svg,
// made from this address).
const APP_PASSWORDS = "https://myaccount.google.com/apppasswords";
// How long the sheet takes to go away; matches its closing in serious-intro.css.
const CLOSE_MS = 240;
// The phone's steps, each numbered with a drawing that draws itself: the phone with the code being scanned, a
// fingerprint, the keyboard.
const PHONE_STEPS = ["scan", "confirm", "type"] as const;
const PHONE_LINES = { scan: "phone", confirm: "finger", type: "keys" } as const;

// How to make an app password (MailStep): Google asks to confirm the sign-in with a fingerprint, a face or a passkey,
// which a desktop computer often can't give. So first which computer this is: on one that can, Google's page opens
// at once; otherwise the password is made on the phone, through the code or the address, and typed in here. Its ×, a
// click outside it or Escape closes it; however it closes, it goes away first, its backdrop with it, and only then
// goes. With reduced motion it just goes.
// It is (Sean 2026-11-28, the entry board's app password, option ב "גיליון מהצד") a sheet the full height of the window
// from the side of the colour cell, the mail step still in sight on the other: the question is a choice of
// two rows, and the row chosen unrolls in place, the laptop's with the way to Google's page (which opens it and
// closes the sheet), the desktop's with the code, the phone's steps numbered with a drawing each that draws itself,
// the address, and the way back to type the password in. Picking the other row rolls the first back up.
function AppPasswordHelp({ onClose, onTyping }: { onClose: () => void; onTyping: () => void }) {
  const { t } = useApp();
  const box = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  // The row chosen, none at first.
  const [way, setWay] = useState<"" | "laptop" | "desktop">("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    box.current?.showModal();
    return () => timers.current.forEach(clearTimeout);
  }, []);
  // Gone, and then what is to happen next, once nothing waits behind the window any more.
  const close = (then?: () => void) => {
    if (closing) return;
    const go = () => { box.current?.close(); then?.(); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
    setClosing(true);
    timers.current.push(setTimeout(go, CLOSE_MS));
  };
  // A row of the choice, and under it what it unrolls (rolled up and out of the keyboard's way while not chosen).
  const row = (key: "laptop" | "desktop", body: React.ReactNode) => (
    <div className={`ni-way ${way === key ? "on" : ""}`}>
      <button type="button" className="ni-way-row" aria-expanded={way === key} aria-controls={`ni-way-${key}`} onClick={() => setWay(way === key ? "" : key)}>
        <i aria-hidden="true" />{t(`welcome.mail.help.${key}`)}<Line d={LINES.down} className="ni-ico ni-way-chev" />
      </button>
      <div className="ni-roll" id={`ni-way-${key}`} ref={(el) => { if (el) el.inert = way !== key; }}>
        <div className="ni-roll-in">{body}</div>
      </div>
    </div>
  );
  return (
    <dialog ref={box} className={`ni-ask ${closing ? "closing" : ""}`} aria-labelledby="welcome-ask-title"
      onClose={onClose} onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="ni-ask-bar">
        <span className="ni-kicker">{t("serious.intro.help.kicker")}</span>
        <button type="button" className="ni-x" aria-label={t("common.close")} onClick={() => close()}><Line d={LINES.x} /></button>
      </div>
      <div className="ni-ask-in">
        <h2 id="welcome-ask-title">{t("welcome.mail.help.title")}</h2>
        <p>{t("welcome.mail.help.text")}</p>
        <span className="ni-kicker ni-ask-q">{t("welcome.mail.help.question")}</span>
        <div className="ni-ways">
          {row("laptop", (
            <div className="ni-lap">
              <p>{t("serious.intro.help.laptop")}</p>
              <a className="s-next ni-next sm" href={APP_PASSWORDS} target="_blank" rel="noopener noreferrer" onClick={() => close()}>{t("serious.intro.help.google")}{NEXT_ARROW}</a>
            </div>
          ))}
          {row("desktop", (
            <>
              <div className="ni-phone">
                <img className="ni-qr" src="/app-passwords-qr.svg" width={164} height={164} alt={t("welcome.mail.help.code")} />
                <ol>
                  {PHONE_STEPS.map((step, i) => (
                    <li key={step} style={{ "--i": i } as React.CSSProperties}>
                      <span className="ni-step-mark">
                        <svg className="ni-ico" viewBox="0 0 24 24" aria-hidden="true"><path pathLength={1} d={LINES[PHONE_LINES[step]]} /></svg>
                        <b aria-hidden="true">{i + 1}</b>
                      </span>
                      <span>{t(`welcome.mail.help.${step}`)}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <p className="ni-addr">{t("welcome.mail.help.address")} <bdi dir="ltr">myaccount.google.com/apppasswords</bdi></p>
              <div className="ni-ask-done"><button type="button" className="s-pill ink" onClick={() => close(onTyping)}>{t("welcome.mail.help.done")}</button></div>
            </>
          ))}
        </div>
      </div>
    </dialog>
  );
}

// The hours of the day in the strip for the daily email's times (HourStrip), midnight first: the sky's colour at each
// (--sky), and the night's hours.
const SKY = [
  "#1a1f52", "#1a1f52", "#1d2360", "#222a6e", "#2f3a8a", "#5b4a96", "#ee9b90", "#f6c28b", "#a9dcef", "#94d2ec", "#86c7e6", "#7fc2e4",
  "#7abfe3", "#7fc2e4", "#86c7e6", "#94cde8", "#a7cfe0", "#f3c26b", "#ef8f5a", "#a8578f", "#5b3f8f", "#33337a", "#262c6e", "#1f2463",
];
const NIGHT = new Set([0, 1, 2, 3, 4, 20, 21, 22, 23]);
const hourTime = (h: number) => `${String(h).padStart(2, "0")}:00`;

// The daily email's times: 24 cells in fine rules, an hour to each with its number under it, from midnight at the
// start round to the last hour, the night's on the soft grey, the moon at midnight and the sun at noon in lines. An
// hour pressed lights up green with an envelope, as many as wanted but one at least: taking the last away, the strip
// shakes its head. Times saved with minutes light their hour. One stop for Tab, the arrows going along it the way it
// runs on the screen.
function HourStrip({ times, onChange, labelledBy }: { times: string[]; onChange: (times: string[]) => void; labelledBy: string }) {
  const lit = new Set(times.map((x) => parseInt(x, 10)));
  const strip = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(() => (lit.size ? Math.min(...lit) : 9));
  // Its class taken off and put back on, so that it shakes again each time.
  const no = () => {
    const el = strip.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  };
  const toggle = (h: number) => {
    setAt(h);
    if (lit.has(h)) return lit.size > 1 ? onChange(times.filter((x) => parseInt(x, 10) !== h)) : no();
    onChange([...times, hourTime(h)].sort());
  };
  const move = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const by: Record<string, number> = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    const to = e.key === "Home" ? 0 : e.key === "End" ? 23 : e.key in by ? (at + by[e.key] + 24) % 24 : null;
    if (to === null) return;
    e.preventDefault();
    setAt(to);
    strip.current?.querySelectorAll<HTMLButtonElement>(".hour")[to]?.focus();
  };
  return (
    <div ref={strip} className="hour-strip" role="group" aria-labelledby={labelledBy}
      onAnimationEnd={(e) => { if (e.animationName === "shake" || e.animationName === "ni-shake") e.currentTarget.classList.remove("shake"); }}>
      {SKY.map((sky, h) => (
        <button key={h} type="button" className={`hour ${NIGHT.has(h) ? "night" : ""}`} style={{ "--sky": sky } as React.CSSProperties}
          aria-label={hourTime(h)} aria-pressed={lit.has(h)} tabIndex={h === at ? 0 : -1}
          onClick={() => toggle(h)} onKeyDown={move}>
          <span className="hour-sky">
            {lit.has(h) ? <Line d={LINES.mail} className="ni-ico hour-mail" /> : h === 0 ? <Line d={LINES.moon} /> : h === 12 ? <Line d={LINES.sun} /> : null}
          </span>
          <span className="hour-n">{String(h).padStart(2, "0")}</span>
        </button>
      ))}
    </div>
  );
}

// Claude's quota, in the note under the hours once more are picked than are advised: a battery drawn in lines whose
// four bars drain as more are picked, three of them at four to six hours a day and one fewer every three hours more,
// in hotter colours (red, orange and yellow), empty from thirteen.
const batteryBars = (hours: number) => Math.max(0, 3 - Math.floor((hours - 4) / 3));
const NI_BARS = ["", "#ba080d", "#f5571c", "#fab23a"];

// The daily email: the Gmail account it goes out from, and the same address to get it, and at the bottom the hours
// it runs at. Saved, the run is on; it can wait, and the settings screen turns it on later.
function MailStep({ next, back }: { next: () => void; back: () => void }) {
  const { s, t, lang, err, refresh } = useApp();
  const on = Boolean(s.settings.automation?.enabled);
  const [email, setEmail] = useState(String(s.settings.automation?.email ?? ""));
  const [password, setPassword] = useState("");
  const [help, setHelp] = useState(false);
  const passwordBox = useRef<HTMLInputElement>(null);
  const [times, setTimes] = useState<string[]>(() => (s.settings.automation?.runTimes?.length ? s.settings.automation.runTimes : ["09:00"]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("automation/mail", { user: email, password });
      await api("settings", { ...s.settings, automation: { ...s.settings.automation, enabled: true, email, runTimes: times } });
      await refresh();
      next();
    } catch (x) {
      setError(err(x));
    }
    setBusy(false);
  };
  if (on) {
    const when = s.settings.automation.runTimes?.length ? s.settings.automation.runTimes : ["09:00"];
    const hours = new Intl.ListFormat(lang, { type: "conjunction" }).format(when.map((time: string) => t("welcome.mail.atTime", { time })));
    return (
      <>
        <div className="welcome-mail-on" role="status">
          {/* An envelope with a green tick, beside that it is on, and when and where it goes. */}
          <svg className="ni-mail-on" viewBox="0 0 64 52" aria-hidden="true"><path pathLength={1} d="M3 7h46v32H3z M4 8l22 17 22-17" /><circle cx="50" cy="38" r="11" /><path pathLength={1} d="M45 38.5l3.5 3.5 6.5-7" /></svg>
          <p><strong>{t("welcome.mail.onTitle")}</strong><span>{t("welcome.mail.onWhen", { times: hours, email: s.settings.automation.email })}</span></p>
        </div>
        <Actions back={back}><Go onClick={next}>{t("welcome.next")}</Go></Actions>
      </>
    );
  }
  return (
    <form id="welcome-mail" className="welcome-form" onSubmit={enable}>
      <div className="fields">
        <Field label={t("settings.gmail")}><input type="email" dir="ltr" autoComplete="email" placeholder="you@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        {/* What an app password is shows where it is asked for: how to make one at the other end of its name's line
            (AppPasswordHelp), and, in the box until something is typed, that it is not the usual password. Its
            name labels the box alone, the button beside it outside the label. */}
        <div className="field">
          <span className="field-label">
            <label htmlFor="welcome-app-password">{t("settings.appPassword")}</label>
            <button type="button" className="welcome-help" onClick={() => setHelp(true)}>{t("welcome.mail.how")}</button>
          </span>
          <input id="welcome-app-password" ref={passwordBox} type="password" dir={password ? "ltr" : undefined} autoComplete="off" placeholder={t("welcome.mail.notUsual")}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <span className="field-label" id="welcome-hours">{t("settings.runTimes")}</span>
        <HourStrip times={times} onChange={setTimes} labelledBy="welcome-hours" />
      </div>
      {times.length > RUN_TIMES_ADVISED && (
        <div className="welcome-hours-note" role="status">
          <svg className="ni-battery" viewBox="0 0 34 18" aria-hidden="true" style={{ "--bar": NI_BARS[batteryBars(times.length)] } as React.CSSProperties}>
            <path d="M1.5 1.5h27v15h-27z M28.5 6.5h3v5h-3" />
            {[0, 1, 2, 3].map((i) => <rect key={i} className={i < batteryBars(times.length) ? "lit" : ""} x={4 + i * 6} y={4.5} width={4} height={9} />)}
          </svg>
          <p><strong>{t("settings.runTimesManyTitle")}</strong><span>{t("settings.runTimesManyWhy")} <b>{t("settings.runTimesManyQuota")}</b></span></p>
        </div>
      )}
      {help && <AppPasswordHelp onClose={() => setHelp(false)} onTyping={() => passwordBox.current?.focus()} />}
      {error && <p className="error-line" role="alert" dir="auto">{error}</p>}
      <Actions back={back} note={<button type="button" className="ni-quiet" onClick={next}>{t("welcome.mail.later")}</button>}>
        <Go type="submit" form="welcome-mail" disabled={busy || !email.trim() || !password}>{t("serious.intro.enable")}</Go>
      </Actions>
    </form>
  );
}

// The name at the top of the paper, as the site's header has it: the flower, whose leaves sway under the pointer, the
// word, and the beta tag. Not a link, as the site isn't open yet.
const PETAL = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
const PETALS = [[50, 44, 0, 1.25], [54.24, 45.76, 45, 0.8], [56, 50, 90, 1.25], [54.24, 54.24, 135, 0.8], [50, 56, 180, 1.25], [45.76, 54.24, 225, 0.8], [44, 50, 270, 1.25], [45.76, 45.76, 315, 0.8]];
const petals = (path: (d: string, transform: string, i: number) => React.ReactNode) => PETALS.map(([x, y, a, k], i) => path(PETAL, `translate(${x} ${y}) rotate(${a}) scale(${k})`, i));
function IntroLogo() {
  const { t } = useApp();
  return (
    <span className="s-logo ni-logo" role="img" aria-label="Navira">
      <svg className="ni-logo-mark" viewBox="0 0 100 100" aria-hidden="true">
        {petals((d, transform, i) => <g key={i} transform={transform}><path className="s-leaf" d={d} style={{ animationDuration: `${1.5 + (i % 4) * 0.37}s`, animationDelay: `${-0.31 * i}s` }} /></g>)}
      </svg>
      <span className="ni-logo-word" aria-hidden="true">Navira</span>
      <span className="s-logo-tag" aria-hidden="true">{t("brand.beta")}</span>
    </span>
  );
}

// Each step's colour in the cell (the home page's cells' four), never the same twice in a row.
const CELL_TONE: Record<Step, "black" | "green" | "blue" | "yellow"> = {
  download: "black", hello: "green", name: "blue", ai: "yellow", cv: "blue", search: "green", mail: "black", done: "black",
};
// Each step's white line drawing in the cell, on a 120 grid, drawn again whenever the step changes (every path with a
// length of 1, for the stroke to draw itself): the computer with the flower on its screen, a compass for the opening,
// a name badge, the flower's eight leaves for the AI, the CV's page, a pin for where to search, an envelope and a
// clock for the daily email.
const CELL_ART: Record<Exclude<Step, "done">, React.ReactNode> = {
  download: (
    <>
      <path pathLength={1} d="M10 18h100v66H10z M22 30h76v42H22z" /><path pathLength={1} d="M52 84l-4 16h24l-4-16 M36 102h48" />
      <svg className="ni-art-flower" x="46" y="37" width="28" height="28" viewBox="0 0 100 100">{petals((d, transform, i) => <path key={i} d={d} transform={transform} />)}</svg>
    </>
  ),
  hello: <><path pathLength={1} d="M100 60a40 40 0 1 1-80 0a40 40 0 1 1 80 0z" /><path pathLength={1} d="M60 28l10 32-10 32-10-32z M50 60h20" /><path pathLength={1} d="M60 6v8 M60 106v8 M6 60h8 M106 60h8" /></>,
  name: <><path pathLength={1} d="M14 30h92v62H14z M48 22h24v14H48z" /><path pathLength={1} d="M50 58a10 10 0 1 1-20 0a10 10 0 1 1 20 0z M24 84c2-10 9-14 16-14s14 4 16 14" /><path pathLength={1} d="M66 54h28 M66 66h28 M66 78h18" /></>,
  ai: <svg x="4" y="4" width="112" height="112" viewBox="0 0 100 100">{petals((d, transform, i) => <path key={i} pathLength={1} d={d} transform={transform} />)}</svg>,
  cv: <><path pathLength={1} d="M28 10h44l20 20v80H28z M72 10v20h20" /><path pathLength={1} d="M40 50h40 M40 62h40 M40 74h40 M40 86h22" /></>,
  search: <><path pathLength={1} d="M60 96s30-27 30-48a30 30 0 0 0-60 0c0 21 30 48 30 48z" /><path pathLength={1} d="M60 60a12 12 0 1 0 0-24 12 12 0 0 0 0 24z M18 106h84" /></>,
  mail: <><path pathLength={1} d="M10 40h84v58H10z M12 42l40 30 40-30" /><path pathLength={1} className="ni-art-solid" d="M109 34a17 17 0 1 1-34 0a17 17 0 1 1 34 0z" /><path pathLength={1} d="M92 24v10l7 5" /></>,
};

// The steps as eight circles with their names under them, in the cell's foot (and at the end in the strip of ink under
// the four cells): a number, a tick once done, the one open ringed larger; any of them opens its step. The CV's while
// it is read in the background: the flower turning at its corner while at work, a red "!" while the conversation waits.
function Track({ step, done, reading, onStep }: { step: Step; done: Record<Step, boolean>; reading: "" | "work" | "ask"; onStep: (x: Step) => void }) {
  const { t } = useApp();
  return (
    <ol className="ni-trk" aria-label={t("welcome.label")}>
      {STEPS.map((x, i) => (
        <li key={x} className={`${done[x] && x !== step ? "done" : ""} ${x === step ? "now" : ""}`}>
          <button type="button" aria-current={x === step ? "step" : undefined} onClick={() => onStep(x)}
            aria-label={`${i + 1}. ${t(`serious.intro.title.${x}`)}${x === "cv" && reading ? `, ${t(reading === "work" ? "welcome.cv.reading" : "welcome.cv.waiting")}` : ""}`}>
            <i>
              {done[x] && x !== step ? <Line d={LINES.check} /> : i + 1}
              {x === "cv" && reading && (reading === "work"
                ? <span className="ni-trk-mark work"><FlowerLoader size={16} /></span>
                : <span className="ni-trk-mark ask" aria-hidden="true">!</span>)}
            </i>
            <span>{t(`serious.intro.track.${x}`)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

// The colour cell beside a step: which step of how many, the drawing, the number huge and the name under it, and the
// track. Its colour fades to the next step's, and the drawing, the number and the name come in again with it.
function StepCell({ step, at, track }: { step: Exclude<Step, "done">; at: number; track: React.ReactNode }) {
  const { t } = useApp();
  const n = String(at + 1).padStart(2, "0");
  return (
    <aside className={`ni-cell tone-${CELL_TONE[step]}`}>
      <span className="ni-cell-top"><span>{t("serious.intro.stepOf", { n, total: String(STEPS.length).padStart(2, "0") })}</span><span>{t("serious.intro.intro")}</span></span>
      <svg key={`art-${step}`} className="ni-art" viewBox="0 0 120 120" aria-hidden="true">{CELL_ART[step]}</svg>
      <div key={`n-${step}`} className="ni-cell-n" aria-hidden="true">{n}</div>
      <div key={`nm-${step}`} className="ni-cell-name" aria-hidden="true">{t(`serious.intro.cell.${step}`)}</div>
      {track}
    </aside>
  );
}

// At the end the cell splits into four, one for each thing set: what is looked for, the CV, the AI and the daily email,
// each in its colour with a drawing; one still missing is an empty cell in a fine rule saying so, with the way back to
// its step; the daily email off is an empty one too, quieter. The track stays under them, on ink.
type EndCell = { key: string; tone: string; kicker: string; icon: React.ReactNode; title: React.ReactNode; note?: React.ReactNode; hole?: "missing" | "off"; fill?: () => void };
function EndCells({ cells, track }: { cells: EndCell[]; track: React.ReactNode }) {
  const { t } = useApp();
  return (
    <aside className="ni-end">
      {cells.map((c, i) => (
        <div key={c.key} className={`ni-ec ${c.hole ? `hole ${c.hole}` : `tone-${c.tone}`}`} style={{ "--i": i } as React.CSSProperties}>
          <span className="ni-ec-kicker">{c.kicker}{c.hole && ` · ${t(`serious.intro.end.${c.hole}`)}`}</span>
          {!c.hole && c.icon}
          <div>
            <h4>{c.title}</h4>
            {c.note && <p>{c.note}</p>}
            {c.fill && <button type="button" className="s-next ni-next sm" onClick={c.fill}>{t("serious.intro.end.fill")}{NEXT_ARROW}</button>}
          </div>
        </div>
      ))}
      <div className="ni-end-strip">{track}</div>
    </aside>
  );
}
// The ring drawn by hand round the end's word, as the board has it.
const STAMP_RING = "M150 9 C 192 14, 200 52, 158 69 C 118 82, 40 80, 13 57 C -5 38, 22 10, 72 7 C 104 5, 140 8, 174 20";
// The opening's points in lines: a magnifier, bars climbing, a page, an envelope and a paper plane (turned round in
// Hebrew, as it flies on along the line).
const POINT_LINES: Record<string, string> = { search: LINES.find, rank: LINES.rank, cv: LINES.page, mail: LINES.mail, send: LINES.send };

export function Welcome() {
  const { s, t, lang, refresh } = useApp();
  const logins = s.aiLogins ?? {};
  const setup = latestSetup(s.sessions);
  const documents = s.intro?.documents ?? { cv: [], linkedin: [] };
  // The CV's step is done once the profile is saved, or while the files given for it are read: the user's part is
  // done then. A reading that waits for the user, or stopped, needs them again (the track's red mark).
  const readingFiles = Boolean(setup && /--from-documents\b/.test(setup.title) && setup.status === "running" && documents.cv.length + documents.linkedin.length > 0);
  const done: Record<Step, boolean> = {
    // The program is on this computer: it is what shows this.
    download: true,
    hello: Boolean(s.intro?.name),
    name: Boolean(s.intro?.name),
    ai: Boolean(logins.claude || logins.openai),
    cv: s.profileReady || readingFiles,
    search: s.settings.markets?.length > 0 && s.settings.roles?.length > 0,
    mail: Boolean(s.settings.automation?.enabled),
    done: false,
  };
  // It opens where it was left: the first step still to do, or the end with every one done.
  const [step, setStep] = useState<Step>(() => (!done.name ? "hello" : (["ai", "cv", "search", "mail"] as Step[]).find((x) => !done[x]) ?? "done"));
  const at = STEPS.indexOf(step);
  // The end names what is still to do, if anything, with a way back to each; it can still be finished. With every
  // step done it says when the first search goes out, and the four cells beside it sum up what was set.
  const missing = (["name", "ai", "cv", "search"] as Step[]).filter((x) => !done[x]);
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);
  // The top bar's end, where whether the step is saved shows.
  const [top, setTop] = useState<HTMLDivElement | null>(null);
  // What the CV step's conversation is, while it shows one: the words over it are about it, not the files.
  const [cvTalk, setCvTalk] = useState("");
  // The conversation the CV step's files were asked for in, so the step opens on them while that is the newest.
  const [cvFiles, setCvFiles] = useState("");
  const go = (i: number) => setStep(STEPS[Math.max(0, Math.min(STEPS.length - 1, i))]);
  // When the next search is, for the end to say (automation.ts nextRun); none while the daily run is off.
  const [nextSearch, setNextSearch] = useState<{ day: "now" | "today" | "tomorrow"; time: string } | null>(null);
  useEffect(() => {
    if (step === "done") api("automation").then((a) => setNextSearch(a.next ?? null)).catch(() => setNextSearch(null));
  }, [step]);
  const next = () => go(at + 1);
  const back = () => go(at - 1);
  // Finished, the home page in its place, so Back doesn't lead into it again.
  const finish = async () => {
    await api("intro/done", {}).catch(() => {});
    await refresh();
    goTo("/", true);
  };
  const almost = step === "done" && missing.length > 0;
  const ending = step === "done" && !almost;
  // The opening has its list of points instead, and the end its cells.
  const text = step === "hello" || ending ? "" : String(t(almost ? "welcome.done.missing" : step === "cv" && cvTalk ? `welcome.cv.talk.${cvTalk}` : `welcome.${step}.text`));
  // What the end says: what is looked for, the CV, the AI, and the daily email, or that it is off; and when the next
  // search is, worked out here from the run times when the server doesn't say.
  const roles: string[] = (s.settings.roles ?? []).map((r: Role) => r.label);
  const hours: string[] = s.settings.automation?.runTimes ?? [];
  const mailOn = Boolean(s.settings.automation?.enabled);
  const ai = s.settings.aiPrimary === "openai" || (!logins.claude && logins.openai) ? "ChatGPT" : "Claude";
  const tk = (key: string, vars?: Record<string, string | number>) => String(t(`welcome.done.ticket.${key}`, vars));
  const list = (items: string[]) => new Intl.ListFormat(lang, { type: "conjunction" }).format(items);
  // The same list for the end cells, each item isolated for its own direction (a name in English in a Hebrew line),
  // and a joining word written onto the item after it ("ו-LinkedIn") kept on one line with it; and a text with such a
  // list in it, at {list}.
  const listed = (items: string[]) => {
    const parts = new Intl.ListFormat(lang, { type: "conjunction" }).formatToParts(items);
    const out: React.ReactNode[] = [];
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.type === "element") { out.push(<bdi key={i}>{part.value}</bdi>); continue; }
      const glue = /\S$/.test(part.value) && parts[i + 1] ? part.value.match(/\S+$/)![0] : "";
      out.push(part.value.slice(0, part.value.length - glue.length));
      if (glue) { out.push(<span key={i} className="ni-nw">{glue}<bdi>{parts[i + 1].value}</bdi></span>); i++; }
    }
    return out;
  };
  const withList = (text: string, nodes: React.ReactNode) => { const [before, after = ""] = text.split("\u0001"); return <>{before}{nodes}{after}</>; };
  const mailText = hours.length >= RUN_TIMES ? tk("mailHourly") : hours.length > RUN_TIMES_ADVISED ? tk("mailMany", { n: hours.length })
    : tk("mailText", { hours: list(hours.map((time) => t("welcome.mail.atTime", { time }))) });
  const leaves = mailOn ? nextSearch ?? nextFrom(hours) : { day: "now" as const, time: "" };
  // The CV read in the background of the steps after it, until the profile is saved: working while /setup runs, and
  // otherwise waiting for the user (an approval, its questions, or a run that stopped).
  const reading: "" | "work" | "ask" = !setup || s.profileReady ? "" : setup.status === "running" ? "work" : "ask";
  const body: Record<Step, React.ReactNode> = {
    download: <DownloadStep next={next} />,
    hello: <Actions><Go autoFocus onClick={next}>{t("serious.intro.go")}</Go></Actions>,
    name: <NameStep next={next} back={back} />,
    ai: <AiStep next={next} back={back} />,
    cv: <CvStep next={next} back={back} onConversation={setCvTalk} filesFor={cvFiles} onFiles={setCvFiles} />,
    search: <SearchStep next={next} back={back} />,
    mail: <MailStep next={next} back={back} />,
    // The end's paper has the word ringed by hand and when the first search goes out; what was set, or is missing, is
    // in the four cells beside it, and a name still missing, which has no cell, here.
    done: (
      <>
        {ending ? (
          <div className="ni-end-paper">
            <span className="ni-stamp">{t("serious.intro.stamp")}<svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d={STAMP_RING} /></svg></span>
            <div className="ni-leave">
              <span>{t("serious.intro.leaves")}</span>
              <b>{tk(leaves.day)}{leaves.day !== "now" && <bdi>{leaves.time}</bdi>}</b>
            </div>
          </div>
        ) : !done.name && (
          <p className="ni-miss">
            <span>{t("serious.intro.end.noName")}</span>
            <button type="button" className="s-next ni-next sm" onClick={() => setStep("name")}>{t("serious.intro.end.fill")}{NEXT_ARROW}</button>
          </p>
        )}
        <Actions back={back}><Go autoFocus onClick={finish}>{t("welcome.done.go")}</Go></Actions>
      </>
    ),
  };
  const track = <Track step={step} done={done} reading={reading} onStep={setStep} />;
  const fill = (x: Step) => () => setStep(x);
  const end = (key: string) => String(t(`serious.intro.end.${key}`));
  const markets: any[] = s.settings.markets ?? [];
  const places = listed(markets.map((m) => `${m.city ? `${m.city}, ` : ""}${marketLabel(m, lang, t)}`));
  const roleText = roles.length > 3 ? withList(tk("more", { list: "\u0001", n: roles.length - 2 }), listed(roles.slice(0, 2))) : listed(roles);
  const level = t(`settings.levels.${s.settings.seniority ?? "any"}`);
  const files = [...documents.cv, ...(documents.linkedin.length ? ["LinkedIn"] : [])];
  const other = ai === "Claude" ? "ChatGPT" : "Claude";
  const cells: EndCell[] = step !== "done" ? [] : [
    done.search
      ? { key: "search", tone: "green", kicker: end("search"), icon: <Line d={LINES.find} className="ni-ec-ico" />,
        title: roles.length === 1 ? t("serious.intro.end.oneRole", { level }) : t("serious.intro.end.roles", { n: roles.length, level }), note: <>{roleText} · {places}</> }
      : { key: "search", tone: "", kicker: end("search"), icon: null, hole: "missing", title: markets.length ? end("noRole") : end("noPlace"), fill: fill("search") },
    done.cv
      ? { key: "cv", tone: "blue", kicker: end("cv"), icon: <Line d={LINES.page} className="ni-ec-ico" />,
        title: s.profileReady ? end("built") : end("reading"), note: files.length ? withList(end("from").replace("{list}", "\u0001"), listed(files)) : end("fromTalk") }
      : { key: "cv", tone: "", kicker: end("cv"), icon: null, hole: "missing", title: end("noProfile"), fill: fill("cv") },
    done.ai
      ? { key: "ai", tone: "yellow", kicker: end("ai"), icon: <svg className="ni-ec-ico flower" viewBox="0 0 100 100" aria-hidden="true">{petals((d, transform, i) => <path key={i} d={d} transform={transform} />)}</svg>,
        title: <bdi>{ai}</bdi>, note: logins.claude && logins.openai ? t("serious.intro.end.backup", { name: other }) : undefined }
      : { key: "ai", tone: "", kicker: end("ai"), icon: null, hole: "missing", title: end("needAi"), fill: fill("ai") },
    mailOn
      ? { key: "mail", tone: "black", kicker: end("mail"), icon: <Line d={LINES.mail} className="ni-ec-ico" />, title: mailText, note: <bdi>{t("serious.intro.end.to", { email: s.settings.automation?.email ?? "" })}</bdi> }
      : { key: "mail", tone: "", kicker: end("mail"), icon: null, hole: "off", title: end("mailOff") },
  ];
  const heading = t(`serious.intro.title.${almost ? "almost" : step}`);
  const said = almost ? String(t("serious.intro.missing")) : text;
  return (
    // The lists its boxes open are put here (select.tsx), so they take the introduction's look (serious-parts.css).
    <div className="ni" data-popovers="">
      <Foot.Provider value={foot}>
        <Top.Provider value={top}>
          <section className="ni-paper" aria-labelledby="welcome-title">
            <div className="ni-top"><IntroLogo /><div className="ni-top-end" ref={setTop} /></div>
            {/* Each step comes in on the paper with a short rise; what doesn't fit scrolls above the foot, which stays. */}
            <div key={step} className={`ni-body ${step === "cv" && cvTalk ? "fill" : ""}`}>
              <span className="ni-kicker">{t(`serious.intro.kicker.${step}`)}</span>
              <h1 id="welcome-title" className={`ni-h1 ${step === "search" ? "sm" : ending ? "lg" : ""}`}>{heading}</h1>
              {said && <p className="ni-text">{said.split(/(?<=[.!?])\s+/).map((line, i) => <span key={i}>{line}</span>)}</p>}
              {step === "hello" && (
                <>
                  <ol className="ni-rows ni-points">
                    {POINTS.map((p, i) => (
                      <li key={p.key}><b>{i + 1}</b><Line d={POINT_LINES[p.key]} className={`ni-ico ${p.turn ? "ni-turn" : ""}`} /><span>{t(`serious.intro.points.${p.key}`)}</span></li>
                    ))}
                  </ol>
                  <p className="ni-text ni-start">{t("serious.intro.start")}</p>
                </>
              )}
              {body[step]}
            </div>
            <div className="ni-foot" ref={setFoot} />
          </section>
          {step === "done" ? <EndCells cells={cells} track={track} /> : <StepCell step={step} at={at} track={track} />}
        </Top.Provider>
      </Foot.Provider>
    </div>
  );
}
