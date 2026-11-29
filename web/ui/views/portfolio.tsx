import { useEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { api, safeUrl } from "../kit";
import { PortfolioSerious } from "./portfolio-serious";
import type { PortfolioProject, PortfolioState } from "../../portfolio";

// The portfolio page: the projects worth showing that /portfolio picked and wrote up (.claude/skills/portfolio), read
// from user/portfolio/portfolio.json (portfolio.ts). The page itself is views/portfolio-serious.tsx; here is what it
// reads and does it with.

// A conversation's title as the server makes it from what was asked (createSession in agent.ts).
export const titled = (prompt: string) => prompt.replace(/\s+/g, " ").trim().slice(0, 70);
// The whole portfolio's work, the skill's own conversation: building it, adding a project, rebuilding its site.
export const BUILDING = /^\/portfolio(?! video\b)(\s|$)/;
// What each button asks the AI for: building or updating the portfolio, its website, adding a project (a folder on
// this computer or a GitHub link), a new README for a project (/readme, on its folder or its repository), and a
// launch video for one.
export const ASK = {
  build: "/portfolio",
  site: "/portfolio site",
  add: (target: string) => `/portfolio add ${target.trim()}`,
  readme: (target: string) => `/readme ${target}`,
  video: (slug: string) => `/portfolio video ${slug}`,
};
export const media = (rel: string) => `/api/portfolio/media?path=${encodeURIComponent(rel)}`;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Opening the site is for this computer's own browser (server.ts), not the phone's.
export const onComputer = () => ["127.0.0.1", "localhost"].includes(location.hostname);
export const openSite = () => api("portfolio/site", {});
// The site's own words (a chip's, a button's name) run the site's way, inside a card that may run the other way.
export const uiDir = (lang: string) => (lang === "he" ? "rtl" : "ltr");
// How a project's README stands, as its chip's colour.
export const README_TONE = { strong: "good", generated: "good", thin: "warn", missing: "bad", "": "" } as const;
// A project's still picture: its reel, or its cover with less motion asked for (or no reel).
export const pictureOf = (m: PortfolioProject["media"]) => (!still() && m.reel) || m.cover || m.reel;
export const initialOf = (name: string) => [...name].find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? "?";

// A project's links: its code and its live site, its video where it has no video of its own to play, and what a new
// README is written from, its folder on this computer or its repository.
export function projectLinks(project: PortfolioProject) {
  const repo = safeUrl(project.links.repo);
  const live = safeUrl(project.links.live);
  const watch = project.media.video ? "" : safeUrl(project.links.video);
  return { repo, live, watch, target: project.source.path || repo };
}

// The conversation at work on what a button asked for, running or waiting for an answer, if there is one.
export function useWorking(prompt: string) {
  const { s } = useApp();
  return s.sessions.find((x) => x.title === titled(prompt) && (x.status === "running" || x.status === "waiting"));
}

// A project's video, playing without sound while half of it is in sight, and stopped by its button; with less motion
// asked for, it waits for its button.
export function useReel(video: string) {
  const player = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = player.current;
    if (!el || still()) return;
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !stopped.current) el.play().catch(() => {});
      else if (!e.isIntersecting) el.pause();
    }, { threshold: 0.5 });
    seen.observe(el);
    return () => seen.disconnect();
  }, [video]);
  const toggle = () => {
    const el = player.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  return { player, playing, toggle, onPlay: () => setPlaying(true), onPause: () => setPlaying(false) };
}

// What the page shows, read again every few seconds while the AI works on it, so it fills as it is written.
export function usePortfolio(working: boolean) {
  const [state, setState] = useState<PortfolioState | null>(null);
  const [error, setError] = useState("");
  const { err } = useApp();
  useEffect(() => {
    let live = true;
    const read = () => api<PortfolioState>("portfolio").then((d) => { if (live) { setState(d); setError(""); } }).catch((e) => { if (live) setError(err(e)); });
    read();
    const timer = working ? setInterval(read, 4000) : undefined;
    return () => { live = false; clearInterval(timer); };
  }, [working]);
  return { state, error };
}

// The way a project's card runs: its words' own, the portfolio's language (English unless the user asked otherwise),
// so an English card reads left to right on a Hebrew page, its chips and buttons with it.
export const cardDir = (p: PortfolioProject) => (/\p{Script=Hebrew}|\p{Script=Arabic}/u.test(p.tagline || p.summary || p.name) ? "rtl" : "ltr");

export const Portfolio = PortfolioSerious;
