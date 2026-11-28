// The login. The forest, the fox and the sparks are painted by intro.ts; this file holds the form. On the first visit
// (create) the same board makes the account: a name and a password, typed twice, with what each needs
// (account-rules.ts) said by Pip over the board as it is typed (PipSays), so the board itself stays as plain as the
// login's. On the site (site), a phone signs in
// here before it reaches its computer: the site passes the sign-in on (site/server.ts), and once it is in, the page
// loads again, now the computer's own. A computer that opens the site is sent to Pip on itself first ("pc"), which
// knows from its own folder whether to begin with the introduction or the login; signing in to another computer from
// there is a turn of the board away. On a computer, the board also turns to signing in with an account that is on
// another computer (joining), whose files then come here (accounts.tsx); and a login with the name of another account
// on this computer opens that one. From the account menu, logged in, it is the same board that adds an account there is
// already (join) or makes a new one beside this computer's (create), with a way back to the page instead (onBack).
// In the Navira design (Sean 2026-11-28, the entry board's option א, "עמוד נייר") there is no forest and no fox: the
// same screens as a page on paper, a thin large heading on one side and the fields as fine lines on the other, what
// each field needs said in a small grey line under it with a dot in its state's colour (serious-entry.css).
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { waitForAccount } from "./accounts";
import { commonPasswords, NAME_MAX, nameProblem, PASSWORD_MIN, passwordChecks } from "./account-rules";
import { LANGUAGES_ON, SpeechTail, THEMES_ON, useApp } from "./app";
import { FlowerLoader } from "./flower-loader";
import type { Lang } from "./i18n";
import { forestScale, startIntro } from "./intro";
import { OFF_BOARD } from "./jump";
import { api, Btn, copyText, desktopSystem, errorText, Field, Icon, isComputer, macCommand, type ApiError } from "./kit";
import { ICON, ICON_COLORS, Pip } from "./pip";
import { Sprite } from "./views/home";
import { Monitor } from "./views/welcome";

// Each half of the board's flip when the language changes; matches flip-out and flip-in in styles.css.
const FLIP_MS = 180;
// In Navira, how long the next screen takes to rise in, and how long the page takes to fade away once in; match
// flip-in and leaving in serious-entry.css.
const SERIOUS_IN_MS = 360;
const SERIOUS_OUT_MS = 280;
// How long its first rising in takes, its last line's delay and all (.sen.first in serious-entry.css).
const FIRST_IN_MS = 1200;
// How long after the name stops changing the board asks whether it is free.
const NAME_WAIT_MS = 500;
// Pip's mouth, as his bubble takes it: just past his cheek, at his nose's height, in his pixels from the board's left
// end and up from its top (intro.ts sits him near that end). The bubble's tail comes out of its left side
// (.login-say .peek-tail) with its tip TAIL_X px left of the bubble and TAIL_Y px up from its foot, at his mouth.
const MOUTH_X = 25.5;
const MOUTH_Y = 5.5;
const TAIL_X = 10.5;
const TAIL_Y = 9;
// The common passwords (public/common-passwords.txt), fetched the first time the board makes an account. Without
// them the computer still refuses one when the button is pressed.
let commonOnes: Promise<Set<string>> | null = null;
const loadCommon = () =>
  (commonOnes ??= fetch("/common-passwords.txt").then((r) => (r.ok ? r.text() : "")).then(commonPasswords, () => new Set<string>()));

// What Pip says over the board while the account is made, in the speech bubble he has behind the sidebar: beside his
// face, its tail at his mouth, placed by the size the forest draws him at (forestScale) and on whole pixels, on the
// board so it moves with it. Where the window leaves too little room above the board, it comes down over the board's
// top rather than off the screen. The page pops it up anew for each new kind of thing he says (its key); its words
// change in place, as the count of characters still to type does.
function PipSays({ text, card }: { text: string; card: React.RefObject<HTMLFormElement | null> }) {
  const bubble = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = bubble.current;
      const top = card.current?.getBoundingClientRect().top;
      if (!el || top === undefined) return;
      const px = forestScale();
      el.style.left = `${Math.round(px * MOUTH_X + TAIL_X)}px`;
      el.style.bottom = `calc(100% + ${Math.round(Math.min(px * MOUTH_Y - TAIL_Y, top - 6 - el.offsetHeight))}px)`;
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  });
  return (
    <span ref={bubble} className="login-say" id="login-say">
      <span className="peek-edge"><span className="peek-words">{text}</span></span>
      <SpeechTail />
    </span>
  );
}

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

// The name at the top of the Navira screens, as the header has it: the flower beside "Navira" and its BETA, the
// flower turning an eighth under the pointer.
function EntryLogo() {
  const { t } = useApp();
  return (
    <span className="s-logo sen-logo" role="img" aria-label="Navira">
      <svg className="s-logo-mark" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><Leaves /></svg>
      <span className="sen-word" aria-hidden="true">Navira</span>
      <span className="s-logo-tag" aria-hidden="true">{t("brand.beta")}</span>
    </span>
  );
}

// The Navira screens' small line icons, drawn as the board draws them.
const DownloadIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg>;
const CopyIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1" /><path d="M3 10.5V3.5a1 1 0 0 1 1-1h6.5" /></svg>;
const CheckIcon = () => <svg className="sen-ic" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" /></svg>;
const NextArrow = () => <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;
const ErrorIcon = () => <svg className="sen-ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5M10 13.6v.1" /></svg>;

// A Mac's install in Navira, on its own line under the heading's words: a small pill that copies the command for
// Terminal and then says so with a tick, and where the browser won't copy, the command after the words that say
// so, for copying by hand.
function MacInstallSerious() {
  const { t } = useApp();
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = () => copyText(macCommand()).then((ok) => {
    setCopied(ok ? "yes" : "no");
    if (ok) setTimeout(() => setCopied(""), 3000);
  });
  return (
    <div className="sen-mac">
      <span>{t("serious.entry.macLabel")}</span>
      <button type="button" className={`s-pill sm ${copied === "yes" ? "copied" : ""}`} onClick={copy}>
        <span key={copied} className="sen-swap">{copied === "yes" ? <CheckIcon /> : <CopyIcon />}{t(copied === "yes" ? "login.pc.macCopied" : "login.pc.macCopy")}</span>
      </button>
      {copied === "no" && <span className="sen-by-hand"><span>{t("serious.entry.macFallback")}</span><code className="sen-cmd" dir="ltr">{macCommand()}</code></span>}
    </div>
  );
}

// The way to Navira on a computer, in fine ink lines: a screen whose desktop has Navira's shortcut on it, a pointer
// that comes to the shortcut and clicks it twice (two rings), and Navira's window opening from it, again and again
// (sen-mon in serious-entry.css).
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

// A Mac's install, in place of the download: a button that copies the command for Terminal and then says so. Where
// the browser won't copy, the command shows for copying by hand.
function MacInstall() {
  const { t } = useApp();
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = () => copyText(macCommand()).then((ok) => {
    setCopied(ok ? "yes" : "no");
    if (ok) setTimeout(() => setCopied(""), 3000);
  });
  return (
    <>
      <Btn kind="primary" className="login-submit" onClick={copy}>{t(copied === "yes" ? "login.pc.macCopied" : "login.pc.macCopy")}</Btn>
      {copied === "no" && <code className="login-command" dir="ltr">{macCommand()}</code>}
    </>
  );
}

// The way to Pip on a computer, drawn on the board: the introduction's computer, its screen a desktop with Pip's
// shortcut on it, a pointer that comes to the shortcut and clicks it twice, and Pip rising onto the screen, waving,
// again and again (login-pc in styles.css). The shortcut is Pip's icon, as the desktop shows it.
const POINTER = ["O........", "OO.......", "OwO......", "OwwO.....", "OwwwO....", "OwwwwO...", "OwwwwwO..", "OwwwwwwO.", "OwwwwOOOO", "OwwOwO...", "OwO.OwO..", "OO..OwO..", ".....OO.."];

function ShortcutPicture() {
  const { look } = useApp();
  return (
    <span className="login-pc">
      <Monitor on={false}>
        <span className="login-pc-select" />
        <span className="login-pc-icon">
          <Sprite className="login-pc-mark" rows={ICON} colors={ICON_COLORS} />
          <b>{look === "serious" ? "Navira" : "Pip"}</b>
        </span>
        <Sprite className="login-pc-pointer" rows={POINTER} colors={{ O: "#2a2236", w: "#ffffff" }} />
        <span className="login-pc-pip"><Pip mood="wave" /></span>
      </Monitor>
    </span>
  );
}

export function Login({ onDone, intro, create = false, join = false, onBack, site = null }: { onDone: () => void; intro: boolean; create?: boolean; join?: boolean; onBack?: () => void; site?: SiteInfo | null }) {
  const { t, lang, setLang, dark, toggleTheme, look } = useApp();
  // Navira: no forest, so the form is up at once, and the page fades away once in (leaving).
  const serious = look === "serious";
  const [leaving, setLeaving] = useState(false);
  // In Navira, its words rise in one after another only as the page first opens (intro), after a real wait; the
  // mark is taken off once they are in, so turning to another screen later only fades.
  const [firstIn, setFirstIn] = useState(intro);
  useEffect(() => {
    if (!firstIn) return;
    const timer = setTimeout(() => setFirstIn(false), FIRST_IN_MS);
    return () => clearTimeout(timer);
  }, []);
  const [shown, setShown] = useState(false);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  // While the board flips, the language picked shows on the switch before the words change.
  const [flip, setFlip] = useState<"" | "flip-out" | "flip-in">("");
  const [picked, setPicked] = useState<Lang | null>(null);
  const showing = picked ?? lang;
  // The form's colours follow the forest, which changes under its leaves a moment after the theme button.
  const [nightShown, setNightShown] = useState(dark);
  const bg = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const card = useRef<HTMLFormElement>(null);
  const userBox = useRef<HTMLInputElement>(null);
  const scene = useRef<ReturnType<typeof startIntro> | null>(null);
  // Reduced motion: no intro run, no dissolve between day and night, no flip.
  const calm = useRef(matchMedia("(prefers-reduced-motion: reduce)").matches).current;
  // Set from Pip's jump off the board until it is back on, so a second click waits for the first.
  const changing = useRef(false);
  // A computer rather than a phone or a tablet, and what it runs, for the installer to offer. Only on the site does it
  // matter.
  const [computer] = useState(isComputer);
  const [system] = useState(desktopSystem);
  const [view, setView] = useState<"pc" | "form">(site && computer ? "pc" : "form");
  // Signing in with an account from another computer instead of making one here or logging in; and, once an account
  // opens in place of this one, the words said while Pip starts again with it.
  const [joining, setJoining] = useState(join);
  const [moving, setMoving] = useState("");
  const making = create && !joining;
  // Making the account: the common passwords once fetched, what the site said of each name asked about (free or
  // not), and which field is being typed in, which is what Pip speaks of.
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

  // What Pip says while the account is made, as [kind, words]. Of the name: the first thing wrong with it, or once
  // the site has answered, that it is taken. Of the password: before anything is typed, the fewest characters it takes;
  // then the first thing it still needs; then that it is good. Of the password typed again: that it differs, once it
  // is more than the start of the first, or once it is the same, that all is ready.
  const named = nameProblem(user);
  const nameSays: [string, string] | null = named.problem === "empty" ? null
    : named.problem === "long" ? ["name", t("login.name.long", { n: NAME_MAX })]
    : named.problem === "start" ? ["name", t("login.name.start")]
    : named.problem === "char" ? ["name", t("login.name.char", { char: named.char ?? "" })]
    : free.get(user.trim()) === false ? ["name", t("login.name.taken")] : null;
  const checks = passwordChecks(password, user, common ?? new Set());
  const short = PASSWORD_MIN - [...password].length;
  const passwordGood = checks.long && checks.common && checks.name;
  // Pip's words, or in Navira the grey line's, one plain sentence each.
  const say = (key: string, params?: Record<string, string | number>) => t(serious ? `serious.entry.hint.${key}` : `login.say.${key}`, params);
  const passwordSays: [string, string] | null = !password ? (typing === "password" ? ["least", say("least", { n: PASSWORD_MIN })] : null)
    : !checks.name ? ["in", say("name")]
    : !checks.long ? ["short", short === 1 ? say("one") : say("more", { n: short })]
    : !checks.common ? ["common", say("common")]
    : ["good", say("good")];
  const repeatSays: [string, string] | null = !repeat ? null
    : repeat === password ? (passwordGood ? ["ready", say("ready")] : null)
    : password.startsWith(repeat) ? null : ["differs", say("differs")];
  // He speaks of the field being typed in (in the password typed again, of the password itself while it won't do);
  // with none, of the first thing that keeps the account from being made, and with nothing wrong, not at all. Not
  // while the board flips.
  const passwordWrong = password && !passwordGood ? passwordSays : null;
  const says = !making || view !== "form" || flip ? null
    : typing === "name" ? nameSays
    : typing === "password" ? passwordSays
    : typing === "repeat" ? repeatSays ?? passwordWrong
    : nameSays ?? passwordWrong ?? (repeatSays?.[0] === "differs" ? repeatSays : null);

  useEffect(() => {
    // Navira draws no forest and no fox at all.
    if (serious) { setShown(true); return; }
    scene.current = startIntro(bg.current!, fx.current!, {
      play: intro && !calm,
      calm,
      night: dark,
      // The form's box where the canvas has it, not the screen: a phone's browser moves the page under the screen as
      // its keyboard opens, and the board drawn where the screen had the form would be left behind there, the fields
      // over bare forest.
      card: () => {
        const box = card.current?.getBoundingClientRect();
        const at = bg.current?.getBoundingClientRect();
        return box && at ? new DOMRect(box.left - at.left, box.top - at.top, box.width, box.height) : null;
      },
      shown: () => card.current?.classList.contains("show") ?? false,
      onCardShow: () => setShown(true),
      onSwap: setNightShown,
    });
    return () => scene.current?.destroy();
  }, []);

  // The theme button turns the forest between morning and night.
  useEffect(() => { scene.current?.setNight(dark); }, [dark]);

  useEffect(() => { if (shown && view === "form") userBox.current?.focus({ preventScroll: true }); }, [shown, view]);

  // Pip jumps off the board, the board flips like a sign (it narrows to nothing, what is on it changes, it opens
  // again), and Pip jumps back on. Before the form is up, or with reduced motion, it just changes.
  // In Navira the page's words fade out and the next screen's rise in (flip-out and flip-in in serious-entry.css).
  const turn = (change: () => void) => {
    if (serious && !calm) {
      changing.current = true;
      setFlip("flip-out");
      setTimeout(() => { change(); setFlip("flip-in"); }, FLIP_MS);
      setTimeout(() => { setFlip(""); changing.current = false; }, FLIP_MS + SERIOUS_IN_MS);
      return;
    }
    if (!shown || calm || !scene.current) { change(); return; }
    changing.current = true;
    const at = (seconds: number, fn: () => void) => setTimeout(fn, seconds * 1000);
    const opened = OFF_BOARD + (2 * FLIP_MS) / 1000;
    scene.current.hopOff(opened, () => { changing.current = false; });
    at(OFF_BOARD, () => setFlip("flip-out"));
    at(OFF_BOARD + FLIP_MS / 1000, () => { change(); setFlip("flip-in"); });
    at(opened, () => setFlip(""));
  };
  // A new language, the one picked showing on the switch before the words change.
  const pickLang = (next: Lang) => {
    if (next === showing || changing.current) return;
    if (shown && !calm && scene.current) setPicked(next);
    turn(() => { setLang(next); setPicked(null); });
  };
  // On the site from a computer: between Pip on this computer and signing in to another.
  const toView = (next: "pc" | "form") => {
    if (next === view || changing.current) return;
    turn(() => { setView(next); setError(""); });
  };
  // On a computer: between this board's own way in and signing in with an account from another computer.
  const toJoining = (next: boolean) => {
    if (next === joining || changing.current || busy) return;
    turn(() => { setJoining(next); setError(""); });
  };

  const refuse = (text: string) => {
    setError(text);
    scene.current?.react("wrong");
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
      scene.current?.skip();
      scene.current?.react("right");
      // Another account opening in place of this one: Pip starts again with it, and the page waits for it.
      if (done?.switching) {
        setMoving(t("account.switching", { name: done.switching }));
        await waitForAccount();
        return;
      }
      // In Navira there is no one to cheer: the page fades away and the next one builds itself in.
      if (serious) setLeaving(true);
      setTimeout(site ? () => location.reload() : onDone, serious ? (calm ? 0 : SERIOUS_OUT_MS) : 1100);
    } catch (x) {
      // The site can also say that the computer didn't answer, or that there were too many tries; joining, that the
      // account's computers are off, or that there is no such account.
      const code = (x as ApiError).code;
      refuse(code !== "bad_login" && (making || joining || code === "login_no_pc" || code === "remote_busy") ? errorText(x as ApiError, lang) : t("login.wrong"));
    }
  };

  if (serious) {
    // The grey line under the field it is about, its dot yellow for what is still needed, red for what is wrong and
    // green once it is good.
    const hintField = !says ? "" : says[0] === "name" ? "name" : says[0] === "differs" || says[0] === "ready" ? "repeat" : "password";
    const hintTone = !says ? "" : says[0] === "name" || says[0] === "differs" ? "bad" : says[0] === "good" || says[0] === "ready" ? "ok" : "";
    const hint = (field: string) => says && hintField === field && (
      <span key={says[0]} id="login-say" className={`sen-hint ${hintTone}`}>{says[1].replace(/\n/g, " ")}</span>
    );
    const label = site ? t("serious.entry.labelRemote")
      : joining ? t(onBack ? "serious.entry.labelMenu" : "serious.entry.labelOther")
      : create ? t("serious.entry.labelNew")
      : new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
    const back = (onClick: () => void) => (
      <button type="button" className="sen-back" onClick={onClick} disabled={busy}>
        <svg className="sen-ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14M11 4l6 6-6 6" /></svg><span>{t("login.joinBack")}</span>
      </button>
    );
    const next = (text: string, onClick: () => void) => <button type="button" className="s-next sen-next" onClick={onClick} disabled={busy}>{text}<NextArrow /></button>;
    return (
      <div className={`sen ${firstIn ? "first" : ""} ${leaving ? "leaving" : ""}`}>
        <header className="sen-bar">
          <EntryLogo />
          <span className="sen-bar-end">
            {LANGUAGES_ON && (
              <span className="sen-lang" role="group" aria-label={t("nav.language")}>
                <button type="button" className={`s-pill sm ${showing === "he" ? "on" : ""}`} lang="he" aria-pressed={showing === "he"} onClick={() => pickLang("he")}>עברית</button>
                <button type="button" className={`s-pill sm ${showing === "en" ? "on" : ""}`} lang="en" aria-pressed={showing === "en"} onClick={() => pickLang("en")}>English</button>
              </span>
            )}
            <span className={`sen-stat ${site ? "site" : ""}`}>{t(site ? "serious.entry.onSite" : "serious.entry.onPc")}</span>
          </span>
        </header>
        <main className={`sen-main ${view === "pc" ? "pc" : ""} ${flip}`}>
          {view === "pc" ? (
            <>
              <div className="sen-say">
                <p className="s-label">{t("serious.entry.labelPc")}</p>
                <h1 className="sen-h1 md">{t("login.pc.title")}</h1>
                <p className="sen-text">{t("login.pc.text")}</p>
                {/* The install for what the computer runs, once it is up on the site; till then the pill says it is
                    coming. */}
                {system === "mac"
                  ? site?.mac ? <MacInstallSerious /> : <div className="sen-acts"><button type="button" className="s-pill on lg" disabled>{t("login.pc.mac")}<span className="sen-soon">{t("common.soon")}</span></button></div>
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
                <p className="sen-text">{t(joining ? "login.joinSub" : create ? "login.createSub" : site ? "login.siteSub" : "login.sub")}</p>
              </div>
              <form ref={card} className="sen-form" onSubmit={submit}>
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
                {(moving || (busy && joining)) && <p className="sen-wait" role="status"><FlowerLoader size={24} /><span>{moving || t("serious.entry.joinBusy")}</span></p>}
                <div className="sen-acts"><button type="submit" className="s-pill on lg" disabled={busy}>{t(making ? "login.create" : "login.submit")}</button></div>
                {(!site || computer) && (
                  <div className="sen-alt">
                    {site ? next(t("login.pc.here"), () => toView("pc"))
                      : onBack ? back(onBack)
                      : joining ? back(() => toJoining(false))
                      : next(t(create ? "login.join" : "login.joinOther"), () => toJoining(true))}
                  </div>
                )}
              </form>
            </>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className={`login ${nightShown ? "" : "morning"}`}>
      <canvas ref={bg} className="intro-bg" aria-hidden="true" />
      {/* Always laid out left to right, so the buttons stay where they are when the language changes. Each shows
          only while it is on (app.tsx). */}
      <header className="login-top" dir="ltr">
        <div className="row">
          {THEMES_ON && <button type="button" className="theme" onClick={toggleTheme} aria-label={dark ? t("nav.light") : t("nav.dark")}><Icon name={dark ? "sun" : "moon"} /></button>}
          {LANGUAGES_ON && (
            <div className="lang" role="group" aria-label={t("nav.language")} data-on={showing}>
              <button type="button" lang="en" aria-pressed={showing === "en"} onClick={() => pickLang("en")}>English</button>
              <button type="button" lang="he" aria-pressed={showing === "he"} onClick={() => pickLang("he")}>עברית</button>
            </div>
          )}
        </div>
      </header>
      <main className="login-stage">
        {/* A phone's keyboard going away with the focus out of the form leaves the login where it was before it came. */}
        <form ref={card} className={`login-card ${view === "pc" ? "pc" : making ? "create" : ""} ${shown ? "show" : ""} ${shake ? "shake" : ""} ${flip}`} onSubmit={submit} aria-hidden={!shown}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.closest(".login")?.scrollTo({ top: 0 }); }}>
          {view === "pc" ? (
            <>
              <ShortcutPicture />
              <h1>{t("login.pc.title")}</h1>
              <p className="sub">{t("login.pc.text")}</p>
              {/* The install for what the computer runs, once it is up on the site; till then the button says it is
                  coming. */}
              {system === "mac"
                ? site?.mac ? <MacInstall /> : <Btn kind="primary" className="login-submit" disabled>{t("login.pc.mac")}<span className="login-soon">{t("common.soon")}</span></Btn>
                : site?.download
                  ? <a className="btn primary login-submit" href={site.download} download>{t("welcome.download.get")}</a>
                  : <Btn kind="primary" className="login-submit" disabled>{t("welcome.download.get")}<span className="login-soon">{t("common.soon")}</span></Btn>}
              <button type="button" className="login-switch" onClick={() => toView("form")}>{t("login.pc.remote")}</button>
            </>
          ) : (
            <>
              {says && <PipSays key={says[0]} text={says[1]} card={card} />}
              <h1>{t(joining ? "login.joinTitle" : create ? "login.createTitle" : "login.title")}</h1>
              <p className="sub">{t(joining ? "login.joinSub" : create ? "login.createSub" : site ? "login.siteSub" : "login.sub")}</p>
              <Field label={t("login.user")}>
                <input
                  ref={userBox} type="text" autoComplete="username" dir="ltr" value={user} onChange={(e) => setUser(e.target.value)} required
                  onFocus={() => setTyping("name")} onBlur={() => setTyping("")} aria-describedby={making ? "login-say" : undefined}
                />
              </Field>
              <Field label={t("login.password")}>
                {/* Pip covers its eyes while the password is typed. */}
                <input
                  type="password" autoComplete={making ? "new-password" : "current-password"} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required
                  onFocus={() => { scene.current?.cover(true); setTyping("password"); }} onBlur={() => { scene.current?.cover(false); setTyping(""); }}
                  aria-describedby={making ? "login-say" : undefined}
                />
              </Field>
              {making && (
                <Field label={t("login.repeat")}>
                  <input
                    type="password" autoComplete="new-password" dir="ltr" value={repeat} onChange={(e) => setRepeat(e.target.value)} required
                    onFocus={() => { scene.current?.cover(true); setTyping("repeat"); }} onBlur={() => { scene.current?.cover(false); setTyping(""); }}
                    aria-describedby="login-say"
                  />
                </Field>
              )}
              {error && <p className="error-line" role="alert">{error}</p>}
              {(moving || (busy && joining)) && <p className="login-wait" role="status">{moving || t("login.joinBusy")}</p>}
              <Btn kind="primary" type="submit" className="login-submit" disabled={busy}>{t(making ? "login.create" : "login.submit")}</Btn>
              {site && computer && <button type="button" className="login-switch" onClick={() => toView("pc")}>{t("login.pc.here")}</button>}
              {!site && (onBack ? (
                <button type="button" className="login-switch" onClick={onBack} disabled={busy}>{t("login.joinBack")}</button>
              ) : (
                <button type="button" className="login-switch" onClick={() => toJoining(!joining)} disabled={busy}>
                  {t(joining ? "login.joinBack" : create ? "login.join" : "login.joinOther")}
                </button>
              ))}
            </>
          )}
        </form>
      </main>
      <canvas ref={fx} className="intro-fx" aria-hidden="true" />
    </div>
  );
}
