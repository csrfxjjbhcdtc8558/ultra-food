import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { ConfirmLanding } from "@/components/auth/ConfirmLanding";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ConfirmPage({ params }: PageProps) {
  const { locale } = await params;
  return <ConfirmLanding locale={locale} msgs={flatten(getMessages(locale))} />;
}
