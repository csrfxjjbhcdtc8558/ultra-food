"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, updateProfile } from "@/lib/donor/auth";
import { listOffers, withdrawOffer } from "@/lib/donor/offers";
import { claimForOffer } from "@/lib/receiver/store";
import { useSession } from "@/lib/donor/useSession";
import { createFormatters } from "@/lib/format";
import { tf, type FlatMessages } from "@/i18n/format-keys";
import type { FoodOffer } from "@/lib/donor/types";

export function AccountView({
  locale, msgs, country, cities, donorTypes, categoryLabels, demoMode,
}: {
  locale: string;
  msgs: FlatMessages;
  categoryLabels: Record<string, string>;
  country: { iso: string; currency: string; timezone: string; name: string; language: string };
  cities: Array<{ id: string; label: string }>;
  donorTypes: string[];
  demoMode: boolean;
}) {
  const router = useRouter();
  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `donor.profile.${key}`, vars);
  const to = (key: string, vars?: Record<string, string | number>) => tf(msgs, `donor.offer.${key}`, vars);
  const { profile, loading, setProfile } = useSession();

  const fmt = useMemo(
    () =>
      createFormatters(
        locale,
        { iso_code: country.iso, currency: country.currency, timezone: country.timezone, weight_unit: "kg", distance_unit: "km" },
        "ltr",
      ),
    [locale, country.iso, country.currency, country.timezone],
  );

  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [donorType, setDonorType] = useState("");
  const [cityId, setCityId] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [offers, setOffers] = useState<FoodOffer[]>([]);
  const [claims, setClaims] = useState<Record<string, { orgName: string; status: string }>>({});

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setPhone(profile.phone);
    setDonorType(profile.donorType);
    setCityId(profile.cityId);
    listOffers(profile.id)
      .then(async (loaded) => {
        setOffers(loaded);
        const entries = await Promise.all(
          loaded.map(async (offer) => {
            const found = await claimForOffer(offer.id);
            return found ? ([offer.id, { orgName: found.orgName, status: found.claim.status }] as const) : null;
          }),
        );
        setClaims(Object.fromEntries(entries.filter(Boolean) as Array<[string, { orgName: string; status: string }]>));
      })
      .catch(() => setOffers([]));
  }, [profile]);

  if (loading) return <p className="muted">{tf(msgs, "common.loading")}</p>;

  if (!profile) {
    return (
      <div className="card stack gap-14" style={{ maxWidth: 520 }}>
        <h1>{t("title")}</h1>
        <p className="muted">{to("loginRequired")}</p>
        <div className="row">
          <Link className="btn btn--primary" href={`/${locale}/signin/`}>{to("goSignIn")}</Link>
          <Link className="btn btn--ghost" href={`/${locale}/signup/`}>{tf(msgs, "donor.auth.submitSignUp")}</Link>
        </div>
      </div>
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    const result = await updateProfile({ displayName, phone, donorType: donorType as never, cityId });
    if (result.profile) {
      setProfile(result.profile);
      setStatus("saved");
    } else {
      setStatus("error");
    }
  }

  async function withdraw(id: string) {
    await withdrawOffer(id);
    setOffers(await listOffers(profile!.id));
  }

  return (
    <div className="stack gap-28">
      <div className="between">
        <div className="stack gap-6">
          <h1>{t("title")}</h1>
          <p className="muted small">{t("subtitle")}</p>
        </div>
        <div className="row">
          <Link className="btn btn--primary" href={`/${locale}/offers/new/`}>{to("title")}</Link>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={async () => {
              await signOut();
              router.push(`/${locale}/`);
            }}
          >
            {tf(msgs, "donor.auth.signOut")}
          </button>
        </div>
      </div>

      {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}

      <div className="grid grid--two">
        <form className="card stack gap-14" onSubmit={save}>
          <h2>{t("title")}</h2>

          <label className="field">
            <span className="field__label">{t("displayName")}</span>
            <input className="field__input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>

          <label className="field">
            <span className="field__label">{t("phone")}</span>
            <input className="field__input" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20…" />
            <span className="field__hint">{t("phoneHint")}</span>
          </label>

          <label className="field">
            <span className="field__label">{t("donorType")}</span>
            <select className="field__input" value={donorType} onChange={(e) => setDonorType(e.target.value)}>
              <option value="">{t("donorTypePlaceholder")}</option>
              {donorTypes.map((key) => (
                <option key={key} value={key}>{tf(msgs, `donor.donorTypes.${key}`)}</option>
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

          <dl className="kv">
            <dt>{tf(msgs, "donor.auth.email")}</dt>
            <dd className="ltr">{profile.email}</dd>
            <dt>{t("country")}</dt>
            <dd>{country.name}</dd>
            <dt>{t("memberSince")}</dt>
            <dd>{fmt.date(profile.createdAt)}</dd>
          </dl>

          <div className="row">
            <button className="btn btn--primary" type="submit" disabled={status === "saving"}>
              {status === "saving" ? t("saving") : t("save")}
            </button>
            {status === "saved" ? <span className="form-notice">{t("saved")}</span> : null}
          </div>
        </form>

        <div className="card stack gap-14">
          <h2>{to("myOffers")}</h2>
          {offers.length === 0 ? (
            <p className="small faint">{to("noOffers")}</p>
          ) : (
            <ul className="list">
              {offers.map((offer) => (
                <li key={offer.id} className="list-item">
                  {offer.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={offer.photoDataUrl} alt="" className="thumb" />
                  ) : (
                    <span className="list-item__index">{fmt.number(offer.quantityMeals)}</span>
                  )}
                  <div className="stack gap-6" style={{ flex: 1 }}>
                    <div className="row">
                      <span className="strong">{categoryLabels[offer.category] ?? offer.category}</span>
                      <span className={`badge ${offer.status === "published" || offer.status === "collected" ? "badge--on" : "badge--off"}`}>
                        {offer.status === "published"
                          ? to("statusPublished")
                          : offer.status === "claimed"
                            ? to("statusClaimed")
                            : offer.status === "collected"
                              ? to("statusCollected")
                              : to("statusExpired")}
                      </span>
                    </div>
                    <span className="tiny faint">
                      {fmt.number(offer.quantityMeals)} {to("meals")} · {to("expiresIn", { when: fmt.relative(offer.expiresAt) })}
                    </span>
                    <span className="tiny">
                      {claims[offer.id]
                        ? `${claims[offer.id].status === "picked_up" ? to("pickedUpBy") : to("claimedBy")}: ${claims[offer.id].orgName || "—"}`
                        : to("noClaimYet")}
                    </span>
                    {offer.status === "published" ? (
                      <button type="button" className="link small" onClick={() => withdraw(offer.id)}>
                        {to("withdraw")}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
