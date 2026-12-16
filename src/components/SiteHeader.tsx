import Link from "next/link";
import type { LocaleMeta } from "@/i18n/config";
import type { Translator } from "@/i18n/translate";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NavLinks } from "./NavLinks";

export function SiteHeader({
  locale,
  t,
  locales,
  regionLabel,
}: {
  locale: string;
  t: Translator["t"];
  locales: LocaleMeta[];
  regionLabel: string;
}) {
  const items = [
    { href: `/${locale}`, label: t("nav.home") },
    { href: `/${locale}/receivers`, label: t("nav.receivers") },
    { href: `/${locale}/receiver/`, label: t("nav.receiver") },
    { href: `/${locale}/account/`, label: t("nav.account") },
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

        <NavLinks items={items} />

        <div className="header-end">
          <span className="chip">
            <span className="dot" aria-hidden="true" />
            {regionLabel}
          </span>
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
