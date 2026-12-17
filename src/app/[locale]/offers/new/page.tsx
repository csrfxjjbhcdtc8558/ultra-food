import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { rulesForCountry } from "@/lib/repositories/regions";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { OfferForm } from "@/components/donor/OfferForm";

type PageProps = { params: Promise<{ locale: string }> };

export default async function NewOfferPage({ params }: PageProps) {
  const { locale } = await params;
  const { country, city, data } = await getPageContext(locale);
  const fallback = country.default_language;

  const categories = data.categories.map((category) => ({
    key: category.key,
    label: pickLocalized(category.names, locale, fallback) || category.key,
  }));

  const rules = rulesForCountry(data, country.id).map((rule) => ({
    category: rule.category,
    maxHoursAfterCooking: rule.max_hours_after_cooking,
    disclaimer: pickLocalized(rule.required_disclaimer_text, locale, fallback),
  }));

  return (
    <OfferForm
      locale={locale}
      msgs={flatten(getMessages(locale))}
      categories={categories}
      rules={rules}
      country={{
        id: country.id,
        iso: country.iso_code,
        currency: country.currency,
        timezone: country.timezone,
        name: pickLocalized(country.names, locale, fallback) || country.name_en,
      }}
      cityId={city.id}
      cityCenter={{ lat: Number(city.lat), lng: Number(city.lng) }}
      demoMode={!isSupabaseConfigured()}
    />
  );
}
