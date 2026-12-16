import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { getPageContext } from "@/lib/page-context";
import { isSupabaseConfigured } from "@/lib/supabase/browser";
import { AuthForm } from "@/components/donor/AuthForm";

type PageProps = { params: Promise<{ locale: string }> };

export default async function SignInPage({ params }: PageProps) {
  const { locale } = await params;
  const { country, city } = await getPageContext(locale);

  return (
    <AuthForm
      mode="signin"
      locale={locale}
      msgs={flatten(getMessages(locale))}
      countryIso={country.iso_code}
      cityId={city.id}
      demoMode={!isSupabaseConfigured()}
    />
  );
}
