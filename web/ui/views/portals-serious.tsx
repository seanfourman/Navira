// The portals page in the serious design (Sean 2026-11-27, option o2 of the boards in user/mockups/navira-redesign:
// "ארבעה תאים, מדף אחד"). It opens as the home page does: the date and the note that every change saves itself, a
// very large thin heading, the counts in grey at one side and "check now" as the next step at the other. Under it,
// four cells in flat colours, as on the home page, are the doors: job sites, recruiting platforms, employers, posts
// and groups. A cell picked opens its shelf below, and only that one: the places as tiles between thin rules, each
// with how it is covered, its last check, a link to open it and its switch. On the employers' shelf the list of
// industries both chooses where to search (the circle) and moves between them (the row), under the setting for
// employers outside high-tech. At the foot, always there, the user's own portals and the form to add one. The same
// settings, calls and rules as the cute page (views/portals.tsx); its look is public/serious-portals.css.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { SaveNote, useAutoSave } from "../autosave";
import { api, External, goTo, Icon } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { useMore } from "../more";
import { employerName, employersToRead, INDUSTRIES, portalOn, PORTALS, webPortals, type How, type OwnPortal, type Portal } from "../../portals";
import { DISCOVERED, EMPLOYERS_STEP, type Check, type Update } from "./portals";

type Group = "boards" | "platforms" | "employers" | "community";
type T = ReturnType<typeof useApp>["t"];
// How a place is covered as the page says it: a Telegram channel is read on the daily run rather than searched.
type Cover = How | "channel";
type Status = { kind: string; tone: string; text: React.ReactNode };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// How long what is going takes to fade before what comes takes its place, and an own portal to fold away; they match
// .out and spo-collapse in serious-portals.css.
const OUT_MS = 180;
const REMOVE_MS = 320;
const COVERS: Cover[] = ["search", "read", "web", "channel", "link"];
const coverOf = (p: Portal): Cover => (p.channel ? "channel" : p.how);

// The employers of each industry, and the industries outside high-tech, which the low-tech setting turns off.
const IN_INDUSTRY = new Map(INDUSTRIES.map((i) => [i.id as string, PORTALS.filter((p) => p.kind === "employer" && p.industry === i.id)]));
const LOW_TECH = new Set(PORTALS.filter((p) => p.kind === "employer" && p.lowTech).map((p) => p.industry as string));

// The line drawings in the cells, loose strokes in a 200 by 200 box, as the home page's: a board with lines, a stack of
// layers, a building and two bubbles (the home page's own, with its move, serious.css).
const DRAW = {
  board: ["M40 44 C80 41 120 41 160 44 C162 84 162 124 160 164 C120 167 80 167 40 164 C38 124 38 84 40 44 Z", "M64 78 L136 78", "M64 104 L136 104", "M64 130 L110 130"],
  layers: ["M100 36 C124 48 146 60 170 72 C146 84 124 96 100 108 C76 96 54 84 30 72 C54 60 76 48 100 36 Z", "M30 104 C54 116 76 128 100 140 C124 128 146 116 170 104", "M30 136 C54 148 76 160 100 172 C124 160 146 148 170 136"],
  building: ["M46 170 L46 42 C70 40 94 40 118 42 L118 170", "M118 90 C134 88 148 88 160 90 L160 170", "M28 170 C80 168 126 168 176 170", "M68 70 L96 70", "M68 98 L96 98", "M68 126 L96 126", "M134 118 L144 118", "M134 142 L144 142"],
  chat: ["M30 56 C70 50 112 52 128 60 C134 84 132 104 124 116 C96 120 74 120 58 118 L36 138 L42 114 C32 104 28 82 30 56 Z", "M142 84 C158 86 170 90 172 98 C176 118 174 136 168 146 L176 168 L156 152 C134 156 116 154 102 146"],
};
const SPARK = "M100 26 C104 70 118 90 172 100 C122 108 106 124 100 174 C94 126 80 110 28 100 C80 92 96 72 100 26 Z";
const ARROW = <svg viewBox="0 0 26 14" aria-hidden="true"><path d="M1 7 H24 M18 1.5 L24.5 7 L18 12.5" /></svg>;
const OUT = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 L12 4 M5.5 4 H12 V10.5" /></svg>;
const TICK = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" pathLength={1} /></svg>;

function Draw({ kind }: { kind: keyof typeof DRAW }) {
  return (
    <svg className={`s-draw ${kind === "chat" ? "s-draw-chat" : `spo-draw-${kind}`}`} viewBox="0 0 200 200" aria-hidden="true">
      {DRAW[kind].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

function Toggle({ on, label, small, onClick }: { on: boolean; label: string; small?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`spo-toggle ${small ? "sm" : ""}`} onClick={onClick} />;
}

// A text with a link's start in it (https://), that start kept in its own direction so its colon and slashes stay
// after it in a right to left line.
function WithLink({ text }: { text: string }) {
  const parts = text.split("https://");
  return <>{parts.map((part, i) => <React.Fragment key={i}>{i > 0 && <bdi dir="ltr">https://</bdi>}{part}</React.Fragment>)}</>;
}

// What shows, for a value that changes: the old one fades out first (leaving), then the new one comes in, and the box
// they are in (ref) grows or shrinks to the new one's height rather than jumping to it.
function useSwap<V>(value: V) {
  const [shown, setShown] = useState(value);
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  useEffect(() => {
    if (Object.is(value, shown)) { setLeaving(false); return; }
    if (shown === null || still()) { setShown(value); setLeaving(false); return; }
    setLeaving(true);
    const timer = setTimeout(() => {
      from.current = ref.current?.offsetHeight ?? null;
      setShown(value);
      setLeaving(false);
    }, OUT_MS);
    return () => clearTimeout(timer);
  }, [value, shown]);
  useLayoutEffect(() => {
    const el = ref.current, before = from.current;
    from.current = null;
    if (!el || before === null) return;
    const after = el.offsetHeight;
    if (Math.abs(after - before) > 4) {
      el.animate([{ height: `${before}px`, overflow: "hidden" }, { height: `${after}px`, overflow: "hidden" }], { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    }
  }, [shown]);
  return { shown, leaving, ref };
}

// A place's last check (as checkLine in portals.tsx), the new jobs in it in green.
function checkStatus(check: Check | undefined, t: T): Status {
  if (!check) return { kind: "never", tone: "", text: t("portals.never") };
  const days = Math.max(0, Math.round((Date.now() - Date.parse(check.checked)) / 86_400_000));
  const when = days === 0 ? t("portals.today") : days === 1 ? t("portals.yesterday") : t("portals.daysAgo", { n: days });
  if (check.error) return { kind: "failed", tone: "bad", text: t("portals.failed", { when }) };
  if (!check.found) return { kind: "none", tone: "", text: t("portals.none", { when }) };
  const line = check.found === 1 ? t("serious.portals.foundOne", { when }) : t("portals.found", { when, found: check.found });
  if (!check.kept) return { kind: "found", tone: "", text: line };
  return { kind: "kept", tone: "", text: <>{line}, <b>{check.kept === 1 ? t("serious.portals.newOne") : t("serious.portals.newMany", { n: check.kept })}</b></> };
}

// The last check of any place, for the line under the heading: today or yesterday with its hour, or how long ago.
function lastCheck(checks: Record<string, Check>, t: T, lang: string) {
  const at = Object.values(checks).reduce((max, c) => Math.max(max, Date.parse(c.checked) || 0), 0);
  if (!at) return t("serious.portals.lastNever");
  const then = new Date(at), now = new Date();
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(now) - day(then)) / 86_400_000);
  const time = then.toLocaleTimeString(lang === "he" ? "he-IL" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  return days <= 0 ? t("serious.portals.lastToday", { time }) : days === 1 ? t("serious.portals.lastYesterday", { time }) : t("serious.portals.lastDays", { n: days });
}

// A name in a line of the page's direction: one with letters of the page's own script as it is, any other inside
// <bdi>, so an English name sits at the page's side and a Hebrew one with an English word in it ("HireMe ג'וניורים")
// still reads from the right.
const named = (text: string, lang: string) => ((lang === "he") === /[֐-׿]/.test(text) ? text : <bdi>{text}</bdi>);

// An address short enough for a tile: its host without www, and its path when it has one.
function shortUrl(url: string) {
  try {
    const at = new URL(url);
    const path = at.pathname.replace(/\/$/, "");
    return at.hostname.replace(/^www\./, "") + path;
  } catch {
    return url;
  }
}

// The industry the employers' shelf shows first: the first one chosen, or high-tech.
const firstView = (d: any) => INDUSTRIES.find((i) => (d?.industries ?? []).includes(i.id))?.id ?? "hightech";

export function PortalsSerious() {
  const { s, t, lang, refresh, loaded, err, say } = useApp();
  const [draft, setDraft] = useState<any>(() => (loaded ? structuredClone(s.settings) : null));
  const [checks, setChecks] = useState<Record<string, Check>>({});
  // The companies the daily search found on the recruiting platforms (discover.ts), read like the list's own.
  const [found, setFound] = useState<Portal[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState({ name: "", url: "", kind: "page" as OwnPortal["kind"] });
  // A link that isn't one, and how many tries so, for its line to shake again at each.
  const [badUrl, setBadUrl] = useState(false);
  const [tries, setTries] = useState(0);
  // Own portals folding away before they go.
  const [removing, setRemoving] = useState<string[]>([]);
  // The cell picked, and on the employers' shelf the industry shown ("all", one of INDUSTRIES, or DISCOVERED).
  const [group, setGroup] = useState<Group>("employers");
  const [view, setView] = useState<string | null>(() => (loaded ? firstView(s.settings) : null));
  // Saves gone through, so the tick by "every change saves itself" draws itself again with each.
  const [saves, setSaves] = useState(0);
  useEffect(() => { if (!draft && loaded) setDraft(structuredClone(s.settings)); }, [loaded, s.settings]);
  useEffect(() => { if (draft && view === null) setView(firstView(draft)); }, [draft]);
  useEffect(() => {
    api("portals").then((r) => { setChecks(r.checks ?? {}); setFound(r.found ?? []); setBusy(Boolean(r.busy)); }).catch(() => {});
  }, []);
  const saving = useAutoSave(draft, async (next) => {
    await api("settings", { ...next, language: lang });
    await refresh();
  }, { ready: Boolean(draft) });
  useEffect(() => { if (saving === "saved") setSaves((n) => n + 1); }, [saving]);
  const shelf = useSwap(group);
  const main = useSwap(view);
  const pending = useSwap(busy);
  // The employers the shelf shows, a part at a time as today's list (ui/more.tsx), and more at once from the link
  // under them (extra parts).
  const shownView = main.shown;
  const viewList: (readonly [string, Portal])[] = shownView === "all"
    ? [...INDUSTRIES.flatMap((i) => IN_INDUSTRY.get(i.id)!.map((p) => [i.id, p] as const)), ...found.map((p) => [DISCOVERED, p] as const)]
    : shownView === DISCOVERED ? found.map((p) => [DISCOVERED, p] as const)
    : shownView ? (IN_INDUSTRY.get(shownView) ?? []).map((p) => [shownView, p] as const) : [];
  const at = useMore(viewList.length, EMPLOYERS_STEP, shownView);
  const [extra, setExtra] = useState<{ view: string | null; n: number }>({ view: null, n: 0 });
  const shownCount = Math.min(viewList.length, at.shown + (extra.view === shownView ? extra.n : 0) * EMPLOYERS_STEP);

  if (!draft) return <div className="spo"><div className="spo-hero"><h1>{t("serious.portals.title")}</h1></div></div>;

  const update: Update = (fn) => setDraft((d: any) => { const next = structuredClone(d); fn(next); return next; });
  const picks = { industries: draft.industries ?? [], lowTech: draft.lowTech !== false, portals: draft.portals ?? { off: [], mine: [] } };
  const off: string[] = picks.portals.off;
  const mine: OwnPortal[] = picks.portals.mine;
  const toggle = (id: string) => () => update((d) => {
    d.portals ??= { off: [], mine: [] };
    const now: string[] = d.portals.off ?? [];
    d.portals.off = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  });
  const name = (p: Portal) => (p.kind === "employer" ? employerName(p, lang) : lang === "he" ? p.he : p.en);
  const industryName = (id: string) => INDUSTRIES.find((i) => i.id === id)?.[lang] ?? id;

  const boards = PORTALS.filter((p) => p.kind === "board");
  const platforms = PORTALS.filter((p) => p.kind === "platform");
  const community = PORTALS.filter((p) => p.kind === "community");
  const employerCount = PORTALS.filter((p) => p.kind === "employer").length + found.length;
  const counts = {
    search: boards.filter((p) => p.how === "search" && portalOn(p, picks)).length,
    read: employersToRead(picks).length + found.filter((p) => portalOn(p, picks)).length + mine.filter((p) => p.kind === "page" && !off.includes(p.id)).length,
    web: webPortals(picks).length,
  };
  const today = new Date().toLocaleDateString(lang === "he" ? "he-IL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });

  // A place's line under its name: switched off, faded by the settings (the reason), its note, its last check, or
  // where it is.
  const status = (p: Portal): Status => {
    if (p.how !== "link" && off.includes(p.id)) {
      return { kind: "off", tone: "", text: t(p.how === "read" || p.channel ? "serious.portals.offRead" : p.how === "search" ? "serious.portals.offSearch" : "serious.portals.offWeb") };
    }
    if (p.lowTech && !picks.lowTech) return { kind: "low", tone: "why", text: t("serious.portals.whyLowTech") };
    if (p.kind === "employer" && picks.industries.length && !picks.industries.includes(p.industry)) return { kind: "industry", tone: "why", text: t("portals.notIndustry") };
    if (p.note) return { kind: "note", tone: "", text: p.note[lang] };
    if (p.how === "read") return checkStatus(checks[p.id], t);
    if (p.how === "link") return { kind: "link", tone: "", text: t(p.kind === "community" ? "serious.portals.groupOnly" : "serious.portals.linkOnly") };
    return { kind: "site", tone: "site", text: <bdi dir="ltr">{p.site ?? shortUrl(p.url)}</bdi> };
  };
  // A place as a tile: its name and switch, how it is covered, its line, and the link to open it. One the system
  // doesn't go to now is faded.
  const tile = (p: Portal, i: number) => {
    const cover = coverOf(p);
    const st = status(p);
    return (
      <li key={p.id} className={`spo-tile ${portalOn(p, picks) ? "" : "off"}`} style={{ "--k": Math.min(i % EMPLOYERS_STEP, 12) } as React.CSSProperties}>
        <div className="spo-t-top">
          <span className="spo-co">{named(name(p), lang)}</span>
          {p.how !== "link" && <Toggle small on={!off.includes(p.id)} label={t("portals.follow", { name: name(p) })} onClick={toggle(p.id)} />}
        </div>
        <span className={`spo-how ${cover}`}>{t(`serious.portals.how.${cover}`)}</span>
        <span key={st.kind} className={`spo-st ${st.tone}`}>{st.text}</span>
        <External url={p.url} className="spo-open">{t("portals.open")}{OUT}</External>
      </li>
    );
  };

  const pick = (g: Group) => {
    setGroup(g);
    // On a narrow screen the shelf may be out of sight under the cells: brought up to where it starts.
    const el = shelf.ref.current;
    if (el && el.getBoundingClientRect().top > innerHeight - 80) el.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
  };
  const check = async () => {
    setBusy(true);
    try {
      const session = await api("portals/scan", {});
      await refresh();
      goTo(`/chat/${session.id}`);
    } catch (e) {
      say(err(e), "worried");
      setBusy(false);
    }
  };
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    let url = "";
    try { url = new URL(adding.url.trim()).href; } catch { /* not a link */ }
    if (!/^https?:\/\//.test(url)) { setBadUrl(true); setTries((n) => n + 1); return; }
    setBadUrl(false);
    const id = `own-${Math.random().toString(36).slice(2, 10)}`;
    const entry: OwnPortal = { id, name: adding.name.trim() || new URL(url).hostname.replace(/^www\./, ""), url, kind: adding.kind };
    update((d) => {
      d.portals ??= { off: [], mine: [] };
      d.portals.mine = [...(d.portals.mine ?? []), entry];
    });
    setAdding({ name: "", url: "", kind: adding.kind });
  };
  const drop = (id: string) => update((d) => {
    d.portals.mine = d.portals.mine.filter((x: OwnPortal) => x.id !== id);
    d.portals.off = d.portals.off.filter((x: string) => x !== id);
  });
  const remove = (id: string) => {
    if (still()) { drop(id); return; }
    setRemoving((r) => [...r, id]);
    setTimeout(() => { drop(id); setRemoving((r) => r.filter((x) => x !== id)); }, REMOVE_MS);
  };

  // The four doors.
  const byCover = (list: Portal[], c: Cover) => list.filter((p) => coverOf(p) === c).length;
  const boardsOff = boards.filter((p) => !portalOn(p, picks)).length;
  const boardsMeta = `${t("serious.portals.boardsMeta", { search: byCover(boards, "search"), read: byCover(boards, "read"), web: byCover(boards, "web"), link: byCover(boards, "link") })}${boardsOff ? ` ${boardsOff === 1 ? t("serious.portals.offOne") : t("serious.portals.offMany", { n: boardsOff })}` : ""}`;
  const [beforeNames, afterNames] = String(t("serious.portals.platformsMeta", { names: "\u0000" })).split("\u0000");
  const chosen = picks.industries.length;
  const employersMeta = `${chosen ? t("serious.portals.indChosen", { n: INDUSTRIES.length, chosen }) : t("serious.portals.indAll", { n: INDUSTRIES.length })}${found.length ? `, ${t("serious.portals.foundMore", { n: found.length })}` : ""}.`;
  const communityMeta = t("serious.portals.communityMeta", { channels: byCover(community, "channel"), posts: byCover(community, "web"), groups: byCover(community, "link") });
  const doors: { id: Group; tone: string; drawing: keyof typeof DRAW; label: string; big: number; title: string; meta: React.ReactNode; metaKey: string }[] = [
    { id: "boards", tone: "s-black", drawing: "board", label: t("portals.boards"), big: boards.length, title: t("serious.portals.boardsTitle"), meta: boardsMeta, metaKey: boardsMeta },
    { id: "platforms", tone: "s-yellow light", drawing: "layers", label: t("portals.platforms"), big: platforms.length, title: t("portals.platforms"),
      meta: <>{beforeNames}<bdi>{platforms.slice(0, 3).map((p) => p.en).join(", ")}</bdi>{afterNames}</>, metaKey: "platforms" },
    { id: "employers", tone: "s-blue", drawing: "building", label: t("portals.employers"), big: employerCount, title: t("portals.employers"), meta: employersMeta, metaKey: employersMeta },
    { id: "community", tone: "s-green", drawing: "chat", label: t("portals.community"), big: community.length, title: t("portals.community"), meta: communityMeta, metaKey: communityMeta },
  ];
  const shelfOf: Record<Group, { title: string; count: number; note: string; list: Portal[] }> = {
    boards: { title: t("portals.boards"), count: boards.length, note: t("portals.boardsNote"), list: boards },
    platforms: { title: t("portals.platforms"), count: platforms.length, note: t("portals.platformsNote"), list: platforms },
    employers: { title: t("portals.employers"), count: employerCount, note: t("portals.employersNote"), list: [] },
    community: { title: t("portals.community"), count: community.length, note: t("portals.communityNote"), list: community },
  };
  const open = shelfOf[shelf.shown];

  // A shelf of sites, platforms or groups: how each kind is covered at its side, the tiles in that order.
  const plainShelf = (list: Portal[]) => {
    const sorted = [...list].sort((a, b) => COVERS.indexOf(coverOf(a)) - COVERS.indexOf(coverOf(b)));
    return (
      <div className="spo-shelf spo-plain">
        <aside className="spo-idx">
          <span className="spo-kicker">{t("serious.portals.legend")}</span>
          <ul className="spo-legend">
            {COVERS.filter((c) => byCover(list, c)).map((c) => (
              <li key={c}>
                <span className="spo-legend-top"><span className={`spo-how ${c}`}>{t(`serious.portals.how.${c}`)}</span><span className="spo-n">{byCover(list, c)}</span></span>
                <span className="spo-legend-note">{t(`serious.portals.howNote.${c}`)}</span>
              </li>
            ))}
          </ul>
        </aside>
        <div className="spo-main"><ul className="spo-tiles">{sorted.map(tile)}</ul></div>
      </div>
    );
  };

  // The employers' shelf: the low-tech setting and the industries at its side, the industry shown in the rest.
  const none = !picks.industries.length;
  const readNow = (id: string) => (none || picks.industries.includes(id)) && (picks.lowTech || !LOW_TECH.has(id));
  const industryLabel = (id: string) => {
    const n = IN_INDUSTRY.get(id)?.length ?? 0;
    if (!picks.lowTech && LOW_TECH.has(id)) return { tone: "why", text: t("serious.portals.notRead", { n }) };
    if (picks.industries.includes(id)) return { tone: "search", text: t("serious.portals.chosen", { n }) };
    if (none) return { tone: "search", text: t("serious.portals.searched", { n }) };
    return { tone: "link", text: t("serious.portals.notChosen", { n }) };
  };
  const pickIndustry = (id: string) => update((d) => {
    const now: string[] = d.industries ?? [];
    d.industries = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  });
  const lowTechLine = !picks.lowTech ? t("serious.portals.lowTechOff") : none ? t("serious.portals.lowTechOnAll") : t("serious.portals.lowTechOnSome");
  const head = shownView === "all"
    ? { title: t("serious.portals.allEmployers"), label: { tone: "read", text: t("serious.portals.employers", { n: employerCount }) }, note: t("serious.portals.allNote") }
    : shownView === DISCOVERED
      ? { title: t("portals.discovered"), label: { tone: "read", text: t("serious.portals.companies", { n: found.length }) }, note: t("portals.discoveredNote") }
      : shownView ? { title: industryName(shownView), label: industryLabel(shownView), note: t(`serious.portals.ind.${shownView}`) } : null;
  const left = viewList.length - shownCount;
  const employersShelf = (
    <>
      <div className={`spo-warn ${picks.lowTech ? "" : "open"}`} aria-hidden={picks.lowTech}>
        <div>
          <div className="spo-warn-box">
            <Draw kind="building" />
            <p><b>{t("portals.lowTechIsOff")}</b><span>{t("serious.portals.warnSub")}</span></p>
            <button type="button" className="s-pill spo-ink" tabIndex={picks.lowTech ? -1 : 0} onClick={() => update((d) => { d.lowTech = true; })}>{t("portals.turnOn")}</button>
          </div>
        </div>
      </div>
      <div className="spo-shelf">
        <aside className="spo-idx">
          <div className="spo-lt">
            <div className="spo-lt-top">
              <span className="s-label">{t("settings.lowTech")}</span>
              <Toggle on={picks.lowTech} label={t("settings.lowTech")} onClick={() => update((d) => { d.lowTech = !picks.lowTech; })} />
            </div>
            <span key={lowTechLine} className="spo-st">{t("serious.portals.lowTechShort")} {lowTechLine}</span>
          </div>
          <span className="spo-kicker spo-idx-k">{t("serious.portals.industriesKicker")}</span>
          <ul className="spo-inds">
            <li className={`spo-ind all ${view === "all" ? "view" : ""}`}>
              <button type="button" className="spo-tick" aria-pressed={none} aria-label={t("serious.portals.searchAll")} onClick={() => update((d) => { d.industries = []; })}>{TICK}</button>
              <button type="button" className="spo-ind-view" aria-current={view === "all" ? "true" : undefined} onClick={() => setView("all")}>
                <span>{t("serious.portals.allEmployers")}</span><span className="spo-n">{employerCount}</span>
              </button>
            </li>
            {INDUSTRIES.map((i) => {
              const on = picks.industries.includes(i.id);
              return (
                <li key={i.id} className={`spo-ind ${view === i.id ? "view" : ""} ${readNow(i.id) ? "" : "dim"}`}>
                  <button type="button" className={`spo-tick ${none ? "implied" : ""}`} aria-pressed={on} aria-label={t("serious.portals.searchIn", { name: i[lang] })} onClick={() => pickIndustry(i.id)}>{TICK}</button>
                  <button type="button" className="spo-ind-view" aria-current={view === i.id ? "true" : undefined} onClick={() => setView(i.id)}>
                    <span>{i[lang]}</span><span className="spo-n">{IN_INDUSTRY.get(i.id)!.length}</span>
                  </button>
                </li>
              );
            })}
            {found.length > 0 && (
              <li className={`spo-ind found ${view === DISCOVERED ? "view" : ""}`}>
                <span className="spo-spark" aria-hidden="true"><svg viewBox="0 0 200 200"><path d={SPARK} /></svg></span>
                <button type="button" className="spo-ind-view" aria-current={view === DISCOVERED ? "true" : undefined} onClick={() => setView(DISCOVERED)}>
                  <span>{t("portals.discovered")}</span><span className="spo-n">{found.length}</span>
                </button>
              </li>
            )}
          </ul>
          <p className="spo-st spo-idx-note">{t("serious.portals.idxNote")}</p>
        </aside>
        <div className="spo-main" ref={main.ref}>
          {head && (
            <div key={shownView} className={`spo-main-in ${main.leaving ? "out" : ""}`}>
              <div className="spo-main-head">
                <h3>{head.title}</h3>
                <span key={head.label.text} className={`spo-how ${head.label.tone}`}>{head.label.text}</span>
              </div>
              <p className="spo-text">{head.note}</p>
              {shownView === "all" ? (
                [...INDUSTRIES.map((i) => i.id as string), DISCOVERED].map((g) => {
                  const here = viewList.slice(0, shownCount).map(([group, p], i) => [group, p, i] as const).filter(([group]) => group === g);
                  if (!here.length) return null;
                  const all = g === DISCOVERED ? found.length : IN_INDUSTRY.get(g)!.length;
                  return (
                    <div key={g} className="spo-grp-wrap">
                      <div className="spo-grp">
                        <span className="s-label">{g === DISCOVERED ? t("portals.discovered") : industryName(g)}</span>
                        <span className="spo-kicker">{t(g === DISCOVERED ? "serious.portals.companies" : "serious.portals.employers", { n: all })}</span>
                      </div>
                      {g === DISCOVERED && <p className="spo-text spo-grp-note">{t("portals.discoveredNote")}</p>}
                      <ul className="spo-tiles">{here.map(([, p, i]) => tile(p, i))}</ul>
                    </div>
                  );
                })
              ) : (
                <ul className="spo-tiles">{viewList.slice(0, shownCount).map(([, p], i) => tile(p, i))}</ul>
              )}
              {left > 0 && (
                <div className="spo-more">
                  <button type="button" className="s-next" onClick={() => setExtra({ view: shownView, n: (extra.view === shownView ? extra.n : 0) + 1 })}>
                    {shownView === "all" || shownView === DISCOVERED ? t("serious.portals.more", { n: left }) : t("serious.portals.moreIn", { n: left, name: industryName(shownView!) })}{ARROW}
                  </button>
                </div>
              )}
              <div ref={at.end} className="more-end" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="spo">
      <section className="spo-hero">
        <div className="spo-hero-top">
          <p className="s-label">{today}</p>
          {typeof saving === "object" ? <SaveNote state={saving} /> : (
            <span className={`spo-saved ${saving}`}><svg key={saves} viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" pathLength={1} /></svg>{t("serious.portals.saved")}</span>
          )}
        </div>
        <h1>{t("serious.portals.title")}</h1>
        <div className="spo-hero-row">
          <p className="s-hero-text">
            {[t("serious.portals.summaryRead", counts), t("serious.portals.summaryWeb", { web: counts.web, last: lastCheck(checks, t, lang) })].map((line: string) => <span key={line}>{line}</span>)}
          </p>
          <div className="spo-check" aria-live="polite">
            <p className="s-next-label">{t("serious.portals.checkLabel")}</p>
            {/* The label over it says it happens on every daily run too (today's note under the button). */}
            <div className="spo-check-slot" ref={pending.ref}>
              {pending.shown ? (
                <div key="busy" className={`spo-busy ${pending.leaving ? "out" : ""}`} role="status">
                  <FlowerLoader size={34} label={t("serious.portals.checking")} />
                </div>
              ) : (
                <button key="go" type="button" className={`s-next spo-go ${pending.leaving ? "out" : ""}`} disabled={busy} onClick={check}>{t("portals.check")}{ARROW}</button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="s-cells spo-cells" role="tablist" aria-label={t("serious.portals.doors")}>
        {doors.map((d) => {
          const sel = group === d.id;
          return (
            <div key={d.id} className={sel ? "spo-sel" : ""}>
              <button type="button" role="tab" aria-selected={sel} aria-controls="spo-shelf" className={`s-cell ${d.tone} spo-door`} onClick={() => pick(d.id)}>
                <Draw kind={d.drawing} />
                <div className="s-cell-top">
                  <span className="s-label s-tag" style={{ color: "inherit" }}><span className="s-tag-mark" aria-hidden="true">{OUT}</span>{d.label}</span>
                  <span className="s-go">{sel ? t("serious.portals.shownBelow") : t("serious.portals.open")}</span>
                </div>
                <div>
                  <span className="spo-big">{d.big}</span>
                  <h3>{d.title}</h3>
                  <p key={d.metaKey} className="s-cell-meta spo-meta">{d.meta}</p>
                </div>
              </button>
              <span className="spo-bar" aria-hidden="true" />
            </div>
          );
        })}
      </div>

      <div id="spo-shelf" role="tabpanel" className="spo-shelf-wrap" ref={shelf.ref}>
        <div key={shelf.shown} className={`spo-shelf-in ${shelf.leaving ? "out" : ""}`}>
          <div className="spo-shelf-head">
            <div><span className="spo-kicker">{t("serious.portals.shelfKicker")}</span><h2>{open.title}<span className="spo-cnt">{open.count}</span></h2></div>
            <p className="spo-text">{open.note}</p>
          </div>
          {shelf.shown === "employers" ? employersShelf : plainShelf(open.list)}
        </div>
      </div>

      <div className="spo-shelf-head spo-mine-head">
        <div><span className="spo-kicker">{t("serious.portals.mineKicker")}</span><h2>{t("portals.mine")}<span key={mine.length} className="spo-cnt spo-cnt-new">{mine.length}</span></h2></div>
        <p className="spo-text">{t("portals.mineNote")}</p>
      </div>
      <div className="spo-mine">
        <div>
          <span className="s-label">{t("serious.portals.addLabel")}</span>
          <p className="spo-text">{t("serious.portals.addText")}</p>
          <ul className="spo-kinds-ex">
            {(["page", "group", "link"] as const).map((k) => (
              <li key={k}><span className={`spo-how ${k === "page" ? "read" : "link"}`}>{t(`portals.kinds.${k}`)}</span><span>{t(`serious.portals.kindNote.${k}`)}</span></li>
            ))}
          </ul>
        </div>
        <div>
          <ul className="spo-mrows">
            {mine.map((p, i) => {
              const page = p.kind === "page";
              const st: Status = page ? (off.includes(p.id) ? { kind: "off", tone: "", text: t("serious.portals.offRead") } : checkStatus(checks[p.id], t)) : { kind: p.kind, tone: "", text: t(`portals.kinds.${p.kind}`) };
              return (
                <li key={p.id} className={`spo-mrow ${removing.includes(p.id) ? "out" : ""} ${page && off.includes(p.id) ? "off" : ""}`} style={{ "--k": Math.min(i, 8) } as React.CSSProperties}>
                  <span>
                    <span className="spo-nm">{named(p.name, lang)}</span>
                    <span key={st.kind} className={`spo-st ${st.tone}`}>{st.text}</span>
                  </span>
                  <span className={`spo-how ${page ? "read" : "link"}`}>{t(page ? "serious.portals.how.page" : "serious.portals.how.link")}</span>
                  <span><External url={p.url} className="spo-open">{t("portals.open")}{OUT}</External></span>
                  {page ? <Toggle on={!off.includes(p.id)} label={t("portals.follow", { name: p.name })} onClick={toggle(p.id)} /> : <span />}
                  <button type="button" className="spo-x" aria-label={t("portals.remove", { name: p.name })} disabled={removing.includes(p.id)} onClick={() => remove(p.id)}>
                    <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" /></svg>
                  </button>
                </li>
              );
            })}
          </ul>
          {!mine.length && <p className="spo-empty">{t("serious.portals.mineEmpty")}</p>}
          <form className="spo-add" onSubmit={add} noValidate>
            <label className="spo-field">
              <span className="spo-lab">{t("portals.name")}</span>
              <input type="text" dir="auto" className="spo-input" placeholder={t("portals.namePlaceholder")} value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
            </label>
            <label className="spo-field">
              <span className="spo-lab">{t("portals.url")}</span>
              <input type="url" dir="ltr" className={`spo-input ${badUrl ? "err" : ""}`} placeholder="https://" aria-invalid={badUrl} value={adding.url}
                onChange={(e) => { setAdding({ ...adding, url: e.target.value }); setBadUrl(false); }} />
              <span key={tries} className={`spo-helper ${badUrl ? "err" : ""}`} role={badUrl ? "alert" : undefined}><WithLink text={t("serious.portals.urlHelp")} /></span>
            </label>
            <div className="spo-add-foot">
              <div className="spo-kinds" role="radiogroup" aria-label={t("portals.kind")}>
                <span className="spo-lab" aria-hidden="true">{t("portals.kind")}</span>
                {(["page", "group", "link"] as const).map((k) => (
                  <button key={k} type="button" role="radio" aria-checked={adding.kind === k} className={`s-pill ${adding.kind === k ? "on" : ""}`} onClick={() => setAdding({ ...adding, kind: k })}>{t(`portals.kinds.${k}`)}</button>
                ))}
              </div>
              <button type="submit" className="s-pill spo-ink" disabled={!adding.url.trim()}><Icon name="plus" />{t("portals.add")}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
