// The settings' shared parts: the countries, ratings and daily run's times they are kept in, the markets and areas
// editors of the jobs page's where window and the introduction, the introduction's AI card, the daily run's state and
// the settings as a draft that saves itself. The page itself is views/settings-serious.tsx: every setting written as a
// sentence.
import React, { useEffect, useId, useState } from "react";
import { useApp } from "../app";
import { AREA_NAMES_EN, type Lang } from "../i18n";
import { api, Btn, Icon } from "../kit";
import { useAutoSave } from "../autosave";
import { Select } from "../select";
import { SettingsSerious } from "./settings-serious";


export const COUNTRY_CODES = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PR PS PT PY QA RO RS RU RW SA SC SD SE SG SI SK SL SN SO SR SV SY SZ TD TG TH TJ TM TN TR TT TW TZ UA UG US UY UZ VE VN YE ZA ZM ZW".split(" ");
export const TIERS = ["near", "ok", "edge", "far"];
// The daily run's times, up to one an hour as settings.ts keeps them, though more than RUN_TIMES_ADVISED a day spend
// Claude's quota on searches that mostly find nothing new, and a note says so; one added takes the first of these
// not taken, then the first whole hour not taken.
export const RUN_TIMES = 24;
export const RUN_TIMES_ADVISED = 3;
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);
export const nextTime = (times: string[]) => ["13:00", "17:00", "21:00", "09:00", ...HOURS].find((t) => !times.includes(t)) ?? "12:00";

export const regionName = (code: string, lang: Lang) => { try { return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code; } catch { return code; } };

// Country names come from the code, so they follow the interface language whatever was saved.
export const marketLabel = (m: { code: string; label?: string }, lang: Lang, t: (k: string) => string) => (m.code === "REMOTE" ? t("settings.remoteMarket") : regionName(m.code, lang));
export const areaName = (name: string, lang: Lang) => (lang === "en" ? AREA_NAMES_EN[name] ?? name : name);

type Update = (fn: (d: any) => void) => void;

// Where to search, up to 3 markets (a country, with a city or not, or remote), on a settings draft: the jobs page's
// where window and the introduction's. Its heading (title) with a light link for remote work at the line's end, the
// markets chosen as round tags with a pin and an ×, and a row to add one, a country to find in a list and a city,
// with a round + at its start. With 3 chosen, the link and the row give way to a note that that is the most, and that
// removing one makes room.
export const MAX_MARKETS = 3;

// quiet holds back the word that no country is chosen yet, for the introduction, until its way on was tried.
export function MarketsEditor({ draft, update, title, quiet = false }: { draft: any; update: Update; title: React.ReactNode; quiet?: boolean }) {
  const { t, lang } = useApp();
  const plus = <Icon name="plus" />;
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const countries = COUNTRY_CODES.map((code) => ({ code, label: regionName(code, lang), country: regionName(code, "en") })).sort((a, b) => a.label.localeCompare(b.label, lang));
  const full = draft.markets.length >= MAX_MARKETS;
  const add = () => {
    const picked = countries.find((c) => c.code === country);
    if (!picked || full) return;
    update((d) => { d.markets = [...d.markets.filter((m: any) => m.code !== picked.code), { code: picked.code, country: picked.country, city: city.trim(), label: picked.label }]; });
    setCity("");
    setCountry("");
  };
  return (
    <>
      <div className="section-head">
        {title}
        {!full && !draft.markets.some((m: any) => m.code === "REMOTE") && (
          <button type="button" className="add-link" onClick={() => update((d) => { d.markets.push({ code: "REMOTE", country: "", city: "", label: "Remote" }); })}>
            {plus}{t("settings.addRemote")}
          </button>
        )}
      </div>
      {draft.markets.length ? (
        <div className="chips">
          {draft.markets.map((m: any) => (
            <span key={m.code} className="tag place-tag"><Icon name="pin" />{m.city ? `${m.city}, ` : ""}{marketLabel(m, lang, t)}
              <button type="button" className="tag-x" aria-label={`${t("common.remove")} ${marketLabel(m, lang, t)}`} onClick={() => update((d) => { d.markets = d.markets.filter((x: any) => x.code !== m.code); })}>
                <Icon name="close" />
              </button>
            </span>
          ))}
        </div>
      ) : !quiet && <p className="error-line" role="alert" data-kind={t("serious.parts.kind.places")}>{t("settings.noMarket")}</p>}
      {full ? <p className="note" role="status">{t("settings.marketsFull", { n: MAX_MARKETS })}</p> : (
        <div className="add-row">
          <button type="button" className="add-go" aria-label={t("common.add")} disabled={!country} onClick={add}>{plus}</button>
          {/* Found by its name in either language, or its code. */}
          <Select className="country" label={t("settings.country")} placeholder={t("settings.country")} value={country} onChange={setCountry}
            options={countries.map((c) => ({ value: c.code, label: c.label, keywords: `${c.country} ${c.code}` }))} />
          {/* Empty, the box takes the page's direction, so the hint starts on the page's side; a city typed takes its own. */}
          <input type="text" placeholder={t("settings.city")} aria-label={t("settings.city")} dir={city ? "auto" : undefined} value={city} onChange={(e) => setCity(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} />
        </div>
      )}
    </>
  );
}

// An area's rating as a row of the ratings' table (AreasEditor's table): a round mark under each rating's column, the
// one chosen filled in its colour with a tick. Radio buttons of their own name underneath, so the arrow keys go along
// them; with unset (a ready-made area), pressing the one chosen takes the rating off again.
function TierPick({ name, value, onChange, unset }: { name: string; value: string; onChange: (v: string) => void; unset?: boolean }) {
  const { t } = useApp();
  return (
    <>
      {TIERS.map((v) => (
        <label key={v} className={`tier-cell tone-${v}`}>
          <input type="radio" name={name} value={v} checked={value === v} aria-label={t(`tiers.${v}`)}
            onChange={() => onChange(v)} onClick={() => { if (unset && value === v) onChange(""); }} />
          <span className="tier-mark" aria-hidden="true"><Icon name="check" /></span>
        </label>
      ))}
    </>
  );
}

// One area's row of the table: its name, a note that it has no rating yet where it has none, an × for one added by
// hand, and its rating (TierPick).
function TierRow({ name, dir, value, onChange, unset, onRemove }: { name: string; dir?: string; value: string; onChange: (v: string) => void; unset?: boolean; onRemove?: () => void }) {
  const { t } = useApp();
  const id = useId();
  return (
    <div className="tier-row" role="group" aria-label={name}>
      <span className="tier-name">
        <span dir={dir}>{name}</span>
        {unset && !value && <small className="tier-unset">{t("tiers.unset")}</small>}
        {onRemove && <button type="button" className="area-x" aria-label={`${t("common.remove")} ${name}`} onClick={onRemove}><Icon name="close" /></button>}
      </span>
      <TierPick name={id} value={value} onChange={onChange} unset={unset} />
    </div>
  );
}

// The areas' ratings, the ready-made ones for the markets chosen and any added by hand, on a settings draft, as a table
// (the where window, Sean's pick of 2026-11-28): a note, how to type a name on its own line in bold; a coloured head
// over each rating's column and one round mark chosen in each area's row (TierRow), one added by hand with an × to take
// it off; and the row to add one last, a round + first, its name and its rating.
export function AreasEditor({ draft, update }: { draft: any; update: Update }) {
  const { s, t, lang } = useApp();
  const newTier = useId();
  const [areaInput, setAreaInput] = useState("");
  const [areaTier, setAreaTier] = useState("near");
  const presets = draft.markets.flatMap((m: any) => s.presets[m.code] ?? []);
  const presetNames = new Set(presets.map((p: any) => p.name));
  const custom = draft.areas.filter((a: any) => !presetNames.has(a.name));
  const presetTier = (p: any) => draft.areas.find((a: any) => a.name === p.name)?.tier ?? "";
  const setPreset = (p: any, v: string) => update((d) => {
    d.areas = d.areas.filter((a: any) => a.name !== p.name);
    if (v) d.areas.push({ name: p.name, places: p.places, tier: v });
  });
  const setCustom = (a: any, v: string) => update((d) => { d.areas.find((x: any) => x.name === a.name).tier = v; });
  const removeCustom = (a: any) => update((d) => { d.areas = d.areas.filter((x: any) => x.name !== a.name); });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const name = areaInput.trim();
    if (!name) return;
    update((d) => { d.areas = [...d.areas.filter((a: any) => a.name !== name), { name, places: [name.toLowerCase()], tier: areaTier }]; });
    setAreaInput("");
  };
  const note = <p className="note">{t("settings.areasNote")}<br /><strong>{t("settings.areasHint")}</strong></p>;
  const plus = <button type="submit" className="add-go" aria-label={t("settings.addArea")} disabled={!areaInput.trim()}><Icon name="plus" /></button>;
  const nameBox = <input type="text" placeholder={t("settings.areaName")} aria-label={t("settings.areaName")} dir={areaInput ? "auto" : undefined} value={areaInput} onChange={(e) => setAreaInput(e.target.value)} />;
  return (
    <>
      {note}
      <div className="tier-table">
        <div className="tier-row tier-head" aria-hidden="true">
          <span />
          {TIERS.map((v) => <span key={v} className={`tier-th tone-${v}`}>{t(`tiers.${v}`)}</span>)}
        </div>
        {presets.map((p: any) => (
          <TierRow key={p.name} unset name={areaName(p.name, lang)} value={presetTier(p)} onChange={(v) => setPreset(p, v)} />
        ))}
        {custom.map((a: any) => (
          <TierRow key={a.name} dir="auto" name={a.name} value={a.tier} onChange={(v) => setCustom(a, v)} onRemove={() => removeCustom(a)} />
        ))}
        <form className="tier-row tier-new" role="group" aria-label={t("settings.addArea")} onSubmit={add}>
          <span className="tier-name">{plus}{nameBox}</span>
          <TierPick name={newTier} value={areaTier} onChange={setAreaTier} />
        </form>
      </div>
    </>
  );
}

const AI_PROVIDERS = [{ id: "openai", name: "ChatGPT" }];
export const AI_IDS = ["claude", "openai"];
export const AI_NAMES: Record<string, string> = { claude: "Claude", openai: "ChatGPT" };

// The AI the site works with (ai.ts), on the introduction's board, which has its own heading. Which one is primary, of
// those connected, and under it which takes over when it fails; then each one's connection, with a mark of whether it
// is connected. Claude's is this computer's Claude Code login, and ChatGPT's its Codex one (clis.ts): a button opens
// the sign-in in a window of its own, and the card sees it a few seconds after.
export function AiKeys({ primary, onPrimary }: { primary: string; onPrimary: (id: string) => void | Promise<void> }) {
  const { s, t, err } = useApp();
  const logins = (s.aiLogins ?? {}) as Record<string, boolean>;
  const connected = (id: string) => Boolean(logins[id]);
  // A pick shows at once, while it is saved; then the saved one shows, as it was if the save failed. moved: a pick
  // has moved the switch, and from then on the introduction's board plays its landing (styles.css), never as the
  // step comes in.
  const [picked, setPicked] = useState("");
  const [moved, setMoved] = useState(false);
  const want = picked || primary;
  const first = connected(want) ? want : AI_IDS.find(connected) ?? "claude";
  const pick = (id: string) => {
    if (id !== first) setMoved(true);
    setPicked(id);
    Promise.resolve(onPrimary(id)).finally(() => setPicked(""));
  };
  const [status, setStatus] = useState<[string, boolean]>(["", false]);
  const signIn = (p: { id: string; name: string }) => {
    setStatus([t("settings.ai.signingIn", { name: p.name }), false]);
    api("ai-login", { provider: p.id }).catch((e) => setStatus([err(e), true]));
  };
  return (
    <div className="stack ai-setup">
      {/* Which one goes first, once there is a choice: only with both connected, for the board to hold the rest
          without scrolling. */}
      {AI_IDS.filter(connected).length > 1 && (
        <div className="field">
          <span className="field-label">{t("settings.ai.primary")}</span>
          <div className={moved ? "segmented moved" : "segmented"} role="group" aria-label={t("settings.ai.primary")}>
            {AI_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={first === id && connected(id)} disabled={!connected(id)} onClick={() => pick(id)}>{AI_NAMES[id]}</button>
            ))}
          </div>
        </div>
      )}
      <div className="ai-list">
        <div className="ai-row">
          <div className="ai-row-head"><strong>Claude</strong><span className={`ai-state ${logins.claude ? "on" : ""}`}>{t(logins.claude ? "settings.ai.on" : "settings.ai.off")}</span></div>
          {logins.claude
            ? <p className="note">{t("settings.ai.claude")}</p>
            : <div className="ai-sign-in"><Btn onClick={() => signIn({ id: "claude", name: "Claude" })}>{t("settings.ai.signIn")}</Btn><small className="note">{t("settings.ai.claudeHow")}</small></div>}
        </div>
        {/* ChatGPT, through the account only (Codex): there is no key to paste (Sean, 2026-11-09). */}
        {AI_PROVIDERS.map((p) => (
          <div key={p.id} className="ai-row">
            <div className="ai-row-head">
              <strong>{p.name}</strong>
              <span className={`ai-state ${connected(p.id) ? "on" : ""}`}>{t(connected(p.id) ? "settings.ai.on" : "settings.ai.off")}</span>
            </div>
            {logins[p.id]
              ? <p className="note">{t(`settings.ai.${p.id}Login`)}</p>
              : <div className="ai-sign-in"><Btn onClick={() => signIn(p)}>{t("settings.ai.signIn")}</Btn><small className="note">{t(`settings.ai.${p.id}How`)}</small></div>}
          </div>
        ))}
      </div>
      {status[0] && <p className={status[1] ? "error-line" : "note"} role="status" dir="auto">{status[0]}</p>}
    </div>
  );
}

// Where the grade sheet opens, as the server serves it (data.ts).
export const TRANSCRIPT_FILE = `/file?path=${encodeURIComponent("user/documents/diplomas/transcript.pdf")}`;

export type Sent = { status: string; detail?: string } | null;
export type Run = { started: string; finished?: string; steps: { step: string; company?: string; ok: boolean; note?: string }[]; drafted: string[]; mail: Sent; telegram?: Sent };
// The Telegram bot as the server shows it (telegram-bot.ts tgSaved): whether a token is saved, the bot's name, and
// whether it knows the user's chat. Never the token.
export type TgInfo = { token: boolean; bot: string; chat: boolean; user: string };
export type LinkStep = { text: string; link?: string; url?: string };
export type Automation = {
  running: boolean; runs: Run[]; mailUser: string; telegram?: TgInfo;
  alerts?: { last: string; lastTold: string; told: number; running: boolean } | null;
};

// The daily run's and the alerts' state from the server (server.ts automationStatus): the runs, the Gmail account's
// address, the bot, the alerts' last check. Asked again every 10 seconds while the screen is open, and given back by
// whatever changes it (the account saved, the bot's token, a run started).
export function useAutomation() {
  const [info, setInfo] = useState<Automation | null>(null);
  useEffect(() => {
    const load = () => api("automation").then(setInfo).catch(() => {});
    load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, []);
  return [info, setInfo] as const;
}

// The settings as a draft that saves itself. The screen can open before the first state is
// in, as when the page is reloaded here; until then it has no draft, so the app's empty stand-in is never shown, nor
// saved over the real settings. Every change saves itself a moment later; the form keeps what was typed, the saved
// settings come back through the app's state, and saving says how it went. update changes the draft with a function,
// set one setting, setAuto one of the daily run's.
export function useSettingsDraft() {
  const { s, lang, refresh, loaded } = useApp();
  const [draft, setDraft] = useState<any>(() => (loaded ? structuredClone(s.settings) : null));
  useEffect(() => { if (!draft && loaded) setDraft(structuredClone(s.settings)); }, [loaded, s.settings]);
  const saving = useAutoSave(draft, async (next) => {
    await api("settings", { ...next, language: lang });
    await refresh();
  }, { ready: Boolean(draft) });
  const update = (fn: (d: any) => void) => { const next = structuredClone(draft); fn(next); setDraft(next); };
  const set = (key: string, value: unknown) => update((d) => { d[key] = value; });
  const setAuto = (key: string, value: unknown) => update((d) => { d.automation[key] = value; });
  return { draft, saving, update, set, setAuto };
}

export const Settings = SettingsSerious;
