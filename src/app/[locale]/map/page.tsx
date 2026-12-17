import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { OffersMapView } from "@/components/map/OffersMapView";

type PageProps = { params: Promise<{ locale: string }> };

export default async function MapPage({ params }: PageProps) {
  const { locale } = await params;
  const { t, country, city, data } = await getPageContext(locale);
  const fallback = country.default_language;

  return (
    <div className="stack gap-20">
      <div className="stack gap-6">
        <span className="eyebrow">{t("nav.map")}</span>
        <h1>{t("support.mapPageTitle", { city: pickLocalized(city.names, locale, fallback) || city.name })}</h1>
        <p className="muted">{t("support.mapPageSubtitle")}</p>
      </div>

      <OffersMapView
        locale={locale}
        msgs={flatten(getMessages(locale))}
        cityId={city.id}
        cityName={pickLocalized(city.names, locale, fallback) || city.name}
        cityCenter={{ lat: Number(city.lat), lng: Number(city.lng) }}
        categoryLabels={Object.fromEntries(
          data.categories.map((category) => [category.key, pickLocalized(category.names, locale, fallback) || category.key]),
        )}
        country={{ iso: country.iso_code, currency: country.currency, timezone: country.timezone }}
        height={360}
        showTitle={false}
      />
    </div>
  );
}
