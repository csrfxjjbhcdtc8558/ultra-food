import type { LocalizedText } from "./types/db";

/**
 * Picks the best text for a locale from a JSONB localized column, falling back
 * to the country's default language and then to any value present.
 */
export function pickLocalized(
  value: LocalizedText | null | undefined,
  locale: string,
  fallbackLocale?: string,
): string {
  if (!value) return "";
  return (
    value[locale] ??
    (fallbackLocale ? value[fallbackLocale] : undefined) ??
    Object.values(value)[0] ??
    ""
  );
}
