import Link from "next/link";
import type { LocaleMeta } from "@/i18n/config";

/**
 * Plain links: switching language is a navigation, so it works without JS and
 * the new page is server-rendered in the new direction.
 */
export function LanguageSwitcher({
  locales,
  current,
  label,
  switchTo,
}: {
  locales: LocaleMeta[];
  current: string;
  label: string;
  switchTo: (language: string) => string;
}) {
  return (
    <nav className="lang-switch" aria-label={label}>
      <span className="lang-switch__label">{label}</span>
      {locales.map((locale) => {
        return (
          <Link
            key={locale.code}
            href={`/${locale.code}/`}
            hrefLang={locale.bcp47}
            lang={locale.code}
            aria-current={locale.code === current ? "true" : undefined}
            title={switchTo(locale.nativeName)}
          >
            {locale.nativeName}
          </Link>
        );
      })}
    </nav>
  );
}
