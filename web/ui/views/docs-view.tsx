// The tools, the CV rules, the files and the CV and letter editor (Sean's picks of 2026-11-28 from
// the remaining pages board in user/mockups/navira-redesign). The tools (option ג, "תא צבע לכל קבוצה"): each group a
// flat colour cell with a white drawing, its tools in a list beside it, each with its field where it takes one and a
// round button that runs it. The rules (option ב, "אינדקס בצד"): the four parts in an index at the side that follows the
// reading, the limits as fields on a line, the banned phrases as tags, the ATS terms open, the rules document read or
// edited in place, and a way to ask for a change in words. The files (option ג, "טבלה ועץ"): the CVs and letters in one
// table, the workspace's files as a tree, and the open file beside it, on grey paper when it can only be read. The
// editor (option ד, "הבנייה כדרך"): the build's steps in a row, as build.py really goes, ending with the ATS score when
// it gives one, then all the build said, and the source and the PDF side by side. What they do is views/docs.tsx's
// hooks: the saves, the builds and the conversations started.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { COMMANDS, useApp } from "../app";
import { SaveNote } from "../autosave";
import { FlowerLoader } from "../flower-loader";
import { PageSkeleton } from "./skeleton";
import { Markdown } from "../kit";
import { type BuildResult, CODE_FILE, type EditorDoc, LIMITS, type Source, useAtsTerms, useChecks, useDocument, useEditor, useFileDoc, useFilesData, useTools, useViaChat } from "./docs";

type T = ReturnType<typeof useApp>["t"];
// This page's own words (ui/page-text/docs.ts).
const words = (t: T) => (key: string, params?: Record<string, string | number>) => t(`navira.docs.${key}`, params);
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pad2 = (n: number) => String(n).padStart(2, "0");
const baseName = (file: string) => file.slice(file.lastIndexOf("/") + 1);

// What shows, and whether it is on its way out: a change waits while the old one fades (ms, as navira-docs.css's
// .out), then the new one comes in. With less motion asked for, at once.
function useSwap<V>(value: V, ms = 170): [V, boolean] {
  const [shown, setShown] = useState(value);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (Object.is(value, shown)) { setLeaving(false); return; }
    if (still()) { setShown(value); return; }
    setLeaving(true);
    const timer = setTimeout(() => { setShown(value); setLeaving(false); }, ms);
    return () => clearTimeout(timer);
  }, [value]);
  return [shown, leaving];
}

// ---------- small marks, drawn as the board draws them ----------
const Ico = ({ children, className = "sd-ico", box = "0 0 24 24" }: { children: React.ReactNode; className?: string; box?: string }) => (
  <svg className={className} viewBox={box} aria-hidden="true">{children}</svg>
);
const Play = () => <Ico><path d="M8 5.5v13l10.5-6.5z" /></Ico>;
const Bin = () => <Ico><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></Ico>;
const Minus = () => <Ico><path d="M5 12h14" /></Ico>;
const Plus = () => <Ico><path d="M12 5v14M5 12h14" /></Ico>;
const Cross = () => <Ico box="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></Ico>;
const Down = () => <Ico className="sd-ico sd-down"><path d="M6 9l6 6 6-6" /></Ico>;
const Pencil = () => <Ico><path d="M4.5 19.5h4l10-10-4-4-10 10z" /><path d="M13 7l4 4" /></Ico>;
const BackToView = () => <Ico className="sd-ico sd-flip"><path d="M9 7.5L4.5 12 9 16.5" /><path d="M4.5 12h10a5 5 0 0 1 0 10h-2" /></Ico>;
const Lock = () => <Ico><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Ico>;
const Page = () => <Ico><path d="M6.5 3.5h7.5l4 4v13h-11.5z" /><path d="M14 3.5v4h4" /></Ico>;
const Code = () => <Ico><path d="M9 7l-5 5 5 5M15 7l5 5-5 5" /></Ico>;
const Folder = () => <Ico><path d="M3.5 6.5h6l2 2h9v10.5h-17z" /></Ico>;
const Warn = () => <Ico><path d="M12 4.5l8.5 15h-17z" /><path d="M12 10v4.2M12 16.9v.1" /></Ico>;
const Info = () => <Ico><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.5M12 7.9v.1" /></Ico>;
const Tick = () => <Ico className="sd-ico sd-tick"><path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} /></Ico>;
const Rebuild = () => <Ico><path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" /><path d="M19.5 4.5v4.5H15" /></Ico>;
const Back = () => <Ico className="sd-ico sd-flip"><path d="M10 6l6 6-6 6" /><path d="M16 12H4" /></Ico>;
const Chev = () => <Ico className="sd-chev sd-flip" box="0 0 20 20"><path d="M12 5 L7 10 L12 15" /></Ico>;
// The home page's arrow, for the green links (.s-next).
const Arrow = () => <svg viewBox="0 0 34 18" aria-hidden="true"><path d="M1 9h31M24 2l8 7-8 7" /></svg>;
// A blank page with lines, for what isn't there yet.
const BlankPage = () => (
  <svg className="sd-blank" viewBox="0 0 72 72" aria-hidden="true"><path d="M18 8h26l12 12v44H18z" /><path d="M44 8v12h12" /><path d="M26 34h22M26 42h22M26 50h14" /></svg>
);

function Crumb({ parts }: { parts: React.ReactNode[] }) {
  return <p className="sd-crumb">{parts.map((p, i) => <React.Fragment key={i}>{i > 0 && <i aria-hidden="true">/</i>}{p}</React.Fragment>)}</p>;
}

// The top of each page: where it is, its large name and a line, and at its other side what belongs there.
function Hero({ crumb, title, text, side }: { crumb: React.ReactNode[]; title: string; text: string; side?: React.ReactNode }) {
  return (
    <section className="sd-hero">
      <div className="sd-hero-main">
        <Crumb parts={crumb} />
        <h1>{title}</h1>
        <p className="sd-hero-text">{text}</p>
      </div>
      {side && <div className="sd-hero-side">{side}</div>}
    </section>
  );
}

// While a part loads: the flower alone, turning leaf after leaf in the middle of where it will be; no words and no grey
// bars (Sean 2026-11-30, yes to "רק הפרח, כמו בדף המשרה"). Its word is for a screen reader only. A whole page loading
// shows the page's flower instead (PageSkeleton).
function Waiting() {
  const { t } = useApp();
  return (
    <div className="sd-wait" role="status">
      <FlowerLoader size={56} />
      <span className="sd-hide">{t("common.loading")}</span>
    </div>
  );
}

// ---------- a source shown and edited as the boards draw code: numbered lines, its marks in colour ----------
// The coloured lines lie under a text box that holds the same text in see through letters, the same font and the
// same wrapping, so typing is the browser's own (undo, selecting, pasting) and the colours follow it. Colour only:
// a heavier or slanted letter would set a line wider than the box's and the caret would drift.
type Lang = "tex" | "md" | "json" | "code" | "plain";
export const langOf = (file: string): Lang =>
  /\.(tex|sty|cls)$/i.test(file) ? "tex" : /\.md$/i.test(file) ? "md" : /\.json$/i.test(file) ? "json" : /\.(py|ts|tsx|js|mjs)$/i.test(file) ? "code" : "plain";
// The marks of each kind of file, each group a colour: a command (cc), a bracket (cb), a note (cm), quoted code or a
// string (cq), bold words (cs), a JSON value (cv).
const PAINT: Record<Exclude<Lang, "plain">, RegExp> = {
  tex: /(?<cc>\\[A-Za-z@]+|\\.)|(?<cm>%.*$)|(?<cb>[{}[\]])/g,
  md: /(?<cm><!--.*?-->)|(?<cq>`[^`]+`)|(?<cs>\*\*[^*]+\*\*)/g,
  json: /(?<cc>"(?:[^"\\]|\\.)*"(?=\s*:))|(?<cv>"(?:[^"\\]|\\.)*")|(?<cb>[{}[\],:])/g,
  code: /(?<cm>(?:#|\/\/).*$)|(?<cq>"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)/g,
};
function paint(line: string, lang: Lang): React.ReactNode {
  if (lang === "plain") return line;
  if (lang === "md" && /^#{1,6}\s/.test(line)) return <span className="ch">{line}</span>;
  const out: React.ReactNode[] = [];
  let last = 0;
  // A list's mark at the start of a line of Markdown.
  const mark = lang === "md" ? line.match(/^(\s*)([-*]|\d+\.)(?=\s)/) : null;
  if (mark) { out.push(mark[1], <span key="mark" className="cb">{mark[2]}</span>); last = mark[0].length; }
  const re = new RegExp(PAINT[lang].source, "g");
  re.lastIndex = last;
  for (let m = re.exec(line); m; m = re.exec(line)) {
    if (!m[0]) { re.lastIndex++; continue; }
    if (m.index > last) out.push(line.slice(last, m.index));
    const kind = Object.entries(m.groups ?? {}).find(([, v]) => v !== undefined)?.[0];
    out.push(<span key={m.index} className={kind}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function CodeArea({ value, onChange, readOnly = false, lang, label, autoFocus = false }: { value: string; onChange?: (v: string) => void; readOnly?: boolean; lang: Lang; label: string; autoFocus?: boolean }) {
  // The line the caret is on, lit softly while the box has the focus.
  const [cur, setCur] = useState(-1);
  const lines = useMemo(() => value.split("\n"), [value]);
  const painted = useMemo(() => lines.map((line) => (line ? paint(line, lang) : "​")), [lines, lang]);
  const find = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const box = e.currentTarget;
    setCur(box.value.slice(0, box.selectionStart).split("\n").length - 1);
  };
  return (
    <div className="sd-code" dir="ltr">
      <ol className="sd-lines" aria-hidden="true">{painted.map((line, i) => <li key={i} className={i === cur && !readOnly ? "cur" : undefined}>{line}</li>)}</ol>
      <textarea className="sd-ta" dir="ltr" spellCheck={false} readOnly={readOnly} aria-label={label} value={value} autoFocus={autoFocus}
        onChange={(e) => onChange?.(e.target.value)} onSelect={find} onFocus={find} onBlur={() => setCur(-1)} />
    </div>
  );
}

// ---------- the tools ----------
// Each group's cell: its colour and its white drawing (the board's), each stroke measured as 1 so the page's coming in
// draws it (build-in.ts), and a move of its own under the pointer (navira-docs.css).
const DRAWINGS: Record<string, string[]> = {
  sun: ["M8 54h56", "M18 54a18 18 0 0 1 36 0", "M36 22v-9M17 31l-6-6M55 31l6-6", "M26 62h20"],
  chart: ["M10 60h52", "M14 50l14-14 10 8 20-22", "M47 22h11v11"],
  picture: ["M11 14h50v42h-50z", "M11 47l14-14 12 12 8-8 16 16", "M41.5 27a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0"],
  link: ["M30 42l12-12", "M27 34l-6 6a8.5 8.5 0 0 0 12 12l6-6", "M45 38l6-6a8.5 8.5 0 0 0-12-12l-6 6"],
  sliders: ["M14 20h44M14 36h44M14 52h44", "M22.5 20a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0", "M40.5 36a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0", "M18.5 52a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0"],
};
const GROUP_LOOK: Record<string, { tone: string; drawing: string }> = {
  daily: { tone: "s-green", drawing: "sun" },
  growth: { tone: "s-blue", drawing: "chart" },
  showcase: { tone: "s-yellow light", drawing: "picture" },
  connect: { tone: "s-black", drawing: "link" },
  setup: { tone: "light sdt-outline", drawing: "sliders" },
};
const LEGEND = ["daily", "growth", "showcase", "connect"];

export function ToolsView() {
  const { t } = useApp();
  const w = words(t);
  const { args, setArg, run } = useTools();
  const total = COMMANDS.reduce((n, g) => n + g.items.length, 0);
  return (
    <div className="sd sdt">
      <Hero crumb={[w("more"), w("tools.title")]} title={w("tools.title")} text={w("tools.text")}
        side={
          <div className="sdt-side">
            <span>{w("tools.count", { tools: total, groups: COMMANDS.length })}</span>
            <span className="sdt-legend">{LEGEND.map((g) => <span key={g}><i className={GROUP_LOOK[g].tone.split(" ")[0]} />{w(`tools.legend.${g}`)}</span>)}</span>
          </div>
        } />
      {COMMANDS.map(({ group, items }) => {
        const look = GROUP_LOOK[group] ?? GROUP_LOOK.setup;
        return (
          <section key={group} className="sdt-band" aria-label={t(`tools.groups.${group}`)}>
            <div className={`s-cell ${look.tone}`}>
              <div className="s-cell-top">
                <span className="sdt-cnt">{w("tools.inGroup", { n: pad2(items.length) })}</span>
                <svg className={`s-draw sdt-draw sdt-draw-${look.drawing}`} viewBox="0 0 72 72" aria-hidden="true">{DRAWINGS[look.drawing].map((d) => <path key={d} d={d} pathLength={1} />)}</svg>
              </div>
              <div>
                <h2>{t(`tools.groups.${group}`)}</h2>
                <p className="sdt-cmds" dir="ltr">{items.map((c) => `/${c.id}`).join("  ")}</p>
              </div>
            </div>
            <div className="sdt-list">
              {items.map((c) => {
                const [title, , hint] = t(`tools.commands.${c.id}`) as string[];
                // What to type, in this page's words where it has its own (a flag kept apart from the Hebrew round it).
                const own = `navira.docs.tools.hint.${c.id}`;
                const asked = c.arg ? (t(own) === own ? hint : t(own)) : "";
                return (
                  <form key={c.id} className={`sdt-it ${c.danger ? "danger" : ""}`} onSubmit={(e) => { e.preventDefault(); run(c.id); }}>
                    <div className="sdt-what">
                      <div className="sdt-t"><b>{title}</b><code dir="ltr">/{c.id}</code></div>
                      <p>{w(`tools.desc.${c.id}`)}</p>
                    </div>
                    <div className="sdt-arg">
                      {c.arg
                        // Empty, the page's way, so the hint reads from its side; typed in, the way of what was typed.
                        ? <input type="text" className="sd-line" placeholder={asked} aria-label={asked} dir={args[c.id] ? "auto" : undefined} value={args[c.id] ?? ""} onChange={(e) => setArg(c.id, e.target.value)} />
                        : <span className="sdt-none">{w("tools.noArg")}</span>}
                    </div>
                    <button type="submit" className="sd-round sdt-run" aria-label={w("tools.runOne", { name: title })} data-tip={w("tools.run")}>{c.danger ? <Bin /> : <Play />}</button>
                  </form>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- the CV rules ----------
const SECTIONS = ["limits", "banned", "terms", "doc"] as const;
type Section = (typeof SECTIONS)[number];
const HIGHLIGHT = "M3 13 C 30 12, 70 9, 97 7";

// A limit: its name, the number large on a line, its range, and a step down and up; a step rolls the number in from
// the side it went.
function LimitField({ name, min, max, value, onChange }: { name: string; min: number; max: number; value: number | string; onChange: (v: number | string) => void }) {
  const { t } = useApp();
  const w = words(t);
  const input = useRef<HTMLInputElement>(null);
  const label = w(`rules.limits.${name}`);
  const now = Number(value);
  const step = (by: number) => {
    const next = Math.min(max, Math.max(min, (Number.isFinite(now) && String(value).trim() !== "" ? Math.round(now) : min) + by));
    if (next === now) return;
    onChange(next);
    if (!still()) input.current?.animate([{ transform: `translateY(${by > 0 ? 10 : -10}px)`, opacity: 0.15 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  };
  return (
    <div className="sdr-field">
      <label htmlFor={`sdr-limit-${name}`}>{label}</label>
      <div className="sdr-input">
        <input ref={input} id={`sdr-limit-${name}`} type="number" min={min} max={max} step={1} value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="sdr-range">{w("rules.range", { min, max })}</span>
        <span className="sdr-step">
          <button type="button" className="sd-round sm" aria-label={`${w("rules.less")}: ${label}`} disabled={Number.isFinite(now) && now <= min} onClick={() => step(-1)}><Minus /></button>
          <button type="button" className="sd-round sm" aria-label={`${w("rules.more")}: ${label}`} disabled={Number.isFinite(now) && now >= max} onClick={() => step(1)}><Plus /></button>
        </span>
      </div>
    </div>
  );
}

function SecHead({ n, title, end }: { n: number; title: string; end?: React.ReactNode }) {
  return <div className="sdr-head"><span className="sd-kicker">{pad2(n)}</span><h2>{title}</h2>{end}</div>;
}

// The rules document: read as a page, or its text edited in place (useDocument saves it), one fading into the other.
function RulesDoc({ state }: { state: ReturnType<typeof useDocument> }) {
  const { t } = useApp();
  const w = words(t);
  const { doc, editing, setEditing, error, saving } = state;
  const [shown, leaving] = useSwap(editing !== null ? "edit" : "view");
  // The text as last edited, for the editor while it fades out after going back to the page.
  const lastText = useRef("");
  if (editing !== null) lastText.current = editing;
  if (!doc) return error ? <p className="sd-error">{error}</p> : <Waiting />;
  return (
    <div key={shown} className={`sdr-doc sd-in ${leaving ? "out" : ""}`}>
      <div className="sdr-bar">
        {shown === "edit"
          ? <><button type="button" className="s-pill" onClick={() => setEditing(null)}><BackToView />{w("rules.back")}</button><SaveNote state={saving} all /></>
          : <button type="button" className="s-pill" onClick={() => setEditing(doc.text)}><Pencil />{w("rules.edit")}</button>}
        <span className="sdr-path" dir="ltr">user/CV_RULES.md</span>
      </div>
      {shown === "edit"
        ? <div className="sd-box sdr-src"><CodeArea value={editing ?? lastText.current} onChange={(v) => setEditing(v)} lang="md" label={t("docs.rulesTitle")} autoFocus /></div>
        : <Markdown src={doc.markdown} className="md sd-doc" dir="ltr" />}
    </div>
  );
}

export function RulesView() {
  const { t } = useApp();
  const w = words(t);
  const checks = useChecks();
  const { draft } = checks;
  const ats = useAtsTerms();
  const docState = useDocument("rules");
  const viaChat = useViaChat("docs.rulesDraft");
  const [termsOpen, setTermsOpen] = useState(true);
  const [on, setOn] = useState<Section>("limits");
  // Phrases on their way out, faded before they go.
  const [leaving, setLeaving] = useState<Set<string>>(new Set());
  useEffect(() => { ats.load(); }, []);

  // The index follows the reading: the part crossing a band near the window's top is the one marked.
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(e.target.id.slice(4), e.isIntersecting);
      const first = SECTIONS.find((id) => seen.get(id));
      if (first) setOn(first);
    }, { rootMargin: "-22% 0px -62% 0px" });
    for (const id of SECTIONS) { const el = document.getElementById(`sdr-${id}`); if (el) watch.observe(el); }
    return () => watch.disconnect();
  }, []);
  const go = (id: Section) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(`sdr-${id}`)?.scrollIntoView({ behavior: still() ? "auto" : "smooth", block: "start" });
    setOn(id);
  };
  const drop = (gi: number, phrase: string) => {
    if (still()) { checks.remove(gi, phrase); return; }
    const key = `${gi}:${phrase}`;
    setLeaving((cur) => new Set(cur).add(key));
    setTimeout(() => {
      checks.remove(gi, phrase);
      setLeaving((cur) => { const next = new Set(cur); next.delete(key); return next; });
    }, 180);
  };
  const counts: Record<Section, string> = {
    limits: String(LIMITS.length),
    banned: draft ? String(draft.banned.reduce((n, g) => n + g.phrases.length, 0)) : "",
    terms: ats.terms ? String(ats.terms.length) : "",
    doc: "md",
  };

  return (
    <div className="sd sdr">
      <Hero crumb={[w("more"), w("rules.title")]} title={w("rules.title")} text={w("rules.text")} side={<span className="sd-state on">{w("rules.autosave")}</span>} />
      <div className="sdr-body">
        <aside className="sdr-idx">
          <span className="sd-kicker">{w("rules.onPage")}</span>
          <ol>
            {SECTIONS.map((id, i) => (
              <li key={id} className={on === id ? "on" : undefined}>
                <a href={`#sdr-${id}`} onClick={go(id)} aria-current={on === id ? "true" : undefined}>
                  <span className="sdr-n">{pad2(i + 1)}</span>
                  <span className="sdr-w"><svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength={100} d={HIGHLIGHT} /></svg>{w(`rules.index.${id}`)}</span>
                  <span className="sdr-c">{counts[id]}</span>
                </a>
              </li>
            ))}
          </ol>
          {typeof checks.saving === "object" && checks.saving && <div className="sdr-saved"><SaveNote state={checks.saving} /></div>}
          <div className="sdr-chat">
            <span className="sd-kicker">{w("rules.chatKicker")}</span>
            <p>{w("rules.chatText")}</p>
            <button type="button" className="s-next sm" onClick={viaChat}>{w("rules.chatGo")}<Arrow /></button>
          </div>
        </aside>

        <div className="sdr-content">
          <section id="sdr-limits" className="sdr-sec">
            <SecHead n={1} title={w("rules.index.limits")} />
            <p className="sd-text">{w("rules.limitsText")}</p>
            {!draft ? (checks.error ? <p className="sd-error">{checks.error}</p> : <Waiting />) : (
              <div className="sdr-grid sd-in">
                {LIMITS.map(([name, min, max]) => (
                  <LimitField key={name} name={name} min={min} max={max} value={draft.limits[name] ?? ""} onChange={(v) => checks.update((d) => { d.limits[name] = v; })} />
                ))}
              </div>
            )}
          </section>

          <section id="sdr-banned" className="sdr-sec">
            <SecHead n={2} title={w("rules.index.banned")} />
            <p className="sd-text">{w("rules.bannedText")}</p>
            {!draft ? (!checks.error && <Waiting />) : draft.banned.map((group, gi) => {
              const typed = checks.adding[gi] ?? "";
              return (
                <div key={gi} className="sdr-grp sd-in">
                  <h3 dir="ltr">{group.reason}</h3>
                  {group.phrases.length > 0 && (
                    <div className="sdr-tags">
                      {group.phrases.map((p) => (
                        <span key={p} className={`sdr-tag ${leaving.has(`${gi}:${p}`) ? "out" : ""}`}>
                          <bdi dir="ltr">{p}</bdi>
                          <button type="button" className="sdr-x" aria-label={w("rules.remove", { phrase: p })} onClick={() => drop(gi, p)}><Cross /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  <form className="sdr-add" onSubmit={(e) => { e.preventDefault(); checks.add(gi); }}>
                    <input type="text" className="sd-line" dir={typed ? "ltr" : undefined} placeholder={w("rules.newPhrase")} aria-label={`${w("rules.newPhrase")}: ${group.reason}`} value={typed} onChange={(e) => checks.setAdding({ ...checks.adding, [gi]: e.target.value })} />
                    <button type="submit" className={`s-pill sm ${typed.trim() ? "on" : ""}`}>{w("rules.add")}</button>
                  </form>
                </div>
              );
            })}
          </section>

          <section id="sdr-terms" className="sdr-sec">
            <SecHead n={3} title={w("rules.index.terms")}
              end={<button type="button" className="s-pill sm sdr-fold" aria-expanded={termsOpen} aria-controls="sdr-terms-list" onClick={() => setTermsOpen(!termsOpen)}><Down />{w(termsOpen ? "rules.fold" : "rules.unfold")}</button>} />
            <div id="sdr-terms-list" className={`sdr-open ${termsOpen ? "on" : ""}`} aria-hidden={!termsOpen}>
              <div><div className="sdr-open-in">
                <p className="sd-text">{w("rules.termsText")}</p>
                {ats.error ? <p className="sd-error">{ats.error}</p> : ats.terms
                  ? <div className="sdr-terms sd-in" dir="ltr">{ats.terms.map((x) => <span key={x} className="sdr-term">{x}</span>)}</div>
                  : <Waiting />}
              </div></div>
            </div>
          </section>

          <section id="sdr-doc" className="sdr-sec">
            <SecHead n={4} title={w("rules.index.doc")} />
            <RulesDoc state={docState} />
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------- the files ----------
type Row = { name: string; cv?: Source; letter?: Source; modified: number };
// The CVs and letters as one row per application name, the latest first.
function tableRows(sources: Source[]): Row[] {
  const rows = new Map<string, Row>();
  for (const s of sources) {
    const row = rows.get(s.name) ?? { name: s.name, modified: 0 };
    if (s.kind === "cv") row.cv = s; else row.letter = s;
    row.modified = Math.max(row.modified, s.modified ?? 0);
    rows.set(s.name, row);
  }
  return [...rows.values()].sort((a, b) => b.modified - a.modified);
}
const day = (ms: number) => { if (!ms) return ""; const d = new Date(ms); return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`; };
// An application's name with its underscores in grey, as the board sets it.
const Name = ({ name }: { name: string }) => <>{name.split("_").map((part, i) => <React.Fragment key={i}>{i > 0 && <i>_</i>}{part}</React.Fragment>)}</>;

function PdfCell({ row }: { row: Row }) {
  const { t } = useApp();
  const w = words(t);
  const docs = [row.cv, row.letter].filter(Boolean) as Source[];
  const made = docs.filter((d) => d.pdf);
  if (!made.length) return <span className="sdf-no">{w("files.none")}</span>;
  if (made.length < docs.length) return <span className="sdf-no">{w(row.cv?.pdf ? "files.noLetterPdf" : "files.noCvPdf")}</span>;
  return <span className="sdf-yes"><Tick />{w(docs.length > 1 ? "files.both" : "files.yes")}</span>;
}

function FileMark({ file, readOnly }: { file: string; readOnly?: boolean }) {
  return <span className="sdf-fi">{readOnly ? <Lock /> : /\.md$/i.test(file) ? <Page /> : <Code />}</span>;
}

// The open file: its path, whether it can only be read, the notes the board draws over it, and its text.
function FilePane({ file }: { file: string }) {
  const { t } = useApp();
  const w = words(t);
  const { doc, text, setText, error, saving } = useFileDoc(file);
  const cut = file.lastIndexOf("/");
  const code = Boolean(doc && !doc.readOnly && CODE_FILE.test(file));
  // The instructions file, whose Search settings block the settings screen writes (user/CLAUDE.md).
  const instructions = /(^|\/)CLAUDE\.md$/.test(file);
  return (
    <div className="sdf-pane">
      <div className="sdf-head">
        <span className="sdf-path" dir="ltr"><i>{file.slice(0, cut + 1)}</i>{file.slice(cut + 1)}</span>
        {doc?.readOnly ? <span className="sdf-ro"><Lock />{w("files.readOnlyTag")}</span> : doc && <SaveNote state={saving} />}
      </div>
      {!doc ? (error ? <p className="sd-note bad"><Warn /><span>{error}</span></p> : <Waiting />) : (
        <div className="sd-in">
          {(doc.readOnly || code || instructions) && (
            <div className="sdf-notes">
              {doc.readOnly && <p className="sd-note"><Lock /><span>{w("files.readOnly")}</span></p>}
              {code && <p className="sd-note warn"><Warn /><span>{t("files.code")}</span></p>}
              {instructions && <p className="sd-note"><Info /><span>{t("files.claude")}</span></p>}
            </div>
          )}
          <div className={`sd-box sdf-box ${doc.readOnly ? "ro" : ""}`}>
            <CodeArea value={text} onChange={setText} readOnly={doc.readOnly} lang={langOf(file)} label={file} />
          </div>
        </div>
      )}
    </div>
  );
}

export function FilesView() {
  const { t } = useApp();
  const w = words(t);
  const { groups, sources, error } = useFilesData();
  const [open, setOpen] = useState("");
  const [shown, leaving] = useSwap(open);
  // Which groups of the tree are open; untouched, the first is, and the one holding the open file.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const rows = useMemo(() => tableRows(sources ?? []), [sources]);
  const fileCount = groups?.reduce((n, g) => n + g.files.length, 0) ?? 0;
  const groupName = (title: string) => { const key = `navira.docs.files.groups.${title}`; const name = t(key); return name === key ? title : name; };
  return (
    <div className="sd sdf">
      <Hero crumb={[w("more"), w("files.title")]} title={w("files.title")} text={w("files.text")}
        side={<div className="sdf-links">{(["rules", "profile", "settings"] as const).map((k) => <a key={k} className="s-pill sm" href={`/${k}`}>{t(`files.links.${k}`)}</a>)}</div>} />

      <div className="sd-sec"><h2>{w("files.docs")}</h2>{sources && rows.length > 0 && <span className="sd-kicker">{w("files.docsCount", { apps: rows.length, docs: sources.length })}</span>}</div>
      <div className="sdf-tbl" role="table" aria-label={w("files.docs")}>
        <div className="sdf-th" role="row">
          {(["name", "cv", "letter", "pdf", "date"] as const).map((c) => <span key={c} role="columnheader">{w(`files.cols.${c}`)}</span>)}
        </div>
        {!sources ? <Waiting /> : !rows.length ? (
          <div className="sdf-empty sd-in"><BlankPage /><p>{w("files.noDocs")}</p></div>
        ) : rows.map((row) => (
          <div key={row.name} className="sdf-tr sd-in" role="row">
            <span role="cell" className="sdf-name" dir="ltr"><Name name={row.name} /></span>
            {(["cv", "letter"] as const).map((kind) => (
              <span key={kind} role="cell">
                {row[kind]
                  ? <a className="s-next sm" href={`/${kind}/${encodeURIComponent(row.name)}`} aria-label={w(kind === "cv" ? "files.editCv" : "files.editLetter", { name: row.name })}>{w("files.edit")}<Arrow /></a>
                  : <span className="sdf-no">{w("files.none")}</span>}
              </span>
            ))}
            <span role="cell"><PdfCell row={row} /></span>
            <span role="cell" className="sdf-d">{day(row.modified)}</span>
          </div>
        ))}
      </div>

      <div className="sd-sec sdf-two"><h2>{w("files.work")}</h2>{groups && <span className="sd-kicker">{w("files.groupsCount", { n: groups.length })}</span>}</div>
      <div className="sdf-work">
        <nav className="sdf-tree" aria-label={w("files.work")}>
          <div className="sdf-root"><Folder />{groups ? w("files.root", { n: fileCount }) : w("files.rootName")}</div>
          {error && <p className="sd-error">{error}</p>}
          {!groups && !error && <Waiting />}
          {groups?.map((g, gi) => {
            const isOpen = opened[g.title] ?? (gi === 0 || g.files.includes(open));
            return (
              <div key={g.title} className={`sdf-node sd-in ${isOpen ? "open" : ""}`}>
                <button type="button" className="sdf-n" aria-expanded={isOpen} onClick={() => setOpened({ ...opened, [g.title]: !isOpen })}>
                  <Chev /><span className="sdf-g">{groupName(g.title)}</span><span className="sdf-c">{g.files.length}</span>
                </button>
                <div className="sdf-kids" aria-hidden={!isOpen}><div><div className="sdf-kids-in">
                  {g.files.map((f) => (
                    <button key={f} type="button" className={`sdf-leaf ${open === f ? "on" : ""}`} aria-current={open === f ? "true" : undefined} tabIndex={isOpen ? 0 : -1} title={f} onClick={() => setOpen(f)}>
                      <FileMark file={f} readOnly={g.readOnly} /><bdi dir="ltr">{baseName(f)}</bdi>
                    </button>
                  ))}
                </div></div></div>
              </div>
            );
          })}
        </nav>
        <div className={`sdf-ed ${leaving ? "out" : ""}`}>
          {shown ? <FilePane key={shown} file={shown} /> : (
            <div className="sdf-pick sd-in"><BlankPage /><p>{t("files.pick")}</p></div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- the editor ----------
type StepState = "wait" | "done" | "fail" | "open" | "skip";
type Step = { id: string; title: string; state: StepState; note: React.ReactNode; score?: number; was?: boolean };

// What a CV's build printed, read the way templates/cv/one-page-clean/build.py, tools/verify_pdf.py and ats.py print
// it: the banned wording that stopped it, a compile that stopped, the PDF checked (its pages), the file saved for the
// employer, and the ATS score with what it missed, or why it was skipped.
function readBuild(output: string) {
  const find = (re: RegExp) => output.match(re);
  const stopped = /^BUILD STOPPED/m.test(output);
  return {
    stopped,
    found: stopped ? output.split("\n").filter((l) => /^line \d+:/.test(l)).length : 0,
    compileStopped: /^(COMPILE STOPPED|lualatex is not on PATH)/m.test(output),
    verified: find(/^Verified \S+ \(extractor: [^,)]+, pages: (\d+)\)/m),
    checkFailed: find(/^Error: \S+?\.pdf: (.+)$/m),
    saved: find(/^Saved (.+)$/m),
    ats: find(/^ATS score: ([\d.]+) \((\d+) of (\d+) posting terms\)/m),
    missing: find(/^Missing: (.+)$/m),
    skipped: find(/^ATS score skipped, not found: (.+)$/m),
  };
}

// Names in a Hebrew or English sentence: "a", "a and b", "a, b and c", and how many more past the first four.
function NameList({ names, and, more }: { names: string[]; and: string; more: (n: number) => string }) {
  const shown = names.slice(0, 4);
  return <>{shown.map((n, i) => <React.Fragment key={n}>{i > 0 && (i === shown.length - 1 && names.length <= 4 ? and : ", ")}<bdi dir="ltr">{n}</bdi></React.Fragment>)}{names.length > 4 && more(names.length - 4)}</>;
}

// The steps as the build goes: before a build, what each one does; after it, what it did, only where the output says
// so. A CV: the banned wording, the compile, the PDF's check, the copy saved for the employer, then the ATS score,
// which ats.py gives only when the posting is saved beside the CV, so it shows only when the output has it (or, before
// a build, when an earlier one left a score). A letter is saved and compiled, nothing more.
function steps(kind: string, result: BuildResult | null, doc: EditorDoc | null, w: ReturnType<typeof words>): Step[] {
  const S = (id: string, state: StepState, note: React.ReactNode, extra: Partial<Step> = {}): Step => ({ id, title: w(`editor.steps.${id}.title`), state, note, ...extra });
  const notDone = w("editor.steps.open");
  if (kind === "letter") {
    if (!result) return [S("text", "wait", w("editor.steps.text.wait")), S("letter", "wait", w("editor.steps.letter.wait"))];
    return [S("text", "done", w("editor.steps.text.done")), S("letter", result.ok ? "done" : "fail", w(`editor.steps.letter.${result.ok ? "done" : "fail"}`))];
  }
  const last = doc?.ats?.score;
  if (!result) {
    return [
      S("banned", "wait", w("editor.steps.banned.wait")),
      S("compile", "wait", w("editor.steps.compile.wait")),
      S("verify", "wait", w("editor.steps.verify.wait")),
      S("save", "wait", w("editor.steps.save.wait")),
      typeof last === "number" ? S("ats", "wait", w("editor.steps.ats.last"), { score: last, was: true }) : S("ats", "wait", w("editor.steps.ats.wait")),
    ];
  }
  const b = readBuild(result.output);
  const past = { banned: result.ok || b.compileStopped || Boolean(b.verified || b.checkFailed || b.saved || b.ats), compile: result.ok || Boolean(b.verified || b.checkFailed || b.saved || b.ats) };
  const list: Step[] = [
    b.stopped ? S("banned", "fail", w(b.found === 1 ? "editor.steps.banned.failOne" : "editor.steps.banned.fail", { n: b.found }))
      : S("banned", past.banned ? "done" : "open", past.banned ? w("editor.steps.banned.done") : notDone),
    b.compileStopped ? S("compile", "fail", w("editor.steps.compile.fail"))
      : S("compile", past.compile ? "done" : "open", past.compile ? w("editor.steps.compile.done") : notDone),
    b.verified ? S("verify", "done", <>{w("editor.steps.verify.done")} <bdi dir="ltr" className="sde-mono">pages: {b.verified[1]}</bdi></>)
      : b.checkFailed ? S("verify", "fail", w("editor.steps.verify.fail")) : S("verify", "open", notDone),
    b.saved ? S("save", "done", <><bdi dir="ltr" className="sde-mono">{baseName(b.saved[1].trim())}</bdi> {w("editor.steps.save.done")}</>) : S("save", "open", notDone),
  ];
  if (b.ats) {
    const missing = b.missing && b.missing[1].trim() !== "nothing" ? b.missing[1].split(",").map((x) => x.trim()).filter(Boolean) : [];
    list.push(S("ats", "done", (
      <>
        {w("editor.steps.ats.of", { matched: b.ats[2], total: b.ats[3] })}{" "}
        {missing.length ? <>{w(missing.length === 1 ? "editor.steps.ats.missingOne" : "editor.steps.ats.missing")} <NameList names={missing} and={w("editor.and")} more={(n) => w("editor.steps.ats.more", { n })} />.</> : w("editor.steps.ats.none")}
      </>
    ), { score: Number(b.ats[1]) }));
  } else if (b.skipped) {
    list.push(S("ats", "skip", <>{w("editor.steps.ats.skipped")} <bdi dir="ltr" className="sde-mono">{baseName(b.skipped[1].trim())}</bdi></>));
  } else if (!result.ok && doc?.ats) {
    // Stopped before scoring a CV that is scored (an earlier build left a score): the score wasn't reached.
    list.push(S("ats", "open", notDone));
  }
  return list;
}

// A number counting up to its value as it comes in.
function Count({ n }: { n: number }) {
  const [shown, setShown] = useState(still() ? n : 0);
  useEffect(() => {
    if (still()) { setShown(n); return; }
    let frame = 0;
    const from = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - from) / 700);
      setShown(p < 1 ? Math.round(n * (1 - Math.pow(1 - p, 3))) : n);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <>{shown}</>;
}

function Road({ list, busy }: { list: Step[]; busy: boolean }) {
  return (
    <ol className={`sde-road ${busy ? "busy" : ""}`} style={{ "--n": list.length } as React.CSSProperties}>
      {list.map((s, i) => (
        <li key={s.id} className={`sde-st ${s.state} ${s.score !== undefined ? "big" : ""}`} style={{ "--i": i } as React.CSSProperties}>
          <div className="sde-top">
            <span className="sde-num">{pad2(i + 1)}</span>
            <span className="sde-mark" aria-hidden="true">{s.state === "done" ? <Tick /> : s.state === "fail" ? <Ico><path d="M12 6.5v7M12 17v.1" /></Ico> : null}</span>
          </div>
          {s.score !== undefined
            ? <h3><b className={s.was ? "was" : undefined}>{s.was ? s.score : <Count n={s.score} />}</b>{s.title}</h3>
            : <h3>{s.title}</h3>}
          <p>{s.note}</p>
        </li>
      ))}
    </ol>
  );
}

export function EditorView({ kind, name }: { kind: string; name: string }) {
  const { t } = useApp();
  const w = words(t);
  const { doc, text, setText, busy, status, output, result, stamp, build } = useEditor(kind, name);
  const cv = kind === "cv";
  const b = useMemo(() => (result ? readBuild(result.output) : null), [result]);
  const list = steps(kind, result, doc, w);
  // A new set of steps (a build's answer) comes in afresh, its marks one after another.
  const runs = useRef(0);
  const seen = useRef<BuildResult | null>(null);
  if (result !== seen.current) { seen.current = result; runs.current++; }
  const file = `${cv ? "main" : "cover"}_${name}.tex`;
  const lineCount = useMemo(() => text.split("\n").length, [text]);
  const pages = b?.verified ? Number(b.verified[1]) : 0;
  // The previous PDF kept: the build stopped at the banned wording (nothing compiled) or at the compile (build.py puts
  // the last good one back).
  const kept = cv && b && (b.stopped || b.compileStopped);

  let state: React.ReactNode = null;
  if (busy) state = <FlowerLoader size={22} label={w("editor.building")} className="sde-busy" />;
  else if (result) state = <span className={`sd-state ${result.ok ? "on" : "bad"}`}>{result.ok ? (b?.ats ? w("editor.builtAts", { score: b.ats[1] }) : w("editor.built")) : w("editor.stopped")}</span>;
  else if (doc && status[1]) state = <span className="sd-state bad">{status[0]}</span>;

  // Opening: the page's flower alone under the header (Sean 2026-12-07), until the document or why it won't open comes.
  if (!doc && !(status[1] && !busy)) return <PageSkeleton className="sde-wait" label={t("common.loading")} />;
  return (
    <div className="sd sde">
      <Hero crumb={[<a key="f" href="/files">{w("editor.crumbFiles")}</a>, w(cv ? "editor.crumbCv" : "editor.crumbLetter"), <bdi key="n" dir="ltr">{name}</bdi>]}
        title={t(cv ? "editor.cvTitle" : "editor.letterTitle")} text={t(cv ? "editor.cvSub" : "editor.letterSub")}
        side={
          <div className="sde-acts">
            <a className="sde-back" href="/files"><Back /><span>{t("editor.back")}</span></a>
            <button type="button" className="s-pill on sde-build" disabled={busy || !doc} onClick={build}><Rebuild />{t("editor.build")}</button>
          </div>
        } />

      {!doc && status[1] && !busy ? (
        <div className="sde-gone sd-in">
          <BlankPage />
          <h2>{w("editor.wontOpen")}</h2>
          <p className="sd-note bad"><Warn /><span>{status[0]}</span></p>
          <a className="s-next sm" href="/files">{t("editor.back")}<Arrow /></a>
        </div>
      ) : !doc ? null : (
        <>
          <div className="sde-meta">
            <span className="sde-fname" dir="ltr">{name}</span>
            <span key={`${busy}-${runs.current}-${status[0]}`} className="sde-state" role="status">{state}</span>
          </div>
          <Road key={runs.current} list={list} busy={busy} />
          {result && !result.ok && <p key={runs.current} className="sd-note bad sde-why"><Warn /><span>{w(kept ? "editor.stoppedNote" : "editor.stoppedShort")}</span></p>}
          {output && (
            <div className="sde-full sd-in">
              <span className="sd-kicker">{w("editor.output")}</span>
              <pre className="sde-out" dir="ltr">{output.split("\n").map((l, i, all) => <span key={i} className={/^(line \d+:|!|Error:)/.test(l) ? "bad" : undefined}>{l}{i < all.length - 1 ? "\n" : ""}</span>)}</pre>
            </div>
          )}
          <div className="sde-split">
            <div className="sd-box sde-src">
              <div className="sde-pane-h"><bdi dir="ltr"><b>LaTeX</b> · {file}</bdi><span>{w("editor.lines", { n: lineCount })}</span></div>
              <div className="sde-scroll"><CodeArea value={text} onChange={setText} lang="tex" label={t("editor.text")} /></div>
            </div>
            <div className={`sde-paper ${busy ? "busy" : ""}`}>
              <div className="sde-lbl"><bdi dir="ltr">{cv ? "PDF · A4" : "PDF"}</bdi><span>{pages ? w(pages === 1 ? "editor.pageOne" : "editor.pages", { n: pages }) : ""}</span></div>
              {doc.pdf ? (
                <div className="sde-sheet">
                  <iframe title={t("editor.preview")} src={`/file?path=${encodeURIComponent(doc.pdf)}&v=${stamp}`} />
                  {busy && <FlowerLoader size={46} className="sde-sheet-fl" />}
                </div>
              ) : (
                <div className="sde-nopdf sd-in"><BlankPage /><p>{t("editor.noPdf")}</p></div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
