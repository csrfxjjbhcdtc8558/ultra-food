"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { requestPasswordReset, updatePassword } from "@/lib/donor/auth";
import { getBrowserClient } from "@/lib/supabase/browser";
import { tf, type FlatMessages } from "@/i18n/format-keys";

/**
 * Two jobs on one page, because the recovery link has to come back somewhere:
 * ask for the address when there is no recovery session, and set the new
 * password when there is one. supabase-js puts the recovery session in place
 * from the link, so the page only waits and then offers the form.
 */
export function ResetPassword({ locale, msgs }: { locale: string; msgs: FlatMessages }) {
  const t = (key: string) => tf(msgs, `auth.reset.${key}`);
  const router = useRouter();
  const [mode, setMode] = useState<"checking" | "request" | "set" | "done">("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const client = getBrowserClient();
      if (!client) {
        if (alive) setMode("request");
        return;
      }
      for (let i = 0; i < 6; i += 1) {
        const { data } = await client.auth.getUser();
        if (data.user) {
          if (alive) setMode("set");
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      if (alive) setMode("request");
    })();
    return () => {
      alive = false;
    };
  }, []);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t("badEmail"));
    setBusy(true);
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const result = await requestPasswordReset(email, `${window.location.origin}${base}/${locale}/reset-password/`);
    setBusy(false);
    if (!result.ok) return setError(/rate limit/i.test(result.error ?? "") ? t("rateLimited") : t("failed"));
    setSent(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError(t("shortPassword"));
    setBusy(true);
    const result = await updatePassword(password);
    setBusy(false);
    if (!result.ok) return setError(t("failed"));
    setMode("done");
  }

  return (
    <div className="card stack gap-14" style={{ maxWidth: 520 }}>
      <h1>{t("title")}</h1>
      {mode === "checking" ? <p className="muted">{t("checking")}</p> : null}

      {mode === "request" ? (
        sent ? (
          <>
            <p>{t("sent")}</p>
            <div className="row">
              <Link className="btn btn--ghost" href={`/${locale}/signin/`}>{t("goSignIn")}</Link>
            </div>
          </>
        ) : (
          <form className="stack gap-10" onSubmit={send}>
            <p className="small muted">{t("requestBody")}</p>
            <label className="field">
              <span className="field__label">{t("email")}</span>
              <input className="field__input ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            {error ? <p className="form-error">{error}</p> : null}
            <div className="row">
              <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? t("working") : t("send")}</button>
            </div>
          </form>
        )
      ) : null}

      {mode === "set" ? (
        <form className="stack gap-10" onSubmit={save}>
          <p className="small muted">{t("setBody")}</p>
          <label className="field">
            <span className="field__label">{t("newPassword")}</span>
            <input className="field__input ltr" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            <span className="field__hint">{t("passwordHint")}</span>
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          <div className="row">
            <button className="btn btn--primary" type="submit" disabled={busy}>{busy ? t("working") : t("save")}</button>
          </div>
        </form>
      ) : null}

      {mode === "done" ? (
        <>
          <p>{t("done")}</p>
          <div className="row">
            <button className="btn btn--primary" type="button" onClick={() => router.push(`/${locale}/account/`)}>{t("goAccount")}</button>
          </div>
        </>
      ) : null}
    </div>
  );
}
