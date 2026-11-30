// The frame: shared state, language and theme, the header and footer, the notices, and which screen shows.
import React, { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { translate, type Lang } from "./i18n";
import { api, copyText, desktopSystem, errorText, goTo, Icon, isComputer, macCommand, ROUTED, type ApiError } from "./kit";
import { AccountDialog } from "./accounts";
import { FloatBar } from "./floatbar";
import { Apps } from "./views/apps";
import { Chat } from "./views/chat";
import { Editor, Files, Rules, Tools } from "./views/docs";
import { HomeView } from "./views/home";
import { PageSkeleton } from "./views/skeleton";
import { buildIn, pageIn } from "./build-in";
import { playDone, playHmm, playPaper } from "./sounds";
import { plainUrl } from "./jobid";
import { shortTitle } from "./job-title";
import { Login, type SiteInfo } from "./login";
import { Bell, LiveBand, useToldWatch } from "./notices";
import { JobPage } from "./views/job";
import { Jobs, SavedJobs } from "./views/jobs";
import { NewJobs } from "./views/new-jobs";
import { Portals } from "./views/portals";
import { ProfilePage } from "./views/profile";
import { Portfolio } from "./views/portfolio";
import { Companies } from "./views/companies";
import { Settings } from "./views/settings";
import { Welcome } from "./views/welcome";

export type AppState = {
  applications: Record<string, any>[]; jobs: Record<string, any>[]; files: { path: string; modified: number }[];
  // The jobs the user saved themselves (saved.ts), apart from jobs, which the searches found.
  saved: { url: string; title: string; company: string; location: string; date: string; saved: string }[];
  // plain: chat only, answered by the settings' AI (agent.ts); engine: the name of the one that answered last.
  // agent: "codex" when ChatGPT works in it as an agent, through Codex (codex.ts).
  sessions: { id: string; title: string; status: string; createdAt: number; activeAt?: number; model?: string; access?: string; plain?: boolean; engine?: string; agent?: string; pinned?: number; archived?: boolean; project?: string; temporary?: boolean; auto?: boolean }[];
  // The conversations' projects (projects.ts); an install from before them has none.
  projects?: { id: string; name: string; createdAt: number }[];
  settings: Record<string, any>; presets: Record<string, { name: string; places: string[] }[]>; profileReady: boolean;
  // Whether a key for ChatGPT (openai) is saved (chatbots.ts); the keys never come here. aiLogins: whether it is
  // signed in with the account, through Codex (clis.ts).
  aiKeys: Record<string, boolean>;
  aiLogins?: Record<string, boolean>;
  // The level Claude thinks at when none is picked, by model ("" the default one), from the user's Claude Code
  // settings (agent.ts defaultEfforts); a model missing has none set.
  claudeEfforts?: Record<string, string>;
  // The model a conversation gets where none is picked, as this computer's Claude Code settings name it (agent.ts
  // defaultModel), for the model button to name; missing where they name none.
  claudeModel?: string;
  // The account's name on this computer (auth.ts), and the introduction's state: whether it is done, the name
  // employers see (user/profile.json), and the documents it put in user/documents/ (server.ts).
  account?: string;
  // This computer's other accounts, by name, for the account menu; those of them this browser keeps a login to, which
  // open with no password (auth.ts); and this computer's id, the one the daily run's computer is named by (accounts.ts).
  accounts?: string[];
  remembered?: string[];
  computer?: string;
  intro?: { done: boolean; name: string; documents: { cv: string[]; linkedin: string[] } };
  // Phone access through the site (remote.ts): whether this computer is linked, where, as whom, and connected now.
  remote?: { linked: boolean; site: string; name: string; state: "off" | "connecting" | "on"; error: string };
  // The grade sheet kept from the settings, and whether it can be joined to a CV (transcript.ts).
  transcript?: { size: number; joinable: boolean } | null;
};

type News = { text: string } | null;
// The program updating itself (App): announced and away, back and updated, or neither.
type Update = "" | "updating" | "updated";
type Ctx = {
  s: AppState; loaded: boolean; refresh: () => Promise<void>;
  // Whether the page is on screen: the loading screen gone and the state in.
  shown: boolean;
  lang: Lang; setLang: (l: Lang) => void; t: (key: string, params?: Record<string, string | number>) => any; err: (e: unknown) => string;
  // theme is "light", "dark", or "" to follow the computer.
  dark: boolean; toggleTheme: () => void; theme: string; setTheme: (mode: string) => void;
  view: string; arg?: string;
  say: (text: string, ms?: number) => void; news: News; update: Update;
  // access is how much the conversation may do without asking (policy.ts); left out, it asks. files are the ids
  // of uploads attached to the first message (uploads.ts).
  start: (prompt: string, model?: string, access?: string, files?: string[], temporary?: boolean, effort?: string) => Promise<void>;
  // The same in the background: the conversation is made and listed, but the page stays where it is, and a notice
  // says so while it works (Notice).
  run: (prompt: string) => Promise<void>;
  draft: React.MutableRefObject<string>;
  logout: () => void;
  // The login's board over the page, from the account menu: adding an account there is already, or making a new one.
  addAccount: (how: "join" | "create") => void;
};

// Exported for a page drawn on its own with sample state, as a preview of a screen.
export const AppContext = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppContext);

const EMPTY: AppState = { applications: [], jobs: [], saved: [], files: [], sessions: [], settings: { markets: [], areas: [], roles: [], automation: {} }, presets: {}, profileReady: true, aiKeys: {}, intro: { done: true, name: "", documents: { cv: [], linkedin: [] } } };

// Browser storage only remembers small conveniences, and the page works without it.
export const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
export const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* unavailable */ } };

// For now the site is in Hebrew and the light theme only: the English version and the dark theme are off until
// they are ready, their buttons on the settings screen marked coming soon and those on the login hidden. true
// brings each back, with the one picked before; public/boot.js has the same two.
export const LANGUAGES_ON = false;
export const THEMES_ON = true;

// The page an address names, and what it opens there: /jobs, /chat/<id>, the home page at /. One of the old kind,
// from before the pages had addresses of their own (/#/jobs), is read the same, and App sets it right.
function readRoute(): [string, string | undefined] {
  const at = location.hash.startsWith("#/") ? location.hash.slice(1) : location.pathname;
  const [view = "", arg] = at.slice(1).split("/");
  let named = arg;
  try { named = arg && decodeURIComponent(arg); } catch { /* kept as it came */ }
  return [view || "dash", named || undefined];
}
// A page's address, the home page's /.
const pagePath = (view: string, arg?: string) => (view === "dash" && !arg ? "/" : `/${view}${arg ? `/${encodeURIComponent(arg)}` : ""}`);

export const COMMANDS: { group: string; items: { id: string; arg?: boolean; danger?: boolean }[] }[] = [
  { group: "daily", items: [{ id: "job-scraper" }, { id: "rank" }, { id: "apply", arg: true }, { id: "interview", arg: true }, { id: "outcome", arg: true }] },
  { group: "growth", items: [{ id: "upskill", arg: true }, { id: "expand" }, { id: "html-report" }] },
  { group: "showcase", items: [{ id: "portfolio" }, { id: "readme", arg: true }, { id: "brag-slim", arg: true }] },
  { group: "connect", items: [{ id: "gmail-sync" }, { id: "notion-sync" }, { id: "add-portal", arg: true }, { id: "add-template" }] },
  { group: "setup", items: [{ id: "setup", arg: true }, { id: "reset", danger: true }] },
];

// A message that is a command, as its bubble shows it: the command's name, then what came after it but its options
// ("--from-documents"), which say nothing to the user. "/setup --from-documents" is "Update the profile".
export function commandWords(text: string, t: Ctx["t"]) {
  const m = text.trim().match(/^\/([a-z][\w-]*)(?:\s+([\s\S]*))?$/);
  if (!m || !COMMANDS.some((g) => g.items.some((c) => c.id === m[1]))) return null;
  const rest = (m[2] ?? "").replace(/(^|\s)--[\w-]+(?=\s|$)/g, " ").trim();
  return `${t(`tools.commands.${m[1]}`)[0]}${rest ? `: ${rest}` : ""}`;
}

// The jobs the pages know (the found and the saved ones), by their address, so a conversation about one (an
// application by its link) is named by the job rather than its site (Sean 2026-11-27). Kept as the state comes.
const JOBS_BY_URL = new Map<string, { title: string; company: string; location?: string }>();
let jobsSeen: unknown[] = [];
function rememberJobs(...lists: { url?: string; title?: string; company?: string; location?: string }[][]) {
  if (lists.length === jobsSeen.length && lists.every((l, i) => l === jobsSeen[i])) return;
  jobsSeen = lists;
  JOBS_BY_URL.clear();
  for (const list of lists) for (const j of list ?? []) if (j?.url && j.title) JOBS_BY_URL.set(plainUrl(j.url), { title: j.title, company: j.company ?? "", location: j.location });
}
// A job's address as its role and company, when the pages know it; else its site.
function jobOrSite(url: string) {
  const job = JOBS_BY_URL.get(plainUrl(url));
  if (job) return [shortTitle(job.title, job), job.company].filter(Boolean).join(", ");
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

// Shows "/apply https://site/..." as a readable conversation name, and a link alone (an application, until it is
// named by its role and company) by the job when it is known, else by its site. Options ("--section search") are
// left out.
export function friendlyTitle(title: string, t: Ctx["t"]) {
  if (/^https?:\/\/\S+$/.test(title)) return `${t("tools.commands.apply")[0]}: ${jobOrSite(title)}`;
  const [cmd, ...rest] = title.split(" ");
  const id = cmd.startsWith("/") ? cmd.slice(1) : "";
  const known = COMMANDS.some((g) => g.items.some((c) => c.id === id));
  if (!known) return title;
  const arg = rest.filter((w) => !w.startsWith("--")).join(" ");
  const detail = /^https?:\/\//.test(arg) ? jobOrSite(arg) : arg;
  const name = t(`tools.commands.${id}`)[0];
  return detail ? `${name}: ${detail}` : name;
}

// The pages, in order from daily use to the advanced ones: the header's row and its More menu, the footer's columns.
const NAV: [string, string][] = [
  ["dash", "home"], ["jobs", "jobs"], ["saved", "saved"], ["portals", "portals"], ["apps", "apps"], ["chat", "chat"],
  ["profile", "profile"], ["settings", "settings"], ["rules", "rules"], ["tools", "tools"], ["files", "files"], ["portfolio", "portfolio"], ["companies", "companies"],
];
// Every page an address can open: the header's, a CV or a letter in the editor, the introduction, a job's own page
// (views/job.tsx), and the new jobs the live alerts told, which the bell opens (views/new-jobs.tsx).
const PAGES = new Set([...NAV.map(([id]) => id), "cv", "letter", "welcome", "job", "new"]);

// The header (public/navira.css), across the top: the name at the start,
// and at the end the pages as words, More after those the width has room for, a new conversation, the bell of new jobs
// (notices.tsx) and the account; under its line the band a new job comes down in. The
// whole list is in the row and again in More's menu, and the stylesheet shows each page in one of them by the
// window's width; on a phone all of them are in the menu, behind two lines. The page you are on is marked in green as
// with a highlighter; More keeps its ring round it while its menu is open.
// Under the pointer a page's word is ringed by hand, the ring drawing itself round it and going back as the pointer
// leaves (Sean 2026-11-26, as the reference rings its menu's words): it starts in the middle of the bottom, goes round
// the word, and at its end runs on past where it began, out as a loose stroke below; it is the end that is careless,
// as a hand drawing it would be. As wide and tall as the word, with room round it.
const HAND_RING = "M90 54 C66 56 40 58 22 58 C8 58 -1 53 1 45 C4 32 38 6 100 1 C140 -1 180 12 182 27 C183 37 168 44 150 49 C118 57 74 66 36 72";
const HandRing = () => <svg className="s-ring" viewBox="0 0 182 72" preserveAspectRatio="none" aria-hidden="true"><path d={HAND_RING} pathLength={1} /></svg>;
// The page you are on is marked as with a green highlighter (Sean 2026-11-26, his pick of six): one thick stroke
// with round ends over the lower half of its word, rising a little. Every word has one; the stylesheet sweeps the
// current page's in and the one left behind out.
const HAND_MARK = "M5 13 C35 11.5 65 10 95 8";
const HandMark = () => <svg className="s-hl" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d={HAND_MARK} /></svg>;
// The name, Navira (Sean 2026-11-26, his pick after many): a flower of eight leaves like a compass
// rose, the four main ways long and the four between short, all in ink, beside the name in Libre Baskerville drawn
// as one path, so no font has to load for it. Under the pointer each leaf sways a little at its own pace, as the
// reference's logo moves under the pointer (navira.css); when the pointer leaves it stops wherever it is, and
// whatever the moment it is still the flower.
const NAVIRA_WORD = "M694 10 219 -616H215V-189Q215 -123 222.0 -91.5Q229 -60 250.5 -50.0Q272 -40 314 -38V0H45V-38Q92 -40 115.5 -50.0Q139 -60 147.0 -90.0Q155 -120 155 -182V-588Q155 -645 148.0 -675.0Q141 -705 119.5 -717.5Q98 -730 55 -732V-770H253L690 -187H694V-581Q694 -647 687.0 -678.5Q680 -710 659.0 -720.5Q638 -731 595 -732V-770H864V-732Q817 -731 793.5 -720.5Q770 -710 762.0 -680.0Q754 -650 754 -588V10ZM1289.0 10Q1246.0 10 1224.0 -18.0Q1202.0 -46 1202.0 -97H1197.0Q1170.0 -48 1124.0 -19.5Q1078.0 9 1022.0 9Q981.0 9 951.0 -6.0Q921.0 -21 904.5 -47.5Q888.0 -74 888.0 -110Q888.0 -157 923.0 -196.5Q958.0 -236 1050.0 -276L1194.0 -339V-380Q1194.0 -443 1168.5 -472.5Q1143.0 -502 1088.0 -502Q1056.0 -502 1041.5 -489.0Q1027.0 -476 1014.0 -437Q1003.0 -409 992.5 -399.0Q982.0 -389 962.0 -389Q938.0 -389 925.0 -402.0Q912.0 -415 912.0 -439Q912.0 -487 963.0 -513.5Q1014.0 -540 1108.0 -540Q1209.0 -540 1250.5 -505.0Q1292.0 -470 1292.0 -384V-160Q1292.0 -98 1304.0 -72.0Q1316.0 -46 1342.0 -46Q1352.0 -46 1365.5 -50.5Q1379.0 -55 1386.0 -68L1400.0 -44Q1388.0 -21 1356.0 -5.5Q1324.0 10 1289.0 10ZM1067.0 -51Q1103.0 -51 1132.0 -73.5Q1161.0 -96 1177.5 -134.0Q1194.0 -172 1194.0 -217V-296Q1118.0 -267 1073.0 -239.0Q1028.0 -211 1008.5 -183.5Q989.0 -156 989.0 -127Q989.0 -93 1011.0 -72.0Q1033.0 -51 1067.0 -51ZM1632.0 11 1463.0 -406Q1447.0 -447 1434.5 -465.0Q1422.0 -483 1406.0 -488.5Q1390.0 -494 1364.0 -495V-530H1629.0V-495Q1603.0 -494 1588.0 -492.0Q1573.0 -490 1567.5 -483.0Q1562.0 -476 1562.0 -460Q1562.0 -444 1566.5 -428.5Q1571.0 -413 1576.0 -398L1682.0 -108H1686.0L1777.0 -323Q1798.0 -373 1807.0 -403.5Q1816.0 -434 1816.0 -456Q1816.0 -479 1804.0 -487.0Q1792.0 -495 1752.0 -495V-530H1951.0V-495Q1935.0 -495 1922.0 -487.0Q1909.0 -479 1899.0 -467Q1889.0 -453 1877.0 -426.0Q1865.0 -399 1855.0 -372.0Q1845.0 -345 1837.0 -328L1690.0 11ZM2177.0 -540V-159Q2177.0 -108 2184.0 -81.5Q2191.0 -55 2211.0 -46.0Q2231.0 -37 2270.0 -35V0H1983.0V-35Q2024.0 -37 2044.5 -46.5Q2065.0 -56 2072.0 -80.5Q2079.0 -105 2079.0 -152V-280Q2079.0 -338 2077.5 -376.0Q2076.0 -414 2072.0 -427Q2068.0 -450 2049.5 -458.5Q2031.0 -467 1981.0 -467V-502ZM2062.0 -743Q2062.0 -769 2080.0 -787.0Q2098.0 -805 2124.0 -805Q2150.0 -805 2168.0 -787.0Q2186.0 -769 2186.0 -743Q2186.0 -717 2168.0 -699.0Q2150.0 -681 2124.0 -681Q2098.0 -681 2080.0 -699.0Q2062.0 -717 2062.0 -743ZM2492.0 -193V-159Q2492.0 -104 2496.5 -78.5Q2501.0 -53 2518.5 -45.5Q2536.0 -38 2574.0 -35V0H2308.0V-35Q2347.0 -37 2365.0 -45.0Q2383.0 -53 2388.5 -77.5Q2394.0 -102 2394.0 -152V-269Q2394.0 -337 2392.0 -375.5Q2390.0 -414 2382.0 -431.0Q2374.0 -448 2356.0 -452.0Q2338.0 -456 2306.0 -456V-491L2481.0 -529L2495.0 -405H2499.0Q2526.0 -465 2574.0 -502.5Q2622.0 -540 2673.0 -540Q2705.0 -540 2723.5 -524.5Q2742.0 -509 2742.0 -483Q2742.0 -459 2727.0 -445.5Q2712.0 -432 2684.0 -432Q2663.0 -432 2650.0 -438.5Q2637.0 -445 2627.0 -451.0Q2617.0 -457 2605.0 -457Q2578.0 -457 2551.0 -422.5Q2524.0 -388 2509.0 -335Q2501.0 -307 2496.5 -270.0Q2492.0 -233 2492.0 -193ZM3171.0 10Q3128.0 10 3106.0 -18.0Q3084.0 -46 3084.0 -97H3079.0Q3052.0 -48 3006.0 -19.5Q2960.0 9 2904.0 9Q2863.0 9 2833.0 -6.0Q2803.0 -21 2786.5 -47.5Q2770.0 -74 2770.0 -110Q2770.0 -157 2805.0 -196.5Q2840.0 -236 2932.0 -276L3076.0 -339V-380Q3076.0 -443 3050.5 -472.5Q3025.0 -502 2970.0 -502Q2938.0 -502 2923.5 -489.0Q2909.0 -476 2896.0 -437Q2885.0 -409 2874.5 -399.0Q2864.0 -389 2844.0 -389Q2820.0 -389 2807.0 -402.0Q2794.0 -415 2794.0 -439Q2794.0 -487 2845.0 -513.5Q2896.0 -540 2990.0 -540Q3091.0 -540 3132.5 -505.0Q3174.0 -470 3174.0 -384V-160Q3174.0 -98 3186.0 -72.0Q3198.0 -46 3224.0 -46Q3234.0 -46 3247.5 -50.5Q3261.0 -55 3268.0 -68L3282.0 -44Q3270.0 -21 3238.0 -5.5Q3206.0 10 3171.0 10ZM2949.0 -51Q2985.0 -51 3014.0 -73.5Q3043.0 -96 3059.5 -134.0Q3076.0 -172 3076.0 -217V-296Q3000.0 -267 2955.0 -239.0Q2910.0 -211 2890.5 -183.5Q2871.0 -156 2871.0 -127Q2871.0 -93 2893.0 -72.0Q2915.0 -51 2949.0 -51Z";
const NAVIRA_LEAF = "M0 0 C-6.5 -4 -7.5 -15 0 -24 C7.5 -15 6.5 -4 0 0 Z";
// Each leaf: where its base is, which way it points, how long it is, and its own pace and start in the sway.
const NAVIRA_LEAVES = [
  [50.0, 44.0, 0, 1.25, 1.5, 0.0],
  [54.2, 45.8, 45, 0.8, 1.87, -0.31],
  [56.0, 50.0, 90, 1.25, 2.24, -0.62],
  [54.2, 54.2, 135, 0.8, 1.51, -0.93],
  [50.0, 56.0, 180, 1.25, 1.88, -1.24],
  [45.8, 54.2, 225, 0.8, 2.25, -1.55],
  [44.0, 50.0, 270, 1.25, 1.52, -1.86],
  [45.8, 45.8, 315, 0.8, 1.89, -2.17],
];
function NaviraLogo({ label, beta }: { label: string; beta: string }) {
  const [on, setOn] = useState(false);
  return (
    <a className={`s-logo ${on ? "on" : ""}`} href="/" aria-label={label} onPointerEnter={() => setOn(true)} onPointerLeave={() => setOn(false)} onFocus={() => setOn(true)} onBlur={() => setOn(false)}>
      <svg className="s-logo-mark" viewBox="0 0 100 100" aria-hidden="true">
        {NAVIRA_LEAVES.map(([x, y, angle, scale, pace, start]) => (
          <g key={angle} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
            <path className="s-leaf" d={NAVIRA_LEAF} style={{ animationDuration: `${pace}s`, animationDelay: `${start}s` }} />
          </g>
        ))}
      </svg>
      <svg className="s-logo-word" viewBox="45 -805 3237 816" aria-hidden="true"><path d={NAVIRA_WORD} /></svg>
      <span className="s-logo-tag">{beta}</span>
    </a>
  );
}
function Header() {
  const { s, t, view } = useApp();
  // The jobs the live alerts tell, asked for while the site is open: the bell counts them, the band brings them down.
  useToldWatch();
  const current = view === "cv" || view === "letter" ? "files" : view;
  const waiting = s.sessions.filter((x) => x.status === "waiting").length;
  const link = ([id]: [string, string], i: number) => (
    <a key={id} href={pagePath(id)} aria-current={current === id ? "page" : undefined} style={{ "--i": i } as React.CSSProperties}>
      <span className="nav-label">{t(`nav.${id === "dash" ? "home" : id}`)}</span>
      {id === "chat" && waiting > 0 && <span className="s-count" aria-label={t("nav.waiting", { n: waiting })}>{waiting}</span>}
      <HandMark />
      <HandRing />
    </a>
  );
  return (
    <header className="s-top">
      <div className="s-top-row">
        <NaviraLogo label="Navira" beta={t("brand.beta")} />
        <nav className="s-nav" aria-label={t("nav.main")}>
          {NAV.map(link)}
          <PopMenu className="s-more" label={t("nav.more")} menuClass="s-menu" face={<><span className="s-more-word">{t("nav.more")}</span><span className="s-burger" aria-hidden="true"><i /><i /></span><HandRing /></>}>
            {NAV.map(link)}
          </PopMenu>
        </nav>
        <div className="s-tools">
          <a className="s-pill s-new" href="/chat/new"><span className="s-new-tile" aria-hidden="true"><Icon name="plus" /></span>{t("chat.new")}</a>
          <Bell />
          <AccountMenu />
        </div>
        <LiveBand />
      </div>
    </header>
  );
}

// The pages that fill the window and scroll inside themselves, so the footer isn't under them.
const FILLS = new Set(["chat", "cv", "letter"]);
// Its footer's columns: a few of the pages under a heading each.
const FOOTER: [string, string[]][] = [
  ["search", ["dash", "jobs", "saved", "portals", "companies"]],
  ["work", ["apps", "chat", "tools"]],
  ["yours", ["profile", "rules", "files", "portfolio", "settings"]],
];
// The footer (Sean 2026-11-27, option ב of the boards, "השם בגדול"): on the deep green, which on the
// home page runs on from the hills' front one, the pages in three short rows, each after its group's name in small
// capitals; the line of what the site is and the copyright at the other side; and under them the name, Navira, as
// wide as the page, tone on tone, brightening a little under the pointer, sinking into the window's foot like a
// last hill.
function Footer() {
  const { t } = useApp();
  return (
    <footer className="s-foot">
      <div className="s-foot-top">
        <nav className="s-foot-groups" aria-label={t("navira.footPages")}>
          {FOOTER.map(([name, pages]) => (
            <div key={name} className="s-foot-grp">
              <span className="s-foot-lab">{t(`footer.${name}`)}</span>
              {pages.map((id) => <a key={id} href={pagePath(id)}>{t(`nav.${id === "dash" ? "home" : id}`)}</a>)}
            </div>
          ))}
        </nav>
        <div className="s-foot-side">
          {t("navira.footLine") && <span>{t("navira.footLine")}</span>}
          <span><bdi dir="ltr">© {new Date().getFullYear()} Navira</bdi></span>
        </div>
      </div>
      <svg className="s-foot-name" viewBox="45 -805 3237 816" role="img" aria-label="Navira"><path d={NAVIRA_WORD} /></svg>
    </footer>
  );
}

// A menu's gap from its button, and the least it keeps from the window's edges.
const MORE_GAP = 0;
const MORE_EDGE = 8;

// The account at the header's end: the letter alone in a ring, that opens a menu beside it (PopMenu), the name and
// @name at its head, then its rows, an icon and the words. This computer's other accounts, each opened with its
// password, or straight away once this browser has been in it (AccountDialog); adding an account there is already, and
// making a new one, both on the login's board (Login); and logging out of this one. A new account is made only on the
// computer itself, not through the site (server.ts).
function AccountMenu() {
  const { s, t, logout, addAccount } = useApp();
  const [dialog, setDialog] = useState<{ name: string; remembered: boolean } | null>(null);
  const name = String(s.settings.displayName ?? "").trim() || s.account || "";
  const others = s.accounts ?? [];
  const here = ["127.0.0.1", "localhost"].includes(location.hostname);
  const at = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const letter = <span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
  return (
    <>
      <PopMenu className="account s-account" label={t("account.menu")} face={letter} menuClass="s-menu">
        <div className="s-names"><strong dir="auto">{name}</strong><bdi dir="ltr">@{s.account ?? ""}</bdi></div>
        {others.map((other, i) => (
          <button key={other} type="button" style={at(i)} onClick={() => setDialog({ name: other, remembered: Boolean(s.remembered?.includes(other)) })}>
            <span className="nav-icon"><span className="avatar" aria-hidden="true">{other.slice(0, 1).toUpperCase()}</span></span>
            <span className="nav-label"><bdi dir="ltr">@{other}</bdi></span>
          </button>
        ))}
        <button type="button" style={at(others.length)} onClick={() => addAccount("join")}>
          <span className="nav-icon"><Icon name="login" /></span><span className="nav-label">{t("account.add")}</span>
        </button>
        {here && (
          <button type="button" style={at(others.length + 1)} onClick={() => addAccount("create")}>
            <span className="nav-icon"><Icon name="signup" /></span><span className="nav-label">{t("account.create")}</span>
          </button>
        )}
        <button type="button" style={at(others.length + (here ? 2 : 1))} onClick={logout}>
          <span className="nav-icon"><Icon name="logout" /></span><span className="nav-label">{t("account.logout")}</span>
        </button>
      </PopMenu>
      {dialog && <AccountDialog name={dialog.name} remembered={dialog.remembered} onClose={() => setDialog(null)} />}
    </>
  );
}

// A menu that comes out of its button (the header's More and account, a conversation's ⋯): small and beside its
// button, under it or above it where there is no room, kept on the screen. Its edge on the button's, it unrolls out of
// the button from that edge and rolls back into it as it goes (Sean 2026-11-30: "צמוד לריבוע שזה יוצא ממנו", not
// rising over it; navira.css). It is a popover, so it stands above everything, and a click outside, Escape, an item
// picked in it, the page scrolling or the window changing size close it, as they do Select's list. Opened with the
// keys, its first item takes the focus, the arrow keys go up and down it, and Tab out of either end closes it. face is
// what the button shows, and label names one that shows only an icon. An item marked data-keep (one that opens the
// menu's next level) leaves it open; onToggle hears it open and close; menuClass is a class of the menu's own.
export function PopMenu({ className, face, label, children, onToggle, menuClass = "" }: { className: string; face: React.ReactNode; label?: string; children: React.ReactNode; onToggle?: (open: boolean) => void; menuClass?: string }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // Whether the menu was open as its button was pressed: the press has closed it already then, and the click that follows
  // should not open it again.
  const wasOpen = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = menu.current;
    if (!el) return;
    const toggled = (e: Event) => { const now = (e as ToggleEvent).newState === "open"; setOpen(now); onToggle?.(now); };
    el.addEventListener("toggle", toggled);
    return () => el.removeEventListener("toggle", toggled);
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!menu.current?.contains(e.target as Node)) menu.current?.hidePopover(); };
    const shut = () => menu.current?.hidePopover();
    addEventListener("scroll", away, true);
    addEventListener("resize", shut);
    return () => { removeEventListener("scroll", away, true); removeEventListener("resize", shut); };
  }, [open]);

  const show = (keys: boolean) => {
    const el = button.current, pop = menu.current;
    if (!el || !pop) return;
    if (pop.matches(":popover-open")) { pop.hidePopover(); return; }
    pop.showPopover();
    const at = el.getBoundingClientRect(), width = pop.offsetWidth, height = pop.offsetHeight;
    const rtl = getComputedStyle(el).direction === "rtl";
    const left = Math.max(MORE_EDGE, Math.min(innerWidth - width - MORE_EDGE, rtl ? at.left : at.right - width));
    const below = at.bottom + MORE_GAP + height <= innerHeight - MORE_EDGE;
    const top = below ? at.bottom + MORE_GAP : Math.max(MORE_EDGE, at.top - MORE_GAP - height);
    // Which edge it hangs from, the one it rolls back into as it goes (navira.css).
    pop.dataset.from = below ? "top" : "bottom";
    Object.assign(pop.style, { left: `${left}px`, top: `${top}px`, transformOrigin: `${at.left + at.width / 2 - left}px ${at.top + at.height / 2 - top}px` });
    if (typeof pop.animate === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      pop.animate([{ clipPath: below ? "inset(0 0 100% 0)" : "inset(100% 0 0 0)" }, { clipPath: "inset(-60px -40px -60px -40px)" }], { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    }
    if (keys) pop.querySelector<HTMLElement>("a, button, input")?.focus({ preventScroll: true });
  };
  const keys = (e: React.KeyboardEvent) => {
    const links = [...(menu.current?.querySelectorAll<HTMLElement>("a, button") ?? [])];
    const at = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      links[(at + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length]?.focus();
    } else if (e.key === "Tab" && at === (e.shiftKey ? 0 : links.length - 1)) {
      // Back onto its button, or on past it.
      menu.current?.hidePopover();
      button.current?.focus({ preventScroll: true });
      if (e.shiftKey) e.preventDefault();
    }
  };

  return (
    <>
      <button
        ref={button} type="button" className={className} aria-label={label} aria-expanded={open} aria-controls={`${id}-menu`}
        onPointerDown={() => { wasOpen.current = open; }}
        onClick={(e) => { if (wasOpen.current) wasOpen.current = false; else show(e.detail === 0); }}
      >
        {face}
      </button>
      {/* popover is not in React 18's types yet, so it goes in as a plain attribute. */}
      <div
        ref={menu} id={`${id}-menu`} {...{ popover: "auto" }} className={`more-menu near ${menuClass}`} onKeyDown={keys}
        onClick={(e) => { const hit = (e.target as Element).closest("a, button"); if (hit && !hit.hasAttribute("data-keep")) menu.current?.hidePopover(); }}
      >
        {children}
      </div>
    </>
  );
}

// How long the notice takes to go; matches s-peek-down in navira.css.
const PEEK_IN_MS = 420;

// The commands that run in the background once started there (run): the smart search, and the ranking from the saved
// jobs page; with what the notice says while each works, and once it is done or has stopped.
const BACKGROUND: Record<string, { work: string; done: string; stopped: string }> = {
  "/job-scraper": { work: "pip.peekWork", done: "pip.workDone", stopped: "pip.workStopped" },
  "/rank": { work: "pip.peekRank", done: "pip.rankDone", stopped: "pip.rankStopped" },
};
const inBackground = (title: string) => Object.hasOwn(BACKGROUND, title);

// What the notice says (Peek): its words, and where a click on it goes, if anywhere, with that said for screen
// readers. key changes with each new thing it says, which brings its words in anew.
type Peek = { key: string; text: string; href?: string; label?: string };

// The notice in the window's corner. First what matters most: the program updating itself, while it is away and once
// it is back (App's update); then what is said after something you did, for a few seconds (say: saved, built, a
// status changed); then, but on the conversations page, where they are in sight already, a conversation that waits
// for your answer (a click opens it, its name in the label for screen readers only), or a command at work in the
// background, whose end it says too. It comes in with each new thing and goes when there is nothing to say (kept while
// it goes). Its words are in the app's language and run its way, a line that starts with a Latin company name too.
function Notice() {
  const { s, t, view, say, news, update } = useApp();
  const waiting = s.sessions.find((x) => x.status === "waiting" && !x.auto);
  const working = s.sessions.find((x) => x.status === "running" && !x.auto && inBackground(x.title));
  const session = view === "chat" ? undefined : waiting ?? working;
  const work = session === working;
  const workLine = working ? BACKGROUND[working.title].work : "pip.peekWork";
  const now: Peek | null = update
    ? { key: update, text: t(update === "updating" ? "pip.updating" : "pip.updated") }
    : news
      ? { key: `news:${news.text}`, text: news.text }
      : session
        ? {
          key: `${session.id}:${work}`, text: t(work ? workLine : "pip.peek"), href: `/chat/${session.id}`,
          label: `${t(work ? workLine : "pip.peek")} ${t("pip.peekIn")} ${friendlyTitle(session.title, t)}`,
        }
        : null;
  const [kept, setKept] = useState<Peek | null>(null);
  if (now && (kept?.key !== now.key || kept.text !== now.text || kept.label !== now.label)) setKept(now);
  const leaving = !now && !!kept;
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setKept(null), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : PEEK_IN_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  // A background command seen at work, and then done or stopped: how it went.
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const x of s.sessions) {
      if (x.auto || !inBackground(x.title)) continue;
      if (x.status === "running") seen.current.add(x.id);
      else if ((x.status === "idle" || x.status === "error") && seen.current.delete(x.id)) {
        const lines = BACKGROUND[x.title];
        say(t(x.status === "idle" ? lines.done : lines.stopped));
      }
    }
  }, [s.sessions]);
  if (!kept) return null;
  // One element throughout, a link only while it leads somewhere, so it stays out as what it says changes. Where it
  // leads somewhere, an arrow at the end of its words, inside its frame (Sean's pick of 2026-11-28, "המסגרת של הפינה").
  return (
    <a className={`peek ${leaving ? "leaving" : ""}`} href={kept.href} aria-label={kept.label} role={kept.href ? undefined : "status"}>
      <span className="peek-say" key={kept.key}>
        <span className="peek-edge"><span className="peek-words">{kept.text}</span></span>
        {kept.href && <svg className="peek-arrow" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6h15M11 1l5 5-5 5" /></svg>}
      </span>
    </a>
  );
}

// The conversation last open since the page loaded. The conversations page opens on it, and on a new conversation
// once the page is loaded again; reloaded on a conversation, the address keeps that one.
let lastChat = "";

function Screen() {
  const { s, view, arg } = useApp();
  // A temporary conversation isn't remembered (it goes once left), nor is one that is gone.
  if (view === "chat" && arg && !s.sessions.find((c) => c.id === arg)?.temporary) lastChat = arg;
  if (lastChat && lastChat !== "new" && s.sessions.length && !s.sessions.some((c) => c.id === lastChat)) lastChat = "";
  switch (view) {
    case "jobs": return <Jobs />;
    case "saved": return <SavedJobs />;
    case "job": return <JobPage />;
    case "new": return <NewJobs />;
    case "portals": return <Portals />;
    case "apps": return <Apps />;
    case "chat": return <Chat id={arg ?? (lastChat || "new")} />;
    case "tools": return <Tools />;
    case "portfolio": return <Portfolio />;
    case "companies": return <Companies />;
    case "profile": return <ProfilePage />;
    case "rules": return <Rules />;
    case "files": return <Files />;
    case "settings": return <Settings />;
    case "cv": case "letter": return <Editor key={`${view}/${arg}`} kind={view} name={arg ?? ""} />;
    default: return <HomeView />;
  }
}

// The page shows once its fonts are in, Hebrew and Latin alike, so nothing first shows in a stand-in font;
// if they take longer than FONT_WAIT_MS it shows anyway.
const FONTS = ["300 16px Heebo", '16px "Inter Tight"', '16px "Libre Baskerville"', '16px "DM Mono"'];
const FONT_WAIT_MS = 3000;

// The program stopped with its page open (its icon's Quit, the computer turned off, or from a phone the computer
// unreachable): the whole page is covered by what happened and how to bring it back. It asks every few seconds, and
// once the program answers the page loads afresh, the way it was left. Found so while the loading screen still shows
// (fromBoot), it grows out of it once the loading screen has had its time (ready, the page's booted), the words rising
// in (from-boot in navira-entry.css).
const OFFLINE_RETRY_MS = 2500;
// An update's moment away, waited out with the page as it is (App); how long the notice says it is updated, once it
// is; and how lately the page was used to count as in use.
const UPDATE_QUIET_MS = 90_000;
const UPDATED_MS = 5000;
const ACTIVE_MS = 60_000;
// How long the words take to be in.
const SETTLE_MS = 2200;

// Away because it is updating itself (updating, which the program said just before it went): words that say so, and
// no download, the program being on the computer.
// (Sean 2026-11-28, the entry board's option ה, "קו על דיו") A dark screen with the name very large and faint at its
// foot, the words, and one line across it broken in the middle, its two ends reaching toward each other and drawing
// back while it waits; while it updates, the line whole with a green pulse running along it. The download is on a
// green band at the foot, like the site's footer (navira-entry.css).
function Offline({ fromBoot, ready, updating }: { fromBoot: boolean; ready: boolean; updating: boolean }) {
  const { t } = useApp();
  const [phase, setPhase] = useState<"waiting" | "showing" | "settled">(fromBoot ? "waiting" : "settled");
  // On the site from a computer, in case the program isn't on it at all: along the foot of the screen, apart from the
  // words, where to get it for what it runs (the site's installer beside this page there, or on a Mac the command for
  // Terminal, copied). On the computer's own address it is on it already.
  const [system] = useState(() => (!["127.0.0.1", "localhost"].includes(location.hostname) && isComputer() ? desktopSystem() : ""));
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  useEffect(() => {
    const check = () => { fetch("/api/me", { cache: "no-store" }).then((res) => { if (res.ok) location.reload(); }).catch(() => {}); };
    const timer = setInterval(check, OFFLINE_RETRY_MS);
    // Brought up after a while out of sight, when the browser lets its timer run only once a minute: at once.
    addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); removeEventListener("focus", check); document.removeEventListener("visibilitychange", check); };
  }, []);
  useEffect(() => {
    if (phase === "waiting" && ready) setPhase("showing");
  }, [phase, ready]);
  // In the same paint as this page shows, so the loading screen and this one are never both or neither on screen; the
  // loading screen goes once the words are in and this page is opaque over it.
  useLayoutEffect(() => {
    if (phase === "settled" && fromBoot) document.getElementById("boot")?.remove();
    if (phase !== "showing") return;
    document.getElementById("boot")?.classList.add("to-offline");
    const timer = setTimeout(() => setPhase("settled"), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [phase]);
  const copy = () => copyText(macCommand()).then((ok) => setCopied(ok ? "yes" : "no"));
  return (
    <div className={`offline sof ${fromBoot ? "from-boot" : ""} ${phase}`} role="alertdialog" aria-modal="true" aria-labelledby="offline-title" aria-describedby="offline-text">
      <div className="sof-top"><NaviraLogo label="Navira" beta={t("brand.beta")} /></div>
      <svg className="sof-giant" viewBox="45 -805 3237 816" aria-hidden="true"><path d={NAVIRA_WORD} /></svg>
      <div className="sof-words">
        <h1 id="offline-title">{t(updating ? "offline.updating.title" : "offline.title")}</h1>
        <div id="offline-text" className="sof-text">
          <p>{t(updating ? "offline.updating.text" : "offline.text")}</p>
          <p>{t("offline.then")}</p>
        </div>
      </div>
      {/* Laid out left to right whatever the language: its two ends are the screen's. */}
      <div className={`sof-line ${updating ? "whole" : ""}`} dir="ltr" aria-hidden="true">
        {updating
          ? <><i className="sof-track"><b className="sof-run" /></i><i className="sof-end start" /><i className="sof-end end" /></>
          : <><i className="sof-half left"><b /></i><i className="sof-half right"><b /></i></>}
      </div>
      <p className={`sof-wait ${updating ? "up" : ""}`} role="status">{t("offline.wait")}</p>
      {system && !updating && (
        <div className="sof-get">
          <span key={copied} className="sof-q">{t(copied === "yes" ? "offline.macCopied" : "offline.none")}</span>
          <span className="sof-side">
            {copied === "no" && <code className="sof-cmd" dir="ltr">{macCommand()}</code>}
            {system === "mac"
              ? (
                <button type="button" className={`s-pill ${copied === "yes" ? "copied" : ""}`} onClick={copy}>
                  <span key={copied} className="sof-swap">
                    {copied === "yes"
                      ? <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" /></svg>
                      : <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1" /><path d="M3 10.5V3.5a1 1 0 0 1 1-1h6.5" /></svg>}
                    {t(copied === "yes" ? "navira.entry.copied" : "offline.macCopy")}
                  </span>
                </button>
              )
              : <a className="s-pill" href="/NaviraSetup.exe" download><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11" /></svg>{t("offline.get")}</a>}
          </span>
        </div>
      )}
    </div>
  );
}

export function App() {
  const [s, setS] = useState<AppState>(EMPTY);
  // The jobs a conversation can be named by (friendlyTitle), kept as the state comes.
  rememberJobs(s.jobs, s.saved);
  const [loaded, setLoaded] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  // Whether the loading screen has gone. It shows only when the page opens, not after logging in or out.
  const [booted, setBooted] = useState(false);
  const [auth, setAuth] = useState<"unknown" | "in" | "out">("unknown");
  // No account on this computer yet: the login makes one (auth.ts).
  const [needsAccount, setNeedsAccount] = useState(false);
  // On the site, before a phone or a computer reaches a computer of its own: the site answers for it (site/server.ts).
  const [site, setSite] = useState<SiteInfo | null>(null);
  // The login's words rise in when the page opens, not after a logout.
  const [intro, setIntro] = useState(true);
  // The login's board over everything while logged in, from the account menu (addAccount).
  const [adding, setAdding] = useState<"" | "join" | "create">("");
  const [[view, arg], setRoute] = useState(readRoute);
  const [lang, setLangState] = useState<Lang>(() => (LANGUAGES_ON && stored("lang") === "en" ? "en" : "he"));
  const [theme, setTheme] = useState(() => (THEMES_ON ? stored("theme") ?? "" : "light"));
  const [news, setNews] = useState<News>(null);
  const newsTimer = useRef<ReturnType<typeof setTimeout>>();
  // The page's scroller, for its floating bar (floatbar.tsx).
  const mainRef = useRef<HTMLElement>(null);
  const draft = useRef("");
  const prefersDark = useMemo(() => matchMedia("(prefers-color-scheme: dark)"), []);
  const [systemDark, setSystemDark] = useState(prefersDark.matches);
  // Whether the program has stopped answering: asked every few seconds, logged in or not, and known at once when any
  // call to it fails (kit.tsx's api says so); while it has, Offline covers everything. "boot" when it was so while the
  // loading screen still showed, which Offline then grows out of.
  const [offline, setOffline] = useState<false | "boot" | "later">(false);
  // Said by the program a few seconds before it goes to update itself (web/server.ts's /update): then its moment away
  // doesn't cover the page. The notice says it is updating (Notice), the page waits and, once the new one answers,
  // carries on as it was, logged in still (auth.ts keeps logins), with what was typed and where it was, and the notice
  // says it is updated before it goes. Only an update that takes longer than UPDATE_QUIET_MS covers the page, Offline
  // saying it is updating. As it asks, the page also says whether someone
  // used it lately (ACTIVE_MS), and an update waits till no one has for a while.
  const [update, setUpdate] = useState<Update>("");
  const updatingAt = useRef(0);
  const updatedTimer = useRef<ReturnType<typeof setTimeout>>();
  const usedAt = useRef(0);
  const authNow = useRef(auth);
  authNow.current = auth;
  useEffect(() => {
    const used = () => { usedAt.current = Date.now(); };
    const kinds = ["pointerdown", "keydown", "wheel", "touchstart"];
    for (const kind of kinds) addEventListener(kind, used, { capture: true, passive: true });
    const down = () => {
      if (updatingAt.current && Date.now() - updatingAt.current < UPDATE_QUIET_MS) return;
      setOffline((was) => was || (document.querySelector("#boot:not(.done)") ? "boot" : "later"));
    };
    addEventListener("navira-offline", down);
    const timer = setInterval(() => {
      api<{ updating?: boolean }>(Date.now() - usedAt.current < ACTIVE_MS ? "me?active=1" : "me").then((me) => {
        if (me.updating) {
          updatingAt.current ||= Date.now();
          clearTimeout(updatedTimer.current);
          setUpdate("updating");
        } else if (updatingAt.current) {
          // Back, updated: the state as it is now, and the notice says so for a moment.
          updatingAt.current = 0;
          setUpdate("updated");
          updatedTimer.current = setTimeout(() => setUpdate(""), UPDATED_MS);
          if (authNow.current === "in") refresh().catch(() => {});
        }
      }, () => {});
    }, 5000);
    return () => {
      for (const kind of kinds) removeEventListener(kind, used, { capture: true });
      removeEventListener("navira-offline", down);
      clearInterval(timer);
      clearTimeout(updatedTimer.current);
    };
  }, []);

  // The state as last taken, as text: the same again (as it mostly is, asked every five seconds) draws nothing anew,
  // which with a thousand jobs in it was the whole app drawn again for nothing.
  const lastState = useRef("");
  const refresh = useCallback(async () => {
    const next = await api<AppState>("state");
    const text = JSON.stringify(next);
    if (text !== lastState.current) {
      lastState.current = text;
      setS(next);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    const done = () => setFontsReady(true);
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font, "Navira נווירה"))).then(done);
    const timer = setTimeout(done, FONT_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const ready = fontsReady && (auth === "out" || (auth === "in" && loaded));
  useEffect(() => {
    if (!ready || booted) return;
    const timer = setTimeout(() => {
      setBooted(true);
      // Grown out of by the offline screen, which then takes it away (Offline).
      if (document.querySelector(".offline.from-boot")) return;
      const boot = document.getElementById("boot");
      boot?.classList.add("done");
      setTimeout(() => boot?.remove(), 400);
    }, 0);
    return () => clearTimeout(timer);
  }, [ready, booted]);

  // The page shows as soon as the account is known, the header real and placeholders where its state will be
  // (PageSkeleton), so the loading screen, plain paper drawn before the script ran (index.html), goes at once (Sean
  // 2026-11-27: no loading screen, the page with placeholders instead).
  useEffect(() => {
    if (auth !== "in" || document.querySelector(".offline.from-boot")) return;
    const boot = document.getElementById("boot");
    if (!boot) return;
    boot.classList.add("done");
    const timer = setTimeout(() => boot.remove(), 400);
    return () => clearTimeout(timer);
  }, [auth]);

  useEffect(() => {
    api<{ loggedIn: boolean; needsAccount: boolean; site?: boolean; download?: string; mac?: boolean }>("me").then((me) => {
      setNeedsAccount(me.needsAccount);
      setSite(me.site ? { download: me.download ?? "", mac: me.mac === true } : null);
      setAuth(me.loggedIn ? "in" : "out");
    }).catch(() => setAuth("out"));
    const onExpired = () => { setIntro(false); setAuth("out"); };
    addEventListener("navira-login-required", onExpired);
    const onScheme = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    prefersDark.addEventListener("change", onScheme);
    return () => { removeEventListener("navira-login-required", onExpired); prefersDark.removeEventListener("change", onScheme); };
  }, [prefersDark]);

  // The page from the address as it changes, by Back and Forward (popstate) or in the page (ROUTED: kit's goTo, and the
  // links below), with the state asked for afresh and the focus on the page's main part.
  useEffect(() => {
    if (auth !== "in") return;
    const onRoute = () => { setRoute(readRoute()); refresh().catch(() => {}); document.getElementById("main")?.focus({ preventScroll: true }); };
    addEventListener("popstate", onRoute);
    addEventListener(ROUTED, onRoute);
    refresh().catch(() => setLoaded(true));
    const timer = setInterval(() => refresh().catch(() => {}), 5000);
    return () => { removeEventListener("popstate", onRoute); removeEventListener(ROUTED, onRoute); clearInterval(timer); };
  }, [auth, refresh]);

  // A click on a link to one of the app's pages goes there in the page rather than loading it again; the browser's
  // own ways with a link stay as they were (a new tab or window, a download, another site, a file of the account's).
  // A link to the page already open does nothing, as before.
  useEffect(() => {
    const follow = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a?.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href);
      if (to.origin !== location.origin || to.hash || (to.pathname !== "/" && !PAGES.has(to.pathname.split("/")[1]))) return;
      e.preventDefault();
      if (to.pathname + to.search !== location.pathname + location.search) goTo(to.pathname + to.search);
    };
    document.addEventListener("click", follow);
    return () => document.removeEventListener("click", follow);
  }, []);

  // An address of the old kind (/#/jobs), set right once as the page opens.
  useLayoutEffect(() => { if (location.hash.startsWith("#/")) history.replaceState(null, "", pagePath(view, arg)); }, []);

  // The page an address may show, signed in and with the state in: the introduction while it is still to do; it again
  // only while the profile it builds isn't ready, as the home page sends you back to it then; and an address of no
  // page, the home page. Worked out as an address is arrived at (opened, followed or typed), and again when the
  // introduction comes to be still to do; not when it comes to be done, so it isn't left midway. The address is
  // changed to the page's in place where it is another, so Back doesn't lead to it. Signed out, the login covers
  // every address, and keeps it, to land there once in.
  const arrived = useRef("");
  useLayoutEffect(() => {
    if (auth !== "in" || !loaded) { arrived.current = ""; return; }
    const fresh = arrived.current !== view;
    arrived.current = view;
    const page = !s.intro?.done ? "welcome" : !fresh ? view : view === "welcome" ? (s.profileReady ? "dash" : "welcome") : PAGES.has(view) ? view : "dash";
    if (page === view) return;
    arrived.current = page;
    history.replaceState(null, "", pagePath(page));
    setRoute([page, undefined]);
  }, [auth, loaded, view, s.intro?.done]);

  // Each page opens at its top the first time it is opened since the site was, and where it was left when it is opened
  // again (Sean 2026-11-29: going from page to page, the next page opened as far down as the last one had been
  // scrolled, the window being one for them all). How far the window is scrolled is kept for each address as it goes,
  // and set as an address is arrived at, before it paints. Where the page is still too short for it (its own content
  // still coming in), it is set again as the page grows, for a moment, unless it is scrolled by hand first.
  const scrolledTo = useRef(new Map<string, number>());
  const scrollKey = useRef("");
  useEffect(() => {
    const onScroll = (e: Event) => {
      const el = e.target as HTMLElement | null;
      if (el?.id === "main" && scrollKey.current) scrolledTo.current.set(scrollKey.current, el.scrollTop);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);
  useLayoutEffect(() => {
    const main = mainRef.current;
    if (auth !== "in" || !loaded || !main) return;
    const key = location.pathname + location.search;
    if (key === scrollKey.current) return;
    scrollKey.current = key;
    const want = scrolledTo.current.get(key) ?? 0;
    main.scrollTop = want;
    const body = main.querySelector(".main-body");
    if (main.scrollTop >= want - 1 || !body) return;
    const grows = new ResizeObserver(() => { main.scrollTop = want; if (main.scrollTop >= want - 1) stop(); });
    const timer = setTimeout(() => stop(), 2000);
    function stop() {
      grows.disconnect();
      clearTimeout(timer);
      for (const kind of ["wheel", "touchstart", "keydown", "pointerdown"]) main!.removeEventListener(kind, stop);
    }
    grows.observe(body);
    for (const kind of ["wheel", "touchstart", "keydown", "pointerdown"]) main.addEventListener(kind, stop, { passive: true });
    return stop;
  }, [auth, loaded, view, arg]);

  // A page builds itself in, its frame first and then its words (build-in.ts), only after a
  // wait: the site opening (the header with it), or a page's own data coming in. A page whose data is already in, as
  // on going from page to page, only fades in quickly (Sean 2026-11-27). Before it paints, so nothing shows before it
  // starts.
  const builtOnce = useRef(false);
  // The header builds in as the site opens, while the page still waits for its state, and isn't built again when the
  // page comes (Sean 2026-11-29: seen standing first and then built again, it flashed as the site opened).
  const headerBuilt = useRef(false);
  useLayoutEffect(() => {
    if (auth !== "in" || loaded || builtOnce.current || headerBuilt.current) return;
    const header = mainRef.current?.querySelector<HTMLElement>(".s-top-row");
    if (!header) return;
    headerBuilt.current = true;
    buildIn(null, header);
  }, [auth, loaded]);
  useLayoutEffect(() => {
    if (auth !== "in" || !loaded) return;
    const main = mainRef.current;
    const first = !builtOnce.current;
    builtOnce.current = true;
    const header = first && !headerBuilt.current ? main?.querySelector<HTMLElement>(".s-top-row") ?? null : null;
    return pageIn(main?.querySelector<HTMLElement>(".main-body") ?? null, header, first);
  }, [auth, loaded, view]);

  // A language picked before logging in reaches the saved settings once they load.
  useEffect(() => {
    if (loaded && s.settings.language && s.settings.language !== lang) {
      api("settings", { ...s.settings, language: lang }).then((saved) => setS((cur) => ({ ...cur, settings: saved }))).catch(() => {});
    }
  }, [loaded]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }, [theme]);

  const t = useCallback((key: string, params?: Record<string, string | number>) => translate(lang, key, params), [lang]);
  const waiting = s.sessions.filter((x) => x.status === "waiting").length;
  // A new user's introduction, until it is finished or put aside, and whenever the home page sends them back to it
  // (its address kept to it as it is arrived at, above).
  const welcome = auth === "in" && loaded && (view === "welcome" || !s.intro?.done);
  // The tab's title, "Navira / <page>", with the conversations waiting before it: the Windows launcher and the Mac's
  // tab finder pick the tab by it.
  useEffect(() => { document.title = `${waiting ? `(${waiting}) ` : ""}Navira / ${t(`nav.${welcome ? "welcome" : view === "dash" ? "home" : view}`)}`; }, [waiting, view, welcome, t]);
  // The chat's sounds (Sean's picks, sounds.ts), wherever in the site the user is: a soft "hmm?" when a conversation
  // comes to wait for an answer (a question, an approval, a choice), the rustle of a page when a new document is ready,
  // and the bubble with its bell when one of the user's own conversations finishes its answer (not the daily run's).
  // One at a time, in that order. Measured against the state as it was last seen, so the first load and a reload play
  // nothing.
  const heard = useRef<{ waiting: Set<string>; running: Set<string>; files: Set<string> } | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const nowWaiting = new Set(s.sessions.filter((x) => x.status === "waiting").map((x) => x.id));
    const nowRunning = new Set(s.sessions.filter((x) => x.status === "running" && !x.auto).map((x) => x.id));
    const nowFiles = new Set(s.files.map((f) => f.path));
    const before = heard.current;
    heard.current = { waiting: nowWaiting, running: nowRunning, files: nowFiles };
    if (!before) return;
    const finished = s.sessions.some((x) => before.running.has(x.id) && x.status === "idle");
    if ([...nowWaiting].some((id) => !before.waiting.has(id))) playHmm();
    else if ([...nowFiles].some((f) => !before.files.has(f))) playPaper();
    else if (finished) playDone();
  }, [loaded, s.sessions, s.files]);

  const dark = theme === "dark" || (!theme && systemDark);
  // A conversation begun, and the state brought in with it listed. Ranking the new jobs and the smart search, with
  // nothing more asked, are done by the server with the settings' AI (ranker.ts, scraper.ts), from whichever
  // button asks for them; with more after them they are Claude's commands.
  // temporary: a conversation that leaves nothing behind (agent.ts Session.temporary); the server's own runs keep
  // records, so in one everything goes to the conversation itself.
  // effort: how hard Claude thinks (low to xhigh), picked beside the model; none is the user's own default.
  const begin = async (prompt: string, model?: string, access?: string, files?: string[], temporary = false, effort?: string) => {
    const own = temporary || files?.length ? "" : ({ "/rank": "rank", "/job-scraper": "scrape" } as Record<string, string>)[prompt.trim()] ?? "";
    const session = own ? await api<{ id: string }>(own, {}) : await api<{ id: string }>("sessions", { prompt, model, access, files, ...(effort ? { effort } : {}), ...(temporary ? { temporary: true } : {}) });
    await refresh();
    return session;
  };
  const ctx: Ctx = {
    s, loaded, refresh, shown: booted && loaded, lang, t, view, arg, news, update, draft, dark, theme,
    err: (e) => errorText(e as ApiError, lang),
    setTheme: (mode) => {
      setTheme(mode);
      store("theme", mode);
    },
    setLang: (l) => {
      setLangState(l);
      store("lang", l);
      // The agent and the daily email follow the same language, through the saved settings.
      if (loaded && s.settings.language !== l) api("settings", { ...s.settings, language: l }).then((saved) => setS((cur) => ({ ...cur, settings: saved }))).catch(() => {});
    },
    toggleTheme: () => {
      const next = dark ? "light" : "dark";
      setTheme(next);
      store("theme", next);
    },
    say: (text, ms = 7000) => {
      clearTimeout(newsTimer.current);
      setNews({ text });
      newsTimer.current = setTimeout(() => setNews(null), ms);
    },
    start: async (prompt, model, access, files, temporary, effort) => {
      const session = await begin(prompt, model, access, files, temporary, effort);
      goTo(`/chat/${session.id}`);
    },
    run: async (prompt) => { await begin(prompt); },
    logout: () => {
      // The state as last taken goes too, so the next login's, the same as it may be, is drawn.
      api("logout", {}).catch(() => {}).finally(() => { setIntro(false); setLoaded(false); lastState.current = ""; setS(EMPTY); setAuth("out"); });
    },
    addAccount: setAdding,
  };

  return (
    <AppContext.Provider value={ctx}>
      {/* Not under Offline, where its field would take the focus. */}
      {auth === "out" && booted && !offline && <Login intro={intro} create={needsAccount} site={site} onDone={() => { setNeedsAccount(false); setRoute(readRoute()); setAuth("in"); }} />}
      {/* The same board from the account menu, in place of the page until it opens the account or goes back. */}
      {auth === "in" && adding && !offline && <Login intro={false} create={adding === "create"} join={adding === "join"} onBack={() => setAdding("")} onDone={() => setAdding("")} />}
      {welcome && <div className={`welcome-wrap ${booted ? "entering" : "waiting"}`}><Welcome /></div>}
      {/* Laid out but hidden until the state is in too, so the first thing shown is the real page; then it fades in. */}
      {auth === "in" && !welcome && !adding && (
        <div className="shell s-live" aria-busy={!(booted && loaded)}>
          {/* The header scrolls with the page and stays at its top (sticky), so what scrolls is the whole window's
              height and its bar runs from the window's top; the page under it is a block at least the window's height,
              so the footer starts no higher than the window's foot. */}
          <main id="main" tabIndex={-1} ref={mainRef}>
            <Header />
            <div className={`main-body ${FILLS.has(view) ? "fills" : ""}`}>{loaded ? <Screen /> : <PageSkeleton view={view} label={t("common.loading")} />}</div>
            {/* Not while the page waits for its state, when it would stand in the middle of the empty page and then be
                pushed away as the page comes. */}
            {!FILLS.has(view) && loaded && <Footer />}
          </main>
          <FloatBar scroller={mainRef} />
          <Notice />
        </div>
      )}
      {offline && <Offline fromBoot={offline === "boot"} ready={booted} updating={update === "updating"} />}
    </AppContext.Provider>
  );
}
