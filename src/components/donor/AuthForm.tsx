"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signUp } from "@/lib/donor/auth";
import { DEMO_ACCOUNTS } from "@/components/DemoSeed";
import { tf, type FlatMessages } from "@/i18n/format-keys";

export function AuthForm({
  mode, locale, msgs, countryIso, cityId, demoMode,
}: {
  mode: "signup" | "signin";
  locale: string;
  msgs: FlatMessages;
  countryIso: string;
  cityId: string;
  demoMode: boolean;
}) {
  const router = useRouter();
  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `donor.auth.${key}`, vars);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(t("errors.INVALID_EMAIL"));
    if (password.length < 8) return setError(t("errors.SHORT_PASSWORD"));

    setBusy(true);
    try {
      const result =
        mode === "signup"
          ? await signUp({ email, password, displayName, countryIso, cityId, language: locale })
          : await signIn(email, password);

      if (result.error) {
        if (/rate limit/i.test(result.error)) return setError(t("errors.RATE_LIMIT"));
        const known = t(`errors.${result.error}`);
        setError(known === `donor.auth.errors.${result.error}` ? t("errors.generic") : known);
        return;
      }
      if (result.needsEmailConfirmation) {
        setNotice(t("confirmEmail"));
        return;
      }
      router.push(`/${locale}/account/`);
    } catch {
      setError(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack gap-14" style={{ maxWidth: 520 }}>
      <div className="stack gap-6">
        <h1>{mode === "signup" ? t("signUpTitle") : t("signInTitle")}</h1>
        <p className="muted small">{mode === "signup" ? t("signUpSubtitle") : t("signInSubtitle")}</p>
      </div>

      {demoMode ? (
        <>
          <p className="quote small">{t("demoNotice")}</p>
          <p className="small faint ltr" data-demo-accounts="yes">
            {DEMO_ACCOUNTS.receiver.email} / {DEMO_ACCOUNTS.receiver.password} · {DEMO_ACCOUNTS.donor.email} / {DEMO_ACCOUNTS.donor.password}
          </p>
        </>
      ) : null}

      <form className="stack gap-14" onSubmit={submit} noValidate>
        {mode === "signup" ? (
          <label className="field">
            <span className="field__label">{t("displayName")}</span>
            <input className="field__input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required autoComplete="organization" />
            <span className="field__hint">{t("displayNameHint")}</span>
          </label>
        ) : null}

        <label className="field">
          <span className="field__label">{t("email")}</span>
          <input className="field__input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>

        <label className="field">
          <span className="field__label">{t("password")}</span>
          <input
            className="field__input"
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
          />
          <span className="field__hint">{t("passwordHint")}</span>
        </label>

        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {notice ? <p className="form-notice">{notice}</p> : null}

        <div className="row">
          <button className="btn btn--primary" type="submit" disabled={busy}>
            {busy ? t("working") : mode === "signup" ? t("submitSignUp") : t("submitSignIn")}
          </button>
          <span className="small faint">
            {mode === "signup" ? t("haveAccount") : t("noAccount")}{" "}
            <Link className="link" href={`/${locale}/${mode === "signup" ? "signin" : "signup"}/`}>
              {mode === "signup" ? t("goSignIn") : t("goSignUp")}
            </Link>
            {mode === "signin" ? (
              <>
                {" · "}
                <Link className="link" href={`/${locale}/reset-password/`}>{t("forgot")}</Link>
              </>
            ) : null}
          </span>
        </div>
      </form>
    </div>
  );
}
