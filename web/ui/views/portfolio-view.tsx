// The portfolio (Sean 2026-11-28, the remaining pages board in user/mockups/navira-redesign,
// portfolio option ה, "כמו האתר עצמו"): the page looks like the portfolio site it builds, so what an employer will see
// shows at once. An ink band with the owner's name large, marked by hand in green, and their line under it, the tools
// along its foot: adding a project, the site, and updating it all with the AI. Under it a mosaic of the projects'
// pictures with their names written on them, the Featured ones large and the rest small; each project's buttons rise
// over its picture under the pointer or the keyboard, and what was written about it stands under it. The projects left
// out are one quiet line that unrolls why. No portfolio yet, one being built, and what failed are said in the band.
// What it reads and does is in views/portfolio.tsx: the reading, the buttons' requests and their conversations.
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { FlowerLoader } from "../flower-loader";
import { MAKERS, useFirstAi } from "./chat";
import { Turning } from "./chat-parts";
import {
  ASK, BUILDING, cardDir, initialOf, media, onComputer, openSite, pictureOf, projectLinks, README_TONE, uiDir, usePortfolio, useReel, useWorking,
} from "./portfolio";
import words from "../page-text/portfolio";
import type { Portfolio, PortfolioProject } from "../../portfolio";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.2, 0.8, 0.3, 1)";
const hebrew = (text: string) => /\p{Script=Hebrew}|\p{Script=Arabic}/u.test(text);

// The page's small line icons, as the board drew them: code, a link out, play and pause, a page (a README), a film (a
// launch video), adding, the site (a globe), closing, the fold's chevron, and the mark of something that failed.
const ICONS: Record<string, string> = {
  plus: "M10 4v12M4 10h12",
  site: "M3 10a7 7 0 1 0 14 0a7 7 0 1 0-14 0M3 10h14M10 3c-3 3.6-3 10.4 0 14M10 3c3 3.6 3 10.4 0 14",
  code: "M7 6 3 10l4 4M13 6l4 4-4 4M11 4.5 9 15.5",
  open: "M11.5 3.5h5v5M16.5 3.5 9.5 10.5M14.5 12v3.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1H8",
  play: "M7 4.5v11l8.5-5.5z",
  pause: "M7.5 4.5v11M12.5 4.5v11",
  doc: "M6 2.8h6l3 3V17H6zM12 2.8v3h3M8.5 10h4M8.5 13h4",
  film: "M3 8h14v8.5H3zM3 8l1.6-4h12.4L15.4 8M8 4 6.5 8M12.5 4 11 8",
  x: "m6 6 8 8M14 6l-8 8",
  down: "m6 8 4 4 4-4",
  alert: "M2.5 10a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0-15 0M10 6.2v4.6M10 13.6v.1",
};
const Ic = ({ name }: { name: string }) => <svg className={`pfs-ic pfs-ic-${name}`} viewBox="0 0 20 20" aria-hidden="true"><path d={ICONS[name]} /></svg>;
const ARROW = <svg className="pfs-arrow" viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;
// The line under the owner's name, drawn by hand (.s-mark in navira.css).
const LINE = "M2 6 C 30 3, 70 8, 98 4";

// The AI's mark on what sets it to work: Navira's flower standing still, its eight leaves in the AI's colours (the
// waiting one, FlowerLoader, lights them one by one). It turns a quarter under the pointer. Its colours are set inline,
// so a link's rule for its drawings (.s-next path) can't empty them.
const LEAF = "M0 0C-6.5-4-7.5-15 0-24C7.5-15 6.5-4 0 0Z";
const LEAVES = ["var(--sky-1)", "var(--sky-2)", "var(--sky-3)", "var(--sky-4)", "var(--sky-5)", "var(--sky-6)", "var(--primary)", "var(--sky-3)"];
function AiFlower() {
  return (
    <svg className="pfs-fl" viewBox="0 0 100 100" aria-hidden="true">
      {LEAVES.map((colour, i) => {
        const a = (i * Math.PI) / 4;
        return <path key={i} d={LEAF} style={{ fill: colour }} transform={`translate(${(50 + 6 * Math.sin(a)).toFixed(2)} ${(50 - 6 * Math.cos(a)).toFixed(2)}) rotate(${i * 45}) scale(${i % 2 ? 1.05 : 1.45})`} />;
      })}
    </svg>
  );
}

// ---------- a project with no picture of its own ----------

// Its flat colour, in the board's order along the page, so no two side by side are the same.
const TONES = ["pfs-black", "pfs-blue", "pfs-yellow", "pfs-green", "pfs-orange", "pfs-pink"];

// A white line drawing of what kind of thing it is, read from what it is made with, as the board drew one for each
// project; one whose tools say nothing of its kind gets its initial instead. The more telling kinds first: a game an
// agent learns is a game before it is a model.
const KINDS: [string, RegExp][] = [
  ["space", /three\.?js|webgl|webgpu|opengl|blender|\b3d\b|nerf|splat|unreal/i],
  ["game", /gymnasium|pygame|godot|unity|phaser/i],
  ["model", /pytorch|tensorflow|keras|scikit|sklearn|onnx|\bjax\b|hugging ?face|transformers|xgboost|opencv|yolo|\bllm/i],
  ["phone", /react native|swift|kotlin|flutter|android|\bios\b|\bexpo\b/i],
  ["chart", /postgres|\bsql\b|sqlite|mongo|fastapi|express|pandas|spark|kafka|redis|django|flask|node\.?js|^go$|golang|grafana|airflow/i],
  ["page", /react|vue|angular|svelte|next\.?js|html|css|javascript|typescript|tailwind|astro/i],
];
const kindOf = (p: PortfolioProject) => KINDS.find(([, test]) => p.stack.some((s) => test.test(s.trim())))?.[0] ?? "";

// The network's three layers of nodes, every node joined to each of the next layer's, the lines stopping at the rings.
const LAYERS = [[[112, 72], [112, 120], [112, 168]], [[200, 48], [200, 96], [200, 144], [200, 192]], [[288, 96], [288, 144]]];
const NET = LAYERS.slice(1).flatMap((layer, k) => LAYERS[k].flatMap(([x1, y1]) => layer.map(([x2, y2]) => {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, r = 13;
  return `M${(x1 + ux * r).toFixed(1)} ${(y1 + uy * r).toFixed(1)} L${(x2 - ux * r).toFixed(1)} ${(y2 - uy * r).toFixed(1)}`;
}))).join(" ");

const DRAWINGS: Record<string, React.ReactNode> = {
  // A cube as a wireframe over a grid, measured along one edge.
  space: <>
    <path opacity=".3" d="M60 196 L200 126 L340 196 M95 214 L235 144 M130 230 L270 160 M165 230 L305 160 M305 196 L165 126 M270 214 L130 144" />
    <path d="M200 40 L270 75 L200 110 L130 75 Z M130 75 V155 L200 190 L270 155 V75 M200 110 V190" />
    <path opacity=".55" d="M165 57.5 L235 92.5 M235 57.5 L165 92.5 M165 92.5 V172.5 M130 115 L200 150 M235 92.5 V172.5 M200 150 L270 115" />
    <path d="M118 170 L188 205 M114 162 L122 178 M184 197 L192 213" />
    <g className="pfs-dots">{[[200, 40], [270, 75], [130, 75], [200, 110], [130, 155], [270, 155], [200, 190]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" />)}</g>
  </>,
  // A trained network: three layers of rings, joined.
  model: <>
    <path opacity=".55" d={NET} />
    {LAYERS.flat().map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="13" />)}
    <g className="pfs-dots"><circle cx="288" cy="96" r="5" /></g>
  </>,
  // Lanes with things moving along them, and the dotted way something learns across them (the board's game).
  game: <>
    <path d="M20 30 H380" />
    <path strokeDasharray="16 12" d="M20 80 H380 M20 130 H380 M20 180 H380" />
    <rect x="54" y="92" width="58" height="26" rx="8" /><rect x="222" y="92" width="58" height="26" rx="8" /><rect x="128" y="142" width="74" height="26" rx="8" /><rect x="300" y="142" width="58" height="26" rx="8" /><rect x="250" y="44" width="70" height="26" rx="8" />
    <path strokeDasharray="2 8" d="M196 208 C 176 186, 168 168, 186 150 S 236 130, 214 104 S 168 78, 190 52 S 214 36, 206 30" />
    <circle cx="196" cy="214" r="9" /><path d="M188 207 l-6 -6 M204 207 l6 -6" />
  </>,
  // A phone, its screen laid out: a picture, two lines, and a button.
  phone: <>
    <rect x="148" y="22" width="104" height="196" rx="18" />
    <path d="M186 36 H214" />
    <rect x="164" y="54" width="72" height="54" rx="6" />
    <path d="M164 126 H236 M164 142 H216" opacity=".7" />
    <rect x="164" y="166" width="72" height="24" rx="12" />
    <path opacity=".45" strokeDasharray="3 7" d="M40 214 H130 M270 214 H360" />
  </>,
  // A line climbing over a dashed grid, its highest point ringed.
  chart: <>
    <path d="M40 34 V204 H368" />
    <path opacity=".35" strokeDasharray="4 8" d="M40 84 H368 M40 124 H368 M40 164 H368" />
    <path d="M40 176 L80 156 L120 164 L160 128 L200 138 L240 100 L280 112 L320 62 L360 80" />
    <circle cx="320" cy="62" r="11" />
    <path opacity=".6" strokeDasharray="3 6" d="M320 74 V204" />
  </>,
  // A browser window: its bar with three dots, a heading, lines of text, and a picture.
  page: <>
    <rect x="70" y="38" width="260" height="164" rx="10" />
    <path d="M70 68 H330" />
    <g className="pfs-dots"><circle cx="90" cy="53" r="4" /><circle cx="105" cy="53" r="4" /><circle cx="120" cy="53" r="4" /></g>
    <path d="M94 94 H190" strokeWidth="5" />
    <path opacity=".7" d="M94 120 H206 M94 138 H196 M94 156 H210 M94 174 H170" />
    <rect x="228" y="88" width="78" height="90" rx="6" />
    <path opacity=".7" d="M228 160 L252 136 L270 152 L284 140 L306 162" />
  </>,
};

// ---------- what stands in one place and changes ----------

// The one going fades out over the one coming in, in the same cell, and the place eases to the new one's height rather
// than jumping to it (.pfs-swap). quick: an id whose going isn't shown (the page's wait for its data): what comes after
// it builds in with the whole page, or only fades in when the wait was too short to see (build-in.ts, Sean 2026-11-30).
function Swap({ id, children, className = "", quick = "" }: { id: string; children: React.ReactNode; className?: string; quick?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef({ id, node: children });
  const from = useRef(0);
  const [going, setGoing] = useState<{ id: string; node: React.ReactNode } | null>(null);
  if (last.current.id !== id) {
    const was = last.current;
    const skip = still() || was.id === quick;
    from.current = skip ? 0 : box.current?.offsetHeight ?? 0;
    last.current = { id, node: children };
    setGoing(skip ? null : { id: was.id, node: was.node });
  } else last.current.node = children;
  useEffect(() => {
    if (!going) return;
    const timer = setTimeout(() => setGoing(null), 260);
    return () => clearTimeout(timer);
  }, [going]);
  useLayoutEffect(() => {
    const el = box.current;
    const was = from.current;
    from.current = 0;
    const now = el?.querySelector<HTMLElement>(":scope > .pfs-swap-in")?.offsetHeight ?? 0;
    if (!el || !was || Math.abs(now - was) < 2) return;
    el.classList.add("sizing");
    el.animate([{ height: `${was}px` }, { height: `${now}px` }], { duration: 340, easing: EASE }).finished.catch(() => {}).finally(() => el.classList.remove("sizing"));
  }, [id]);
  return (
    <div ref={box} className={`pfs-swap ${className}`}>
      {going && going.id !== id && <div key={going.id} className="pfs-swap-out" aria-hidden="true">{going.node}</div>}
      <div key={id} className="pfs-swap-in">{children}</div>
    </div>
  );
}

// ---------- a project ----------

type Size = "wide" | "narrow" | "full" | "small";
// The Featured ones two to a row, a large picture beside a narrower one, the other way round on the next row; one
// left over alone across the row.
const sizeOf = (i: number, n: number): Size => (i % 2 === 0 && i === n - 1 ? "full" : (Math.floor(i / 2) % 2 === 0) === (i % 2 === 0) ? "wide" : "narrow");

// A project's picture: its video, playing without sound while half of it is in sight, with its button at the corner and
// a thin line along its foot for how far it has played; else its picture; else its flat colour (the tile's) with a
// white line drawing of what kind of thing it is, or its initial.
function Picture({ project, pic, onBroken }: { project: PortfolioProject; pic: boolean; onBroken: () => void }) {
  const { t } = useApp();
  const { video, poster, cover } = project.media;
  const { player, playing, toggle, onPlay, onPause } = useReel(pic ? video : "");
  const played = useRef<HTMLSpanElement>(null);
  if (pic && video) {
    return (
      <div className="pfs-media">
        <video ref={player} src={media(video)} poster={poster || cover ? media(poster || cover) : undefined} muted loop playsInline preload="metadata"
          aria-label={project.name} onPlay={onPlay} onPause={onPause} onError={onBroken}
          onTimeUpdate={(e) => { const v = e.currentTarget; played.current?.style.setProperty("--p", String(v.duration ? v.currentTime / v.duration : 0)); }} />
        <button type="button" className="pfs-play" aria-label={playing ? t("portfolio.pause") : t("portfolio.play")} onClick={toggle}>
          <span key={playing ? "pause" : "play"} className="pfs-play-mark"><Ic name={playing ? "pause" : "play"} /></span>
        </button>
        <span className="pfs-prog" aria-hidden="true"><span ref={played} /></span>
      </div>
    );
  }
  const picture = pictureOf(project.media);
  if (pic && picture) return <div className="pfs-media"><img src={media(picture)} alt="" loading="lazy" decoding="async" onError={onBroken} /></div>;
  const kind = kindOf(project);
  return (
    <div className="pfs-media flat" aria-hidden="true">
      {kind ? <svg className={`pfs-draw pfs-draw-${kind}`} viewBox="0 0 400 240">{DRAWINGS[kind]}</svg> : <span className="pfs-init">{initialOf(project.name)}</span>}
    </div>
  );
}

// A round link over the picture, its name rising in a pill under it.
function Round({ href, icon, label, name }: { href: string; icon: string; label: string; name: string }) {
  const { lang } = useApp();
  return (
    <a className="pfs-rd" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label}: ${name}`}>
      <Ic name={icon} /><span className="pfs-tip" dir={uiDir(lang)} aria-hidden="true">{label}</span>
    </a>
  );
}

// One of the AI's offers as a round button over a Featured project's picture, the AI's colours in a dot at its rim.
// While its work runs it is under the picture instead, as the way to that work's conversation (AtWork).
function AiRound({ prompt, icon, label, name }: { prompt: string; icon: string; label: string; name: string }) {
  const { start, lang } = useApp();
  if (useWorking(prompt)) return null;
  return (
    <button type="button" className="pfs-rd ai" aria-label={`${label}: ${name}`} onClick={() => start(prompt)}>
      <Ic name={icon} /><span className="pfs-tip" dir={uiDir(lang)} aria-hidden="true">{label}</span>
    </button>
  );
}

// The project's buttons, rising over its picture under the pointer or the keyboard: its code, its live site and its
// video, each a round link; on a Featured one the AI's two offers too, a new README (when there is a folder or a
// repository to write it from) and a launch video. A small one's offers are under it, with their words.
function Hover({ project, ai }: { project: PortfolioProject; ai: boolean }) {
  const { t } = useApp();
  const { repo, live, watch, target } = projectLinks(project);
  return (
    <div className="pfs-hov">
      {repo && <Round href={repo} icon="code" label={t("portfolio.repo")} name={project.name} />}
      {live && <Round href={live} icon="open" label={t("portfolio.live")} name={project.name} />}
      {watch && <Round href={watch} icon="play" label={t("portfolio.watchVideo")} name={project.name} />}
      {ai && target && <AiRound prompt={ASK.readme(target)} icon="doc" label={t("portfolio.readme")} name={project.name} />}
      {ai && <AiRound prompt={ASK.video(project.slug)} icon="film" label={t("portfolio.video")} name={project.name} />}
    </div>
  );
}

// One of the AI's offers while its work runs: a dashed pill with the flower at work, what it is making, and the way to
// its conversation.
function Busy({ id, label, name }: { id: string; label: string; name: string }) {
  const { t, lang } = useApp();
  return (
    <a className="pfs-act busy" href={`/chat/${id}`} dir={uiDir(lang)} aria-label={`${t("pip.toChat")}: ${label}, ${name}`}>
      <Turning size={18} /><span className="pfs-what">{t("navira.portfolio.atWork", { what: label })} ·</span>{t("pip.toChat")}
    </a>
  );
}

// Under a Featured project, one of the AI's offers while its work runs, fading in as it starts and out as it ends.
function AtWork({ prompt, label, name }: { prompt: string; label: string; name: string }) {
  const working = useWorking(prompt);
  return <Swap id={working ? `busy:${working.id}` : "none"} className="inline">{working && <Busy id={working.id} label={label} name={name} />}</Swap>;
}

// Under a small project, one of the AI's offers as a pill with the flower; while its work runs, the way to its
// conversation takes its place.
function AiPill({ prompt, label, name }: { prompt: string; label: string; name: string }) {
  const { start, lang } = useApp();
  const working = useWorking(prompt);
  return (
    <Swap id={working ? `busy:${working.id}` : "offer"} className="inline">
      {working
        ? <Busy id={working.id} label={label} name={name} />
        : <button type="button" className="pfs-act ai" dir={uiDir(lang)} aria-label={`${label}: ${name}`} onClick={() => start(prompt)}><AiFlower />{label}</button>}
    </Swap>
  );
}

// When a project was made, its months in its card's own language: "Mar to Aug 2025", or "Jul 2024 to Mar 2025".
function madeWhen(project: PortfolioProject) {
  const { from, to } = project.timeline;
  const lang = cardDir(project) === "rtl" ? "he" : "en";
  const month = (value: string, year: boolean) => {
    const m = /^(\d{4})-(\d{2})/.exec(value);
    if (!m) return value;
    return new Date(+m[1], +m[2] - 1, 1).toLocaleDateString(lang === "he" ? "he-IL" : "en-US", year ? { month: "short", year: "numeric" } : { month: "short" });
  };
  if (!from || !to || from === to) return month(from || to, true);
  const sameYear = /^\d{4}-\d{2}/.test(from) && /^\d{4}-\d{2}/.test(to) && from.slice(0, 4) === to.slice(0, 4);
  return `${month(from, !sameYear)} ${words[lang].to} ${month(to, true)}`;
}

// What it is made with (only the first three, brief), when it was made and the part its owner had in it, and how its
// README stands, as chips; the README's in the site's own words.
function Chips({ project, brief = false }: { project: PortfolioProject; brief?: boolean }) {
  const { t, lang } = useApp();
  const when = madeWhen(project);
  return (
    <div className="pfs-chips">
      {project.stack.slice(0, brief ? 3 : 14).map((s) => <span key={s} className="pfs-chip" dir="ltr">{s}</span>)}
      {when && !brief && <span className="pfs-chip">{when}</span>}
      {project.role && !brief && <span className="pfs-chip" dir="auto">{project.role}</span>}
      {project.readme.status && <span className={`pfs-chip ${README_TONE[project.readme.status]}`} dir={uiDir(lang)}>{t(`portfolio.readmeState.${project.readme.status}`)}</span>}
    </div>
  );
}

// What was written about a project, under its picture: on a wide Featured one its story at one side and what stands out
// in it, numbered, at the other; on a narrow one, one under the other; then its chips, and the AI's work on it while that
// runs. A small one has its chips and the AI's two offers.
function Notes({ project, size }: { project: PortfolioProject; size: Size }) {
  const { t } = useApp();
  const { target } = projectLinks(project);
  if (size === "small") {
    return (
      <div className="pfs-notes">
        <Chips project={project} brief />
        <div className="pfs-acts">
          {target && <AiPill prompt={ASK.readme(target)} label={t("portfolio.readme")} name={project.name} />}
          <AiPill prompt={ASK.video(project.slug)} label={t("portfolio.video")} name={project.name} />
        </div>
      </div>
    );
  }
  const story = project.summary || project.highlights.length > 0;
  return (
    <div className="pfs-notes">
      {story && (
        <div className={size === "narrow" ? "pfs-stack" : "pfs-cols"}>
          {project.summary && <p className="pfs-sum">{project.summary}</p>}
          {project.highlights.length > 0 && <ol className="pfs-hl">{project.highlights.map((h) => <li key={h}>{h}</li>)}</ol>}
        </div>
      )}
      <div className="pfs-end">
        <Chips project={project} brief={size === "narrow"} />
        <div className="pfs-acts">
          {target && <AtWork prompt={ASK.readme(target)} label={t("portfolio.readme")} name={project.name} />}
          <AtWork prompt={ASK.video(project.slug)} label={t("portfolio.video")} name={project.name} />
        </div>
      </div>
    </div>
  );
}

// A project: its picture with its name and tagline written on it and its buttons rising over it, and its notes under
// it. Its words run its own way (English left to right, as the portfolio is written), its tone is its place's.
function Card({ project, size, index }: { project: PortfolioProject; size: Size; index: number }) {
  const [broken, setBroken] = useState(false);
  const pic = !broken && Boolean(project.media.video || pictureOf(project.media));
  return (
    <article className={`pfs-card pfs-${size}`} dir={cardDir(project)} style={{ "--i": Math.min(index, 10) } as React.CSSProperties}>
      <div className={`pfs-tile ${pic ? "pic" : TONES[index % TONES.length]}`}>
        <Picture project={project} pic={pic} onBroken={() => setBroken(true)} />
        <div className="pfs-over">
          <h3 className="pfs-name">{project.name}</h3>
          {project.tagline && <p className="pfs-tl">{project.tagline}</p>}
        </div>
        <Hover project={project} ai={size !== "small"} />
      </div>
      <Notes project={project} size={size} />
    </article>
  );
}

// ---------- the band's parts ----------

// The line a project is added from, a folder on this computer or a GitHub link, in the tools' place: a field on one
// rule drawing itself in, what it takes under it, the cross that puts it away (or Escape), and the green go button
// rolling in once something is typed. Paths and links run left to right.
function AddLine({ onClose }: { onClose: () => void }) {
  const { t, start } = useApp();
  const [target, setTarget] = useState("");
  const hint = useId();
  const typing = target.trim().length > 0;
  return (
    <form className={`pfs-add ${typing ? "typing" : ""}`} onSubmit={(e) => { e.preventDefault(); if (typing) start(ASK.add(target)); }}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="pfs-add-line">
        <input type="text" value={target} aria-label={t("portfolio.add")} aria-describedby={hint} autoFocus spellCheck={false} autoComplete="off"
          onChange={(e) => setTarget(e.target.value)} />
        <button type="button" className="pfs-x" aria-label={t("common.close")} onClick={onClose}><Ic name="x" /></button>
        <button type="submit" className="pfs-go" aria-label={t("portfolio.addGo")} aria-hidden={!typing} tabIndex={typing ? undefined : -1} disabled={!typing}><Ic name="plus" /></button>
      </div>
      <p id={hint} className="pfs-add-hint">{t("portfolio.addHint")}</p>
    </form>
  );
}

// What failed, in the band: the site that wouldn't open, and the portfolio that couldn't be read.
function Errors({ site, read }: { site: string; read: string }) {
  const { t } = useApp();
  if (!site && !read) return null;
  return (
    <div className="pfs-errs">
      {site && <p className="pfs-err" role="alert"><Ic name="alert" />{t("navira.portfolio.siteFailed", { e: site })}</p>}
      {read && <p className="pfs-err" role="alert"><Ic name="alert" />{t("navira.portfolio.readFailed", { e: read })}</p>}
    </div>
  );
}

// The portfolio's own conversation at work on it, at the end of the band's tools: the flower at work while it runs, a
// breathing dot while it waits for an answer, what is happening, and the way to it.
function Working({ session }: { session: { id: string; status: string } }) {
  const { t } = useApp();
  const waiting = session.status === "waiting";
  return (
    <div className="pfs-ai at-work">
      {waiting ? <span className="pfs-dot" aria-hidden="true" /> : <FlowerLoader size={26} />}
      <div className="pfs-ai-words">
        <b>{t(waiting ? "navira.portfolio.waiting" : "navira.portfolio.building")}</b>
        <span className="pfs-note">{t(waiting ? "navira.portfolio.waitingNote" : "navira.portfolio.buildingNote")}</span>
      </div>
      <a className="s-next pfs-next" href={`/chat/${session.id}`}>{t("pip.toChat")}{ARROW}</a>
    </div>
  );
}

// The projects left out, as one quiet line of their names, and a word that unrolls why each was left out under it, and
// rolls it back up.
function LeftOut({ skipped }: { skipped: Portfolio["skipped"] }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const list = useId();
  return (
    <section className={`pfs-out ${open ? "open" : ""}`}>
      <p className="pfs-quiet">
        <span>{skipped.length === 1 ? t("navira.portfolio.leftOne") : t("navira.portfolio.left", { n: skipped.length })}</span>
        <bdi className="pfs-names">{skipped.map((x) => x.name).join(", ")}</bdi>
        <button type="button" className="pfs-why-btn" aria-expanded={open} aria-controls={list} onClick={() => setOpen(!open)}>
          {t("navira.portfolio.why")}<Ic name="down" />
        </button>
      </p>
      <div id={list} className="pfs-why" aria-hidden={!open}>
        <ul>
          {skipped.map((x, k) => (
            <li key={x.name} style={{ "--k": Math.min(k, 10) } as React.CSSProperties}><strong dir="ltr">{x.name}</strong>{x.why && <span dir="auto">{x.why}</span>}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------- the page ----------

// The ink band at the top: a line with what this is, how many projects and when it was last written; then, with a
// portfolio, the owner's name and line, and the tools along its foot (adding a project, the box taking the pills'
// place; the site, opened on this computer or built; and the AI's update, or its conversation at work, while which
// only that shows); with none, what building one does, its button and adding a single project; while the first one is
// built, the flower at work and the way to its conversation. Under it the mosaic, the Featured projects large and the
// rest small, and those left out.
export function PortfolioView() {
  const { s, t, lang, start, err } = useApp();
  const ai = MAKERS[useFirstAi()].name;
  const session = s.sessions.find((x) => BUILDING.test(x.title) && (x.status === "running" || x.status === "waiting"));
  const { state, error } = usePortfolio(Boolean(session));
  const [adding, setAdding] = useState(false);
  const [siteError, setSiteError] = useState("");
  // The add box put away, the keyboard is back on the button that opened it, once that has come back.
  const backTo = useRef(false);
  const closeAdd = () => { backTo.current = true; setAdding(false); };
  const opener = (el: HTMLButtonElement | null) => {
    if (!el || !backTo.current) return;
    backTo.current = false;
    el.focus({ preventScroll: true });
  };
  const portfolio = state?.portfolio ?? null;
  const projects = portfolio?.projects ?? [];
  const featured = projects.filter((p) => p.tier === "featured");
  const rest = projects.filter((p) => p.tier !== "featured");
  const skipped = portfolio?.skipped ?? [];
  const showSite = () => { setSiteError(""); openSite().catch((e) => setSiteError(err(e))); };
  const kind = !state ? (error ? "error" : "loading") : portfolio ? "portfolio" : session ? `building-${session.status}` : "empty";

  const updated = portfolio?.updated ? new Date(portfolio.updated) : null;
  const day = updated && !Number.isNaN(updated.getTime())
    ? updated.toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", ...(updated.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) })
    : "";
  const count = projects.length === 1 ? t("navira.portfolio.countOne") : t("navira.portfolio.count", { n: projects.length });

  let body: React.ReactNode = null;
  // Loading: the flower alone in the middle of the band, as on the job page; its word for a screen reader only.
  if (kind === "loading") body = <div className="pfs-wait" role="status"><FlowerLoader size={112} /><span className="pfs-hide">{t("common.loading")}</span></div>;
  else if (kind === "error") body = <Errors site="" read={error} />;
  else if (kind === "empty") {
    body = <>
      <h1 className="pfs-state">{t("portfolio.emptyTitle")}</h1>
      <p className="pfs-text">{t("navira.portfolio.empty")}</p>
      <div className="pfs-tools">
        <Swap id={adding ? "add" : "build"} className="pfs-tools-swap">
          {adding ? <AddLine onClose={closeAdd} /> : (
            <div className="pfs-start">
              <div className="pfs-row">
                <button type="button" className="s-pill pfs-build" onClick={() => start(ASK.build)}><AiFlower />{t("portfolio.build")}</button>
                <span className="pfs-note">{t("navira.portfolio.quota", { ai })}</span>
              </div>
              <p className="pfs-or">{t("portfolio.or")} <button ref={opener} type="button" className="pfs-link" onClick={() => setAdding(true)}>{t("portfolio.addOne")}</button></p>
            </div>
          )}
        </Swap>
      </div>
      <Errors site={siteError} read={error} />
    </>;
  } else if (session && !portfolio) {
    const waiting = session.status === "waiting";
    body = <>
      <h1 className="pfs-state">
        {waiting ? <span className="pfs-dot" aria-hidden="true" /> : <FlowerLoader size={64} />}
        <span>{t(waiting ? "navira.portfolio.waiting" : "navira.portfolio.building")}</span>
      </h1>
      <p className="pfs-text">
        {t(waiting ? "navira.portfolio.waitingNote" : "navira.portfolio.buildingNote")}
        {state?.scanned && <> {t("portfolio.scanned", { n: state.scanned.count })}</>}
      </p>
      <div className="pfs-tools"><a className="s-next pfs-next" href={`/chat/${session.id}`}>{t("pip.toChat")}{ARROW}</a></div>
      <Errors site="" read={error} />
    </>;
  } else if (portfolio) {
    const name = portfolio.owner.name || t("portfolio.title");
    const who = hebrew(`${portfolio.owner.name}${portfolio.owner.headline}`) ? "rtl" : "ltr";
    body = <>
      <div className="pfs-who" dir={who}>
        <h1 style={{ "--n": Math.max([...name].length, 8) } as React.CSSProperties}>
          <span className={`s-mark go ${who === "rtl" ? "rtl" : ""}`}><bdi>{name}</bdi><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d={LINE} pathLength={1} /></svg></span>
        </h1>
        {portfolio.owner.headline && <p>{portfolio.owner.headline}</p>}
      </div>
      <div className="pfs-tools">
        <Swap id={session ? "none" : adding ? "add" : "pills"} className="pfs-tools-swap">
          {session ? null : adding ? <AddLine onClose={closeAdd} /> : (
            <div className="pfs-pills">
              <button ref={opener} type="button" className="s-pill" onClick={() => setAdding(true)}><Ic name="plus" />{t("portfolio.add")}</button>
              {portfolio.site && onComputer()
                ? <button type="button" className="s-pill" onClick={showSite}><Ic name="site" />{t("portfolio.siteOpen")}</button>
                : !portfolio.site && <button type="button" className="s-pill" onClick={() => start(ASK.site)}><Ic name="site" />{t("portfolio.siteBuild")}</button>}
            </div>
          )}
        </Swap>
        <Swap id={session ? session.status : "idle"} className="pfs-ai-swap">
          {session ? <Working session={session} /> : (
            <div className="pfs-ai">
              <span className="pfs-note">{t("portfolio.updateNote")} {t("navira.portfolio.quota", { ai })}</span>
              <button type="button" className="s-next pfs-next" onClick={() => start(ASK.build)}><AiFlower />{t("portfolio.update")}{ARROW}</button>
            </div>
          )}
        </Swap>
      </div>
      <Errors site={siteError} read={error} />
    </>;
  }

  return (
    <div className="pfs">
      <section className="pfs-band">
        <div className="pfs-band-in">
          <p className="pfs-top">
            <span>{portfolio ? `${t("portfolio.title")} · ${count}` : t("portfolio.title")}</span>
            {day && <span>{t("navira.portfolio.updated", { date: day })}</span>}
          </p>
          <Swap id={kind} quick="loading" className="pfs-body">{body}</Swap>
        </div>
      </section>
      {portfolio && projects.length + skipped.length > 0 && (
        <div className="pfs-page">
          {featured.length > 0 && (
            <section className="pfs-mosaic" dir="ltr" aria-label={t("portfolio.featured")}>
              {featured.map((p, i) => <Card key={p.slug} project={p} size={sizeOf(i, featured.length)} index={i} />)}
            </section>
          )}
          {rest.length > 0 && (
            <section className="pfs-mosaic pfs-rest" dir="ltr" aria-label={t("portfolio.showcase")}>
              {rest.map((p, i) => <Card key={p.slug} project={p} size="small" index={featured.length + i} />)}
            </section>
          )}
          {skipped.length > 0 && <LeftOut skipped={skipped} />}
        </div>
      )}
    </div>
  );
}
