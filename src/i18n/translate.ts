import { getDefaultLocale, getLocaleMeta, getMessages, type Dictionary, type LocaleMeta } from "./config";

export interface Translator {
  locale: string;
  meta: LocaleMeta;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

function lookup(dictionary: Dictionary, key: string): string | undefined {
  let cursor: string | Dictionary | undefined = dictionary;
  for (const part of key.split(".")) {
    if (typeof cursor !== "object" || cursor === null) return undefined;
    cursor = (cursor as Dictionary)[part];
  }
  return typeof cursor === "string" ? cursor : undefined;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match,
  );
}

/**
 * Keys missing from the active locale fall back to the default locale, so a
 * partially translated language never renders a raw key in the UI.
 */
export function createTranslator(locale: string): Translator {
  const defaultLocale = getDefaultLocale();
  const messages = getMessages(locale);
  const fallbackMessages = getMessages(defaultLocale);
  const meta = getLocaleMeta(locale) ?? getLocaleMeta(defaultLocale)!;

  return {
    locale,
    meta,
    t(key, vars) {
      const value = lookup(messages, key) ?? lookup(fallbackMessages, key);
      if (value === undefined) return key;
      return interpolate(value, vars);
    },
  };
}
