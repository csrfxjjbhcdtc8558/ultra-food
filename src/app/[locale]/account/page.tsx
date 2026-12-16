import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { activeCities } from "@/lib/repositories/regions";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { AccountView } from "@/components/donor/AccountView";

type PageProps = { params: Promise<{ locale: string }> };

export default async function AccountPage({ params }: PageProps) {
  const { locale } = await params;
  const { country, data } = await getPageContext(locale);
  const fallback = country.default_language;

  const cities = activeCities(data, country.id).map((city) => ({
    id: city.id,
    label: pickLocalized(city.names, locale, fallback) || city.name,
  }));

  const categoryLabels = Object.fromEntries(
    data.categories.map((category) => [category.key, pickLocalized(category.names, locale, fallback) || category.key]),
  );

  return (
    <AccountView
      locale={locale}
      msgs={flatten(getMessages(locale))}
      country={{
        iso: country.iso_code,
        currency: country.currency,
        timezone: country.timezone,
        language: country.default_language,
        name: pickLocalized(country.names, locale, fallback) || country.name_en,
      }}
      cities={cities}
      donorTypes={["restaurant", "hotel", "bakery", "grocery", "caterer", "farm", "market", "wholesaler", "dairy", "community_kitchen"]}
      categoryLabels={categoryLabels}
      demoMode={!isSupabaseConfigured()}
    />
  );
}
