// The profile (Sean 2026-11-27, option o5 of the boards in user/mockups/navira-redesign, "a poster
// and a timeline"): the name very large across the width with how to reach the candidate under it; a black band with
// the profile's health, every check and the ways to update the profile; every role and study on one timeline as
// coloured bars across the years the file gives, a click opening a bar's details under it; the skills set as large lines
// of words; the projects as the home page's colour blocks; and the other parts in columns. The profile and its checks
// are read by profile-parse.ts: each part's pencil opens that part of the file as text in its place (PartEditor in
// views/profile.tsx), saving itself; the whole file can be read and edited as it is (DocumentCard). Its
// look is in public/serious-profile.css, its words in ui/serious-text/profile.ts.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../app";
import { shortTitle } from "../job-title";
import { api, goTo, Icon, Markdown, safeUrl } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { placeShown } from "../places";
import { monthOf, parseProfile, profileDir, profileHealth, type Profile, type Role } from "../profile-parse";
import { DocumentCard, type Doc } from "./docs";
import { BULLETS_SHOWN, host, href, lasted, PART, PartEditor, short, SKILLS_SHOWN } from "./profile";

type Dir = "ltr" | "rtl";
type Health = ReturnType<typeof profileHealth>;
type Study = Profile["education"][number];
// What every part of the page needs: the profile, the file it was read from, which part is being edited, and the way
// the profile's own words run.
type Ctx = { p: Profile; doc: Doc; setDoc: (doc: Doc) => void; editing: string | null; edit: (part: string | null, place?: string) => void; dir: Dir };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(0.2, 0.8, 0.3, 1)";
// How long what goes away takes to fade before the space it took closes (spf-out in serious-profile.css).
const LEAVE_MS = 200;
// The hand-drawn line under a marked word, a little uneven, as the home page's.
const LINE = "M1.5 4.4C10 3.1 19 3 30 3.8S52 5.2 64 4.3 86 2.9 98.5 4.5";
const HEBREW = /[֐-׿]/;
// The timeline's bars take these colours in the file's order; the projects the home page's cells' colours.
const TONES = 6;
const CELL_TONES = ["s-green", "s-blue", "s-yellow light", "s-black"];

// ---------- moving parts ----------

// Opens and closes by its height, fading as it goes; while it closes it keeps showing what it showed open.
function Fold({ open, children, className = "" }: { open: boolean; children?: React.ReactNode; className?: string }) {
  const kept = useRef<React.ReactNode>(children);
  if (open) kept.current = children;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.toggleAttribute("inert", !open); }, [open]);
  return <div ref={box} className={`spf-fold ${open ? "open" : ""} ${className}`}><div>{open ? children : kept.current}</div></div>;
}

// Glides to its new height when k changes, rather than jumping there; fresh puts what it holds in afresh, rising in.
function Glide({ k, fresh = false, className = "", children }: { k: string; fresh?: boolean; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(0);
  const last = useRef(k);
  const anim = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || last.current === k) return;
    last.current = k;
    anim.current?.cancel();
    const now = el.getBoundingClientRect().height;
    if (!was.current || Math.abs(now - was.current) < 2 || still()) return;
    el.style.overflow = "hidden";
    const a = el.animate([{ height: `${was.current}px` }, { height: `${now}px` }], { duration: 420, easing: EASE });
    anim.current = a;
    a.onfinish = a.oncancel = () => { if (anim.current === a) el.style.overflow = ""; };
  }, [k]);
  // Its height as it last was, kept as it changes, so the glide starts from where it stood.
  useEffect(() => {
    const el = box.current!;
    const watch = new ResizeObserver(() => { was.current = el.getBoundingClientRect().height; });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} className={className}>{fresh ? <div key={k} className="spf-in">{children}</div> : children}</div>;
}

// Something shown while open, and for a moment after it closes, so it can fade away (leaving) before it goes.
function useLeave(open: boolean, ms = LEAVE_MS) {
  const [leaving, setLeaving] = useState(false);
  const [was, setWas] = useState(open);
  if (was !== open) {
    setWas(open);
    setLeaving(!open && !still());
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), ms);
    return () => clearTimeout(timer);
  }, [leaving]);
  return { show: open || leaving, leaving };
}

// A number counting up to where it is (from 0 the first time, then from where it was) once the page is on screen.
function useCount(target: number, go: boolean) {
  const [n, setN] = useState(() => (still() ? target : 0));
  const at = useRef(n);
  useEffect(() => {
    if (!go) return;
    if (still()) { setN(target); at.current = target; return; }
    const from = at.current;
    const begin = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - begin) / 1000);
      const v = Math.round(from + (target - from) * (1 - (1 - k) ** 3));
      at.current = v;
      setN(v);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, go]);
  return n;
}

// A line of very large letters made smaller only as much as it must to fit across its box.
function useFit(ref: React.RefObject<HTMLElement>, text: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = "";
      const room = el.clientWidth;
      const need = el.scrollWidth;
      if (need > room + 1) el.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(el).fontSize) * room) / need)}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    const watch = new ResizeObserver(fit);
    watch.observe(el.parentElement ?? el);
    return () => watch.disconnect();
  }, [text]);
}

// A round button with its pencil, its name floating over it under the pointer.
function Pen({ label, on, onClick, small = false }: { label: string; on: boolean; onClick: () => void; small?: boolean }) {
  return (
    <button type="button" className={`spf-round ${small ? "sm" : ""} ${on ? "on" : ""}`} aria-label={label} aria-pressed={on} onClick={onClick}>
      <Icon name="edit" /><span className="spf-tip" aria-hidden="true">{label}</span>
    </button>
  );
}

// A part's text being edited in the page's place for it (PartEditor, in this page's look).
function Editor({ ctx, part }: { ctx: Ctx; part: string }) {
  return <div className="spf-editor"><PartEditor part={part} doc={ctx.doc} onSaved={ctx.setDoc} onDone={() => ctx.edit(null)} /></div>;
}

// A check's mark: a solid green square with a white tick once done, an amber square outline with a plus while missing
// (square, Sean 2026-11-28: "עם גרסה מרובעת").
function Tick({ ok }: { ok: boolean }) {
  return ok
    ? <svg className="spf-tick ok" viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="1" width="18" height="18" /><path d="M6 10.4l2.7 2.7L14 7.6" /></svg>
    : <svg className="spf-tick todo" viewBox="0 0 20 20" aria-hidden="true"><rect x="1.4" y="1.4" width="17.2" height="17.2" /><path d="M10 6.4v7.2M6.4 10h7.2" /></svg>;
}

// Two dates as the file writes them with a short line between them, no dash.
const Span = ({ from, to }: { from: string; to: string }) => <bdi dir="ltr">{from}{from && to && <i className="spf-to" aria-hidden="true" />}{to}</bdi>;
const count = (n: number, one: string, many: string, t: (key: string, params?: Record<string, string | number>) => string) => t(n === 1 ? one : many, { n });

// ---------- the page ----------

export function ProfileSerious() {
  const { t, err, lang, shown, draft } = useApp();
  // Whether the page was still behind the loading screen when it was made: the site opening on it.
  const [boot] = useState(() => !shown);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [asText, setAsText] = useState(false);
  // Read again when the text view closes, which may have changed it.
  useEffect(() => { if (!asText) api<Doc>("profile").then(setDoc).catch((e) => setError(err(e))); }, [asText]);
  const p = useMemo(() => (doc ? parseProfile(doc.markdown) : null), [doc]);
  const health = useMemo(() => (p ? profileHealth(p) : null), [p]);
  // A profile with nothing written yet runs the page's way.
  const dir: Dir = (p && profileDir(p)) || (lang === "he" ? "rtl" : "ltr");
  // A part opened for editing (or none), and the place it is in brought into view.
  const edit = (part: string | null, place?: string) => {
    setEditing(part);
    if (place) requestAnimationFrame(() => document.getElementById(place)?.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" }));
  };
  if (!p || !doc || !health) {
    return (
      <div className="spf">
        <section className="spf-hero">
          <div className="spf-topline"><span className="s-label">{t("docs.profileTitle")}</span></div>
          {error ? <p className="error-line spf-error" role="alert" data-kind={t("serious.parts.kind.profile")}>{error}</p>
            : <div className="spf-wait"><FlowerLoader size={46} label={t("common.loading")} /></div>}
        </section>
      </div>
    );
  }
  const ctx: Ctx = { p, doc, setDoc, editing, edit, dir };
  // Where each check is put right: its part of the file, and the place on the page that part is shown.
  const fix = (check: string) => {
    if (["roles", "dates", "bullets"].includes(check)) edit(PART.roles, "spf-way");
    else if (check === "education") edit(PART.education, "spf-way");
    else if (check === "skills") edit(PART.skills, "spf-skills");
    else if (check === "projects") edit(PART.projects, "spf-projects");
    else edit(PART.who, "spf-who");
  };
  return (
    <div className="spf">
      <Hero ctx={ctx} go={shown} boot={boot} />
      <Band health={health} go={shown} onFix={(c) => { setAsText(false); fix(c); }} asText={asText}
        onText={() => { setEditing(null); setAsText(!asText); }}
        onChat={() => { draft.current = t("docs.profileDraft"); goTo("/chat/new"); }} />
      <Glide k={asText ? "text" : "view"} fresh>
        {asText ? <div className="spf-doc"><DocumentCard kind="profile" /></div> : (
          <>
            <Way ctx={ctx} />
            <Skills ctx={ctx} />
            <Projects ctx={ctx} />
            <Rest ctx={ctx} />
          </>
        )}
      </Glide>
    </div>
  );
}

// ---------- the poster: the name, and how to reach them ----------

function Hero({ ctx, go, boot }: { ctx: Ctx; go: boolean; boot: boolean }) {
  const { t, lang } = useApp();
  const { p, editing, edit } = ctx;
  const open = editing === PART.who;
  const name = p.name || t("profile.noName");
  const giant = useRef<HTMLHeadingElement>(null);
  useFit(giant, name);
  const words = p.name.trim().split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((w) => [...w][0]?.toUpperCase() ?? "").join("") || "?";
  const contact: [string, string, string][] = ([
    ["pin", p.location ? placeShown(p.location, lang) || p.location : "", ""],
    ["mail", p.email, p.email ? `mailto:${p.email}` : ""],
    ["phone", p.phone, p.phone ? `tel:${p.phone.replace(/[^\d+]/g, "")}` : ""],
    ["link", short(p.linkedin), href(p.linkedin)],
    ["link", short(p.github), href(p.github)],
  ] as [string, string, string][]).filter(([, value]) => value);
  const label = `${t("profile.edit")}: ${t("profile.parts.who")}`;
  const cols: React.ReactNode[] = [];
  if (p.status) cols.push(<div key="lede"><p className="spf-lede"><bdi>{p.status}</bdi></p></div>);
  cols.push(
    <div key="contact">
      <p className="spf-kicker">{t("serious.profile.contact")}</p>
      {contact.length > 0 && (
        <ul className="spf-contact">
          {contact.map(([icon, value, link], i) => {
            const web = Boolean(safeUrl(link));
            return (
              <li key={i}><Icon name={icon} />
                {web || /^(mailto|tel):/.test(link) ? <a href={link} target={web ? "_blank" : undefined} rel="noopener noreferrer" dir="ltr">{value}</a> : <bdi>{value}</bdi>}
              </li>
            );
          })}
        </ul>
      )}
      {!p.linkedin && <button type="button" className="spf-add" onClick={() => edit(PART.who)}><Icon name="plus" />{t("serious.profile.addLinkedin")}</button>}
    </div>,
  );
  if (p.languages.length || p.interests.length) {
    cols.push(
      <div key="langs">
        {p.languages.length > 0 && <>
          <p className="spf-kicker">{t("profile.languages")}</p>
          <ul className="spf-langs">{p.languages.map((l) => <li key={l.name}><bdi>{l.name}</bdi>{l.level && <small><bdi>{l.level}</bdi></small>}</li>)}</ul>
        </>}
        {p.interests.length > 0 && <>
          <p className={`spf-kicker ${p.languages.length ? "spf-gap" : ""}`}>{t("profile.interests")}</p>
          <p className="spf-interests"><bdi>{p.interests.join(", ")}</bdi></p>
        </>}
      </div>,
    );
  }
  if (p.facts.length) {
    cols.push(
      <div key="facts">
        <p className="spf-kicker">{t("serious.profile.facts")}</p>
        <dl className="spf-facts">{p.facts.map((f) => <React.Fragment key={f.key}><dt><bdi>{f.key}</bdi></dt><dd><bdi>{f.value}</bdi></dd></React.Fragment>)}</dl>
      </div>,
    );
  }
  const tracks = `${p.status ? "minmax(0, 1.55fr) " : ""}repeat(${cols.length - (p.status ? 1 : 0)}, minmax(0, 1fr))`;
  return (
    <section id="spf-who" className="spf-hero" aria-label={t("profile.parts.who")}>
      <div className="spf-topline">
        <span className="spf-av" aria-hidden="true">{initials}</span>
        <span className="s-label">{t("docs.profileTitle")}</span>
        <Pen label={label} on={open} onClick={() => edit(open ? null : PART.who)} />
      </div>
      <h1 ref={giant} className={`spf-giant ${p.name ? "" : "none"}`}>
        <span className={`s-mark ${go ? "go" : ""} ${boot ? "s-late" : ""} ${HEBREW.test(name) ? "rtl" : ""}`}>
          <bdi>{name}</bdi><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d={LINE} pathLength={1} /></svg>
        </span>
      </h1>
      <Glide k={open ? "edit" : "view"} fresh>
        {open ? <div className="spf-ruled"><Editor ctx={ctx} part={PART.who} /></div>
          : <div className="spf-f4" style={{ gridTemplateColumns: tracks }}>{cols}</div>}
      </Glide>
    </section>
  );
}

// ---------- the band: the health, its checks, and the ways to update ----------

function Band({ health, go, onFix, asText, onText, onChat }: { health: Health; go: boolean; onFix: (check: string) => void; asText: boolean; onText: () => void; onChat: () => void }) {
  const { t } = useApp();
  const all = health.groups.flatMap((g) => g.checks);
  const ok = all.filter((c) => c.ok).length;
  const left = all.length - ok;
  const score = useCount(health.score, go);
  const [shut, setShut] = useState<Record<string, boolean>>({});
  return (
    <section className="spf-band" aria-label={t("profile.health.title")}>
      <div className="spf-score">
        <p className="spf-kicker">{t("profile.health.title")}</p>
        <p className="spf-big" aria-label={String(health.score)}>{score}</p>
        <p className="spf-sum">
          {t("serious.profile.passed", { ok, all: all.length })}<br />
          {t(left === 0 ? "serious.profile.leftNone" : left === 1 ? "serious.profile.leftOne" : left === 2 ? "serious.profile.leftTwo" : "serious.profile.leftMany", { n: left })}
        </p>
      </div>
      <div className="spf-bgr">
        {health.groups.map((g, i) => {
          const done = g.checks.filter((c) => c.ok).length;
          const missing = g.checks.length - done;
          const closed = Boolean(shut[g.id]);
          return (
            <div key={g.id} className={closed ? "shut" : ""} style={{ "--i": i } as React.CSSProperties}>
              <button type="button" className="spf-gh" aria-expanded={!closed} onClick={() => setShut({ ...shut, [g.id]: !closed })}>
                <span>{t(`profile.health.groups.${g.id}`)} <span dir="ltr">{done}/{g.checks.length}</span></span><Icon name="down" />
              </button>
              <Fold open={!closed}>
                <ul className="spf-checks">
                  {g.checks.map((c) => (
                    <li key={c.id}>
                      <Tick key={String(c.ok)} ok={c.ok} />{t(`profile.health.checks.${c.id}`)}
                      <button type="button" className={`spf-fix ${c.ok ? "gone" : ""}`} tabIndex={c.ok ? -1 : undefined} aria-hidden={c.ok || undefined} onClick={() => onFix(c.id)}>{t("profile.health.add")}</button>
                    </li>
                  ))}
                </ul>
              </Fold>
              <Fold open={closed}>
                <p className="spf-foldnote">{missing === 0 ? t("serious.profile.foldOk") : missing === 1 ? t("serious.profile.foldOne") : t("serious.profile.foldMany", { n: missing })}</p>
              </Fold>
            </div>
          );
        })}
      </div>
      <div className="spf-bacts">
        <span className="spf-kicker">{t("serious.profile.update")}</span>
        <button type="button" className="s-next" onClick={onChat}>
          {t("serious.profile.viaChat")}
          <svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H32 M24 2 L32 9 L24 16" /></svg>
        </button>
        <button type="button" className={`s-pill spf-sm ${asText ? "on" : ""}`} aria-pressed={asText} onClick={onText}><Icon name="file" />{t(asText ? "common.backToView" : "profile.asText")}</button>
      </div>
    </section>
  );
}

// ---------- the way so far: every role and study on one timeline ----------

type Item = { id: string; kind: "role" | "study"; title: string; org: string; start: string; end: string; from: number | null; to: number | null; tone: number; role?: Role; study?: Study };
const dated = (i: Item) => i.from !== null && i.to !== null;

// The roles and studies with the months they start and end at, counted as profile-parse counts them; a study's period
// ("2022-2026", "Oct 2020 - Jun 2023") read the same way as a role's dates.
function itemsOf(p: Profile, now: Date): Item[] {
  const months = (start: string, end: string) => {
    const from = monthOf(start, false, now);
    const to = monthOf(end || start, true, now);
    return from !== null && to !== null && to >= from ? { from, to } : { from: null, to: null };
  };
  const roles = p.roles.map((r, i): Item => ({ id: `r${i}`, kind: "role", title: r.title, org: r.company, start: r.start, end: r.end, ...months(r.start, r.end), tone: i % TONES, role: r }));
  const studies = p.education.map((e, i): Item => {
    const [a = "", b = ""] = e.period.split(/\s*[-–—]\s*|\s+to\s+/i).map((s) => s.trim());
    return { id: `e${i}`, kind: "study", title: e.degree, org: e.institution, start: a, end: b, ...months(a, b), tone: 0, study: e };
  });
  return [...roles, ...studies];
}

// Where everything sits: the years the dates span, from January of the first to the end of the last (or of this year),
// each bar from its first month to the end of its last as a share of that, the roles in lanes over the studies, a role
// that overlaps another (or the "no description" flag hanging under one) a lane further down.
const TOP = 46;
const PITCH = 76;
function layout(items: Item[], now: Date) {
  const list = items.filter(dated).sort((a, b) => a.from! - b.from! || a.to! - b.to!);
  if (!list.length) return null;
  const today = now.getFullYear() * 12 + now.getMonth();
  const first = Math.floor(Math.min(...list.map((i) => i.from!)) / 12);
  const last = Math.floor(Math.max(today, ...list.map((i) => i.to!)) / 12);
  const start = first * 12;
  const span = (last - first + 1) * 12;
  const at = (m: number) => ((m - start) / span) * 100;
  const lanes = (group: Item[], flagged: (i: Item) => boolean) => {
    const taken: [number, number][][] = [];
    const lane = new Map<string, number>();
    const free = (k: number, a: number, b: number) => !(taken[k] ?? []).some(([x, y]) => a <= y && x <= b);
    for (const it of group) {
      let k = 0;
      while (!free(k, it.from!, it.to!) || (flagged(it) && !free(k + 1, it.from!, it.to!))) k++;
      (taken[k] ??= []).push([it.from!, it.to!]);
      if (flagged(it)) (taken[k + 1] ??= []).push([it.from!, it.to!]);
      lane.set(it.id, k);
    }
    return { lane, n: taken.length };
  };
  const roles = lanes(list.filter((i) => i.kind === "role"), (i) => !i.role!.bullets.length);
  const studies = lanes(list.filter((i) => i.kind === "study"), () => false);
  const studyTop = TOP + roles.n * PITCH + (roles.n ? 8 : 0);
  const top = (i: Item) => (i.kind === "role" ? TOP + roles.lane.get(i.id)! * PITCH : studyTop + studies.lane.get(i.id)! * PITCH);
  const lastTop = studies.n ? studyTop + (studies.n - 1) * PITCH : TOP + (roles.n - 1) * PITCH;
  const years = last - first + 1;
  const step = years > 24 ? 5 : years > 12 ? 2 : 1;
  return {
    list, top, at, height: lastTop + 62 + 20,
    years: Array.from({ length: years }, (_, k) => ({ year: first + k, at: at((first + k) * 12), label: k % step === 0 })),
    today: at(today + (now.getDate() - 1) / 31),
    place: (i: Item) => ({ at: at(i.from!), w: at(i.to! + 1) - at(i.from!) }),
  };
}

function Way({ ctx }: { ctx: Ctx }) {
  const { t } = useApp();
  const { p, editing, edit, dir } = ctx;
  const now = useMemo(() => new Date(), []);
  const items = useMemo(() => itemsOf(p, now), [p, now]);
  const geo = useMemo(() => layout(items, now), [items, now]);
  // Earlier to later: the dated ones in the order of their dates, then those with none, as the file has them.
  const order = useMemo(() => [...(geo?.list ?? []), ...items.filter((i) => !dated(i))], [geo, items]);
  // The first in the file, the latest role as profiles are written, opens at the start.
  const [selId, setSelId] = useState<string | null>(() => items[0]?.id ?? null);
  const sel = items.find((i) => i.id === selId) ?? null;
  const pick = (id: string) => setSelId(selId === id ? null : id);
  const here = editing === PART.roles || editing === PART.education;
  const roles = items.filter((i) => i.kind === "role");
  const studies = items.filter((i) => i.kind === "study");
  const tally = [roles.length ? count(roles.length, "serious.profile.rolesOne", "serious.profile.rolesMany", t) : "", studies.length ? count(studies.length, "serious.profile.studiesOne", "serious.profile.studiesMany", t) : ""].filter(Boolean).join(", ");
  const undated = items.filter((i) => !dated(i));
  const selAt = sel && geo && dated(sel) ? (() => { const g = geo.place(sel); return Math.min(98, Math.max(2, g.at + g.w / 2)); })() : null;
  // In a window too narrow for the whole timeline it scrolls, and starts at today's end.
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = getComputedStyle(el).direction === "rtl" ? -el.scrollWidth : el.scrollWidth;
  }, [Boolean(geo), here]);
  return (
    <section id="spf-way" className="spf-part" aria-labelledby="spf-way-title">
      <div className="s-sec">
        <h2 id="spf-way-title">{t("serious.profile.way")}</h2>
        <div className="spf-acts">{tally && <span className="s-label">{tally}</span>}<EditMenu editing={editing} onEdit={(part) => edit(part)} /></div>
      </div>
      <Glide k={here ? editing! : "view"} fresh>
        {here ? <Editor ctx={ctx} part={editing!} /> : !items.length ? <p className="s-empty">{t("profile.empty")}</p> : (
          <>
            {geo && (
              <div className="spf-tl-scroll" ref={scroller}>
                <div className="spf-tl" style={{ height: geo.height }}>
                  {geo.years.map((y) => <span key={y.year} className="spf-yr" style={{ insetInlineStart: `${y.at}%` }}>{y.label && <span>{y.year}</span>}</span>)}
                  <span className="spf-today" style={{ insetInlineStart: `${geo.today}%` }} aria-hidden="true" />
                  {geo.list.map((it, i) => {
                    const g = geo.place(it);
                    const gap = it.kind === "role" && !it.role!.bullets.length;
                    const head = it.org || it.title;
                    const sub = it.org ? (it.kind === "role" ? shortTitle(it.title, { company: it.org }) : it.title) : "";
                    const pos = { "--at": `${g.at}%`, "--w": `${g.w}%`, "--top": `${geo.top(it)}px`, "--i": i } as React.CSSProperties;
                    return (
                      <React.Fragment key={it.id}>
                        <button type="button" className={`spf-bar ${it.kind === "study" ? "study" : `spf-t${it.tone}`} ${gap ? "gap" : ""} ${sel?.id === it.id ? "sel" : ""}`} style={pos}
                          aria-expanded={sel?.id === it.id} aria-controls="spf-detail" aria-label={[it.title, it.org].filter(Boolean).join(", ")} onClick={() => pick(it.id)}>
                          {/* Each in its own direction, so a long English one is cut at its end, not its start. */}
                          <b dir="auto">{head}</b>{sub && <span dir="auto">{sub}</span>}
                        </button>
                        {gap && <button type="button" className="spf-flag" style={{ ...pos, "--top": `${geo.top(it) + 82}px` } as React.CSSProperties} onClick={() => edit(PART.roles)}><Icon name="plus" />{t("serious.profile.noDesc")}</button>}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
            {geo && (
              <div className="spf-legend">
                <span><i />{t("serious.profile.legendRole")}</span>
                <span><i className="e" />{t("serious.profile.legendStudy")}</span>
                <span><i className="t" />{t("serious.profile.legendToday")}</span>
                <span className="spf-hint">{t("serious.profile.legendHint")}</span>
              </div>
            )}
            {undated.length > 0 && (
              <div className="spf-undated">
                <span className="spf-kicker">{t("serious.profile.undated")}</span>
                {undated.map((it) => <button key={it.id} type="button" className={`s-pill spf-sm ${sel?.id === it.id ? "on" : ""}`} aria-expanded={sel?.id === it.id} onClick={() => pick(it.id)}><bdi>{it.org ? `${it.title}, ${it.org}` : it.title}</bdi></button>)}
              </div>
            )}
            <Fold open={Boolean(sel)}>
              {sel && (
                <div id="spf-detail" className={`spf-detail ${selAt === null ? "free" : ""}`} style={selAt === null ? undefined : { "--at": `${selAt}%` } as React.CSSProperties}>
                  <Glide k={sel.id} fresh>
                    <Detail item={sel} order={order} dir={dir} onPick={setSelId} onClose={() => setSelId(null)} onEdit={(part) => edit(part)} />
                  </Glide>
                </div>
              )}
            </Fold>
            {studies.length > 0 && (
              <div className="spf-edu" style={{ "--n": Math.min(3, studies.length) } as React.CSSProperties}>
                {studies.map((it) => (
                  <button key={it.id} type="button" className={`spf-edu-item ${sel?.id === it.id ? "on" : ""}`} aria-expanded={sel?.id === it.id} aria-controls="spf-detail" onClick={() => pick(it.id)}>
                    <span className="spf-cap" aria-hidden="true"><Icon name="school" /></span>
                    <span className="spf-edu-text">
                      <span className="spf-deg"><bdi>{it.title}</bdi></span>
                      {(it.org || it.start) && <span className="spf-dc"><bdi>{it.org}</bdi>{it.org && it.start && ", "}<Span from={it.start} to={it.end} /></span>}
                      {it.study!.topics && <span className="spf-topics"><bdi>{it.study!.topics}</bdi></span>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </Glide>
    </section>
  );
}

// The way's pencil: two parts of the file are shown here, so it asks which, in a small sheet of ink that unrolls under it.
function EditMenu({ editing, onEdit }: { editing: string | null; onEdit: (part: string | null) => void }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const { show, leaving } = useLeave(open);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", away);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", away); removeEventListener("keydown", escape); };
  }, [open]);
  const choose = (part: string) => { setOpen(false); onEdit(editing === part ? null : part); };
  const on = editing === PART.roles || editing === PART.education;
  return (
    <div className="spf-menu-wrap" ref={box}>
      <button type="button" className={`spf-round ${on ? "on" : ""}`} aria-label={t("serious.profile.editWhich")} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <Icon name="edit" /><span className="spf-tip" aria-hidden="true">{t("serious.profile.editWhich")}</span>
      </button>
      {show && (
        <div className={`spf-menu ${leaving ? "closing" : ""}`} role="menu">
          {([[PART.roles, "serious.profile.editRoles"], [PART.education, "serious.profile.editStudies"]] as const).map(([part, key]) => (
            <button key={part} type="button" role="menuitemcheckbox" aria-checked={editing === part} onClick={() => choose(part)}>{t(key)}{editing === part && <Icon name="check" />}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// A bar's details: at the side the page starts from its mark, title, place and dates, with the way to the one before
// and after it on the timeline; at the other its notes and points as the profile writes them, the rest on asking.
function Detail({ item, order, dir, onPick, onClose, onEdit }: { item: Item; order: Item[]; dir: Dir; onPick: (id: string) => void; onClose: () => void; onEdit: (part: string) => void }) {
  const { t } = useApp();
  const at = order.findIndex((i) => i.id === item.id);
  const earlier = order[at - 1];
  const later = order[at + 1];
  const months = item.from !== null && item.to !== null ? item.to - item.from + 1 : null;
  const r = item.role;
  const [more, setMore] = useState(false);
  const { show, leaving } = useLeave(more);
  const extra = `spf-extra ${leaving ? "out" : ""}`;
  const held = r ? r.bullets.length - BULLETS_SHOWN + (r.notes.length ? 1 : 0) : 0;
  const part = item.kind === "role" ? PART.roles : PART.education;
  const initial = [...(item.org || item.title).trim()].find((ch) => /[\p{L}\p{N}]/u.test(ch))?.toUpperCase() ?? "?";
  return (
    <div className="spf-detail-grid">
      <div>
        {item.kind === "role" ? <span className={`spf-ini spf-t${item.tone}`} aria-hidden="true">{initial}</span> : <span className="spf-cap" aria-hidden="true"><Icon name="school" /></span>}
        <p className="spf-dt"><bdi>{item.title}</bdi></p>
        {item.org && <p className="spf-dc"><bdi>{item.org}</bdi></p>}
        {(item.start || months !== null) && (
          <p className="spf-dd">
            {item.start && <Span from={item.start} to={item.end} />}
            {months !== null && <span className="spf-dur">{lasted(months, t)}</span>}
          </p>
        )}
        <div className="spf-dacts">
          <button type="button" className="spf-round" aria-label={t("serious.profile.earlier")} disabled={!earlier} onClick={() => earlier && onPick(earlier.id)}><Icon name="back" /><span className="spf-tip" aria-hidden="true">{t("serious.profile.earlier")}</span></button>
          <button type="button" className="spf-round" aria-label={t("serious.profile.later")} disabled={!later} onClick={() => later && onPick(later.id)}><Icon name="onward" /><span className="spf-tip" aria-hidden="true">{t("serious.profile.later")}</span></button>
          <button type="button" className="s-pill spf-sm spf-pen" onClick={() => onEdit(part)}><Icon name="edit" />{t(item.kind === "role" ? "serious.profile.editRoles" : "serious.profile.editStudies")}</button>
          <button type="button" className="spf-round spf-x" aria-label={t("serious.profile.closeDetail")} onClick={onClose}><Icon name="close" /><span className="spf-tip" aria-hidden="true">{t("serious.profile.closeDetail")}</span></button>
        </div>
      </div>
      <div className="spf-dbody-wrap">
        {r ? (
          r.bullets.length || r.notes.length ? (
            <>
              <Glide k={`${show}`}>
                <div className="spf-dbody" dir={dir}>
                  {/* The notes wait with the rest, unless there is no rest to ask for. */}
                  {/* Each line in its own direction, so a Hebrew point in an English profile reads whole. */}
                  {(show || held <= 0) && r.notes.map((n, i) => <p key={`n${i}`} className={`spf-rnote ${held > 0 ? extra : ""}`} dir="auto">{n}</p>)}
                  <ul className="spf-bul">
                    {r.bullets.map((b, i) => (i < BULLETS_SHOWN || show) && (
                      <li key={i} className={i >= BULLETS_SHOWN ? extra : ""} dir="auto">
                        {b.text}
                        {show && b.more.length > 0 && <ul className={extra}>{b.more.map((m, j) => <li key={j} dir="auto">{m}</li>)}</ul>}
                      </li>
                    ))}
                  </ul>
                </div>
              </Glide>
              {held > 0 && (
                <div dir={dir}>
                  <button type="button" className="spf-more" dir="auto" aria-expanded={more} onClick={() => setMore(!more)}>
                    {more ? t("profile.less") : t("profile.more", { n: Math.max(1, held) })}<Icon name="down" />
                  </button>
                </div>
              )}
            </>
          ) : null
        ) : item.study?.topics ? <div dir={dir}><p className="spf-topics-big" dir="auto">{item.study.topics}</p></div> : null}
        {r && !r.bullets.length && <button type="button" className="spf-add" onClick={() => onEdit(PART.roles)}><Icon name="plus" />{t("serious.profile.noDesc")}</button>}
      </div>
    </div>
  );
}

// ---------- the skills, set as large lines of words ----------

function Skills({ ctx }: { ctx: Ctx }) {
  const { t } = useApp();
  const { p, editing, edit } = ctx;
  const open = editing === PART.skills;
  const [all, setAll] = useState(false);
  const { show, leaving } = useLeave(all);
  const [picked, setPicked] = useState<string | null>(null);
  const total = p.skills.reduce((n, g) => n + g.items.length, 0);
  // The groups held back while not all show, with how many of each.
  let seen = 0;
  const held = p.skills.map((g) => { const before = seen; seen += g.items.length; return { group: g.group, n: Math.max(0, seen - Math.max(before, SKILLS_SHOWN)) }; }).filter((g) => g.n > 0);
  let n = 0;
  const label = `${t("profile.edit")}: ${t("profile.parts.skills")}`;
  return (
    <section id="spf-skills" className="spf-part" aria-labelledby="spf-skills-title">
      <div className="s-sec">
        <h2 id="spf-skills-title">{t("profile.parts.skills")}</h2>
        <div className="spf-acts">{total > 0 && <span className="s-label">{count(total, "serious.profile.skillsOne", "serious.profile.skillsMany", t)}</span>}<Pen label={label} on={open} onClick={() => edit(open ? null : PART.skills)} /></div>
      </div>
      <Glide k={open ? "edit" : "view"} fresh>
        {open ? <Editor ctx={ctx} part={PART.skills} /> : !total ? <p className="s-empty">{t("profile.empty")}</p> : (
          <>
            <Glide k={`${show}`}>
              <div className="spf-type">
                {p.skills.map((g) => {
                  const shown = g.items.filter((_, i) => show || n + i < SKILLS_SHOWN);
                  const base = n;
                  n += g.items.length;
                  if (!shown.length) return null;
                  const note = g.items.find((s) => `${g.group}/${s.name}` === picked);
                  return (
                    <div key={g.group || "skills"} className="spf-trow">
                      <p className="spf-kicker">{g.group && <bdi>{g.group}</bdi>}</p>
                      <div>
                        <p className="spf-words"><bdi>
                          {shown.map((s, i) => {
                            const id = `${g.group}/${s.name}`;
                            const out = base + i >= SKILLS_SHOWN;
                            return (
                              <React.Fragment key={id}>
                                <span className={`spf-wi ${out ? `spf-more-w ${leaving ? "out" : ""}` : ""}`} style={{ "--k": out ? base + i - SKILLS_SHOWN : base + i } as React.CSSProperties}>
                                  {s.note ? (
                                    <button type="button" className={`spf-w note ${picked === id ? "on" : ""} ${HEBREW.test(s.name) ? "rtl" : ""}`} aria-expanded={picked === id} onClick={() => setPicked(picked === id ? null : id)}>
                                      {s.name}<svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d={LINE} pathLength={1} /></svg>
                                    </button>
                                  ) : <span className="spf-w">{s.name}</span>}
                                  {i < shown.length - 1 && <i aria-hidden="true">/</i>}
                                </span>
                                {" "}
                              </React.Fragment>
                            );
                          })}
                        </bdi></p>
                        <Fold open={Boolean(note)}>
                          {note && <p className="spf-tnote"><bdi><b>{note.name}</b>{note.note.startsWith("(") ? " " : ": "}{note.note}</bdi></p>}
                        </Fold>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Glide>
            {total > SKILLS_SHOWN && (
              <div className="spf-more-c">
                <button type="button" className="s-pill" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t("profile.less") : t("profile.more", { n: total - SKILLS_SHOWN })}</button>
                <Fold open={!all}>
                  <span className="spf-kicker">{held.map((g, i) => <React.Fragment key={g.group || i}>{i > 0 && ", "}<bdi>{g.group}</bdi> {g.n}</React.Fragment>)}</span>
                </Fold>
              </div>
            )}
          </>
        )}
      </Glide>
    </section>
  );
}

// ---------- the projects, as the home page's colour blocks ----------

// Line drawings in a 200 by 200 box, picked by what a project is about.
const DRAWINGS = {
  sparkle: ["M100 26 C104 70 118 90 172 100 C122 108 106 124 100 174 C94 126 80 110 28 100 C80 92 96 72 100 26 Z", "M160 30 L160 56 M147 43 L173 43"],
  nodes: ["M118 40 A18 18 0 1 1 82 40 A18 18 0 1 1 118 40 Z", "M62 152 A18 18 0 1 1 26 152 A18 18 0 1 1 62 152 Z", "M174 152 A18 18 0 1 1 138 152 A18 18 0 1 1 174 152 Z", "M91 56 L53 136", "M109 56 L147 136", "M62 152 L138 152"],
  cart: ["M20 42 L46 42 L66 130 L156 130 L174 68 L54 68", "M88 160 A10 10 0 1 1 68 160 A10 10 0 1 1 88 160 Z", "M154 160 A10 10 0 1 1 134 160 A10 10 0 1 1 154 160 Z"],
  chart: ["M30 28 L30 170 L174 170", "M62 170 L62 128", "M98 170 L98 104", "M134 170 L134 118", "M52 96 L90 66 L122 82 L168 40", "M146 38 L168 40 L166 62"],
  window: ["M26 46 L174 46 L174 156 L26 156 Z", "M26 74 L174 74", "M42 60 L43 60", "M56 60 L57 60", "M48 100 L110 100", "M48 124 L92 124", "M128 96 L154 96 L154 136 L128 136 Z"],
  camera: ["M28 70 L62 70 L74 50 L126 50 L138 70 L172 70 L172 156 L28 156 Z", "M128 112 A28 28 0 1 1 72 112 A28 28 0 1 1 128 112 Z", "M150 88 L151 88"],
};
type Drawn = keyof typeof DRAWINGS;
const DRAWN_BY: [RegExp, Drawn][] = [
  [/shop|store|price|supermarket|commerce|checkout|\bcart\b/i, "cart"],
  [/camera|vision|image|photo|video|\b3d\b|render|scene|sign.?language|gesture|webxr|webgpu/i, "camera"],
  [/algorithm|consensus|distributed|graph|network|protocol|compiler|decoder|telemetry/i, "nodes"],
  [/data|predict|model|forecast|statistic|analytic|accuracy|regression|learning|classif/i, "chart"],
  [/\bweb\b|site|\bapp\b|dashboard|react|frontend|platform|extension/i, "window"],
];
const drawingOf = (x: Profile["projects"][number], i: number): Drawn =>
  DRAWN_BY.find(([re]) => re.test(`${x.name} ${x.text}`))?.[1] ?? (["sparkle", "nodes", "window", "chart"] as Drawn[])[i % 4];
const Drawing = ({ kind }: { kind: Drawn }) => (
  <svg className={`s-draw spf-draw-${kind}`} viewBox="0 0 200 200" aria-hidden="true">{DRAWINGS[kind].map((d) => <path key={d} d={d} />)}</svg>
);

function Projects({ ctx }: { ctx: Ctx }) {
  const { t } = useApp();
  const { p, editing, edit, dir } = ctx;
  const open = editing === PART.projects;
  const [sel, setSel] = useState<number | null>(null);
  const x = sel === null ? null : p.projects[sel] ?? null;
  const label = `${t("profile.edit")}: ${t("profile.parts.projects")}`;
  const cols = 4;
  return (
    <section id="spf-projects" className="spf-part" aria-labelledby="spf-projects-title">
      <div className="s-sec">
        <h2 id="spf-projects-title">{t("profile.parts.projects")}</h2>
        <div className="spf-acts">{p.projects.length > 0 && <span className="s-label">{count(p.projects.length, "serious.profile.projectsOne", "serious.profile.projectsMany", t)}</span>}<Pen label={label} on={open} onClick={() => edit(open ? null : PART.projects)} /></div>
      </div>
      <Glide k={open ? "edit" : "view"} fresh>
        {open ? <Editor ctx={ctx} part={PART.projects} /> : !p.projects.length ? <p className="s-empty">{t("profile.empty")}</p> : (
          <>
            <div className="s-cells spf-cells">
              {p.projects.map((pr, i) => {
                const link = pr.links.find((l) => safeUrl(l));
                const long = pr.text.length > 220 || pr.more.length > 0;
                return (
                  <div key={pr.name} style={{ "--i": i } as React.CSSProperties}>
                    <button type="button" className={`s-cell spf-cell ${CELL_TONES[i % CELL_TONES.length]} ${sel === i ? "sel" : ""}`} aria-expanded={sel === i} aria-controls="spf-pdetail" onClick={() => setSel(sel === i ? null : i)}>
                      <Drawing kind={drawingOf(pr, i)} />
                      <span className="s-cell-top"><span className="s-dot spf-num">{String(i + 1).padStart(2, "0")}</span><span className="spf-tag">{link ? host(link) : t("serious.profile.noLink")}</span></span>
                      <span className="spf-cell-foot">
                        <span className="spf-cell-title" role="heading" aria-level={3} dir="auto">{pr.name}</span>
                        {pr.text && <span className="s-cell-meta spf-meta" dir="auto">{pr.text}</span>}
                        {long && <span className="spf-cm">{sel === i ? t("profile.less") : t("profile.more", { n: pr.more.length || 1 })}</span>}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
            <Fold open={Boolean(x)}>
              {x && sel !== null && (
                <div id="spf-pdetail" className="spf-detail spf-pdetail" style={{ "--at": `${(((sel % cols) + 0.5) / cols) * 100}%` } as React.CSSProperties}>
                  <Glide k={String(sel)} fresh>
                    <div className="spf-detail-grid">
                      <div>
                        <span className="s-dot spf-num">{String(sel + 1).padStart(2, "0")}</span>
                        <p className="spf-dt"><bdi>{x.name}</bdi></p>
                        {x.links.filter((l) => safeUrl(l)).length > 0 && (
                          <ul className="spf-links">
                            {x.links.filter((l) => safeUrl(l)).map((l) => <li key={l}><a href={l} target="_blank" rel="noopener noreferrer"><Icon name="link" /><span dir="ltr">{short(l)}</span></a></li>)}
                          </ul>
                        )}
                        <div className="spf-dacts">
                          <button type="button" className="s-pill spf-sm spf-pen" onClick={() => edit(PART.projects)}><Icon name="edit" />{label}</button>
                          <button type="button" className="spf-round spf-x" aria-label={t("serious.profile.closeDetail")} onClick={() => setSel(null)}><Icon name="close" /><span className="spf-tip" aria-hidden="true">{t("serious.profile.closeDetail")}</span></button>
                        </div>
                      </div>
                      <div className="spf-dbody" dir={dir}>
                        {x.text && <p className="spf-topics-big" dir="auto">{x.text}</p>}
                        {x.more.length > 0 && <ul className="spf-bul">{x.more.map((m, i) => <li key={i} dir="auto">{m}</li>)}</ul>}
                      </div>
                    </div>
                  </Glide>
                </div>
              )}
            </Fold>
          </>
        )}
      </Glide>
    </section>
  );
}

// ---------- the rest: awards, publications, references and the parts with no view of their own ----------

type Col = { id: string; part: string; title: string; list?: string[]; markdown?: string };

function Rest({ ctx }: { ctx: Ctx }) {
  const { t } = useApp();
  const { p, editing } = ctx;
  const cols: Col[] = [
    ...(["awards", "publications", "references"] as const).filter((k) => p[k].length).map((k) => ({ id: k, part: PART[k], title: t(`profile.parts.${k}`), list: p[k] })),
    ...p.others.map((o) => ({ id: `other-${o.title.replace(/\W+/g, "-").toLowerCase()}`, part: o.title, title: o.title, markdown: o.markdown })),
  ];
  if (!cols.length) return null;
  // The column being edited widens, the others giving it room (four at most in a row; more go on in rows of three).
  const tracks = cols.length <= 4 ? cols.map((c) => (c.part === editing ? "minmax(0, 1.7fr)" : "minmax(0, 1fr)")).join(" ") : undefined;
  return (
    <section id="spf-rest" className="spf-part" aria-labelledby="spf-rest-title">
      <div className="s-sec"><h2 id="spf-rest-title">{t("serious.profile.rest")}</h2></div>
      <div className={`spf-rest ${tracks ? "" : "many"}`} style={tracks ? { gridTemplateColumns: tracks } : undefined}>
        {cols.map((c) => <RestCol key={c.id} col={c} ctx={ctx} />)}
      </div>
    </section>
  );
}

function RestCol({ col, ctx }: { col: Col; ctx: Ctx }) {
  const { t } = useApp();
  const open = ctx.editing === col.part;
  const other = col.markdown !== undefined;
  return (
    <div id={`spf-${col.id}`} className="spf-col">
      <div className="spf-rh">
        <h3>{other ? <bdi>{col.title}</bdi> : col.title}</h3>
        <Pen small label={`${t("profile.edit")}: ${col.title}`} on={open} onClick={() => ctx.edit(open ? null : col.part)} />
      </div>
      <Glide k={open ? "edit" : "view"} fresh>
        {open ? <>{other && <p className="spf-colnote">{t("serious.profile.otherNote")}</p>}<Editor ctx={ctx} part={col.part} /></>
          : col.list ? <ul className="spf-list">{col.list.map((x, i) => <li key={i}><bdi>{x}</bdi></li>)}</ul>
          : <OtherText markdown={col.markdown ?? ""} />}
      </Glide>
    </div>
  );
}

// A part with no view of its own, as the file writes it, its first lines and the rest on asking.
function OtherText({ markdown }: { markdown: string }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 2);
  }, [markdown, open]);
  const lines = markdown.split("\n").filter((l) => l.trim()).length;
  return (
    <>
      <Glide k={String(open)}>
        <div ref={box} className={`spf-other ${open ? "" : "clamp"} ${long ? "long" : ""}`}><Markdown src={markdown} className="md" dir="auto" /></div>
      </Glide>
      {(long || open) && (
        <button type="button" className="spf-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t("profile.less") : t("profile.more", { n: lines })}<Icon name="down" />
        </button>
      )}
    </>
  );
}
