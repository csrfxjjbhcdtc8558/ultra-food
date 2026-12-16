"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signUp } from "@/lib/donor/auth";
import { submitReceiver } from "@/lib/receiver/store";
import { tf, type FlatMessages } from "@/i18n/format-keys";

export function ReceiverSignupForm({
  locale, msgs, countryId, countryIso, cities, types, defaultCityId, demoMode,
}: {
  locale: string;
  msgs: FlatMessages;
  countryId: string;
  countryIso: string;
  cities: Array<{ id: string; label: string }>;
  types: Array<{ key: string; label: string }>;
  defaultCityId: string;
  demoMode: boolean;
}) {
  const router = useRouter();
  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `receiver.signup.${key}`, vars);
  const authT = (key: string) => tf(msgs, `donor.auth.${key}`);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [type, setType] = useState("");
  const [cityId, setCityId] = useState(defaultCityId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError(authT("errors.INVALID_EMAIL"));
    if (password.length < 8) return setError(authT("errors.SHORT_PASSWORD"));
    if (!type || !orgName.trim()) return setError(tf(msgs, "receiver.verify.allRequired"));

    setBusy(true);
    try {
      const account = await signUp({ email, password, displayName: orgName, countryIso, cityId, language: locale });
      if (account.error) {
        const known = authT(`errors.${account.error}`);
        setError(known === `donor.auth.errors.${account.error}` ? authT("errors.generic") : known);
        return;
      }
      if (!account.profile) {
        setError(authT("confirmEmail"));
        return;
      }
      const result = await submitReceiver({
        profileId: account.profile.id,
        receiverTypeKey: type,
        orgName: orgName.trim(),
        countryId,
        cityId,
        documents: [],
      });
      if (result.error) {
        setError(tf(msgs, "receiver.errors.generic"));
        return;
      }
      router.push(`/${locale}/receiver/`);
    } catch {
      setError(authT("errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack gap-14" style={{ maxWidth: 560 }}>
      <div className="stack gap-6">
        <h1>{t("title")}</h1>
        <p className="muted small">{t("subtitle")}</p>
      </div>

      {demoMode ? <p className="quote small">{authT("demoNotice")}</p> : null}

      <form className="stack gap-14" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">{t("orgName")}</span>
          <input className="field__input" value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          <span className="field__hint">{t("orgNameHint")}</span>
        </label>

        <label className="field">
          <span className="field__label">{t("type")}</span>
          <select className="field__input" value={type} onChange={(e) => setType(e.target.value)} required>
            <option value="">{t("typePlaceholder")}</option>
            {types.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">{t("city")}</span>
          <select className="field__input" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {cities.map((city) => (
              <option key={city.id} value={city.id}>{city.label}</option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">{authT("email")}</span>
          <input className="field__input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>

        <label className="field">
          <span className="field__label">{authT("password")}</span>
          <input className="field__input" type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" />
          <span className="field__hint">{authT("passwordHint")}</span>
        </label>

        {error ? <p className="form-error" role="alert">{error}</p> : null}

        <div className="row">
          <button className="btn btn--primary" type="submit" disabled={busy}>
            {busy ? authT("working") : t("submit")}
          </button>
          <span className="small faint">
            {t("haveAccount")}{" "}
            <Link className="link" href={`/${locale}/signin/`}>{t("goSignIn")}</Link>
          </span>
        </div>
      </form>
    </div>
  );
}
