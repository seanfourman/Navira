// Opening another account (server.ts /api/accounts/open, and /api/login with another account's name): one on this
// computer, from the account menu (AccountDialog), or on the login's board one on other computers, which joins this one
// first, all its files coming from them, sealed, through the site. Either way the server starts again with it, and the
// page waits for it to answer as that account, then opens its home page.
import React, { useEffect, useRef, useState } from "react";
import { useApp } from "./app";
import { FlowerLoader } from "./flower-loader";
import { api, Btn, errorText, Field, Spinner, type ApiError } from "./kit";

// How long the page waits for Pip to be back with the other account before it reloads anyway.
const BACK_WITHIN_MS = 100_000;
// How long the Navira window takes to fade away; matches sen-dlg-out in serious-entry.css.
const CLOSE_MS = 200;

export async function waitForAccount() {
  for (const until = Date.now() + BACK_WITHIN_MS; Date.now() < until;) {
    await new Promise((r) => setTimeout(r, 700));
    const me = await fetch("/api/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (me?.loggedIn) break;
  }
  location.href = "/";
}

// The account menu's window for one of this computer's other accounts, picked in the menu: its password asked for; or,
// for one this browser keeps a login to (remembered), none: it opens straight away, and asks for the password only if
// that login is no longer good.
// In Navira (Sean 2026-11-28, the entry board's option א) it is a flat sheet of paper with a fine ink border over the
// page under paper at two thirds: a small mono line saying where it came from, the title, the password as a fine line,
// the waiting line with the flower, and two pills; it rises in and fades away.
export function AccountDialog({ name, remembered, onClose }: { name: string; remembered: boolean; onClose: () => void }) {
  const { t, lang, look } = useApp();
  const serious = look === "serious";
  const box = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState("");
  const [asking, setAsking] = useState(!remembered);
  const [state, setState] = useState<"" | "busy" | "switching">(remembered ? "busy" : "");
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const started = useRef(false);

  const open = async (withPassword: boolean) => {
    setState("busy");
    setError("");
    try {
      await api("accounts/open", withPassword ? { user: name, password } : { user: name });
      setState("switching");
      await waitForAccount();
    } catch (x) {
      const code = (x as ApiError).code;
      if (code === "password_needed") setAsking(true);
      else setError(code === "bad_login" ? t("login.wrong") : errorText(x as ApiError, lang));
      setState("");
    }
  };

  useEffect(() => {
    box.current?.showModal();
    if (remembered && !started.current) {
      started.current = true;
      open(false);
    }
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!state) open(asking);
  };

  // In Navira the window fades away before it closes; with less motion asked for, at once.
  const close = () => {
    if (!serious || matchMedia("(prefers-reduced-motion: reduce)").matches) { box.current?.close(); return; }
    setClosing(true);
    setTimeout(() => box.current?.close(), CLOSE_MS);
  };

  if (serious) {
    return (
      <dialog ref={box} className={`account-dialog sen-dlg ${closing ? "closing" : ""}`} onClose={onClose}
        onCancel={(e) => { e.preventDefault(); if (!state && !closing) close(); }}>
        <form className="sen-dlg-form" onSubmit={submit}>
          <span className="sen-dlg-k">{t("serious.entry.labelMenu")}</span>
          {/* The name kept whole whichever way the words around it run. */}
          <h2>{t("account.openTitle", { name: `⁨${name}⁩` })}</h2>
          {asking && <p className="sen-dlg-note">{t("account.openSub")}</p>}
          {asking && (
            <div className="sen-field">
              <label className="sen-lab" htmlFor="sen-dlg-password">{t("login.password")}</label>
              <span className="sen-input">
                <input id="sen-dlg-password" type="password" autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus disabled={Boolean(state)} />
              </span>
            </div>
          )}
          {error && <p className="sen-err" role="alert"><svg className="sen-ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.5M10 13.6v.1" /></svg><span>{error}</span></p>}
          {state && (
            <p className="sen-wait" role="status">
              <FlowerLoader size={18} /><span>{state === "switching" ? t("account.switching", { name }) : t("serious.entry.opening")}</span>
            </p>
          )}
          {/* Opening with a login the browser keeps has nothing to press, unless it fails: then trying again or not. */}
          {(asking || error) && (
            <div className="sen-dlg-acts">
              <button type="submit" className="s-pill on" disabled={Boolean(state)}>{t("login.submit")}</button>
              <button type="button" className="s-pill" onClick={close} disabled={Boolean(state)}>{t("account.cancel")}</button>
            </div>
          )}
        </form>
      </dialog>
    );
  }

  return (
    <dialog ref={box} className="account-dialog" onClose={onClose} onCancel={(e) => { if (state) e.preventDefault(); }}>
      <form className="stack" onSubmit={submit}>
        <h2>{t("account.openTitle", { name })}</h2>
        {asking && <p className="note">{t("account.openSub")}</p>}
        {asking && (
          <Field label={t("login.password")}>
            <input type="password" autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus disabled={Boolean(state)} />
          </Field>
        )}
        {error && <p className="error-line" role="alert">{error}</p>}
        {state && (
          <p className="account-wait" role="status">
            <Spinner />{state === "switching" ? t("account.switching", { name }) : t("account.opening")}
          </p>
        )}
        {/* Opening with a login the browser keeps has nothing to press, unless it fails: then trying again or not. */}
        {(asking || error) && (
          <div className="account-actions">
            <Btn kind="primary" type="submit" disabled={Boolean(state)}>{t("login.submit")}</Btn>
            <Btn kind="ghost" onClick={() => box.current?.close()} disabled={Boolean(state)}>{t("account.cancel")}</Btn>
          </div>
        )}
      </form>
    </dialog>
  );
}
