"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { OfferMap, type MapPoint } from "@/components/map/OfferMap";
import { useSession } from "@/lib/donor/useSession";
import { createFormatters } from "@/lib/format";
import { distanceKm, formatDistance, hasPoint } from "@/lib/geo";
import { browseOffers, claimOffer, getReceiver } from "@/lib/receiver/store";
import type { AvailableOffer, ReceiverProfile } from "@/lib/receiver/types";
import { tf, type FlatMessages } from "@/i18n/format-keys";

/**
 * The city map and the offer list under it. One component, used by the Map tab
 * and by the receiver dashboard, so there is a single copy of the pins, the
 * locate-me button and the nearest-first ordering.
 *
 * Anyone can look: a visitor without an account sees the pins and the cards.
 * Only a verified receiver of the same city gets a claim button, because the
 * claim itself is checked again in the store and by RLS.
 */
export function OffersMapView({
  locale,
  msgs,
  cityId,
  cityName,
  cityCenter,
  categoryLabels,
  country,
  height = 340,
  showTitle = true,
}: {
  locale: string;
  msgs: FlatMessages;
  cityId: string;
  cityName: string;
  cityCenter: { lat: number; lng: number };
  categoryLabels: Record<string, string>;
  country: { iso: string; currency: string; timezone: string };
  height?: number;
  showTitle?: boolean;
}) {
  const { profile, loading } = useSession();
  const [receiver, setReceiver] = useState<ReceiverProfile | null>(null);
  const [offers, setOffers] = useState<AvailableOffer[]>([]);
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [geoState, setGeoState] = useState<"idle" | "locating" | "denied" | "ready">("idle");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  const t = (key: string, vars?: Record<string, string | number>) => tf(msgs, `receiver.${key}`, vars);
  const fmt = useMemo(
    () =>
      createFormatters(
        locale,
        { iso_code: country.iso, currency: country.currency, timezone: country.timezone, weight_unit: "kg", distance_unit: "km" },
        "ltr",
      ),
    [locale, country.iso, country.currency, country.timezone],
  );

  const load = useCallback(async () => {
    // Anyone may look at the city map. The demo build keeps offers on the
    // device, so a visitor sees them; against Supabase the offer policy only
    // returns rows to a verified receiver of the city, and the list stays
    // empty until they sign in.
    const current = profile ? await getReceiver(profile.id) : null;
    setReceiver(current);
    setOffers(await browseOffers(cityId, profile?.id ?? ""));
  }, [profile, cityId]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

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
    document.getElementById(`offer-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function claim(offerId: string) {
    if (!profile) return;
    setBusy(offerId);
    const result = await claimOffer(offerId, profile.id);
    setBusy(null);
    setNotice(
      result.error
        ? { kind: "error", text: tf(msgs, `receiver.errors.${result.error}`) }
        : { kind: "ok", text: t("browse.claimed") },
    );
    await load();
  }

  const canClaim = receiver?.status === "verified";
  const placed = offers.filter((offer) => hasPoint(offer));
  const ordered = origin
    ? [...offers].sort((a, b) => {
        if (!hasPoint(a)) return 1;
        if (!hasPoint(b)) return -1;
        return (
          distanceKm(origin, { lat: a.lat as number, lng: a.lng as number }) -
          distanceKm(origin, { lat: b.lat as number, lng: b.lng as number })
        );
      })
    : offers;

  const points: MapPoint[] = placed.map((offer) => ({
    id: offer.id,
    lat: offer.lat as number,
    lng: offer.lng as number,
    title: categoryLabels[offer.category] ?? offer.category,
    subtitle: `${offer.donorName || "—"} · ${fmt.number(offer.quantityMeals)}${offer.pickupHint ? ` · ${offer.pickupHint}` : ""}`,
  }));
  if (origin) points.push({ id: "me", lat: origin.lat, lng: origin.lng, title: t("map.you"), tone: "me" });

  return (
    <div className="stack gap-14">
      <div className="row between">
        {showTitle ? <span className="small strong">{t("map.title", { city: cityName })}</span> : <span />}
        <button type="button" className="btn btn--ghost" onClick={locate} disabled={geoState === "locating"}>
          {geoState === "locating" ? t("map.locating") : geoState === "ready" ? t("map.located") : t("map.locate")}
        </button>
      </div>
      {showTitle ? <p className="tiny faint">{t("map.subtitle")}</p> : null}
      {geoState === "denied" ? <p className="form-notice small">{t("map.denied")}</p> : null}

      <OfferMap
        points={points}
        center={origin ?? cityCenter}
        labels={{ attribution: t("map.attribution"), you: t("map.you") }}
        onSelect={focusOffer}
        fitToPoints={Boolean(origin)}
        height={height}
      />

      {placed.length === 0 ? <p className="tiny faint">{t("map.noPins")}</p> : null}
      {geoState === "ready" ? <span className="badge badge--on">{t("map.sorted")}</span> : null}
      {notice ? <p className={notice.kind === "error" ? "form-error" : "form-notice"}>{notice.text}</p> : null}
      {loading ? <p className="small faint">{tf(msgs, "common.loading")}</p> : null}
      {!loading && !profile ? (
        <p className="small muted">
          {tf(msgs, "receiver.browse.signInToClaim")}{" "}
          <Link className="link" href={`/${locale}/signin/`}>
            {tf(msgs, "donor.offer.goSignIn")}
          </Link>
        </p>
      ) : null}
      {!loading && profile && receiver && !canClaim ? <p className="small muted">{t("browse.needVerified")}</p> : null}

      {ordered.length === 0 ? (
        <p className="small faint">{t("browse.empty")}</p>
      ) : (
        <div className="grid grid--cards">
          {ordered.map((offer) => (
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
                    <dd className="num">{formatDistance(distanceKm(origin, { lat: offer.lat as number, lng: offer.lng as number }))}</dd>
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
              {canClaim ? (
                <button type="button" className="btn btn--primary" onClick={() => claim(offer.id)} disabled={busy === offer.id}>
                  {busy === offer.id ? t("browse.claiming") : t("browse.claim")}
                </button>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
