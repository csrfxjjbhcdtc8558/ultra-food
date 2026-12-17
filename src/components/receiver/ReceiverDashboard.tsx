"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/donor/useSession";
import { createFormatters } from "@/lib/format";
import { fileToSquareDataUrl } from "@/lib/donor/photo";
import {
  browseOffers,
  claimOffer,
  confirmPickup,
  getReceiver,
  myClaims,
  submitReceiver,
} from "@/lib/receiver/store";
import type { AvailableOffer, ClaimWithOffer, ReceiverDocument, ReceiverProfile } from "@/lib/receiver/types";
import { tf, type FlatMessages } from "@/i18n/format-keys";
import { NotificationOptIn } from "@/components/receiver/NotificationOptIn";
import { OfferMap, type MapPoint } from "@/components/map/OfferMap";
import { distanceKm, formatDistance, hasPoint } from "@/lib/geo";

export interface RequiredDocument { key: string; label: string }

export function ReceiverDashboard({
  locale, msgs, country, cityId, cityName, cityCenter, countryId, types, typeDocuments, categoryLabels, demoMode,
}: {
  locale: string;
  msgs: FlatMessages;
  country: { iso: string; currency: string; timezone: string; name: string };
  cityId: string;
  cityName: string;
  cityCenter: { lat: number; lng: number };
  countryId: string;
  types: Array<{ key: string; label: string }>;
  typeDocuments: Record<string, RequiredDocument[]>;
  categoryLabels: Record<string, string>;
  demoMode: boolean;
}) {
  const { profile, loading } = useSession();
  const [receiver, setReceiver] = useState<ReceiverProfile | null>(null);
  const [offers, setOffers] = useState<AvailableOffer[]>([]);
  const [claims, setClaims] = useState<ClaimWithOffer[]>([]);
  const [documents, setDocuments] = useState<Record<string, ReceiverDocument>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [geoState, setGeoState] = useState<"idle" | "locating" | "denied" | "ready">("idle");
  const [highlight, setHighlight] = useState<string | null>(null);

  const fmt = useMemo(
    () => createFormatters(locale, { iso_code: country.iso, currency: country.currency, timezone: country.timezone, weight_unit: "kg", distance_unit: "km" }, "ltr"),
    [locale, country.iso, country.currency, country.timezone],
  );

  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `receiver.${key}`, vars);
  const err = (code?: string) => {
    const text = tf(msgs, `receiver.errors.${code ?? "generic"}`);
    return text === `receiver.errors.${code ?? "generic"}` ? t("errors.generic") : text;
  };

  const refresh = useCallback(async () => {
    if (!profile) return;
    const current = await getReceiver(profile.id);
    setReceiver(current);
    if (current?.status === "verified") {
      setOffers(await browseOffers(cityId, profile.id));
    }
    setClaims(await myClaims(profile.id));
  }, [profile, cityId]);

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [refresh]);

  async function onDoc(key: string, file: File | null) {
    if (!file) return;
    const preview = file.type.startsWith("image/") ? await fileToSquareDataUrl(file, 600, 0.6) : null;
    setDocuments((current) => ({
      ...current,
      [key]: { key, fileName: file.name, previewDataUrl: preview, uploadedAt: new Date().toISOString() },
    }));
  }

  async function submitDocs() {
    if (!profile || !receiver) return;
    if (requiredDocuments.some((doc) => !documents[doc.key])) {
      setMessage({ kind: "error", text: t("verify.allRequired") });
      return;
    }
    setBusy("docs");
    const result = await submitReceiver({
      profileId: profile.id,
      receiverTypeKey: receiver.receiverTypeKey,
      orgName: receiver.orgName,
      countryId: receiver.countryId,
      cityId: receiver.cityId,
      documents: Object.values(documents),
    });
    setBusy(null);
    setMessage(result.error ? { kind: "error", text: err(result.error) } : { kind: "ok", text: t("verify.submitted") });
    await refresh();
  }

  function locate() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoState("denied");
      return;
    }
    setGeoState("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGeoState("ready");
      },
      () => setGeoState("denied"),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  }

  function focusOffer(id: string) {
    setHighlight(id);
    const element = document.getElementById(`offer-${id}`);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function claim(offerId: string) {
    if (!profile) return;
    setBusy(offerId);
    const result = await claimOffer(offerId, profile.id);
    setBusy(null);
    if (result.error) setMessage({ kind: "error", text: err(result.error) });
    else setMessage({ kind: "ok", text: t("browse.claimed") });
    await refresh();
  }

  async function pickup(claimId: string) {
    setBusy(claimId);
    const result = await confirmPickup(claimId);
    setBusy(null);
    setMessage(result.error ? { kind: "error", text: err(result.error) } : { kind: "ok", text: t("claims.confirmed") });
    await refresh();
  }

  if (loading) return <p className="muted">{tf(msgs, "common.loading")}</p>;

  if (!profile) {
    return (
      <div className="card stack gap-14" style={{ maxWidth: 520 }}>
        <h1>{t("verify.title")}</h1>
        <p className="muted">{tf(msgs, "donor.offer.loginRequired")}</p>
        <div className="row">
          <Link className="btn btn--primary" href={`/${locale}/signin/`}>{tf(msgs, "donor.offer.goSignIn")}</Link>
          <Link className="btn btn--ghost" href={`/${locale}/receiver/signup/`}>{t("signup.title")}</Link>
        </div>
      </div>
    );
  }

  if (!receiver) {
    return (
      <div className="card stack gap-14" style={{ maxWidth: 520 }}>
        <h1>{t("signup.title")}</h1>
        <p className="muted">{t("signup.subtitle")}</p>
        <div className="row">
          <Link className="btn btn--primary" href={`/${locale}/receiver/signup/`}>{t("signup.submit")}</Link>
        </div>
      </div>
    );
  }

  const typeLabel = types.find((item) => item.key === receiver.receiverTypeKey)?.label ?? receiver.receiverTypeKey;
  const requiredDocuments = typeDocuments[receiver.receiverTypeKey] ?? [];
  const statusLabel =
    receiver.status === "verified" ? t("verify.statusVerified") : receiver.status === "rejected" ? t("verify.statusRejected") : t("verify.statusPending");

  const placed = offers.filter((offer) => hasPoint(offer));
  const orderedOffers = origin
    ? [...offers].sort((a, b) => {
        if (!hasPoint(a)) return 1;
        if (!hasPoint(b)) return -1;
        return distanceKm(origin, { lat: a.lat as number, lng: a.lng as number }) - distanceKm(origin, { lat: b.lat as number, lng: b.lng as number });
      })
    : offers;
  const mapPoints: MapPoint[] = placed.map((offer) => ({
    id: offer.id,
    lat: offer.lat as number,
    lng: offer.lng as number,
    title: categoryLabels[offer.category] ?? offer.category,
    subtitle: `${offer.donorName || "—"} · ${fmt.number(offer.quantityMeals)} ${tf(msgs, "receiver.browse.meals")}${offer.pickupHint ? ` · ${offer.pickupHint}` : ""}`,
  }));
  if (origin) {
    mapPoints.push({ id: "me", lat: origin.lat, lng: origin.lng, title: tf(msgs, "receiver.map.you"), tone: "me" });
  }

  return (
    <div className="stack gap-28">
      <div className="between">
        <div className="stack gap-6">
          <h1>{receiver.orgName}</h1>
          <p className="muted small">{typeLabel} · {cityName}</p>
        </div>
        <span
          className={`badge ${receiver.status === "verified" ? "badge--on" : receiver.status === "rejected" ? "badge--error" : "badge--off"}`}
          data-status={receiver.status}
        >
          {statusLabel}
        </span>
      </div>

      {demoMode ? <p className="quote small">{tf(msgs, "donor.auth.demoNotice")}</p> : null}
      {message ? <p className={message.kind === "error" ? "form-error" : "form-notice"}>{message.text}</p> : null}

      <section className="card stack gap-14">
        <h2>{t("verify.title")}</h2>
        <p className="small muted">
          {receiver.status === "verified"
            ? t("verify.verifiedNote")
            : receiver.status === "rejected"
              ? t("verify.rejectedNote", { reason: receiver.rejectionReason ?? "" })
              : t("verify.pendingNote")}
        </p>

        {receiver.status !== "verified" ? (
          <>
            <hr className="hr" />
            <h3>{t("verify.docsTitle")}</h3>
            <p className="tiny faint">{t("verify.docsHint", { type: typeLabel })}</p>
            <ul className="list">
              {requiredDocuments.map((doc) => {
                const uploaded = documents[doc.key] ?? receiver.documents.find((item) => item.key === doc.key);
                return (
                  <li key={doc.key} className="list-item">
                    <span className="list-item__index">{uploaded ? "✓" : "!"}</span>
                    <div className="stack gap-6" style={{ flex: 1 }}>
                      <span className="strong small">{doc.label}</span>
                      <span className="tiny faint">
                        {uploaded ? `${t("verify.uploaded")} · ${uploaded.fileName}` : t("verify.missing")}
                      </span>
                      <input className="field__input" type="file" accept="image/*,application/pdf" onChange={(e) => onDoc(doc.key, e.target.files?.[0] ?? null)} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={submitDocs} disabled={busy === "docs"}>
                {busy === "docs" ? t("verify.submitting") : t("verify.submitDocs")}
              </button>
            </div>
          </>
        ) : null}
      </section>

      {receiver.status === "verified" ? (
        <NotificationOptIn msgs={msgs} profileId={profile.id} demoMode={demoMode} />
      ) : null}

      {receiver.status === "verified" ? (
        <section>
          <div className="section-head">
            <h2>{t("browse.title", { city: cityName })}</h2>
            <p>{t("browse.subtitle")}</p>
          </div>
          {offers.length === 0 ? (
            <p className="small faint">{t("browse.empty")}</p>
          ) : (
            <>
              <div className="stack gap-10">
                <div className="row between">
                  <span className="small strong">{t("map.title", { city: cityName })}</span>
                  <button type="button" className="btn btn--ghost" onClick={locate} disabled={geoState === "locating"}>
                    {geoState === "locating" ? t("map.locating") : geoState === "ready" ? t("map.located") : t("map.locate")}
                  </button>
                </div>
                <p className="tiny faint">{t("map.subtitle")}</p>
                {geoState === "denied" ? <p className="form-notice small">{t("map.denied")}</p> : null}
                <OfferMap
                  points={mapPoints}
                  center={origin ?? cityCenter}
                  labels={{ attribution: t("map.attribution"), you: t("map.you") }}
                  onSelect={focusOffer}
                  fitToPoints={Boolean(origin)}
                  height={340}
                />
                {placed.length === 0 ? <p className="tiny faint">{t("map.noPins")}</p> : null}
                {geoState === "ready" ? <span className="badge badge--on">{t("map.sorted")}</span> : null}
              </div>

              <div className="grid grid--cards">
              {orderedOffers.map((offer) => (
                <article
                  key={offer.id}
                  id={`offer-${offer.id}`}
                  className={`card stack gap-10${highlight === offer.id ? " card--accent" : ""}`}
                >
                  {offer.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={offer.photo} alt="" className="offer-photo" />
                  ) : null}
                  <div className="between">
                    <h3>{categoryLabels[offer.category] ?? offer.category}</h3>
                    <span className="badge badge--on">{fmt.dayLabel(offer.expiresAt)}</span>
                  </div>
                  <dl className="kv tiny">
                    <dt>{t("browse.donor")}</dt>
                    <dd>{offer.donorName || "—"}</dd>
                    <dt>{t("browse.meals")}</dt>
                    <dd className="num">{fmt.number(offer.quantityMeals)}</dd>
                    <dt>{tf(msgs, "donor.offer.expiry")}</dt>
                    <dd className="num">{fmt.dateTime(offer.expiresAt)}</dd>
                    {hasPoint(offer) && origin ? (
                      <>
                        <dt>{t("map.distance")}</dt>
                        <dd className="num">
                          {formatDistance(distanceKm(origin, { lat: offer.lat as number, lng: offer.lng as number }))}
                        </dd>
                      </>
                    ) : null}
                    {offer.pickupHint ? (
                      <>
                        <dt>{t("map.pickup")}</dt>
                        <dd className="tiny">{offer.pickupHint}</dd>
                      </>
                    ) : null}
                  </dl>
                  {offer.notes ? <p className="tiny faint">{offer.notes}</p> : null}
                  <button type="button" className="btn btn--primary" onClick={() => claim(offer.id)} disabled={busy === offer.id}>
                    {busy === offer.id ? t("browse.claiming") : t("browse.claim")}
                  </button>
                </article>
              ))}
              </div>
            </>
          )}
        </section>
      ) : null}

      <section>
        <div className="section-head">
          <h2>{t("claims.title")}</h2>
          <p>{t("claims.pickupHint")}</p>
        </div>
        {claims.length === 0 ? (
          <p className="small faint">{t("claims.empty")}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{tf(msgs, "donor.offer.category")}</th>
                  <th>{t("claims.title")}</th>
                  <th>{t("browse.meals")}</th>
                  <th>{tf(msgs, "donor.offer.expiry")}</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id}>
                    <td className="cell-title">{categoryLabels[claim.category] ?? claim.category}</td>
                    <td className="tiny">{fmt.dateTime(claim.claimedAt)}</td>
                    <td className="num">{fmt.number(claim.quantityMeals)}</td>
                    <td>
                      {claim.status === "claimed" ? (
                        <button type="button" className="link small" onClick={() => pickup(claim.id)} disabled={busy === claim.id}>
                          {t("claims.confirmPickup")}
                        </button>
                      ) : (
                        <span className="badge badge--on">{t("claims.statusPickedUp")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
