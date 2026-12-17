import Link from "next/link";
import type { LocaleMeta } from "@/i18n/config";
import type { Translator } from "@/i18n/translate";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NavLinks } from "./NavLinks";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({
  locale,
  dir,
  t,
  locales,
  cityName,
  countryName,
}: {
  locale: string;
  dir: "rtl" | "ltr";
  t: Translator["t"];
  locales: LocaleMeta[];
  cityName: string;
  countryName: string;
}) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  // The lockup carries the wordmark, so it is language specific. A language
  // without its own lockup falls back to the English one until it has a file.
  const lockup = `${base}/logo/lockup-${locale === "ar" ? "ar" : "en"}.svg`;
  const items = [
    { href: `/${locale}`, label: t("nav.home") },
    { href: `/${locale}/map/`, label: t("nav.map") },
    { href: `/${locale}/receivers`, label: t("nav.receivers") },
    { href: `/${locale}/receiver/`, label: t("nav.receiver") },
    { href: `/${locale}/account/`, label: t("nav.account") },
    { href: `/${locale}/support/`, label: t("nav.help") },
    { href: `/${locale}/admin`, label: t("nav.admin") },
  ];

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href={`/${locale}/`} className="brand" aria-label={t("app.name")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="brand__logo" src={lockup} alt={t("app.name")} width={dir === "rtl" ? 102 : 162} height={30} />
        </Link>

        <NavLinks items={items} />

        <div className="header-end">
          <span className="chip">
            <span className="dot" aria-hidden="true" />
            <span>{cityName}</span>
            <span className="chip__country">· {countryName}</span>
          </span>
          <ThemeToggle
            labels={{
              label: t("common.theme"),
              toDark: t("common.themeDark"),
              toLight: t("common.themeLight"),
            }}
          />
          <LanguageSwitcher
            locales={locales}
            current={locale}
            label={t("common.language")}
            switchTo={(language) => t("common.switchTo", { language })}
          />
        </div>
      </div>
    </header>
  );
}
