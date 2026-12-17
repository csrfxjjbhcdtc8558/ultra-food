import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { getLocales, hasLocale } from "@/i18n/config";
import { getPageContext } from "@/lib/page-context";
import { pickLocalized } from "@/lib/localized";
import { SiteHeader } from "@/components/SiteHeader";
import { BottomNav } from "@/components/BottomNav";
import { DemoSeed } from "@/components/DemoSeed";
import "../globals.css";

type LocaleParams = { params: Promise<{ locale: string }> };

/**
 * This is the root layout: every route lives under a locale, so <html lang dir>
 * is decided at build time per language and never flips on the client.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getLocales().map((locale) => ({ locale: locale.code }));
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const { t, meta } = await getPageContext(locale);
  return {
    title: `${t("app.name")} · ${t("app.tagline")}`,
    description: t("home.subtitle"),
    other: { "content-language": meta.bcp47 },
    // Paths carry the base path explicitly: a GitHub Pages project site lives
    // under /<repo>/, and the tab icon has to resolve there.
    icons: {
      icon: [
        { url: `${BASE}/favicon.ico`, sizes: "48x48", type: "image/x-icon" },
        { url: `${BASE}/favicon.svg`, type: "image/svg+xml" },
      ],
      apple: [{ url: `${BASE}/apple-touch-icon.png`, sizes: "180x180" }],
    },
    manifest: `${BASE}/site.webmanifest`,
    appleWebApp: { capable: true, title: "Ultra Food", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#0f6b4f",
};

export default async function LocaleLayout({ children, params }: LocaleParams & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();

  const { t, meta, locales, country, city } = await getPageContext(locale);
  const countryName = pickLocalized(country.names, locale, country.default_language);
  const cityName = pickLocalized(city.names, locale, country.default_language);

  return (
    <html lang={locale} dir={meta.dir} suppressHydrationWarning>
      <head>
        {/* Runs before the first paint: system preference on a first visit, the
            saved choice after that. Kept tiny and inline so dark never flashes. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var t=localStorage.getItem("uf.theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","light");}})();',
          }}
        />
      </head>
      <body>
        <div className="shell">
          <DemoSeed cityId={city.id} countryId={country.id} />
          <a className="skip-link" href="#main">
            {t("nav.skipToContent")}
          </a>
          <SiteHeader
            locale={locale}
            dir={meta.dir}
            t={t}
            locales={locales}
            cityName={cityName}
            countryName={countryName}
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
          <BottomNav
            locale={locale}
            labels={{
              home: t("nav.home"),
              map: t("nav.map"),
              receivers: t("nav.receivers"),
              receiver: t("nav.receiver"),
              help: t("nav.help"),
              account: t("nav.account"),
              admin: t("nav.admin"),
            }}
          />
        </div>
      </body>
    </html>
  );
}
