import { getPageContext } from "@/lib/page-context";
import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { SupportCenter } from "@/components/support/SupportCenter";

type PageProps = { params: Promise<{ locale: string }> };

export default async function SupportPage({ params }: PageProps) {
  const { locale } = await params;
  const { t, country, city } = await getPageContext(locale);

  return (
    <div className="stack gap-28">
      <div className="stack gap-6">
        <span className="eyebrow">{t("nav.help")}</span>
        <h1>{t("support.title")}</h1>
        <p className="muted">{t("support.subtitle")}</p>
      </div>

      <SupportCenter
        msgs={flatten(getMessages(locale))}
        locale={locale}
        cityId={city.id}
        countryId={country.id}
        demoMode={!isSupabaseConfigured()}
      />
    </div>
  );
}
