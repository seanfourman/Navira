// The settings page in the serious design (Sean 2026-11-27, option o5 "משפטים" of the boards in
// user/mockups/navira-redesign: "really loved it, not 100% there yet"). Every setting is a plain sentence, and what can
// be changed in it is a green word: a click opens a small popover of its choices under the word, anchored to it by a
// little point. Areas are marked in the colour of their rating, words switched off are struck through, and switches
// sit at the start of the sentence they turn on, the sentence greying while off. What does not fit a sentence (the
// recent runs, keys and passwords, the test buttons, notes) is in a margin column beside it.
//
// Polished from the board: the sentences are short and one to a line; each paragraph has a real heading in a column
// that stays in sight while it scrolls; the paragraphs are gathered under three chapter headings; only what can be
// changed is green (names and states that are only shown are ink, connected states small marks); and the popovers have
// room, a title, and a line on what the choice does.
//
// The draft and its saving are the cute screen's (useSettingsDraft in settings.tsx), the daily run's state its
// useAutomation, and every change goes into the same settings in the same way, so the two screens keep the same data.
import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES_ON, THEMES_ON, useApp } from "../app";
import type { SaveState } from "../autosave";
import { api, External, goTo, HEBREW, Icon } from "../kit";
import { FlowerLoader } from "../flower-loader";
import { AskButton } from "../ask";
import { HOME_COUNTS, HOME_DAYS, HOME_ORDERS, homeJobsFrom } from "../home-jobs";
import { fromList, listedRole, matchListed, ROLE_FIELDS, roleLabel, roleQuery, type Role } from "../../roles";
import { INDUSTRIES } from "../../portals";
import { readBase64 } from "./chat";
import {
  AI_IDS, AI_NAMES, areaName, COUNTRY_CODES, marketLabel, MAX_MARKETS, nextTime, regionName, RUN_TIMES, RUN_TIMES_ADVISED, TIERS,
  TRANSCRIPT_FILE, useAutomation, useSettingsDraft, type Automation, type LinkStep, type Sent,
} from "./settings";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// How long a popover takes to go (sset-pop-out in serious-settings.css).
const POP_OUT_MS = 180;

// The page's words, under serious.settings.
const useT = () => {
  const { t } = useApp();
  return (key: string, params?: Record<string, string | number>) => t(`serious.settings.${key}`, params);
};

// A sentence from its words: each {name} in it is the part of that name (a green word, a list, a switch), and a letter
// joined to one ("ב{list}") stays joined to it. Two parts with only a space between ("{bot} {state}", a name and its
// state) stay on one line.
function fill(template: unknown, parts: Record<string, React.ReactNode>) {
  const pieces = String(template).split(/\{(\w+)\}/);
  return pieces.map((piece, i) => <React.Fragment key={i}>{i % 2 ? parts[piece] : piece === " " && i > 0 && i < pieces.length - 1 ? " " : piece}</React.Fragment>);
}
// A list in a sentence, "a, b and c", each item under its key. latin: the item starts with Latin letters or a number,
// so a Hebrew "ו" before it gets a space ("ו Yokneam"), as the boards write a Hebrew letter before a Latin name; one
// that never breaks, so the letter never stays behind at the end of a line.
type Item = [key: string, node: React.ReactNode, latin?: boolean];
const NBSP = " ";
function listOf(items: Item[], and: string) {
  return items.map(([key, node, latin], i) => (
    <React.Fragment key={key}>{i === 0 ? null : i === items.length - 1 ? `${and}${latin && HEBREW.test(and) ? NBSP : ""}` : ", "}{node}</React.Fragment>
  ));
}
// A Hebrew letter before a name ("ב"), with that space when the name is in Latin letters.
const pre = (prefix: string, text: string) => (prefix && HEBREW.test(prefix) && !HEBREW.test(text.trim().charAt(0)) ? `${prefix}${NBSP}` : prefix);
const latin = (text: string) => !HEBREW.test(text.trim().charAt(0));
// A name in a sentence: in Latin letters it goes in its own direction, a little smaller, as Libre Baskerville sets
// them larger than Heebo sets Hebrew.
const Nm = ({ text }: { text: string }) => (HEBREW.test(text) ? <>{text}</> : <bdi className="sset-lat">{text}</bdi>);

// ---------- the popovers ----------

type Entry = { el: React.RefObject<HTMLElement>; render: () => React.ReactNode; label: string };
type Pops = {
  open: string; toggle: (id: string) => void; close: (back?: boolean) => void;
  entries: React.MutableRefObject<Record<string, Entry>>; root: React.RefObject<HTMLDivElement>;
};
const PopsCtx = createContext<Pops>(null as unknown as Pops);
const usePops = () => useContext(PopsCtx);

// A word that can be changed: green, with a dotted line under it, a highlighter's tint rising behind it under the
// pointer and while its popover is open. Its popover is pop, drawn under it; act does something at once instead (the
// + for another time). anchor: the popover points at that instead of the word, for words that share one (the
// industries) and may go while it is open. A new value fades in.
function Word({ id, label, pop, act, anchor, value, plus = false, expanded, className = "", onOpen, children }: {
  id: string; label: string; pop?: () => React.ReactNode; act?: () => void; anchor?: React.RefObject<HTMLElement>; value?: string;
  plus?: boolean; expanded?: boolean; className?: string; onOpen?: () => void; children: React.ReactNode;
}) {
  const p = usePops();
  const ref = useRef<HTMLSpanElement>(null);
  // Once its value has changed, each new value is drawn fading in (its own element, by the value); one never changed
  // never fades.
  const last = useRef(value);
  const changed = useRef(false);
  if (value !== last.current) { last.current = value; changed.current = true; }
  if (pop) p.entries.current[id] = { el: anchor ?? ref, render: pop, label };
  const open = Boolean(pop) && p.open === id;
  const go = () => {
    if (act) { act(); return; }
    if (!open) onOpen?.();
    p.toggle(id);
  };
  return (
    <span
      ref={ref} role="button" tabIndex={0} aria-haspopup={pop ? "dialog" : undefined} aria-expanded={pop ? open : expanded}
      aria-label={value !== undefined ? `${label}: ${value}` : label}
      className={`sset-w${plus ? " sset-plus" : ""}${open ? " open" : ""} ${className}`}
      onClick={go} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}
    >
      {plus && <Icon name="plus" />}
      <span key={value} className={`sset-wv${changed.current ? " new" : ""}`}>{children}</span>
    </span>
  );
}

// A word that is a switch of its own (how the alerts arrive): struck through while off, a line drawn across it as it
// goes off; a small label over it under the pointer says what a click does.
function Toggle({ on, onChange, label, children }: { on: boolean; onChange: (on: boolean) => void; label: string; children: React.ReactNode }) {
  const T = useT();
  const hint = T(`channelState.${on ? "on" : "off"}`, { name: label });
  return (
    <span role="switch" tabIndex={0} aria-checked={on} aria-label={hint} data-hint={hint} className={`sset-w sset-tog${on ? "" : " off"}`}
      onClick={() => onChange(!on)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(!on); } }}>
      {children}
    </span>
  );
}

// On or off, at the start of the sentence it turns on: a round track whose knob slides across, green while on.
function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="sset-sw" onClick={() => onChange(!on)}><i aria-hidden="true" /></button>;
}

// A connection's or a check's state: a small mark with a dot, green when it is fine, amber while it waits.
const State = ({ tone, children }: { tone: "on" | "wait" | "off" | "bad"; children: React.ReactNode }) => <span className={`sset-st ${tone}`}>{children}</span>;
const Soon = () => { const { t } = useApp(); return <span className="sset-soon">{t("common.soon")}</span>; };
// A line saying how an action went.
const Status = ({ status }: { status: [string, boolean] }) =>
  status[0] ? <p key={status[0]} className={`sset-status${status[1] ? " bad" : ""}`} role="status" dir="auto">{status[0]}</p> : null;
// The page scrolls in main in this design; elsewhere the document does.
const scroller = () => { const main = document.querySelector("main"); return main && main.scrollHeight > main.clientHeight ? main : document.scrollingElement; };
const goToPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
// A green link in a sentence or the margin to another paragraph, a word and a small arrow that moves the way it points.
const GoLink = ({ to, onClick, children }: { to?: string; onClick?: () => void; children: React.ReactNode }) => (
  <button type="button" className="sset-go" onClick={onClick ?? (() => to && goToPara(to))}>{children}<Icon name="onward" /></button>
);

type Pos = { left: number; top: number; caret: number };
// A popover: a sheet of paper in a thin ink rule with a soft shadow, under its word, its start level with the word's
// start, kept inside the window, its point at the word's middle. It rises out of its word, and as it goes it fades back
// into it (leaving, while its last content stays). Opened, the first thing to type in, or the choice in use, has the
// focus; one reaching past the window's foot brings itself into view.
function PopBox({ id, leaving }: { id: string; leaving: boolean }) {
  const p = usePops();
  const box = useRef<HTMLDivElement>(null);
  const kept = useRef<React.ReactNode>(null);
  const entry = p.entries.current[id];
  if (!leaving && entry) kept.current = entry.render();
  const [pos, setPos] = useState<Pos | null>(null);
  const [, tick] = useState(0);
  useLayoutEffect(() => {
    if (leaving) return;
    const root = p.root.current, el = box.current, anchor = p.entries.current[id]?.el.current;
    if (!root || !el || !anchor) return;
    // The word's last line, the one the popover hangs from.
    const lines = anchor.getClientRects();
    const a = lines[lines.length - 1] ?? anchor.getBoundingClientRect();
    const r = root.getBoundingClientRect();
    const w = el.offsetWidth, width = document.documentElement.clientWidth;
    const style = getComputedStyle(root);
    const rtl = style.direction === "rtl";
    // Inside the page's gutters where it fits, else 12 pixels from the window's sides.
    const lo = Math.max(12, r.left + parseFloat(style.paddingLeft)), hi = Math.min(width - 12, r.right - parseFloat(style.paddingRight));
    const [from, to] = hi - lo >= w ? [lo, hi] : [12, width - 12];
    const x = Math.max(from, Math.min(rtl ? a.right + 20 - w : a.left - 20, to - w));
    const next = { left: Math.round(x - r.left), top: Math.round(a.bottom - r.top + 16), caret: Math.round(Math.max(24, Math.min(w - 24, a.left + a.width / 2 - x))) };
    setPos((cur) => (cur && cur.left === next.left && cur.top === next.top && cur.caret === next.caret ? cur : next));
  });
  useEffect(() => {
    if (leaving) return;
    const again = () => tick((n) => n + 1);
    const watch = new ResizeObserver(again);
    if (box.current) watch.observe(box.current);
    if (p.root.current) watch.observe(p.root.current);
    addEventListener("resize", again);
    return () => { watch.disconnect(); removeEventListener("resize", again); };
  }, [leaving]);
  // Once it is placed and shown (hidden, nothing in it can take the focus).
  const seen = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!pos || seen.current || leaving || !el) return;
    seen.current = true;
    const first = el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>("input, textarea")
      ?? el.querySelector<HTMLElement>("[aria-checked='true']:not(:disabled)") ?? el.querySelector<HTMLElement>("button:not(:disabled), a[href]");
    first?.focus({ preventScroll: true });
    const over = el.getBoundingClientRect().bottom - (innerHeight - 24);
    if (over > 0) scroller()?.scrollBy({ top: over, behavior: still() ? "auto" : "smooth" });
  }, [pos]);
  return (
    <div ref={box} className={`sset-pop${leaving ? " out" : ""}`} role="dialog" aria-label={entry?.label}
      style={pos ? ({ left: pos.left, top: pos.top, "--caret": `${pos.caret}px` } as React.CSSProperties) : { left: 0, top: 0, visibility: "hidden" }}>
      {kept.current}
    </div>
  );
}

type Option = { value: string; label: React.ReactNode; disabled?: boolean; tone?: string };
// A popover's choices: its title, the choices as pills (the one in use green, an area's in its rating's colour), a
// line on what the choice does, and anything else under them (a quiet link to remove). A pick closes it.
function Choices({ kicker, value, options, onPick, note, extra }: {
  kicker: React.ReactNode; value: string; options: Option[]; onPick: (value: string) => void; note?: React.ReactNode; extra?: React.ReactNode;
}) {
  const p = usePops();
  return (
    <>
      <p className="sset-kicker">{kicker}</p>
      <div className="sset-choices" role="radiogroup">
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={o.disabled} dir="auto"
            className={`s-pill sset-pill${o.tone ? ` sset-tone sset-${o.tone}` : ""}`}
            onClick={() => { if (o.value !== value) onPick(o.value); p.close(true); }}>
            {o.tone && <i className="sset-dot" aria-hidden="true" />}{o.label}
          </button>
        ))}
      </div>
      {note && <p className="sset-pop-note">{note}</p>}
      {extra}
    </>
  );
}

// A popover with a box to type in, saved as it is typed; Enter closes it.
function TextPop({ kicker, value, onChange, placeholder, type = "text", dir, note, area = false }: {
  kicker: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; dir?: "ltr"; note?: React.ReactNode; area?: boolean;
}) {
  const p = usePops();
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter" && !(area && e.shiftKey)) { e.preventDefault(); p.close(true); } };
  return (
    <>
      <p className="sset-kicker">{kicker}</p>
      {area
        ? <textarea className="sset-in area" rows={3} dir={dir ?? (value ? "auto" : undefined)} value={value ?? ""} placeholder={placeholder} aria-label={kicker} onChange={(e) => onChange(e.target.value)} onKeyDown={enter} />
        : <input className="sset-in big" type={type} dir={dir ?? (value ? "auto" : undefined)} value={value ?? ""} placeholder={placeholder} aria-label={kicker} onChange={(e) => onChange(e.target.value)} onKeyDown={enter} />}
      {note && <p className="sset-pop-note">{note}</p>}
    </>
  );
}

// A popover for a number: less and more as round buttons at its sides, the number large between them to type in.
function StepPop({ kicker, value, min, max, step = 1, onChange, note }: { kicker: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; note?: React.ReactNode }) {
  const T = useT();
  const p = usePops();
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <>
      <p className="sset-kicker">{kicker}</p>
      <div className="sset-step">
        <button type="button" className="sset-round" aria-label={T("less")} disabled={value <= min} onClick={() => onChange(clamp(value - step))}><Icon name="minus" /></button>
        <input type="number" className="sset-in sset-num" dir="ltr" min={min} max={max} step={step} value={value || ""} aria-label={kicker}
          onChange={(e) => onChange(Number(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); p.close(true); } }} />
        <button type="button" className="sset-round" aria-label={T("more")} disabled={value >= max} onClick={() => onChange(clamp(value + step))}><Icon name="plus" /></button>
      </div>
      {note && <p className="sset-pop-note">{note}</p>}
    </>
  );
}

// A paragraph: its number and heading in a column that stays in sight while it scrolls, its sentences, and its margin.
function Para({ id, n, name, side, children }: { id: string; n: number; name: string; side?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sset-para" id={id} aria-labelledby={`sset-h-${id}`} style={{ "--i": n } as React.CSSProperties}>
      <header className="sset-key"><span className="sset-n">{String(n).padStart(2, "0")}</span><h3 id={`sset-h-${id}`}>{name}</h3></header>
      <div className="sset-says">{children}</div>
      <aside className="sset-side">{side}</aside>
    </section>
  );
}
const Chapter = ({ title, text }: { title: string; text: string }) => <header className="sset-chap"><h2>{title}</h2><p>{text}</p></header>;

type Props = {
  draft: any; update: (fn: (d: any) => void) => void; set: (key: string, value: unknown) => void; setAuto: (key: string, value: unknown) => void;
  auto: Automation | null; setAutoInfo: (a: Automation) => void;
};

// ---------- the opening: where and how, in one large sentence ----------

// Whether all is saved: a green dot and its words, amber and breathing while it saves, red with why when it failed.
function SaveMark({ saving }: { saving: SaveState }) {
  const { t, err } = useApp();
  const T = useT();
  const failed = typeof saving === "object" && saving ? saving : null;
  const tone = failed ? "bad" : saving === "saving" ? "wait" : "on";
  return (
    <span key={tone} className={`sset-save ${tone}`} role={failed ? "alert" : "status"}>
      {failed ? t("common.saveFailed", { error: err(failed.error) }) : T(saving === "saving" ? "saving" : "saved")}
    </span>
  );
}

// A market chosen: its name, a note, and a quiet link to remove it.
function MarketPop({ name, onRemove }: { name: string; onRemove: () => void }) {
  const T = useT();
  const p = usePops();
  return (
    <>
      <p className="sset-kicker">{T("marketKicker")}</p>
      <p className="sset-pop-title"><Nm text={name} /></p>
      <p className="sset-pop-note">{T("marketAreas")}</p>
      <button type="button" className="sset-quiet" onClick={() => { onRemove(); p.close(); }}>{T("marketRemove")}</button>
    </>
  );
}

// Another market, as the cute screen's MarketsEditor adds one: remote work in one press, or a country found by its name
// in either language or its code, with a city or not. With MAX_MARKETS chosen, it says that is the most.
function AddMarket({ draft, update }: { draft: any; update: Props["update"] }) {
  const { t, lang } = useApp();
  const T = useT();
  const p = usePops();
  const [query, setQuery] = useState("");
  const [code, setCode] = useState("");
  const [city, setCity] = useState("");
  const countries = useMemo(() => COUNTRY_CODES.map((c) => ({ code: c, label: regionName(c, lang), country: regionName(c, "en") })).sort((a, b) => a.label.localeCompare(b.label, lang)), [lang]);
  const words = query.trim().toLocaleLowerCase();
  const shown = words ? countries.filter((c) => `${c.label} ${c.country} ${c.code}`.toLocaleLowerCase().includes(words)) : countries;
  const picked = countries.find((c) => c.code === code);
  const full = draft.markets.length >= MAX_MARKETS;
  const add = () => {
    if (!picked || full) return;
    update((d) => { d.markets = [...d.markets.filter((m: any) => m.code !== picked.code), { code: picked.code, country: picked.country, city: city.trim(), label: picked.label }]; });
    p.close(true);
  };
  if (full) return <><p className="sset-kicker">{T("addMarketKicker")}</p><p className="sset-pop-note">{t("settings.marketsFull", { n: MAX_MARKETS })}</p></>;
  return (
    <>
      <p className="sset-kicker">{T("addMarketKicker")}</p>
      {!draft.markets.some((m: any) => m.code === "REMOTE") && (
        <button type="button" className="s-pill sset-pill sset-self" onClick={() => { update((d) => { d.markets.push({ code: "REMOTE", country: "", city: "", label: "Remote" }); }); p.close(true); }}>
          <Icon name="site" />{t("settings.remoteMarket")}
        </button>
      )}
      <div className="sset-field">
        <span className="sset-kicker sub">{T("orCountry")}</span>
        <input className="sset-in" type="text" data-autofocus value={query} placeholder={T("countryFind")} aria-label={T("countryFind")} dir={query ? "auto" : undefined}
          onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (shown[0]) setCode(shown[0].code); } }} />
        <div className="sset-list" role="listbox" aria-label={t("settings.country")}>
          {shown.map((c) => (
            <button key={c.code} type="button" role="option" aria-selected={c.code === code} onClick={() => setCode(c.code)}>{c.label}{c.code === code && <Icon name="check" />}</button>
          ))}
        </div>
      </div>
      <div className="sset-row">
        <input className="sset-in" type="text" placeholder={t("settings.city")} aria-label={t("settings.city")} dir={city ? "auto" : undefined} value={city}
          onChange={(e) => setCity(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        <button type="button" className="s-pill on sset-pill" disabled={!picked} onClick={add}><Icon name="plus" />{t("common.add")}</button>
      </div>
    </>
  );
}

function Hero({ draft, update, set, saving }: Props & { saving: SaveState }) {
  const { t, lang } = useApp();
  const T = useT();
  const markets: any[] = draft.markets;
  const level: string = draft.seniority ?? "any";
  const mode: string = draft.workMode ?? "any";
  const home = String(draft.home ?? "").trim();
  const relocate = draft.relocate ? "yes" : "no";
  const items: Item[] = markets.map((m) => {
    const name = `${m.city ? `${m.city}, ` : ""}${marketLabel(m, lang, t)}`;
    const prefix = m.code === "REMOTE" ? "" : pre(T("placeIn"), name);
    return [m.code, (
      <span className="sset-nb">{prefix}
        <Word id={`market:${m.code}`} label={T("marketKicker")} value={name}
          pop={() => <MarketPop name={name} onRemove={() => update((d) => { d.markets = d.markets.filter((x: any) => x.code !== m.code); })} />}><Nm text={name} /></Word>
      </span>
    ), !prefix && latin(name)];
  });
  const homePop = () => <TextPop kicker={T("homeKicker")} value={draft.home} onChange={(v) => set("home", v)} placeholder="Tel Aviv" />;
  return (
    <section className="sset-hero" id="place">
      <div className="sset-hero-top">
        <div className="sset-hero-label">
          <h1>{T("label")}</h1><span aria-hidden="true">·</span>
          <span>{fill(T("legend"), { word: <span className="sset-sample">{T("legendWord")}</span> })}</span>
        </div>
        <SaveMark saving={saving} />
      </div>
      <p className="sset-lede">
        {fill(T("lede"), {
          level: (
            <Word id="level" label={t("settings.seniority")} value={T(`levels.${level}`)}
              pop={() => <Choices kicker={t("settings.seniority")} value={level} note={T("levelNote")}
                options={["any", "junior", "middle", "senior"].map((v) => ({ value: v, label: t(`settings.levels.${v}`) }))}
                onPick={(v) => update((d) => {
                  d.seniority = v;
                  d.roles = d.roles.map((r: any) => (listedRole(r.id) ? fromList(listedRole(r.id)!, d.seniority) : r));
                })} />}>{T(`levels.${level}`)}</Word>
          ),
          markets: <>{listOf(items, T("and"))}{items.length ? " " : ""}<Word plus id="market:add" label={T("addMarketKicker")} pop={() => <AddMarket draft={draft} update={update} />}>{T("addMarket")}</Word></>,
          home: home
            ? <span className="sset-nb">{pre(T("placeIn"), home)}<Word id="home" label={T("homeKicker")} value={home} pop={homePop}><Nm text={home} /></Word></span>
            : <Word plus id="home" label={T("homeKicker")} pop={homePop}>{T("addHome")}</Word>,
          mode: (
            <Word id="mode" label={t("settings.workMode")} value={T(`modes.${mode}`)}
              pop={() => <Choices kicker={t("settings.workMode")} value={mode} options={["any", "remote", "hybrid", "onsite"].map((v) => ({ value: v, label: t(`modes.${v}`) }))} onPick={(v) => set("workMode", v)} />}>
              {T(`modes.${mode}`)}
            </Word>
          ),
          relocate: (
            <Word id="relocate" label={T("relocateKicker")} value={T(`relocateOptions.${relocate}`)}
              pop={() => <Choices kicker={T("relocateKicker")} value={relocate} options={["no", "yes"].map((v) => ({ value: v, label: T(`relocateOptions.${v}`) }))} onPick={(v) => set("relocate", v === "yes")} />}>
              {T(`relocate.${relocate}`)}
            </Word>
          ),
        })}
      </p>
      {!markets.length && <p className="sset-error" role="alert">{t("settings.noMarket")}</p>}
    </section>
  );
}

// ---------- 01 the areas, in their ratings' colours ----------

type Area = { name: string; tier: string; places?: string[]; preset: boolean };
// An area's rating: the four, and for a ready-made one none; one added by hand can be removed.
function TierPop({ area, name, onPick, onRemove }: { area: Area; name: string; onPick: (tier: string) => void; onRemove?: () => void }) {
  const { t } = useApp();
  const T = useT();
  const p = usePops();
  return (
    <Choices kicker={T("tierKicker")} value={area.tier} onPick={onPick} note={<><b className="sset-pop-name"><Nm text={name} />:</b> {T(`tierHints.${area.tier || "unset"}`)}</>}
      options={(area.preset ? [...TIERS, ""] : TIERS).map((v) => ({ value: v, label: t(`tiers.${v || "unset"}`), tone: v || "unset" }))}
      extra={onRemove && <button type="button" className="sset-quiet" onClick={() => { onRemove(); p.close(); }}>{T("areaRemove")}</button>} />
  );
}

// A new area, as the cute screen's AreasEditor adds one: its name as the postings write it, and its rating.
function AddArea({ update }: { update: Props["update"] }) {
  const { t } = useApp();
  const T = useT();
  const p = usePops();
  const [name, setName] = useState("");
  const [tier, setTier] = useState("near");
  const add = () => {
    const typed = name.trim();
    if (!typed) return;
    update((d) => { d.areas = [...d.areas.filter((a: any) => a.name !== typed), { name: typed, places: [typed.toLowerCase()], tier }]; });
    p.close(true);
  };
  return (
    <>
      <p className="sset-kicker">{T("areaNew")}</p>
      <input className="sset-in big" type="text" value={name} placeholder={t("settings.areaName")} aria-label={t("settings.areaName")} dir={name ? "auto" : undefined}
        onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
      <div className="sset-choices" role="radiogroup" aria-label={t("settings.areaTier")}>
        {TIERS.map((v) => (
          <button key={v} type="button" role="radio" aria-checked={tier === v} className={`s-pill sset-pill sset-tone sset-${v}`} onClick={() => setTier(v)}>
            <i className="sset-dot" aria-hidden="true" />{t(`tiers.${v}`)}
          </button>
        ))}
      </div>
      <p className="sset-pop-note">{t("settings.areasHint")}</p>
      <div className="sset-pop-end"><button type="button" className="s-pill on sset-pill" disabled={!name.trim()} onClick={add}><Icon name="plus" />{t("common.add")}</button></div>
    </>
  );
}

function AreasPara({ draft, update }: Props) {
  const { s, t, lang } = useApp();
  const T = useT();
  // The ready-made areas of the markets chosen, rated or not, and any added by hand.
  const presets: { name: string; places: string[] }[] = [];
  for (const m of draft.markets) for (const a of s.presets[m.code] ?? []) if (!presets.some((x) => x.name === a.name)) presets.push(a);
  const names = new Set(presets.map((a) => a.name));
  const areas: Area[] = [
    ...presets.map((a) => ({ name: a.name, places: a.places, preset: true, tier: draft.areas.find((x: any) => x.name === a.name)?.tier ?? "" })),
    ...draft.areas.filter((a: any) => !names.has(a.name)).map((a: any) => ({ name: a.name, preset: false, tier: a.tier })),
  ];
  const setTier = (area: Area, tier: string) => update((d) => {
    if (area.preset) {
      d.areas = d.areas.filter((a: any) => a.name !== area.name);
      if (tier) d.areas.push({ name: area.name, places: area.places, tier });
    } else d.areas.find((x: any) => x.name === area.name).tier = tier;
  });
  const sentence = (tier: string, key: string, prefix: string) => {
    const of = areas.filter((a) => a.tier === tier);
    if (!of.length) return null;
    const items: Item[] = of.map((a) => {
      const name = areaName(a.name, lang);
      const before = pre(prefix, name);
      return [a.name, (
        <span className="sset-nb">{before}
          <Word id={`area:${a.name}`} label={T("tierKicker")} value={`${name} ${t(`tiers.${a.tier || "unset"}`)}`} className={`sset-hl sset-${a.tier || "unset"}`}
            pop={() => <TierPop area={a} name={name} onPick={(v) => setTier(a, v)} onRemove={a.preset ? undefined : () => update((d) => { d.areas = d.areas.filter((x: any) => x.name !== a.name); })} />}>
            <Nm text={name} />
          </Word>
        </span>
      ), !before && latin(name)];
    });
    return <React.Fragment key={key}>{fill(T(key), { list: listOf(items, T("and")) })} </React.Fragment>;
  };
  return (
    <Para id="areas" n={1} name={T("names.areas")} side={
      <>
        <div className="sset-block">
          <p className="sset-kicker">{T("legendKicker")}</p>
          <div className="sset-legend">{TIERS.map((v) => <span key={v} className={`sset-${v}`}>{t(`tiers.${v}`)}</span>)}</div>
        </div>
        <p>{T("areasSide")}</p>
        <p>{t("settings.areasHint")}</p>
      </>
    }>
      <p className="sset-say">
        {sentence("near", "areasNear", T("areaIn"))}
        {sentence("ok", "areasOk", T("areaIn"))}
        {sentence("edge", "areasEdge", "")}
        {sentence("far", "areasFar", "")}
        {sentence("", "areasUnset", "")}
        {!areas.length && <>{T("areasNone")} </>}
        <Word plus id="area:add" label={T("areaNew")} pop={() => <AddArea update={update} />}>{T("addArea")}</Word>
      </p>
    </Para>
  );
}

// ---------- 02 the roles, the industries and the fields ----------

function RolePop({ role, own, onRemove }: { role: Role; own: boolean; onRemove: () => void }) {
  const { lang } = useApp();
  const T = useT();
  const p = usePops();
  const field = ROLE_FIELDS.find((f) => f.roles.some((r) => r.id === role.id));
  return (
    <>
      <p className="sset-kicker">{own ? T("roleOwnKicker") : field ? field[lang] : T("roleKicker")}</p>
      <p className="sset-pop-title"><Nm text={roleLabel(role, lang)} /></p>
      <p className="sset-pop-note">{fill(T("roleQuery"), { query: <bdi className="sset-query">{role.query}</bdi> })}</p>
      <button type="button" className="sset-quiet" onClick={() => { onRemove(); p.close(); }}>{T("roleRemove")}</button>
    </>
  );
}

// The industries, any number, as pills to turn on and off; with none, every industry is searched.
function IndustriesPop({ draft, update }: { draft: any; update: Props["update"] }) {
  const { lang } = useApp();
  const T = useT();
  const industries: string[] = draft.industries ?? [];
  return (
    <>
      <p className="sset-kicker">{T("industriesKicker")}</p>
      <div className="sset-choices wide">
        {INDUSTRIES.map((i) => {
          const on = industries.includes(i.id);
          return (
            <button key={i.id} type="button" className="s-pill sset-pill" aria-pressed={on}
              onClick={() => update((d) => { d.industries = on ? (d.industries ?? []).filter((x: string) => x !== i.id) : [...(d.industries ?? []), i.id]; })}>{i[lang]}</button>
          );
        })}
      </div>
      <p className="sset-pop-note">{T("industriesNote")}</p>
    </>
  );
}

function RolesPara({ draft, update, set }: Props) {
  const { t, lang } = useApp();
  const T = useT();
  const roles: Role[] = draft.roles;
  const industries: string[] = draft.industries ?? [];
  const lowTech = draft.lowTech !== false ? "yes" : "no";
  const fields = String(draft.fields ?? "").trim();
  // The list of every role opens under the sentence, and folds back up.
  const [picker, setPicker] = useState(false);
  const [roleInput, setRoleInput] = useState("");
  const industriesAt = useRef<HTMLSpanElement>(null);
  const addRole = (e: React.FormEvent) => {
    e.preventDefault();
    const query = roleInput.trim();
    if (!query) return;
    // A title that is one from the list, at this level, is chosen there instead.
    const listed = matchListed(query, draft.seniority);
    update((d) => {
      if (d.roles.some((x: any) => x.query.toLowerCase() === query.toLowerCase() || (listed && x.id === listed.id))) return;
      d.roles.push(listed ? fromList(listed, d.seniority) : { label: query, query });
    });
    setRoleInput("");
  };
  const items: Item[] = roles.map((r) => {
    const own = !listedRole(r.id);
    const name = roleLabel(r, lang);
    return [r.query, (
      <span className="sset-nb">
        <Word id={`role:${r.query}`} label={own ? T("roleOwnKicker") : T("roleKicker")} value={name}
          pop={() => <RolePop role={r} own={own} onRemove={() => update((d) => { d.roles = d.roles.filter((x: any) => (own ? x.query !== r.query : x.id !== r.id)); })} />}>
          <Nm text={name} />
        </Word>
        {own && <small className="sset-own">{T("own")}</small>}
      </span>
    ), latin(name)];
  });
  const industriesPop = () => <IndustriesPop draft={draft} update={update} />;
  const chosen = INDUSTRIES.filter((i) => industries.includes(i.id));
  const industryItems: Item[] = chosen.map((i) => [i.id, <Word id="industries" anchor={industriesAt} label={T("industriesKicker")} value={i[lang]} pop={industriesPop}>{i[lang]}</Word>]);
  return (
    <Para id="roles" n={2} name={T("names.roles")} side={
      <>
        <div className="sset-block">
          <p className="sset-kicker">{T("rolesSideKicker")}</p>
          <p>{t("settings.rolesLevel", { example: roleQuery(listedRole("backend")!, draft.seniority) })}</p>
        </div>
        <div className="sset-block">
          <p>{T("lowTechSide")}</p>
          <GoLink onClick={() => goTo("/portals")}>{t("settings.toPortals")}</GoLink>
        </div>
      </>
    }>
      <p className="sset-say">
        {roles.length ? fill(T("rolesSay"), { list: listOf(items, T("and")) }) : T("rolesNone")}{" "}
        <Word plus id="roles:pick" label={T("pickerTitle")} act={() => setPicker(!picker)} expanded={picker} className={picker ? "turned" : ""}>{T("addRole")}</Word>
      </p>
      <div className={`sset-picker${picker ? " open" : ""}`} aria-hidden={!picker} {...(picker ? {} : { inert: "" })}>
        <div>
          <div className="sset-picker-in">
            <div className="sset-picker-head">
              <p className="sset-kicker">{T("pickerTitle")}</p>
              <button type="button" className="s-pill sset-pill" onClick={() => setPicker(false)}><Icon name="check" />{T("pickerDone")}</button>
            </div>
            {ROLE_FIELDS.map((field, k) => (
              <div key={field.id} className="sset-field-row" style={{ "--k": k } as React.CSSProperties}>
                <span className="sset-field-name">{field[lang]}</span>
                <div className="sset-choices">
                  {field.roles.map((r) => {
                    const on = roles.some((x) => x.id === r.id);
                    return (
                      <button key={r.id} type="button" className="s-pill sset-pill" dir="auto" aria-pressed={on}
                        onClick={() => update((d) => { d.roles = on ? d.roles.filter((x: any) => x.id !== r.id) : [...d.roles, fromList(r, d.seniority)]; })}>{r[lang]}</button>
                    );
                  })}
                </div>
              </div>
            ))}
            <form className="sset-field-row sset-own-row" style={{ "--k": ROLE_FIELDS.length } as React.CSSProperties} onSubmit={addRole}>
              <span className="sset-field-name">{t("settings.ownRoles")}</span>
              <div className="sset-row">
                <input className="sset-in" type="text" placeholder={t("settings.role")} aria-label={t("settings.role")} dir="auto" value={roleInput} onChange={(e) => setRoleInput(e.target.value)} />
                <button type="submit" className="s-pill on sset-pill" disabled={!roleInput.trim()}><Icon name="plus" />{t("common.add")}</button>
              </div>
            </form>
            <p className="sset-pop-note">{T("pickerNote")}</p>
          </div>
        </div>
      </div>
      <p className="sset-say">
        {fill(T("industriesSay"), {
          industries: (
            <span ref={industriesAt}>
              {chosen.length ? fill(T("industriesList"), { list: listOf(industryItems, T("and")) })
                : <Word id="industries" anchor={industriesAt} label={T("industriesKicker")} pop={industriesPop}>{T("industriesAll")}</Word>}
            </span>
          ),
          lowTech: (
            <Word id="lowtech" label={T("lowTechKicker")} value={T(`lowTechOptions.${lowTech}`)}
              pop={() => <Choices kicker={T("lowTechKicker")} value={lowTech} options={["yes", "no"].map((v) => ({ value: v, label: T(`lowTechOptions.${v}`) }))} onPick={(v) => set("lowTech", v === "yes")} note={t("settings.lowTechNote")} />}>
              {T(`lowTech.${lowTech}`)}
            </Word>
          ),
        })}
      </p>
      <p className="sset-say">
        {fill(T("fieldsSay"), {
          fields: fields
            ? <Word id="fields" label={T("fieldsKicker")} value={fields} className="long" pop={() => <TextPop area kicker={T("fieldsKicker")} value={draft.fields} onChange={(v) => set("fields", v)} dir="ltr" placeholder="Fintech, health tech, robotics" note={T("fieldsNote")} />}><bdi className="sset-lat">{fields}</bdi></Word>
            : <Word plus id="fields" label={T("fieldsKicker")} pop={() => <TextPop area kicker={T("fieldsKicker")} value={draft.fields} onChange={(v) => set("fields", v)} dir="ltr" placeholder="Fintech, health tech, robotics" note={T("fieldsNote")} />}>{T("addFields")}</Word>,
        })}
      </p>
    </Para>
  );
}

// ---------- 03 applying: the Wolf Pack, the salary, student jobs, the grade sheet ----------

function SalaryPop({ draft, set, focus }: { draft: any; set: Props["set"]; focus: string }) {
  const { t } = useApp();
  const T = useT();
  const p = usePops();
  const enter = (e: React.KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); p.close(true); } };
  const auto = (which: string) => (focus === which ? { "data-autofocus": "" } : {});
  return (
    <>
      <p className="sset-kicker">{t("settings.salary")}</p>
      <div className="sset-salary">
        <label><span>{T("from")}</span><input className="sset-in num" type="number" min={0} step={500} dir="ltr" value={draft.salaryMin || ""} onChange={(e) => set("salaryMin", Number(e.target.value))} onKeyDown={enter} {...auto("min")} /></label>
        <label><span>{t("settings.salaryTo")}</span><input className="sset-in num" type="number" min={0} step={500} dir="ltr" value={draft.salaryMax || ""} onChange={(e) => set("salaryMax", Number(e.target.value))} onKeyDown={enter} {...auto("max")} /></label>
        <label><span>{t("settings.currency")}</span><input className="sset-in num" type="text" dir="ltr" placeholder="ILS" value={draft.salaryCurrency ?? ""} onChange={(e) => set("salaryCurrency", e.target.value)} onKeyDown={enter} {...auto("currency")} /></label>
      </div>
      <p className="sset-pop-note">{t("settings.salaryHint")}</p>
    </>
  );
}

// The grade sheet (transcript.ts), kept here for the jobs that ask for one, as the cute screen's TranscriptRow keeps it.
function TranscriptBlock() {
  const { s, t, err, refresh } = useApp();
  const T = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const kept = s.transcript;
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await refresh();
    } catch (e) {
      setError(err(e));
    }
    setBusy(false);
  };
  const take = (file?: File) => { if (file) run(async () => api("transcript", { data: await readBase64(file) })); };
  return (
    <div className="sset-block">
      <p className="sset-kicker">{t("settings.transcript.title")}</p>
      {kept ? <span className="sset-file"><Icon name="file" /><bdi>transcript.pdf</bdi></span> : <p>{T("transcriptNone")}</p>}
      <div className="sset-acts">
        {kept && <a className="s-pill sset-pill" href={TRANSCRIPT_FILE} target="_blank" rel="noopener"><Icon name="open" />{T("fileOpen")}</a>}
        <button type="button" className="s-pill sset-pill" disabled={busy} onClick={() => picker.current?.click()}><Icon name={kept ? "refresh" : "upload"} />{T(kept ? "fileReplace" : "fileUpload")}</button>
        {/* Asked first in a bubble beside it, the file's name struck through meanwhile (ui/ask.tsx). */}
        {kept && (
          <AskButton
            className="sset-quiet" disabled={busy} onGo={() => run(() => api("transcript/remove", {}))} strike={(at) => at.closest(".sset-block")?.querySelector(".sset-file")}
            ask={{ question: t("serious.ask.transcript.q"), what: "transcript.pdf", note: t("serious.ask.transcript.note"), go: t("serious.ask.transcript.go"), icon: "trash", danger: true }}
          >{t("common.remove")}</AskButton>
        )}
      </div>
      {busy && <FlowerLoader size={26} />}
      <input ref={picker} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
      {kept && !kept.joinable && <p className="sset-status warn">{t("settings.transcript.locked")}</p>}
      {error && <p className="sset-status bad" role="alert" dir="auto">{error}</p>}
      <p>{T("transcriptSide")}</p>
    </div>
  );
}

function ApplyingPara({ draft, set }: Props) {
  const { t } = useApp();
  const T = useT();
  const wolf = draft.wolfPack === true;
  const min = Number(draft.salaryMin) || 0, max = Number(draft.salaryMax) || 0;
  const currency = String(draft.salaryCurrency ?? "").trim();
  const student: string = draft.studentJobs ?? "normal";
  const [focus, setFocus] = useState("min");
  const salaryPop = () => <SalaryPop draft={draft} set={set} focus={focus} />;
  const money = (which: string, text: string, blank = false) => (
    <Word id={`salary:${which}`} label={t("settings.salary")} value={text} className={blank ? "blank" : ""} onOpen={() => setFocus(which)} pop={salaryPop}>
      {blank ? text : <bdi className="sset-lat">{text}</bdi>}
    </Word>
  );
  const number = (n: number) => (n ? n.toLocaleString("en-US") : "?");
  return (
    <Para id="applying" n={3} name={T("names.applying")} side={
      <>
        <div className="sset-block">
          <p className="sset-kicker">{T("wolfSideKicker")}</p>
          <p>{T("wolfSide")}</p>
        </div>
        <TranscriptBlock />
      </>
    }>
      <p className={`sset-say${wolf ? "" : " off"}`}>{fill(T("wolfSay"), { switch: <Switch on={wolf} onChange={(on) => set("wolfPack", on)} label={t("settings.wolfPack")} /> })}</p>
      <p className="sset-say">
        {min || max
          ? fill(T("salarySay"), { min: money("min", number(min)), max: money("max", number(max)), currency: money("currency", currency || T("currencyBlank"), !currency) })
          : fill(T("salaryNone"), { salary: <Word plus id="salary:min" label={t("settings.salary")} onOpen={() => setFocus("min")} pop={salaryPop}>{T("addSalary")}</Word> })}
      </p>
      <p className="sset-say">
        {fill(T("studentSay"), {
          student: (
            <Word id="student" label={t("settings.student")} value={T(`student.${student}`)}
              pop={() => <Choices kicker={t("settings.student")} value={student} options={["normal", "low", "exclude"].map((v) => ({ value: v, label: t(`settings.studentOptions.${v}`) }))} onPick={(v) => set("studentJobs", v)} />}>
              {T(`student.${student}`)}
            </Word>
          ),
        })}
      </p>
    </Para>
  );
}

// ---------- 04 the daily run ----------

function TimePop({ times, index, setAuto }: { times: string[]; index: number; setAuto: Props["setAuto"] }) {
  const { t } = useApp();
  const T = useT();
  const p = usePops();
  const time = times[index] ?? "";
  return (
    <>
      <p className="sset-kicker">{t("settings.runTime", { n: index + 1 })}</p>
      <input className="sset-in big" type="time" dir="ltr" value={time} aria-label={t("settings.runTime", { n: index + 1 })}
        onChange={(e) => setAuto("runTimes", times.map((x, j) => (j === index ? e.target.value : x)))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); p.close(true); } }} />
      <p className="sset-pop-note">{times.length > RUN_TIMES_ADVISED ? T("timesMany3") : t("settings.runTimesNote")}</p>
      {times.length > 1 && <button type="button" className="sset-quiet" onClick={() => { setAuto("runTimes", times.filter((_, j) => j !== index)); p.close(); }}>{t("settings.removeTime", { time })}</button>}
    </>
  );
}

function DailyPara({ draft, update, setAuto, auto, setAutoInfo }: Props) {
  const { s, t, lang, err } = useApp();
  const T = useT();
  const p = usePops();
  const [status, setStatus] = useState<[string, boolean]>(["", false]);
  const on = Boolean(draft.automation.enabled);
  const times: string[] = draft.automation.runTimes?.length ? draft.automation.runTimes : ["09:00"];
  const delivery: string = draft.automation.delivery ?? "telegram";
  const perDay = Number(draft.automation.maxPerDay) || 0;
  const score = Number(draft.automation.minScore) || 0;
  const email = String(draft.automation.email ?? "").trim();
  const bot = auto?.telegram;
  // Turned on here, it runs here: an account on several computers runs it on one of them (accounts.ts).
  const elsewhere = draft.automation.enabled && draft.automation.computer && s.computer && draft.automation.computer !== s.computer;
  const mailText = (m: Sent | undefined) => (m ? t(`settings.mail.${m.status}`, { detail: m.detail ?? "" }) : "");
  const botText = (m: Sent | undefined) => (m ? t(`settings.telegram.result.${m.status}`, { detail: m.detail ?? "" }) : "");
  // Asked first in a bubble under its pill (ui/ask.tsx), which runs it.
  const runNow = async () => {
    try {
      setAutoInfo(await api("automation/run", {}));
      setStatus([t("settings.started"), false]);
    } catch (e) { setStatus([err(e), true]); }
  };
  // Another time takes the first free of the usual ones, and its popover opens to set it.
  const addTime = () => {
    setAuto("runTimes", [...times, nextTime(times)]);
    p.toggle(`time:${times.length}`);
  };
  const timeItems: Item[] = times.map((time, i) => [`${i}`, (
    <Word id={`time:${i}`} label={t("settings.runTime", { n: i + 1 })} value={time} pop={() => <TimePop times={times} index={i} setAuto={setAuto} />}><bdi className="sset-lat">{time}</bdi></Word>
  ), true]);
  const deliveryWord = (
    <Word id="delivery" label={T("deliveryKicker")} value={T(`delivery.${delivery}`)}
      pop={() => <Choices kicker={T("deliveryKicker")} value={delivery} options={(["telegram", "email", "both"] as const).map((d) => ({ value: d, label: t(`settings.deliveries.${d}`) }))} onPick={(v) => setAuto("delivery", v)} note={t("settings.deliveryNote")} />}>
      {T(`delivery.${delivery}`)}
    </Word>
  );
  const botNode = !auto ? <span className="sset-wait">…</span> : bot?.chat
    ? <span className="sset-nb"><bdi className="sset-lat">@{bot.bot}</bdi> <State tone="on">{t("settings.ai.on")}</State></span>
    : <><State tone="wait">{T("botOff")}</State><GoLink to="sending">{t("settings.toConnect")}</GoLink></>;
  const emailPop = () => <TextPop kicker={t("settings.email")} type="email" dir="ltr" value={draft.automation.email} onChange={(v) => setAuto("email", v)} placeholder="you@example.com" />;
  const emailNode = (
    <>
      {email ? <Word id="email" label={t("settings.email")} value={email} pop={emailPop}><bdi className="sset-lat">{email}</bdi></Word> : <Word plus id="email" label={t("settings.email")} pop={emailPop}>{T("addEmail")}</Word>}
      {auto && !auto.mailUser && <> <State tone="wait">{T("mailOff")}</State><GoLink to="sending">{t("settings.toConnect")}</GoLink></>}
    </>
  );
  const send = delivery === "email" ? "sendEmail" : delivery === "both" ? "sendBoth" : "sendTelegram";
  return (
    <Para id="daily" n={4} name={T("names.daily")} side={
      <>
        <div className="sset-block">
          <div className="sset-side-head">
            <p className="sset-kicker">{t("settings.runs")}</p>
            <AskButton
              className="s-pill sset-pill ink" disabled={auto?.running} onGo={runNow}
              ask={{ question: t("serious.ask.run.q"), note: t("serious.ask.run.note"), go: t("serious.ask.run.go"), icon: "play" }}
            ><Icon name="play" />{t("settings.runNow")}</AskButton>
          </div>
          {auto?.running && <><FlowerLoader size={26} /><p className="sset-status">{t("settings.runningNow")}</p></>}
          <Status status={status} />
          {auto && !auto.runs.length && !auto.running && <p>{t("settings.noRuns")}</p>}
          {Boolean(auto?.runs.length) && (
            <div className="sset-runs">
              {auto!.runs.slice(0, 5).map((run, k) => (
                <div key={run.started} className="sset-run" style={{ "--k": k } as React.CSSProperties}>
                  <bdi className="sset-run-when" dir="ltr">{new Date(run.started).toLocaleString(lang === "he" ? "he-IL" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</bdi>
                  <span className="sset-run-what">
                    <span>{run.finished ? t("settings.cvs", { n: run.drafted.length }) : t("settings.inProgress")}</span>
                    {run.telegram && <small dir="auto">{botText(run.telegram)}</small>}
                    {run.mail && <small dir="auto">{mailText(run.mail)}</small>}
                    {run.steps.filter((x) => !x.ok).map((x, i) => (
                      <small key={i} className="bad" dir="auto">{t(`settings.steps.${x.step}`)}{x.company ? ` ${x.company}` : ""}: {x.note ?? t("settings.unfinished")}</small>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        {elsewhere && (
          <div className="sset-block">
            <p className="sset-status warn">{t("settings.dailyElsewhere")}</p>
            <GoLink onClick={() => setAuto("computer", s.computer)}>{t("settings.dailyHere")}</GoLink>
          </div>
        )}
        <div className="sset-block">
          <p className="sset-warn"><Icon name="warn" />{T("dailySide")}</p>
          {times.length > RUN_TIMES_ADVISED && <p className="sset-status warn">{T("timesMany3")}</p>}
          <p>{T("dailyTip")}</p>
        </div>
      </>
    }>
      <p className={`sset-say${on ? "" : " off"}`}>
        {fill(T("dailySay"), {
          switch: <Switch on={on} label={t("settings.enable")} onChange={(next) => update((d) => { d.automation.enabled = next; if (next) d.automation.computer = s.computer ?? ""; })} />,
          times: <>{fill(T(times.length === 1 ? "timesOne" : "timesMany"), { list: listOf(timeItems, T("and")) })}{times.length < RUN_TIMES && <> <Word plus id="time:add" label={t("settings.addTime")} act={addTime}>{T("addTime")}</Word></>}</>,
          perDay: <Word id="perday" label={t("settings.perDay")} value={String(perDay)} pop={() => <StepPop kicker={t("settings.perDay")} value={perDay} min={1} max={10} onChange={(n) => setAuto("maxPerDay", n)} />}>{perDay}</Word>,
          score: <Word id="score" label={t("settings.minScore")} value={String(score)} pop={() => <StepPop kicker={t("settings.minScore")} value={score} min={0} max={100} step={5} onChange={(n) => setAuto("minScore", n)} note={T("scoreNote")} />}>{score}</Word>,
        })}
      </p>
      <p className={`sset-say${on ? "" : " off"}`}>{fill(T(send), { delivery: deliveryWord, bot: botNode, email: emailNode })}</p>
    </Para>
  );
}

// ---------- 05 the live alerts ----------

function AlertsPara({ draft, update, auto }: Props) {
  const { t, err } = useApp();
  const T = useT();
  const alerts = draft.alerts ?? { enabled: false, email: true, telegram: true, desktop: true, every: 15 };
  const last = auto?.alerts ?? null;
  const [status, setStatus] = useState<[string, boolean]>(["", false]);
  const setAlert = (key: string, value: unknown) => update((d) => { d.alerts = { ...alerts, [key]: value }; });
  // The test says how each way went; Telegram's only when the bot is connected and chosen (null otherwise).
  const test = async () => {
    try {
      setStatus([T("sending"), false]);
      const r = await api("automation/alert-test", {});
      const tg = r.telegram ? t(`settings.telegram.result.${r.telegram.status}`, { detail: r.telegram.detail ?? "" }) + "." : "";
      const failed = !r.desktop || r.mail.status !== "sent" || (r.telegram && r.telegram.status !== "sent");
      setStatus([[r.desktop ? t("settings.alertDesktopShown") : t("settings.alertDesktopFailed"), t(`settings.mail.${r.mail.status}`, { detail: r.mail.detail ?? "" }), tg].filter(Boolean).join(" "), failed]);
    } catch (e) { setStatus([err(e), true]); }
  };
  const time = (iso: string) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
  const channels: [string, boolean, string][] = [
    ["desktop", alerts.desktop !== false, t("settings.alertsDesktop")],
    ["telegram", alerts.telegram !== false, t("settings.alertsTelegram")],
    ["email", alerts.email !== false, t("settings.alertsEmail")],
  ];
  const items: Item[] = channels.map(([key, on, label]) => [key, <Toggle on={on} label={label} onChange={(next) => setAlert(key, next)}>{T(`channels.${key}`)}</Toggle>]);
  const every = Number(alerts.every) || 15;
  const now = !alerts.enabled ? T("alertsOff")
    : last?.running ? T("alertsRunning")
    : last?.last ? t("settings.alertsLast", { time: time(last.last) }) : t("settings.alertsSoon");
  return (
    <Para id="alerts" n={5} name={T("names.alerts")} side={
      <>
        <div className="sset-block">
          <p className="sset-kicker">{T("nowKicker")}</p>
          <p><State tone={alerts.enabled ? (last?.running ? "wait" : "on") : "off"}>{now}</State></p>
          {alerts.enabled && last?.told ? <p>{t("settings.alertsTold", { n: last.told, time: time(last.lastTold) })}</p> : null}
          {auto && !auto.telegram?.chat && alerts.telegram !== false && <p className="sset-status warn">{t("settings.alertsTelegramOff")}</p>}
        </div>
        <div className="sset-block">
          <p>{t("settings.alertsWhen")}</p>
          <p>{t("settings.alertsMarked")}</p>
          <button type="button" className="s-pill sset-pill sset-self" onClick={test}><Icon name="apply" />{t("settings.alertTest")}</button>
          <Status status={status} />
        </div>
      </>
    }>
      <p className={`sset-say${alerts.enabled ? "" : " off"}`}>
        {fill(T("alertsSay"), {
          switch: <Switch on={Boolean(alerts.enabled)} label={t("settings.alertsOn")} onChange={(on) => setAlert("enabled", on)} />,
          channels: listOf(items, T("and")),
          every: (
            <Word id="every" label={t("settings.alertsEvery")} value={String(every)}
              pop={() => <Choices kicker={t("settings.alertsEvery")} value={String(every)} options={[5, 10, 15, 30, 60].map((n) => ({ value: String(n), label: t("settings.alertsMinutes", { n }) }))} onPick={(v) => setAlert("every", Number(v))} note={T("everyNote")} />}>
              {t("settings.alertsMinutes", { n: every })}
            </Word>
          ),
        })}
      </p>
    </Para>
  );
}

// ---------- 06 the AI ----------

function AiPara({ draft, set }: Props) {
  const { s, t, err } = useApp();
  const T = useT();
  const logins = (s.aiLogins ?? {}) as Record<string, boolean>;
  const connected = (id: string) => Boolean(logins[id]);
  // The main one, of those connected (ai.ts); if it fails, the next one connected takes over.
  const want: string = draft.aiPrimary ?? "claude";
  const first = connected(want) ? want : AI_IDS.find(connected) ?? "claude";
  const second = AI_IDS.find((id) => id !== first) ?? "openai";
  const [status, setStatus] = useState<[string, boolean]>(["", false]);
  // Signed in from here in a window of its own (clis.ts); the page sees it a few seconds after.
  const signIn = (id: string) => {
    setStatus([T("signingIn", { name: AI_NAMES[id] }), false]);
    api("ai-login", { provider: id }).catch((e) => setStatus([err(e), true]));
  };
  const state = (id: string) => <State tone={connected(id) ? "on" : "wait"}>{t(connected(id) ? "settings.ai.on" : "settings.ai.off")}</State>;
  return (
    <Para id="connections" n={6} name={T("names.ai")} side={
      <>
        {AI_IDS.map((id) => (
          <div key={id} className="sset-block">
            <p className="sset-kicker"><bdi>{AI_NAMES[id]}</bdi></p>
            {connected(id)
              ? <p>{id === "claude" ? t("settings.ai.claude") : T("openaiOn")}</p>
              : <><button type="button" className="s-pill sset-pill sset-self" onClick={() => signIn(id)}><Icon name="login" />{T("signIn", { name: AI_NAMES[id] })}</button><p>{t(`settings.ai.${id}How`)}</p></>}
          </div>
        ))}
        <Status status={status} />
        <p>{T("aiSide")}</p>
      </>
    }>
      <p className="sset-say">
        {fill(T("aiSay"), {
          first: (
            <span className="sset-nb">
              <Word id="ai" label={t("settings.ai.primary")} value={AI_NAMES[first]}
                pop={() => <Choices kicker={t("settings.ai.primary")} value={first} options={AI_IDS.map((id) => ({ value: id, label: AI_NAMES[id], disabled: !connected(id) }))} onPick={(id) => set("aiPrimary", id)} note={T("aiNote")} />}>
                <bdi className="sset-lat">{AI_NAMES[first]}</bdi>
              </Word> {state(first)}
            </span>
          ),
          second: <span className="sset-nb"><bdi className="sset-lat">{AI_NAMES[second]}</bdi> {state(second)}</span>,
        })}
      </p>
    </Para>
  );
}

// ---------- 07 the Telegram bot and the Gmail account the CVs go out through ----------

function SendingPara({ auto, setAutoInfo }: Props) {
  const { t, err } = useApp();
  const T = useT();
  const info = auto?.telegram ?? null;
  const tgOn = Boolean(info?.chat);
  const waiting = Boolean(info?.token && info.bot && !info.chat);
  const mailUser = auto?.mailUser ?? "";
  // The bot's token, saved as its box is left (or Enter pressed); never shown again.
  const [token, setToken] = useState("");
  const [tgStatus, setTgStatus] = useState<[string, boolean]>(["", false]);
  // The Gmail account, apart from the settings, which a half typed password would otherwise ride along with: it saves
  // itself once both are filled and the password's box is left, and only the address comes back.
  const [user, setUser] = useState(mailUser);
  const [password, setPassword] = useState("");
  const [mailStatus, setMailStatus] = useState<[string, boolean]>(["", false]);
  useEffect(() => { setUser((u) => u || mailUser); }, [mailUser]);
  const attempt = async (work: () => Promise<void>, say: (s: [string, boolean]) => void) => { try { await work(); } catch (e) { say([err(e), true]); } };
  const saveToken = () => {
    if (!token.trim()) return;
    attempt(async () => { setTgStatus([T("tgSaving"), false]); setAutoInfo(await api("automation/telegram", { token })); setToken(""); setTgStatus(["", false]); }, setTgStatus);
  };
  const saveMail = () => {
    if (!user.trim() || !password) return;
    attempt(async () => { setAutoInfo(await api("automation/mail", { user, password })); setPassword(""); setMailStatus([t("settings.accountSaved"), false]); }, setMailStatus);
  };
  const steps = T("tgSteps") as LinkStep[];
  const [before, after] = String(t("settings.accountNote")).split("{link}");
  const tgSay = tgOn
    ? fill(T("tgSayOn"), { bot: <bdi className="sset-lat">@{info!.bot}</bdi>, state: <State tone="on">{t("settings.ai.on")}</State> })
    : waiting
      ? fill(T("tgSayWait"), { bot: <External url={`https://t.me/${info!.bot}`} className="sset-ext"><bdi className="sset-lat">@{info!.bot}</bdi></External>, state: <State tone="wait">{t("settings.telegram.waiting")}</State> })
      : fill(T("tgSayNone"), { state: <State tone="off">{T("botOff")}</State> });
  const mailSay = mailUser
    ? fill(T("mailSayOn"), { user: <bdi className="sset-lat">{mailUser}</bdi>, state: <State tone="on">{t("settings.ai.on")}</State> })
    : fill(T("mailSayNone"), { state: <State tone="off">{T("mailNone")}</State> });
  return (
    <Para id="sending" n={7} name={T("names.sending")} side={
      <>
        <div className="sset-block">
          <label className="sset-field">
            <span className="sset-kicker">{t("settings.telegram.token")}</span>
            <input className="sset-in" type="password" dir="ltr" autoComplete="off" placeholder={info?.token ? t("settings.telegram.tokenSaved") : "123456789:AA..."} value={token}
              onChange={(e) => setToken(e.target.value)} onBlur={saveToken} onKeyDown={(e) => { if (e.key === "Enter") saveToken(); }} />
          </label>
          <div className={`sset-fold${tgOn ? "" : " open"}`} aria-hidden={tgOn} {...(tgOn ? { inert: "" } : {})}>
            <div>
              <ol className="sset-steps">
                {steps.map((step, i) => {
                  const [head, tail] = step.text.split("{link}");
                  return <li key={i}><span>{head}{step.link && step.url && <External url={step.url} className="">{step.link}</External>}{tail}</span></li>;
                })}
              </ol>
            </div>
          </div>
          <button type="button" className="s-pill sset-pill sset-self" disabled={!tgOn}
            onClick={() => attempt(async () => { setTgStatus([T("sending"), false]); const { result } = await api("automation/telegram-test", {}); setTgStatus([t(`settings.telegram.result.${result.status}`, { detail: result.detail ?? "" }), result.status !== "sent"]); }, setTgStatus)}>
            <Icon name="apply" />{t("settings.telegram.test")}
          </button>
          <Status status={tgStatus} />
        </div>
        <div className="sset-block">
          <label className="sset-field">
            <span className="sset-kicker">{t("settings.gmail")}</span>
            <input className="sset-in" type="email" dir="ltr" placeholder="you@gmail.com" value={user} onChange={(e) => setUser(e.target.value)} onBlur={saveMail} />
          </label>
          <label className="sset-field">
            <span className="sset-kicker">{t("settings.appPasswordLabel")}</span>
            <input className="sset-in" type="password" dir="ltr" autoComplete="off" placeholder={mailUser ? t("settings.passwordSaved") : t("settings.appPassword")} value={password}
              onChange={(e) => setPassword(e.target.value)} onBlur={saveMail} onKeyDown={(e) => { if (e.key === "Enter") saveMail(); }} />
          </label>
          <p>{before}<External url="https://myaccount.google.com/apppasswords" className="">{t("settings.appPassword")}</External>{after}</p>
          <button type="button" className="s-pill sset-pill sset-self"
            onClick={() => attempt(async () => { setMailStatus([T("sending"), false]); const { result } = await api("automation/test", {}); setMailStatus([result ? t(`settings.mail.${result.status}`, { detail: result.detail ?? "" }) : "", result?.status !== "sent"]); }, setMailStatus)}>
            <Icon name="mail" />{t("settings.test")}
          </button>
          <Status status={mailStatus} />
        </div>
      </>
    }>
      {auto ? (
        <>
          <p className="sset-say">{tgSay}</p>
          <p className="sset-say">{mailSay}</p>
        </>
      ) : <FlowerLoader size={26} />}
    </Para>
  );
}

// ---------- 08 phone access ----------

// Turned on with the site's address (remote.ts), as the cute screen's RemoteRows does; on, where and as whom, and a
// quiet link to turn it off.
function PhonePop() {
  const { s, t, err, refresh } = useApp();
  const T = useT();
  const p = usePops();
  const r = s.remote ?? { linked: false, site: "", name: "", state: "off" as const, error: "" };
  const [site, setSite] = useState(r.site);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const host = r.site.replace(/^https?:\/\//, "");
  const run = async (path: string, body: unknown) => {
    setBusy(true);
    setError("");
    try {
      await api(path, body);
      await refresh();
    } catch (e) {
      setError(err(e));
    }
    setBusy(false);
  };
  if (r.linked) return (
    <>
      <p className="sset-kicker">{t("settings.remote.title")}</p>
      <p className="sset-pop-title"><bdi className="sset-lat">{host}</bdi></p>
      {r.name && <p className="sset-pop-note">{t("settings.remote.how", { site: host, name: r.name })}</p>}
      {/* Asked first in a bubble beside it, the site's address struck through meanwhile (ui/ask.tsx). */}
      <AskButton
        className="sset-quiet" disabled={busy} onGo={() => run("remote/unlink", {}).then(() => p.close())} strike={(at) => at.closest(".sset-pop")?.querySelector(".sset-pop-title")}
        ask={{ question: t("serious.ask.phone.q"), what: host, note: t("serious.ask.phone.note"), go: t("serious.ask.phone.go"), danger: true }}
      >{t("settings.remote.unlink")}</AskButton>
      {error && <p className="sset-status bad" role="alert" dir="auto">{error}</p>}
    </>
  );
  return (
    <form className="sset-pop-form" onSubmit={(e) => { e.preventDefault(); run("remote/link", { site }); }}>
      <p className="sset-kicker">{t("settings.remote.site")}</p>
      <input className="sset-in big" type="text" dir="ltr" placeholder="navira.example.com" aria-label={t("settings.remote.site")} value={site} onChange={(e) => setSite(e.target.value)} />
      {busy && <FlowerLoader size={26} />}
      {error && <p className="sset-status bad" role="alert" dir="auto">{error}</p>}
      <div className="sset-pop-end"><button type="submit" className="s-pill on sset-pill" disabled={busy || !site.trim()}><Icon name="phone" />{t("settings.remote.link")}</button></div>
    </form>
  );
}

function PhonePara() {
  const { s, t, err } = useApp();
  const T = useT();
  const r = s.remote ?? { linked: false, site: "", name: "", state: "off" as const, error: "" };
  const host = r.site.replace(/^https?:\/\//, "");
  // The connection's trouble while it is down, and a name the site wouldn't take at any time: signing in there needs it.
  const shown = r.linked && r.error && (r.state !== "on" || r.error.startsWith("remote_name"));
  const problem = shown ? err(Object.assign(new Error(r.error), { code: r.error })) : "";
  const pop = () => <PhonePop />;
  return (
    <Para id="phone" n={8} name={T("names.phone")} side={<><p>{T("phoneSide")}</p>{problem && <p className="sset-status bad" role="alert" dir="auto">{problem}</p>}</>}>
      <p className="sset-say">
        {r.linked
          ? fill(T("phoneSayOn"), {
            site: <Word id="phone" label={t("settings.remote.title")} value={host} pop={pop}><bdi className="sset-lat">{host}</bdi></Word>,
            state: <State tone={r.state === "on" ? "on" : r.state === "connecting" ? "wait" : "off"}>{t(`settings.remote.${r.state}`)}</State>,
            name: <bdi>{r.name}</bdi>,
          })
          : fill(T("phoneSayOff"), { state: <Word id="phone" label={t("settings.remote.title")} value={T("phoneOff")} pop={pop}>{T("phoneOff")}</Word> })}
      </p>
    </Para>
  );
}

// ---------- 09 the home page's jobs, and 10 the display ----------

function HomePara({ draft, update }: Props) {
  const { t, lang } = useApp();
  const T = useT();
  const choice = homeJobsFrom(draft.homeJobs);
  const setHome = (key: string, value: unknown) => update((d) => { d.homeJobs = { ...choice, [key]: value }; });
  const order = String(t(`settings.homeJobs.orders.${choice.order}`));
  return (
    <Para id="home-jobs" n={9} name={T("names.home")} side={<><p>{t("settings.homeJobs.note")}</p>{choice.days === 1 && <p>{t("settings.homeJobs.dayHint")}</p>}</>}>
      <p className="sset-say">
        {fill(T("homeSay"), {
          count: (
            <Word id="count" label={t("settings.homeJobs.count")} value={String(choice.count)}
              pop={() => <Choices kicker={t("settings.homeJobs.count")} value={String(choice.count)} options={HOME_COUNTS.map((n) => ({ value: String(n), label: t("settings.homeJobs.countOption", { n }) }))} onPick={(v) => setHome("count", Number(v))} />}>
              {choice.count}
            </Word>
          ),
          days: (
            <Word id="days" label={t("settings.homeJobs.days")} value={T(`days.d${choice.days}`)}
              pop={() => <Choices kicker={t("settings.homeJobs.days")} value={String(choice.days)} options={HOME_DAYS.map((n) => ({ value: String(n), label: t(`settings.homeJobs.dayOptions.${n}`) }))} onPick={(v) => setHome("days", Number(v))} />}>
              {T(`days.d${choice.days}`)}
            </Word>
          ),
          order: (
            <Word id="order" label={t("settings.homeJobs.order")} value={order}
              pop={() => <Choices kicker={t("settings.homeJobs.order")} value={choice.order} options={HOME_ORDERS.map((o) => ({ value: o, label: t(`settings.homeJobs.orders.${o}`) }))} onPick={(v) => setHome("order", v)} />}>
              {lang === "en" ? order.charAt(0).toLowerCase() + order.slice(1) : order}
            </Word>
          ),
        })}
      </p>
    </Para>
  );
}

function DisplayPara({ draft, set }: Props) {
  const { t, lang, setLang, theme, setTheme, look, setLook } = useApp();
  const T = useT();
  const name = String(draft.displayName ?? "").trim();
  const namePop = () => <TextPop kicker={t("settings.displayName")} value={draft.displayName} onChange={(v) => set("displayName", v)} />;
  const langName = (l: string) => (l === "he" ? "עברית" : "English");
  const themeKey = theme === "dark" ? "themeDark" : theme === "light" ? "themeLight" : "themeSystem";
  const looks = ["cute", "serious"] as const;
  return (
    <Para id="general" n={10} name={T("names.display")} side={
      <>
        <p>{T("displaySide")}</p>
        <p>{looks.map((l) => <React.Fragment key={l}><b className="sset-ink">{t(l === "cute" ? "settings.lookCute" : "settings.lookSerious")}</b>: {T(`lookHints.${l}`)} </React.Fragment>)}</p>
        {(!LANGUAGES_ON || !THEMES_ON) && <p>{T("soonSide")}</p>}
      </>
    }>
      <p className="sset-say">
        {fill(T("lookSay"), {
          name: name ? <Word id="name" label={t("settings.displayName")} value={name} pop={namePop}><Nm text={name} /></Word> : <Word plus id="name" label={t("settings.displayName")} pop={namePop}>{T("addName")}</Word>,
          lang: LANGUAGES_ON
            ? <Word id="lang" label={t("settings.uiLanguage")} value={langName(lang)} pop={() => <Choices kicker={t("settings.uiLanguage")} value={lang} options={["he", "en"].map((l) => ({ value: l, label: langName(l) }))} onPick={(l) => setLang(l as "he" | "en")} />}>{langName(lang)}</Word>
            : <span className="sset-fixed">{langName(lang)}<Soon /></span>,
          theme: THEMES_ON
            ? <Word id="theme" label={t("settings.uiTheme")} value={t(`settings.${themeKey}`)} pop={() => <Choices kicker={t("settings.uiTheme")} value={theme} options={[["light", "themeLight"], ["dark", "themeDark"], ["", "themeSystem"]].map(([v, k]) => ({ value: v, label: t(`settings.${k}`) }))} onPick={setTheme} />}>{t(`settings.${themeKey}`)}</Word>
            : <span className="sset-fixed">{t(`settings.${themeKey}`)}<Soon /></span>,
          look: (
            <Word id="look" label={t("settings.uiLook")} value={t(look === "cute" ? "settings.lookCute" : "settings.lookSerious")}
              pop={() => <Choices kicker={t("settings.uiLook")} value={look} options={looks.map((l) => ({ value: l, label: t(l === "cute" ? "settings.lookCute" : "settings.lookSerious") }))} onPick={(l) => setLook(l as typeof look)} note={T(`lookHints.${look}`)} />}>
              {t(look === "cute" ? "settings.lookCute" : "settings.lookSerious")}
            </Word>
          ),
        })}
      </p>
    </Para>
  );
}

// ---------- the page ----------

// The cute screen's topics in the address (#daily), and the home page's link to its jobs (#home-jobs), come to their
// paragraph here.
const HASH: Record<string, string> = { place: "place", roles: "roles", applying: "applying", daily: "daily", alerts: "alerts", connections: "connections", general: "general", "home-jobs": "home-jobs" };

export function SettingsSerious() {
  const T = useT();
  const { draft, saving, update, set, setAuto } = useSettingsDraft();
  const [auto, setAutoInfo] = useAutomation();
  const root = useRef<HTMLDivElement>(null);
  const entries = useRef<Record<string, Entry>>({});
  // The words register their popovers again as the page draws.
  entries.current = {};
  const [open, setOpen] = useState("");
  // A popover that closes fades back into its word (shut) rather than vanishing.
  const [last, setLast] = useState("");
  const [shut, setShut] = useState("");
  if (last !== open) {
    setLast(open);
    if (last && last !== open && !still()) setShut(last);
    if (open && open === shut) setShut("");
  }
  useEffect(() => {
    if (!shut) return;
    const timer = setTimeout(() => setShut(""), POP_OUT_MS);
    return () => clearTimeout(timer);
  }, [shut]);
  // Open, a popover closes on a press anywhere but in it or on its word, and on Escape, the focus back on its word.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const target = e.target as Element;
      if (target.closest?.(".sset-pop") || entries.current[open]?.el.current?.contains(target) || target.closest?.(`[aria-expanded="true"].sset-w`)) return;
      setOpen("");
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      const word = entries.current[open]?.el.current;
      setOpen("");
      word?.focus({ preventScroll: true });
    };
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", escape);
    return () => { removeEventListener("pointerdown", away, true); removeEventListener("keydown", escape); };
  }, [open]);
  useEffect(() => {
    const id = HASH[location.hash.slice(1)];
    if (draft && id) document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [Boolean(draft)]);
  const pops: Pops = {
    open, entries, root,
    toggle: (id) => setOpen((cur) => (cur === id ? "" : id)),
    close: (back = false) => {
      const word = entries.current[open]?.el.current;
      setOpen("");
      if (back) word?.focus({ preventScroll: true });
    },
  };
  if (!draft) {
    return (
      <div className="sset" ref={root}>
        <section className="sset-hero"><div className="sset-hero-top"><div className="sset-hero-label"><h1>{T("label")}</h1></div></div><FlowerLoader size={46} className="sset-loading" /></section>
      </div>
    );
  }
  const props: Props = { draft, update, set, setAuto, auto, setAutoInfo };
  return (
    <PopsCtx.Provider value={pops}>
      <div className="sset" ref={root}>
        <Hero {...props} saving={saving} />
        <AreasPara {...props} />
        <RolesPara {...props} />
        <ApplyingPara {...props} />
        <Chapter title={T("chapters.auto")} text={T("chapters.autoText")} />
        <DailyPara {...props} />
        <AlertsPara {...props} />
        <Chapter title={T("chapters.links")} text={T("chapters.linksText")} />
        <AiPara {...props} />
        <SendingPara {...props} />
        <PhonePara />
        <Chapter title={T("chapters.look")} text={T("chapters.lookText")} />
        <HomePara {...props} />
        <DisplayPara {...props} />
        <div className="sset-end">
          <p>{T("end")}</p>
          <button type="button" className="s-next" onClick={() => goTo("/")}>
            {T("toHome")}<svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9 H32 M24 2 L32 9 L24 16" /></svg>
          </button>
        </div>
        {[shut, open].filter((id, i, all) => id && all.indexOf(id) === i).map((id) => <PopBox key={id} id={id} leaving={id !== open} />)}
      </div>
    </PopsCtx.Provider>
  );
}
