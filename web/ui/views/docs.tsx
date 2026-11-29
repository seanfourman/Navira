import React, { useEffect, useRef, useState } from "react";
import { useApp } from "../app";
import { SaveNote, useAutoSave } from "../autosave";
import { api, Btn, Card, goTo, Markdown, Spinner } from "../kit";
import { EditorSerious, FilesSerious, RulesSerious, ToolsSerious } from "./docs-serious";

// The tools, the CV rules, the files and the editor are drawn in views/docs-serious.tsx (Sean's picks of 2026-11-28);
// here are the hooks they run on, and the profile's file read or edited as it is (DocumentCard).
export const Tools = ToolsSerious;

const Loading = () => { const { t } = useApp(); return <div className="row note"><Spinner />{t("common.loading")}</div>; };

// The tools' runs: what was typed for each, and a run, a new conversation with its command and that.
export function useTools() {
  const { start } = useApp();
  const [args, setArgs] = useState<Record<string, string>>({});
  const setArg = (id: string, value: string) => setArgs((cur) => ({ ...cur, [id]: value }));
  const run = (id: string) => start(`/${id} ${args[id] ?? ""}`.trim());
  return { args, setArg, run };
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

// The terms the ATS score counts, asked for once the page wants them; asked again only after a try that failed.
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

export const Rules = RulesSerious;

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

export const Files = FilesSerious;

export type EditorDoc = { source: string; version: string; pdf: string | null; ats: { score: number | null; missing?: string[] } | null };
export type BuildResult = { ok: boolean; output: string };

// A CV or a letter in the editor: its source, saved and built on asking (the server saves the text, then builds),
// what the build said, and the PDF, asked for afresh after each build that worked. result is the last build's
// answer as it came (cleared as a build starts), for the page's steps; output what the page shows of it.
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
        say(t("pip.built"));
      } else {
        setStatus([t("editor.stopped"), true]);
        say(t("pip.buildFailed"));
      }
    } catch (e) {
      setStatus([err(e), true]);
      say(t("pip.saveFailed"));
    }
    setBusy(false);
  };
  return { doc, text, setText, busy, status, output, result, stamp, build };
}

export const Editor = EditorSerious;
