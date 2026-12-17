import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { receiverTypesForCountry } from "@/lib/repositories/regions";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { ReceiverDashboard } from "@/components/receiver/ReceiverDashboard";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ReceiverPage({ params }: PageProps) {
  const { locale } = await params;
  const { country, city, data } = await getPageContext(locale);
  const fallback = country.default_language;

  const types = receiverTypesForCountry(data, country.id).map((type) => ({
    key: type.key,
    label: pickLocalized(type.names, locale, fallback) || type.key,
  }));

  // Each receiver type has its own document checklist (14.5), so the map is
  // keyed by type and the dashboard picks the one that matches the receiver.
  const typeDocuments: Record<string, Array<{ key: string; label: string }>> = Object.fromEntries(
    receiverTypesForCountry(data, country.id).map((type) => [
      type.key,
      type.requires_documents.map((document, index) => ({
        key: `${type.key}_document_${index + 1}`,
        label: pickLocalized(document, locale, fallback),
      })),
    ]),
  );

  return (
    <ReceiverDashboard
      locale={locale}
      msgs={flatten(getMessages(locale))}
      country={{
        iso: country.iso_code,
        currency: country.currency,
        timezone: country.timezone,
        name: pickLocalized(country.names, locale, fallback) || country.name_en,
      }}
      cityId={city.id}
      cityName={pickLocalized(city.names, locale, fallback) || city.name}
      cityCenter={{ lat: Number(city.lat), lng: Number(city.lng) }}
      countryId={country.id}
      types={types}
      typeDocuments={typeDocuments}
      categoryLabels={Object.fromEntries(
        data.categories.map((category) => [category.key, pickLocalized(category.names, locale, fallback) || category.key]),
      )}
      demoMode={!isSupabaseConfigured()}
    />
  );
}
