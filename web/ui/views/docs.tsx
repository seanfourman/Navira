import React, { useEffect, useRef, useState } from "react";
import { COMMANDS, useApp } from "../app";
import { SaveNote, useAutoSave } from "../autosave";
import { api, Btn, Card, Field, goTo, Markdown, Page, Spinner } from "../kit";
import { EditorSerious, FilesSerious, RulesSerious, ToolsSerious } from "./docs-serious";

const Loading = () => { const { t } = useApp(); return <div className="row note"><Spinner />{t("common.loading")}</div>; };

// Each of these pages in the look picked: the serious design's own (views/docs-serious.tsx, Sean's picks of
// 2026-11-28), or the cute one here. Both run on the same hooks below, so the two never do different things.
export function Tools() {
  const { look } = useApp();
  return look === "serious" ? <ToolsSerious /> : <ToolsCute />;
}

// The tools' runs: what was typed for each, and a run, a new conversation with its command and that.
export function useTools() {
  const { start } = useApp();
  const [args, setArgs] = useState<Record<string, string>>({});
  const setArg = (id: string, value: string) => setArgs((cur) => ({ ...cur, [id]: value }));
  const run = (id: string) => start(`/${id} ${args[id] ?? ""}`.trim());
  return { args, setArg, run };
}

function ToolsCute() {
  const { t } = useApp();
  const { args, setArg, run } = useTools();
  return (
    <Page title={t("tools.title")} sub={t("tools.sub")}>
      {COMMANDS.map(({ group, items }) => (
        <React.Fragment key={group}>
          <h2 className="group-title">{t(`tools.groups.${group}`)}</h2>
          <div className="grid">
            {items.map((c) => {
              const [title, desc, hint] = t(`tools.commands.${c.id}`) as string[];
              return (
                <form key={c.id} className="card cmd" onSubmit={(e) => { e.preventDefault(); run(c.id); }}>
                  <div className="row spread"><h3>{title}</h3><code>/{c.id}</code></div>
                  <p>{desc}</p>
                  {c.arg && <input type="text" placeholder={hint} aria-label={hint} dir="auto" value={args[c.id] ?? ""} onChange={(e) => setArg(c.id, e.target.value)} />}
                  <div><Btn kind={c.danger ? "danger" : ""} type="submit">{t("common.run")}</Btn></div>
                </form>
              );
            })}
          </div>
        </React.Fragment>
      ))}
    </Page>
  );
}

export type Doc = { text: string; version: string; markdown: string };

// The profile or the rules: read as a page, or edited in place, each change saving itself a moment later (from
// the version it was read at, so a change a conversation made meanwhile is never written over), until going
// back to the page.
export function useDocument(kind: "profile" | "rules") {
  const { err } = useApp();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const version = useRef("");
  useEffect(() => { api(kind).then((d) => { version.current = d.version; setDoc(d); }).catch((e) => setError(err(e))); }, [kind]);
  const saving = useAutoSave(editing, async (text) => {
    const saved: Doc = await api(kind, { text, base: version.current });
    version.current = saved.version;
    setDoc(saved);
  }, { ready: editing !== null, wait: 1000 });
  return { doc, editing, setEditing, error, saving };
}

export function DocumentCard({ kind }: { kind: "profile" | "rules" }) {
  const { t } = useApp();
  const { doc, editing, setEditing, error, saving } = useDocument(kind);
  if (!doc) return <Card>{error ? <p className="error-line">{error}</p> : <Loading />}</Card>;
  if (editing !== null) {
    return (
      <Card className="stack">
        <div className="row spread">
          <Btn onClick={() => setEditing(null)}>{t("common.backToView")}</Btn>
          <SaveNote state={saving} />
        </div>
        <textarea className="code-box" rows={30} dir="ltr" value={editing} onChange={(e) => setEditing(e.target.value)} aria-label={t(`docs.${kind}Title`)} autoFocus />
      </Card>
    );
  }
  return (
    <Card className="stack">
      <div><Btn onClick={() => setEditing(doc.text)}>{t("common.editDirect")}</Btn></div>
      <Markdown src={doc.markdown} className="md doc-text" dir="ltr" />
    </Card>
  );
}

// A change asked for in words: a new conversation, its box holding the start of the request.
export function useViaChat(draftKey: string) {
  const { t, draft } = useApp();
  return () => { draft.current = t(draftKey); goTo("/chat/new"); };
}

export function ViaChat({ draftKey }: { draftKey: string }) {
  const { t } = useApp();
  const go = useViaChat(draftKey);
  return <Btn onClick={go}>{t("common.viaChat")}</Btn>;
}

export const LIMITS: [string, number, number][] = [["summaryLines", 1, 8], ["summaryFill", 0, 100], ["skillLines", 1, 10], ["skillItems", 1, 40]];

export type Checks = { limits: Record<string, number | string>; banned: { reason: string; phrases: string[] }[] };

// The CV's limits and banned wording, each change saving itself a moment later. A change is made on the latest
// state, so one made a moment after another (a phrase leaving once it has faded) never undoes it.
export function useChecks() {
  const { err } = useApp();
  const [draft, setDraft] = useState<Checks | null>(null);
  const [adding, setAdding] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  useEffect(() => { api("checks").then(setDraft).catch((e) => setError(err(e))); }, []);
  const saving = useAutoSave(draft, (next) => api("checks", next), { ready: draft !== null });
  const update = (fn: (d: Checks) => void) => setDraft((cur) => { if (!cur) return cur; const next = structuredClone(cur); fn(next); return next; });
  const add = (gi: number) => {
    const phrase = (adding[gi] ?? "").trim().toLowerCase();
    if (!phrase) return;
    update((d) => { if (!d.banned[gi].phrases.includes(phrase)) d.banned[gi].phrases.push(phrase); });
    setAdding({ ...adding, [gi]: "" });
  };
  const remove = (gi: number, phrase: string) => update((d) => { d.banned[gi].phrases = d.banned[gi].phrases.filter((x) => x !== phrase); });
  return { draft, error, saving, update, adding, setAdding, add, remove };
}

function Checks() {
  const { t } = useApp();
  const { draft, error, saving, update, adding, setAdding, add, remove } = useChecks();
  if (!draft) return <Card>{error ? <p className="error-line">{error}</p> : <Loading />}</Card>;
  return (
    <Card className="stack">
      <div className="row spread"><h2>{t("docs.checksTitle")}</h2><SaveNote state={saving} /></div>
      <p className="note">{t("docs.checksNote")}</p>
      <div className="fields">
        {LIMITS.map(([name, min, max]) => (
          <Field key={name} label={t(`docs.limits.${name}`)}>
            <input type="number" min={min} max={max} step={1} value={draft.limits[name]} onChange={(e) => { const v = e.target.value; update((d) => { d.limits[name] = v; }); }} />
          </Field>
        ))}
      </div>
      <h2>{t("docs.banned")}</h2>
      <p className="note">{t("docs.bannedNote")}</p>
      {draft.banned.map((group, gi) => (
        <div key={gi} className="stack banned-group">
          <p className="field-label" dir="ltr">{group.reason}</p>
          {group.phrases.length > 0 && (
            <div className="chips" dir="ltr">
              {group.phrases.map((p) => (
                <span key={p} className="tag">{p}<button type="button" className="tag-x" aria-label={`${t("common.remove")} ${p}`} onClick={() => remove(gi, p)}>×</button></span>
              ))}
            </div>
          )}
          <form className="row" onSubmit={(e) => { e.preventDefault(); add(gi); }}>
            <input type="text" dir="ltr" placeholder={t("docs.newPhrase")} aria-label={`${t("docs.newPhrase")}: ${group.reason}`} value={adding[gi] ?? ""} onChange={(e) => setAdding({ ...adding, [gi]: e.target.value })} />
            <Btn type="submit">{t("common.add")}</Btn>
          </form>
        </div>
      ))}
    </Card>
  );
}

// The terms the ATS score counts, asked for once wanted (the cute page's fold opening, the serious page at once);
// asked again only after a try that failed.
export function useAtsTerms() {
  const { err } = useApp();
  const [terms, setTerms] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const asking = useRef(false);
  const load = () => {
    if (terms || asking.current) return;
    asking.current = true;
    setError("");
    api("ats-terms").then((d) => setTerms(d.terms)).catch((x) => setError(err(x))).finally(() => { asking.current = false; });
  };
  return { terms, error, load };
}

function AtsTerms() {
  const { t } = useApp();
  const { terms, error, load } = useAtsTerms();
  return (
    <details className="card" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) load(); }}>
      <summary>{t("docs.terms")}</summary>
      <p className="note term-note">{t("docs.termsNote")}</p>
      {error ? <p className="error-line">{error}</p> : terms ? <div className="chips" dir="ltr">{terms.map((x) => <span key={x} className="tag plain">{x}</span>)}</div> : <Loading />}
    </details>
  );
}

export function Rules() {
  const { look } = useApp();
  return look === "serious" ? <RulesSerious /> : <RulesCute />;
}

function RulesCute() {
  const { t } = useApp();
  return (
    <Page title={t("docs.rulesTitle")} sub={t("docs.rulesSub")} actions={<ViaChat draftKey="docs.rulesDraft" />}>
      <Checks />
      <AtsTerms />
      <DocumentCard kind="rules" />
    </Page>
  );
}

export const CODE_FILE = /\.(sty|cls|py|tex)$/;

// One file of the files screen, its text saving itself a moment after each change, from the version it was read
// at; one that can only be read just shows. The parent gives it a key per file, so a new one starts afresh.
export function useFileDoc(file: string) {
  const { err } = useApp();
  const [doc, setDoc] = useState<{ text: string; version: string; readOnly: boolean } | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const version = useRef("");
  useEffect(() => {
    api(`file?path=${encodeURIComponent(file)}`).then((d) => { version.current = d.version; setDoc(d); setText(d.text); }).catch((e) => setError(err(e)));
  }, [file]);
  const saving = useAutoSave(text, async (next) => {
    const saved = await api("file", { path: file, text: next, base: version.current });
    version.current = saved.version;
  }, { ready: Boolean(doc && !doc.readOnly), wait: 1000 });
  return { doc, text, setText, error, saving };
}

function FileEditor({ file }: { file: string }) {
  const { t } = useApp();
  const { doc, text, setText, error, saving } = useFileDoc(file);
  if (!doc) return <Card>{error ? <p className="error-line">{error}</p> : <Loading />}</Card>;
  return (
    <Card className="stack">
      <div className="row spread"><h2 dir="ltr" className="file-name">{file}</h2>{!doc.readOnly && <SaveNote state={saving} />}</div>
      {doc.readOnly && <p className="note">{t("files.readOnly")}</p>}
      {!doc.readOnly && CODE_FILE.test(file) && <p className="warn-line">{t("files.code")}</p>}
      {file === "CLAUDE.md" && <p className="note">{t("files.claude")}</p>}
      <textarea className="code-box" rows={30} dir="ltr" spellCheck={false} readOnly={doc.readOnly} aria-label={file} value={text} onChange={(e) => setText(e.target.value)} />
    </Card>
  );
}

export type FileGroup = { title: string; readOnly?: boolean; files: string[] };
export type Source = { kind: string; name: string; pdf?: string | null; modified?: number };

// The files screen's lists: the workspace's files by group, and every CV and letter that has a source.
export function useFilesData() {
  const { err } = useApp();
  const [groups, setGroups] = useState<FileGroup[] | null>(null);
  const [sources, setSources] = useState<Source[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("files").then((d) => setGroups(d.groups)).catch((e) => setError(err(e)));
    api("sources").then((d) => setSources(d.sources)).catch(() => setSources([]));
  }, []);
  return { groups, sources, error };
}

export function Files() {
  const { look } = useApp();
  return look === "serious" ? <FilesSerious /> : <FilesCute />;
}

function FilesCute() {
  const { t } = useApp();
  const { groups, sources, error } = useFilesData();
  const [open, setOpen] = useState("");
  return (
    <Page title={t("files.title")} sub={t("files.sub")}>
      <Card>
        <h2>{t("files.sources")}</h2>
        {!sources ? <Loading /> : sources.length ? sources.map((x) => (
          <div key={`${x.kind}/${x.name}`} className="list-link">
            <a className="ellipsis" dir="ltr" href={`/${x.kind}/${encodeURIComponent(x.name)}`}>{x.name}</a>
            <span className="note">{x.kind === "cv" ? t("apps.cv") : t("apps.letter")}</span>
          </div>
        )) : <p className="note">{t("files.noSources")}</p>}
      </Card>
      <div className="files">
        <nav className="card file-list" aria-label={t("files.title")}>
          <a className="file-link" href="/rules">{t("files.links.rules")}</a>
          <a className="file-link" href="/profile">{t("files.links.profile")}</a>
          <a className="file-link" href="/settings">{t("files.links.settings")}</a>
          {error && <p className="error-line">{error}</p>}
          {groups?.map((g) => (
            <React.Fragment key={g.title}>
              <h3 className="file-group">{t(`files.groups.${g.title}`)}</h3>
              {g.files.map((f) => (
                <button key={f} type="button" className="file-link" dir="ltr" aria-current={open === f ? "true" : undefined} onClick={() => setOpen(f)}>{f.split("/").pop()}</button>
              ))}
            </React.Fragment>
          ))}
        </nav>
        {open ? <FileEditor key={open} file={open} /> : <Card><p className="note">{t("files.pick")}</p></Card>}
      </div>
    </Page>
  );
}

export type EditorDoc = { source: string; version: string; pdf: string | null; ats: { score: number | null; missing?: string[] } | null };
export type BuildResult = { ok: boolean; output: string };

// A CV or a letter in the editor: its source, saved and built on asking (the server saves the text, then builds),
// what the build said, and the PDF, asked for afresh after each build that worked. result is the last build's
// answer as it came (cleared as a build starts), for the serious page's steps; output what the page shows of it.
export function useEditor(kind: string, name: string) {
  const { t, err, say } = useApp();
  const [doc, setDoc] = useState<EditorDoc | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<[string, boolean]>(["", false]);
  const [output, setOutput] = useState("");
  const [result, setResult] = useState<BuildResult | null>(null);
  const [stamp, setStamp] = useState(Date.now());
  const endpoint = `sources/${kind}/${name}`;
  useEffect(() => { api(endpoint).then((d) => { setDoc(d); setText(d.source); }).catch((e) => setStatus([err(e), true])); }, [endpoint]);
  const build = async () => {
    setBusy(true);
    setResult(null);
    setStatus([t("editor.building"), false]);
    try {
      const result = await api(endpoint, { source: text, base: doc!.version });
      setDoc(result);
      setResult({ ok: Boolean(result.ok), output: String(result.output ?? "") });
      setOutput(kind === "letter" && result.ok ? "" : result.output);
      if (result.ok) {
        setStamp(Date.now());
        setStatus([`${t("editor.built")} ${result.ats ? t("editor.ats", { score: result.ats.score ?? "–" }) : ""}`, false]);
        say(t("pip.built"), "cool");
      } else {
        setStatus([t("editor.stopped"), true]);
        say(t("pip.buildFailed"), "confused");
      }
    } catch (e) {
      setStatus([err(e), true]);
      say(t("pip.saveFailed"), "confused");
    }
    setBusy(false);
  };
  return { doc, text, setText, busy, status, output, result, stamp, build };
}

export function Editor({ kind, name }: { kind: string; name: string }) {
  const { look } = useApp();
  return look === "serious" ? <EditorSerious kind={kind} name={name} /> : <EditorCute kind={kind} name={name} />;
}

function EditorCute({ kind, name }: { kind: string; name: string }) {
  const { t } = useApp();
  const { doc, text, setText, busy, status, output, stamp, build } = useEditor(kind, name);
  return (
    <Page wide title={t(kind === "cv" ? "editor.cvTitle" : "editor.letterTitle")} sub={t(kind === "cv" ? "editor.cvSub" : "editor.letterSub")}
      actions={<><a className="btn" href="/files">{t("editor.back")}</a><Btn kind="primary" disabled={busy || !doc} onClick={build}>{t("editor.build")}</Btn></>}>
      <p className="note" dir="ltr">{name}</p>
      {status[0] && <p className={status[1] ? "error-line" : "note"} role="status" dir="auto">{status[0]}</p>}
      {doc && (
        <div className="cv-edit">
          <textarea className="code-box" dir="ltr" spellCheck={false} aria-label={t("editor.text")} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="cv-preview">
            {doc.pdf ? <iframe title={t("editor.preview")} src={`/file?path=${encodeURIComponent(doc.pdf)}&v=${stamp}`} /> : <p className="empty">{t("editor.noPdf")}</p>}
          </div>
        </div>
      )}
      {output && <pre className="pre build-output">{output}</pre>}
    </Page>
  );
}
