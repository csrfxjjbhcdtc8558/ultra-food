import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { hasLocale } from "@/i18n/config";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { SiteHeader } from "@/components/SiteHeader";

type LocaleParams = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const { t, meta } = await getPageContext(locale);
  return {
    title: `${t("app.name")} · ${t("app.tagline")}`,
    description: t("home.subtitle"),
    other: { "content-language": meta.bcp47 },
  };
}

export default async function LocaleLayout({ children, params }: LocaleParams & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();

  const { t, locales, pathname, country, city } = await getPageContext(locale);
  const countryName = pickLocalized(country.names, locale, country.default_language);
  const cityName = pickLocalized(city.names, locale, country.default_language);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        {t("nav.skipToContent")}
      </a>
      <SiteHeader
        locale={locale}
        t={t}
        locales={locales}
        pathname={pathname}
        regionLabel={`${cityName} · ${countryName}`}
      />
      <main id="main">
        <div className="container">{children}</div>
      </main>
      <footer className="site-footer">
        <div className="container site-footer__inner">
          <span>{t("footer.note")}</span>
          <span>{t("footer.utcNote", { timezone: country.timezone })}</span>
        </div>
      </footer>
    </div>
  );
}
