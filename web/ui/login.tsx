// The login, a page on paper (Sean 2026-11-28, the entry board's option א, "עמוד נייר"): a thin large heading on one
// side and the fields as fine lines on the other. On the first visit (create) the same page makes the account: a name
// and a password, typed twice, with what each needs (account-rules.ts) said in a small grey line under its field with
// a dot in its state's colour (navira-entry.css). On the site (site), a phone signs in here before it reaches its
// computer: the site passes the sign-in on (site/server.ts), and once it is in, the page loads again, now the
// computer's own. A computer that opens the site is sent to Navira on itself first ("pc"), which knows from its own
// folder whether to begin with the introduction or the login; signing in to another computer from there is a turn of
// the page away. On a computer, the page also turns to signing in with an account that is on another computer
// (joining), whose files then come here (accounts.tsx); and a login with the name of another account on this computer
// opens that one. From the account menu, logged in, it is the same page that adds an account there is already (join)
// or makes a new one beside this computer's (create), with a way back to the page instead (onBack).
import React, { useEffect, useRef, useState } from "react";
import { waitForAccount } from "./accounts";
import { commonPasswords, NAME_MAX, nameProblem, PASSWORD_MIN, passwordChecks } from "./account-rules";
import { LANGUAGES_ON, useApp } from "./app";
import { FlowerLoader } from "./flower-loader";
import type { Lang } from "./i18n";
import { api, copyText, desktopSystem, errorText, isComputer, macCommand, type ApiError } from "./kit";

// How long the page's words take to fade out as it turns to another screen; matches flip-out in navira-entry.css.
const FLIP_MS = 180;
// How long the next screen takes to rise in, and how long the page takes to fade away once in; match flip-in and
// leaving in navira-entry.css.
const RISE_MS = 360;
const LEAVE_MS = 280;
// How long its first rising in takes, its last line's delay and all (.sen.first in navira-entry.css).
const FIRST_IN_MS = 1200;
// How long after the name stops changing the board asks whether it is free.
const NAME_WAIT_MS = 500;
// The common passwords (public/common-passwords.txt), fetched the first time the board makes an account. Without
// them the computer still refuses one when the button is pressed.
let commonOnes: Promise<Set<string>> | null = null;
const loadCommon = () =>
  (commonOnes ??= fetch("/common-passwords.txt").then((r) => (r.ok ? r.text() : "")).then(commonPasswords, () => new Set<string>()));

// What the site says of itself (site/server.ts): where the Windows installer is, once it is up to download, and
// whether a Mac's install is there too.
export type SiteInfo = { download: string; mac: boolean };

// Navira's flower, its eight leaves as the logo has them (app.tsx NAVIRA_LEAVES): the four main ways long and the four
// between short. Filled with the colour it is given, for the logo and the drawn computer's shortcut.
const LEAF = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
const LEAVES: [number, number, number, number][] = [
  [50, 44, 0, 1.25], [54.24, 45.76, 45, 0.8], [56, 50, 90, 1.25], [54.24, 54.24, 135, 0.8],
  [50, 56, 180, 1.25], [45.76, 54.24, 225, 0.8], [44, 50, 270, 1.25], [45.76, 45.76, 315, 0.8],
];
const Leaves = () => <>{LEAVES.map(([x, y, a, s]) => <path key={a} d={LEAF} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`} />)}</>;

// Each leaf's own pace and start in the sway, as the header's logo has them (app.tsx NAVIRA_LEAVES).
const SWAY: [number, number][] = [[1.5, 0], [1.87, -0.31], [2.24, -0.62], [1.51, -0.93], [1.88, -1.24], [2.25, -1.55], [1.52, -1.86], [1.89, -2.17]];

// The name at the top of the screens, as the header has it: the flower beside "Navira" and its BETA, each leaf
// swaying a little at its own pace under the pointer and stopping where it is when the pointer leaves, as the
// header's does (Sean 2026-11-29: turned an eighth, it stood the wrong way round).
function EntryLogo() {
  const { t } = useApp();
  const [on, setOn] = useState(false);
  return (
    <span className={`s-logo sen-logo ${on ? "on" : ""}`} role="img" aria-label="Navira" onPointerEnter={() => setOn(true)} onPointerLeave={() => setOn(false)}>
      <svg className="s-logo-mark" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
        {LEAVES.map(([x, y, a, s], i) => (
          <g key={a} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
            <path className="s-leaf" d={LEAF} style={{ animationDuration: `${SWAY[i][0]}s`, animationDelay: `${SWAY[i][1]}s` }} />
          </g>
        ))}
      </svg>
      <span className="sen-word" aria-hidden="true">Navira</span>
      <span className="s-logo-tag" aria-hidden="true">{t("brand.beta")}</span>
    </span>
  );
}

// The half of the screen the page reads from (Sean 2026-11-29, the sign-in boards: "תאי צבע", its colours changing by
// "מחליק"; then "תוריד את החלק התחתון לגמרי"): a board of flat colour cells, three by three over the whole height, the
// middle one ink with the flower swaying in it. Every so often one cell's colour slides out whole toward the side the
// page reads toward as the next comes in right behind it, pushing it, so nothing of the old colour is left under the
// new; never a cell's own colour or its neighbours', and never paper or white.
const CELL_COLOURS = ["#007354", "#1f8ac4", "#fab23a", "#f5571c", "#e8599e"];
const CELL_START = [0, 1, 2, 3, 4, 2, 1, 3];
const CELL_TURN_MS = 1300;
// The middle cell's flower sways the header's sway this many times slower: big and always on, at the header's pace it
// moved too fast (Sean 2026-11-30: "הסמל פה זז ממש מהר הייתי מאט את התזוזה שלו").
const CELL_SWAY_SLOWER = 2.5;
function EntryCells() {
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = board.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cells = Array.from(el.querySelectorAll<HTMLElement>("[data-col]"));
    let turn = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      turn = (turn + 2 + Math.floor(Math.random() * 3)) % cells.length;
      const cell = cells[turn];
      const near = cells.filter((c, i) => c !== cell && Math.abs(i - turn) <= 1).map((c) => c.dataset.col);
      const choices = CELL_COLOURS.filter((c) => c !== cell.dataset.col && !near.includes(c));
      const colour = choices[Math.floor(Math.random() * choices.length)];
      const old = cell.querySelector<HTMLElement>(".sc-c:not(.out)");
      if (!old || !colour) return;
      cell.dataset.col = colour;
      const fresh = document.createElement("span");
      fresh.className = "sc-c in";
      fresh.style.background = colour;
      old.classList.add("out");
      cell.append(fresh);
      fresh.addEventListener("animationend", () => { old.remove(); fresh.classList.remove("in"); }, { once: true });
    }, CELL_TURN_MS);
    return () => clearInterval(timer);
  }, []);
  const cell = (i: number) => (
    <div key={i} className="sc-cell" data-col={CELL_COLOURS[CELL_START[i]]}>
      <span className="sc-c" style={{ background: CELL_COLOURS[CELL_START[i]] }} />
    </div>
  );
  return (
    <div className="sen-art" ref={board} aria-hidden="true">
      {[0, 1, 2, 3].map(cell)}
      <div className="sc-cell sc-mid">
        <svg className="sc-fl" viewBox="0 0 100 100" fill="currentColor">
          {LEAVES.map(([x, y, a, s], i) => (
            <g key={a} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
              <path className="s-leaf" d={LEAF} style={{ animationDuration: `${SWAY[i][0] * CELL_SWAY_SLOWER}s`, animationDelay: `${SWAY[i][1] * CELL_SWAY_SLOWER}s` }} />
            </g>
          ))}
        </svg>
      </div>
      {[4, 5, 6, 7].map(cell)}
    </div>
  );
}

// The screens' small line icons, drawn as the board draws them.
const DownloadIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg>;
const CopyIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1" /><path d="M3 10.5V3.5a1 1 0 0 1 1-1h6.5" /></svg>;
const CheckIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" /></svg>;
const NextArrow = () => <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;
const ErrorIcon = () => <svg className="sen-ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5M10 13.6v.1" /></svg>;

// A Mac's install, on its own line under the heading's words: a small pill that copies the command for
// Terminal and then says so with a tick, and where the browser won't copy, the command after the words that say
// so, for copying by hand.
function MacInstall() {
  const { t } = useApp();
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = () => copyText(macCommand()).then((ok) => {
    setCopied(ok ? "yes" : "no");
    if (ok) setTimeout(() => setCopied(""), 3000);
  });
  return (
    <div className="sen-mac">
      <span>{t("navira.entry.macLabel")}</span>
      <button type="button" className={`s-pill sm ${copied === "yes" ? "copied" : ""}`} onClick={copy}>
        <span key={copied} className="sen-swap">{copied === "yes" ? <CheckIcon /> : <CopyIcon />}{t(copied === "yes" ? "login.pc.macCopied" : "login.pc.macCopy")}</span>
      </button>
      {copied === "no" && <span className="sen-by-hand"><span>{t("navira.entry.macFallback")}</span><code className="sen-cmd" dir="ltr">{macCommand()}</code></span>}
    </div>
  );
}

// The way to Navira on a computer, in fine ink lines: a screen whose desktop has Navira's shortcut on it, a pointer
// that comes to the shortcut and clicks it twice (two rings), and Navira's window opening from it, again and again
// (sen-mon in navira-entry.css).
function ShortcutDrawing() {
  return (
    <svg className="sen-mon" viewBox="0 0 360 282" aria-hidden="true">
      <rect x="8" y="8" width="344" height="216" rx="10" />
      <rect className="m-glass" x="22" y="22" width="316" height="188" rx="2" />
      <path d="M154 224 L146 258 M206 224 L214 258 M118 260 H242" />
      <g className="m-other"><path d="M44 112 h12 l4 5 h14 v20 h-30z" /><rect x="47" y="156" width="24" height="30" rx="2" /><path d="M53 166 h12 M53 172 h12 M53 178 h8" /></g>
      <rect className="m-sel" x="34" y="34" width="52" height="66" rx="4" />
      <rect className="m-tile" x="42" y="40" width="36" height="36" rx="8" />
      <g className="m-fl" transform="translate(44 42) scale(0.32)"><Leaves /></g>
      <text className="m-label" x="60" y="92">Navira</text>
      <circle className="m-ring" cx="60" cy="58" r="15" />
      <circle className="m-ring r2" cx="60" cy="58" r="15" />
      <g className="m-win">
        <rect className="m-winbox" x="112" y="40" width="204" height="152" rx="2" />
        <path d="M112 58 H316" /><circle cx="122" cy="49" r="2" /><circle cx="130" cy="49" r="2" />
        <g className="m-fl2" transform="translate(126 66) scale(0.16)"><Leaves /></g>
        <text className="m-word" x="146" y="79">Navira</text>
        <path className="m-txt" d="M128 96 H240 M128 104 H210" />
        <rect className="m-c1" x="128" y="118" width="40" height="52" /><rect className="m-c2" x="174" y="118" width="40" height="52" />
        <rect className="m-c3" x="220" y="118" width="40" height="52" /><rect className="m-c4" x="266" y="118" width="40" height="52" />
      </g>
      <g className="m-ptr"><path d="M0 0 L0 22 L5.5 16.5 L9.5 25.5 L13.5 23.8 L9.6 15 L17 15 Z" /></g>
    </svg>
  );
}

export function Login({ onDone, intro, create = false, join = false, onBack, site = null }: { onDone: () => void; intro: boolean; create?: boolean; join?: boolean; onBack?: () => void; site?: SiteInfo | null }) {
  const { t, lang, setLang } = useApp();
  // The page fades away once in (leaving).
  const [leaving, setLeaving] = useState(false);
  // Its words rise in one after another only as the page first opens (intro), after a real wait; the mark is taken
  // off once they are in, so turning to another screen later only fades.
  const [firstIn, setFirstIn] = useState(intro);
  useEffect(() => {
    if (!firstIn) return;
    const timer = setTimeout(() => setFirstIn(false), FIRST_IN_MS);
    return () => clearTimeout(timer);
  }, []);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  // The page turning to another screen: its words fading out, then the next screen's rising in.
  const [flip, setFlip] = useState<"" | "flip-out" | "flip-in">("");
  const userBox = useRef<HTMLInputElement>(null);
  // Reduced motion: no turn and no fade.
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  // Set while the page turns, so a second click waits for the first.
  const changing = useRef(false);
  // A computer rather than a phone or a tablet, and what it runs, for the installer to offer. Only on the site does it
  // matter.
  const [computer] = useState(isComputer);
  const [system] = useState(desktopSystem);
  const [view, setView] = useState<"pc" | "form">(site && computer ? "pc" : "form");
  // Signing in with an account from another computer instead of making one here or logging in; and, once an account
  // opens in place of this one, the words said while the program starts again with it.
  const [joining, setJoining] = useState(join);
  const [moving, setMoving] = useState("");
  const making = create && !joining;
  // Making the account: the common passwords once fetched, what the site said of each name asked about (free or
  // not), and which field is being typed in, which is what the grey line speaks of.
  const [common, setCommon] = useState<Set<string> | null>(null);
  const [free, setFree] = useState(() => new Map<string, boolean>());
  const [typing, setTyping] = useState<"" | "name" | "password" | "repeat">("");
  useEffect(() => { if (create) loadCommon().then(setCommon); }, [create]);
  useEffect(() => {
    const name = user.trim();
    if (!making || nameProblem(name).problem || free.has(name)) return;
    const timer = setTimeout(() => {
      api<{ free: boolean | null }>("account/name", { user: name }).then((r) => {
        if (typeof r.free === "boolean") setFree((known) => new Map(known).set(name, r.free as boolean));
      }, () => {});
    }, NAME_WAIT_MS);
    return () => clearTimeout(timer);
  }, [user, making]);

  // What the grey line says while the account is made, as [kind, words]. Of the name: the first thing wrong with it,
  // or once the site has answered, that it is taken. Of the password: before anything is typed, the fewest characters
  // it takes; then the first thing it still needs; then that it is good. Of the password typed again: that it differs,
  // once it is more than the start of the first, or once it is the same, that all is ready.
  const named = nameProblem(user);
  const nameSays: [string, string] | null = named.problem === "empty" ? null
    : named.problem === "long" ? ["name", t("login.name.long", { n: NAME_MAX })]
    : named.problem === "start" ? ["name", t("login.name.start")]
    : named.problem === "char" ? ["name", t("login.name.char", { char: named.char ?? "" })]
    : free.get(user.trim()) === false ? ["name", t("login.name.taken")] : null;
  const checks = passwordChecks(password, user, common ?? new Set());
  const short = PASSWORD_MIN - [...password].length;
  const passwordGood = checks.long && checks.common && checks.name;
  // The grey line's words, one plain sentence each.
  const say = (key: string, params?: Record<string, string | number>) => t(`navira.entry.hint.${key}`, params);
  const passwordSays: [string, string] | null = !password ? (typing === "password" ? ["least", say("least", { n: PASSWORD_MIN })] : null)
    : !checks.name ? ["in", say("name")]
    : !checks.long ? ["short", short === 1 ? say("one") : say("more", { n: short })]
    : !checks.common ? ["common", say("common")]
    : ["good", say("good")];
  const repeatSays: [string, string] | null = !repeat ? null
    : repeat === password ? (passwordGood ? ["ready", say("ready")] : null)
    : password.startsWith(repeat) ? null : ["differs", say("differs")];
  // It speaks of the field being typed in (in the password typed again, of the password itself while it won't do);
  // with none, of the first thing that keeps the account from being made, and with nothing wrong, not at all. Not
  // while the page turns.
  const passwordWrong = password && !passwordGood ? passwordSays : null;
  const says = !making || view !== "form" || flip ? null
    : typing === "name" ? nameSays
    : typing === "password" ? passwordSays
    : typing === "repeat" ? repeatSays ?? passwordWrong
    : nameSays ?? passwordWrong ?? (repeatSays?.[0] === "differs" ? repeatSays : null);

  useEffect(() => { if (view === "form") userBox.current?.focus({ preventScroll: true }); }, [view]);

  // The page's words fade out and the next screen's rise in (flip-out and flip-in in navira-entry.css). With reduced
  // motion it just changes.
  const turn = (change: () => void) => {
    if (calm) { change(); return; }
    changing.current = true;
    setFlip("flip-out");
    setTimeout(() => { change(); setFlip("flip-in"); }, FLIP_MS);
    setTimeout(() => { setFlip(""); changing.current = false; }, FLIP_MS + RISE_MS);
  };
  // A new language.
  const pickLang = (next: Lang) => {
    if (next === lang || changing.current) return;
    turn(() => setLang(next));
  };
  // On the site from a computer: between Navira on this computer and signing in to another.
  const toView = (next: "pc" | "form") => {
    if (next === view || changing.current) return;
    turn(() => { setView(next); setError(""); });
  };
  // On a computer: between this page's own way in and signing in with an account from another computer.
  const toJoining = (next: boolean) => {
    if (next === joining || changing.current || busy) return;
    turn(() => { setJoining(next); setError(""); });
  };

  const refuse = (text: string) => {
    setError(text);
    setShake(true);
    setTimeout(() => setShake(false), 500);
    setBusy(false);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || view !== "form") return;
    if (making) {
      if (named.problem) return refuse(t("errors.account_name"));
      if (free.get(user.trim()) === false) return refuse(t("errors.remote_name_taken"));
      if (!checks.long) return refuse(t("login.short", { n: PASSWORD_MIN }));
      if (!checks.common) return refuse(t("errors.account_password_common"));
      if (!checks.name) return refuse(t("errors.account_password_name"));
      if (password !== repeat) return refuse(t("login.mismatch"));
    }
    setBusy(true);
    setError("");
    try {
      const done = await api<{ switching?: string }>(joining ? "accounts/open" : making ? "account" : "login", { user, password });
      // Another account opening in place of this one: the program starts again with it, and the page waits for it.
      if (done?.switching) {
        setMoving(t("account.switching", { name: done.switching }));
        await waitForAccount();
        return;
      }
      // The page fades away and the next one builds itself in.
      setLeaving(true);
      setTimeout(site ? () => location.reload() : onDone, calm ? 0 : LEAVE_MS);
    } catch (x) {
      // The site can also say that the computer didn't answer, or that there were too many tries; joining, that the
      // account's computers are off, or that there is no such account.
      const code = (x as ApiError).code;
      refuse(code !== "bad_login" && (making || joining || code === "login_no_pc" || code === "remote_busy") ? errorText(x as ApiError, lang) : t("login.wrong"));
    }
  };

  // The grey line under the field it is about, its dot yellow for what is still needed, red for what is wrong and
  // green once it is good.
  const hintField = !says ? "" : says[0] === "name" ? "name" : says[0] === "differs" || says[0] === "ready" ? "repeat" : "password";
  const hintTone = !says ? "" : says[0] === "name" || says[0] === "differs" ? "bad" : says[0] === "good" || says[0] === "ready" ? "ok" : "";
  const hint = (field: string) => says && hintField === field && (
    <span key={says[0]} id="login-say" className={`sen-hint ${hintTone}`}>{says[1].replace(/\n/g, " ")}</span>
  );
  const label = site ? t("navira.entry.labelRemote")
    : joining ? t(onBack ? "navira.entry.labelMenu" : "navira.entry.labelOther")
    : create ? t("navira.entry.labelNew")
    : new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  const sub = String(t(joining ? "login.joinSub" : create ? "login.createSub" : site ? "login.siteSub" : "login.sub"));
  const back = (onClick: () => void) => (
    <button type="button" className="sen-back" onClick={onClick} disabled={busy}>
      <svg className="sen-ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M11 4l6 6-6 6" /></svg><span>{t("login.joinBack")}</span>
    </button>
  );
  const next = (text: string, onClick: () => void) => <button type="button" className="s-next sen-next" onClick={onClick} disabled={busy}>{text}<NextArrow /></button>;
  return (
    <div className={`sen halves ${firstIn ? "first" : ""} ${leaving ? "leaving" : ""}`}>
      <EntryCells />
      {/* That the program is running here (or that this is the site), small in the screen's lower left corner (Sean
          2026-11-29: "אינדיקטור שהתוכנה פתוחה בקטנה בצד שמאל למטה"). */}
      <span className={`sen-on ${site ? "site" : ""}`}>{t(site ? "navira.entry.onSite" : "navira.entry.onPc")}</span>
      <div className="sen-side">
      <header className="sen-bar">
        <EntryLogo />
        <span className="sen-bar-end">
          {LANGUAGES_ON && (
            <span className="sen-lang" role="group" aria-label={t("nav.language")}>
              <button type="button" className={`s-pill sm ${lang === "he" ? "on" : ""}`} lang="he" aria-pressed={lang === "he"} onClick={() => pickLang("he")}>עברית</button>
              <button type="button" className={`s-pill sm ${lang === "en" ? "on" : ""}`} lang="en" aria-pressed={lang === "en"} onClick={() => pickLang("en")}>English</button>
            </span>
          )}
          <span className={`sen-stat ${site ? "site" : ""}`}>{t(site ? "navira.entry.onSite" : "navira.entry.onPc")}</span>
        </span>
      </header>
      <main className={`sen-main ${view === "pc" ? "pc" : ""} ${flip}`}>
        {view === "pc" ? (
          <>
            <div className="sen-say">
              <p className="s-label">{t("navira.entry.labelPc")}</p>
              <h1 className="sen-h1 md">{t("login.pc.title")}</h1>
              <p className="sen-text">{t("login.pc.text")}</p>
              {/* The install for what the computer runs, once it is up on the site; till then the pill says it is
                  coming. */}
              {system === "mac"
                ? site?.mac ? <MacInstall /> : <div className="sen-acts"><button type="button" className="s-pill on lg" disabled>{t("login.pc.mac")}<span className="sen-soon">{t("common.soon")}</span></button></div>
                : <div className="sen-acts">{site?.download
                  ? <a className="s-pill on lg" href={site.download} download><DownloadIcon />{t("welcome.download.get")}</a>
                  : <button type="button" className="s-pill on lg" disabled><DownloadIcon />{t("welcome.download.get")}<span className="sen-soon">{t("common.soon")}</span></button>}</div>}
              <div className="sen-alt">{next(t("login.pc.remote"), () => toView("form"))}</div>
            </div>
            <ShortcutDrawing />
          </>
        ) : (
          <>
            <div className="sen-say">
              <p className="s-label">{label}</p>
              <h1 className={`sen-h1 ${joining ? "md" : ""}`}>{t(joining ? "login.joinTitle" : create ? "login.createTitle" : "login.title")}</h1>
              {/* Under the heading only where there is something to say (the plain sign-in's line went, Sean 2026-11-29). */}
              {sub && <p className="sen-text">{sub}</p>}
            </div>
            <form className="sen-form" onSubmit={submit}>
              <div className="sen-field">
                <label className="sen-lab" htmlFor="sen-user">{t("login.user")}</label>
                <span className="sen-input">
                  <input
                    id="sen-user" ref={userBox} type="text" autoComplete="username" dir="ltr" value={user} onChange={(e) => setUser(e.target.value)} required
                    onFocus={() => setTyping("name")} onBlur={() => setTyping("")} aria-describedby={making ? "login-say" : undefined}
                  />
                </span>
                {hint("name")}
              </div>
              <div className="sen-field">
                <label className="sen-lab" htmlFor="sen-password">{t("login.password")}</label>
                <span className="sen-input">
                  <input
                    id="sen-password" type="password" autoComplete={making ? "new-password" : "current-password"} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required
                    onFocus={() => setTyping("password")} onBlur={() => setTyping("")} aria-describedby={making ? "login-say" : undefined}
                  />
                </span>
                {hint("password")}
              </div>
              {making && (
                <div className="sen-field">
                  <label className="sen-lab" htmlFor="sen-repeat">{t("login.repeat")}</label>
                  <span className="sen-input">
                    <input
                      id="sen-repeat" type="password" autoComplete="new-password" dir="ltr" value={repeat} onChange={(e) => setRepeat(e.target.value)} required
                      onFocus={() => setTyping("repeat")} onBlur={() => setTyping("")} aria-describedby="login-say"
                    />
                  </span>
                  {hint("repeat")}
                </div>
              )}
              {error && <p className={`sen-err ${shake ? "again" : ""}`} role="alert"><ErrorIcon /><span>{error}</span></p>}
              {(moving || (busy && joining)) && <p className="sen-wait" role="status"><FlowerLoader size={24} /><span>{moving || t("navira.entry.joinBusy")}</span></p>}
              {/* The button, and beside it on the other side the way to the other screen, in one row with no rule between
                  (Sean 2026-11-29). */}
              <div className="sen-end">
                <div className="sen-acts"><button type="submit" className="s-pill on lg" disabled={busy}>{t(making ? "login.create" : "login.submit")}</button></div>
                {(!site || computer) && (
                  <div className="sen-alt">
                    {site ? next(t("login.pc.here"), () => toView("pc"))
                      : onBack ? back(onBack)
                      : joining ? back(() => toJoining(false))
                      : next(t(create ? "login.join" : "login.joinOther"), () => toJoining(true))}
                  </div>
                )}
              </div>
            </form>
          </>
        )}
      </main>
      </div>
    </div>
  );

}
