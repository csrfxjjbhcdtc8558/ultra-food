import type { LocaleMeta } from "@/i18n/config";

/**
 * Plain links: switching language is a navigation, so it works without JS and
 * the new page is server-rendered in the new direction.
 */
export function LanguageSwitcher({
  locales,
  current,
  pathname,
  label,
  switchTo,
}: {
  locales: LocaleMeta[];
  current: string;
  pathname: string;
  label: string;
  switchTo: (language: string) => string;
}) {
  const segments = pathname.split("/").filter(Boolean);
  const rest = segments.slice(1).join("/");

  return (
    <nav className="lang-switch" aria-label={label}>
      <span className="lang-switch__label">{label}</span>
      {locales.map((locale) => {
        const href = `/${locale.code}${rest ? `/${rest}` : ""}`;
        return (
          <a
            key={locale.code}
            href={href}
            hrefLang={locale.bcp47}
            lang={locale.code}
            aria-current={locale.code === current ? "true" : undefined}
            title={switchTo(locale.nativeName)}
          >
            {locale.nativeName}
          </a>
        );
      })}
    </nav>
  );
}
