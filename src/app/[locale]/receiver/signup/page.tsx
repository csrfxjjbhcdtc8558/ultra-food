import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { activeCities, receiverTypesForCountry } from "@/lib/repositories/regions";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { ReceiverSignupForm } from "@/components/receiver/ReceiverSignupForm";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ReceiverSignupPage({ params }: PageProps) {
  const { locale } = await params;
  const { country, city, data } = await getPageContext(locale);
  const fallback = country.default_language;

  return (
    <ReceiverSignupForm
      locale={locale}
      msgs={flatten(getMessages(locale))}
      countryId={country.id}
      countryIso={country.iso_code}
      cities={activeCities(data, country.id).map((row) => ({
        id: row.id,
        label: pickLocalized(row.names, locale, fallback) || row.name,
      }))}
      types={receiverTypesForCountry(data, country.id).map((type) => ({
        key: type.key,
        label: pickLocalized(type.names, locale, fallback) || type.key,
      }))}
      defaultCityId={city.id}
      demoMode={!isSupabaseConfigured()}
    />
  );
}
