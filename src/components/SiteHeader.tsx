import Link from "next/link";
import type { LocaleMeta } from "@/i18n/config";
import type { Translator } from "@/i18n/translate";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function SiteHeader({
  locale,
  t,
  locales,
  pathname,
  regionLabel,
}: {
  locale: string;
  t: Translator["t"];
  locales: LocaleMeta[];
  pathname: string;
  regionLabel: string;
}) {
  const items = [
    { href: `/${locale}`, label: t("nav.home") },
    { href: `/${locale}/receivers`, label: t("nav.receivers") },
    { href: `/${locale}/admin`, label: t("nav.admin") },
  ];

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href={`/${locale}`} className="brand">
          <span className="brand__mark" aria-hidden="true">
            {t("app.shortName")}
          </span>
          <span className="brand__text">
            <span>{t("app.name")}</span>
            <span className="brand__tagline">{t("app.tagline")}</span>
          </span>
        </Link>

        <nav className="nav" aria-label={t("app.name")}>
          {items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="header-end">
          <span className="chip">
            <span className="dot" aria-hidden="true" />
            {regionLabel}
          </span>
          <LanguageSwitcher
            locales={locales}
            current={locale}
            pathname={pathname}
            label={t("common.language")}
            switchTo={(language) => t("common.switchTo", { language })}
          />
        </div>
      </div>
    </header>
  );
}
