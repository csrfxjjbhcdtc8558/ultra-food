"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { computeExpiry, createOffer } from "@/lib/donor/offers";
import { fileToSquareDataUrl } from "@/lib/donor/photo";
import { createFormatters } from "@/lib/format";
import { tf, type FlatMessages } from "@/i18n/format-keys";
import { useSession } from "@/lib/donor/useSession";
import { PickPointMap } from "@/components/map/PickPointMap";

export interface OfferCategory { key: string; label: string }
export interface OfferRule { category: string; maxHoursAfterCooking: number; disclaimer: string }

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function OfferForm({
  locale, msgs, categories, rules, country, cityId, cityCenter, demoMode,
}: {
  locale: string;
  msgs: FlatMessages;
  categories: OfferCategory[];
  rules: OfferRule[];
  country: { id: string; iso: string; currency: string; timezone: string; name: string };
  cityId: string;
  cityCenter: { lat: number; lng: number };
  demoMode: boolean;
}) {
  const router = useRouter();
  const { profile, loading } = useSession();
  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `donor.offer.${key}`, vars);
  const fmt = useMemo(
    () =>
      createFormatters(
        locale,
        { iso_code: country.iso, currency: country.currency, timezone: country.timezone, weight_unit: "kg", distance_unit: "km" },
        "ltr",
      ),
    [locale, country.iso, country.currency, country.timezone],
  );

  const [category, setCategory] = useState("");
  const [cookedAt, setCookedAt] = useState(() => toLocalInputValue(new Date(Date.now() - 30 * 60_000)));
  const [quantity, setQuantity] = useState("10");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(cityCenter);
  const [pickupHint, setPickupHint] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rule = rules.find((item) => item.category === category);
  const cookedIso = cookedAt ? new Date(cookedAt).toISOString() : "";
  const expiry = rule && cookedIso ? computeExpiry(cookedIso, rule.maxHoursAfterCooking) : null;
  const windowPassed = expiry ? new Date(expiry).getTime() <= Date.now() : false;
  const ready = Boolean(profile && rule && cookedIso && accepted && !windowPassed && Number(quantity) > 0);

  async function onPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setPhoto(await fileToSquareDataUrl(file));
    } catch {
      setPhoto(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!profile || !rule) return;
    setBusy(true);
    setError(null);
    try {
      const result = await createOffer({
        donorId: profile.id,
        category,
        quantityMeals: Number(quantity),
        notes,
        cookedAt: cookedIso,
        maxHoursAfterCooking: rule.maxHoursAfterCooking,
        photoDataUrl: photo,
        countryId: country.id,
        cityId,
        lat: point?.lat ?? null,
        lng: point?.lng ?? null,
        pickupHint,
      });
      if (result.error) {
        setError(result.error === "WINDOW_PASSED" ? t("errorWindow") : t("errorGeneric"));
        return;
      }
      router.push(`/${locale}/account/`);
    } catch {
      setError(t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <p className="muted">{tf(msgs, "common.loading")}</p>;
  }

  if (!profile) {
    return (
      <div className="card stack gap-14" style={{ maxWidth: 560 }}>
        <h1>{t("title")}</h1>
        <p className="muted">{t("loginRequired")}</p>
        <div className="row">
          <Link className="btn btn--primary" href={`/${locale}/signin/`}>{t("goSignIn")}</Link>
          <Link className="btn btn--ghost" href={`/${locale}/signup/`}>{tf(msgs, "donor.auth.submitSignUp")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack gap-20" style={{ maxWidth: 760 }}>
      <div className="stack gap-6">
        <h1>{t("title")}</h1>
        <p className="muted">{t("subtitle", { country: country.name })}</p>
        {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}
      </div>

      <form className="card stack gap-14" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">{t("category")}</span>
          <select className="field__input" value={category} onChange={(e) => setCategory(e.target.value)} required>
            <option value="">{t("categoryPlaceholder")}</option>
            {categories.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="field">
          <span className="field__label">{t("cookedAt")}</span>
          <input className="field__input" type="datetime-local" value={cookedAt} onChange={(e) => setCookedAt(e.target.value)} required />
          <span className="field__hint">{t("cookedAtHint", { timezone: country.timezone })}</span>
        </label>

        <label className="field">
          <span className="field__label">{t("quantity")}</span>
          <input className="field__input" type="number" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        </label>

        <div className="field">
          <span className="field__label">{t("pickupTitle")}</span>
          <span className="field__hint">{t("pickupSubtitle")}</span>
          <PickPointMap
            center={cityCenter}
            value={point}
            onChange={setPoint}
            labels={{
              attribution: t("mapAttribution"),
              hint: t("pickupEmpty"),
              locate: t("pickupLocate"),
              locating: t("pickupLocating"),
              denied: t("pickupDenied"),
            }}
          />
        </div>

        <label className="field">
          <span className="field__label">{t("pickupHintLabel")}</span>
          <input
            className="field__input"
            value={pickupHint}
            onChange={(e) => setPickupHint(e.target.value)}
            placeholder={t("pickupHintPlaceholder")}
            maxLength={120}
          />
        </label>

        <label className="field">
          <span className="field__label">{t("photo")}</span>
          <input className="field__input" type="file" accept="image/*" onChange={onPhoto} />
          <span className="field__hint">{t("photoHint")}</span>
        </label>
        {photo ? (
          <div className="row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="" className="photo-preview" />
            <button type="button" className="btn btn--ghost" onClick={() => setPhoto(null)}>{t("photoRemove")}</button>
          </div>
        ) : null}

        <label className="field">
          <span className="field__label">{t("notes")}</span>
          <textarea className="field__input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <span className="field__hint">{t("notesHint")}</span>
        </label>

        <div className="gate stack gap-6">
          <span className="tiny strong muted">{t("expiry")}</span>
          {expiry && rule ? (
            <>
              <span className="num strong">{fmt.dateTime(expiry)}</span>
              <span className="tiny faint">
                {t("expiryHint", {
                  hours: fmt.number(rule.maxHoursAfterCooking),
                  category: categories.find((item) => item.key === category)?.label ?? category,
                  country: country.name,
                })}
              </span>
              {windowPassed ? <span className="form-error">{t("expiryPassed")}</span> : null}
            </>
          ) : (
            <span className="small faint">{t("expiryMissing")}</span>
          )}
        </div>

        <div className="gate stack gap-8">
          <span className="tiny strong muted">{t("disclaimer")}</span>
          <p className="small">{rule ? rule.disclaimer : tf(msgs, "home.publishGateHint", { country: country.name })}</p>
          <label className="checkbox">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>{tf(msgs, "home.publishAccept")}</span>
          </label>
        </div>

        {error ? <p className="form-error" role="alert">{error}</p> : null}

        <div className="row">
          <button className="btn btn--primary" type="submit" disabled={!ready || busy}>
            {busy ? t("publishing") : t("publish")}
          </button>
          <Link className="btn btn--ghost" href={`/${locale}/account/`}>{t("myOffers")}</Link>
        </div>
      </form>
    </div>
  );
}
