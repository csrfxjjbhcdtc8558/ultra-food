import { getMessages } from "@/i18n/config";
import { flatten } from "@/i18n/format-keys";
import { ResetPassword } from "@/components/auth/ResetPassword";

type PageProps = { params: Promise<{ locale: string }> };

export default async function ResetPasswordPage({ params }: PageProps) {
  const { locale } = await params;
  return <ResetPassword locale={locale} msgs={flatten(getMessages(locale))} />;
}
