import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDefaultLocale, getLocales } from "@/i18n/config";

/**
 * Root path: negotiate the language from the device (Accept-Language), then the
 * cookie, then the default. The supported set is read from the translation
 * files, so a new language file participates with no change here.
 */
function negotiate(accepted: string | null, supported: string[]): string | null {
  if (!accepted) return null;
  const ranked = accepted
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag.toLowerCase(), quality: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.quality - a.quality);

  for (const { tag } of ranked) {
    if (tag === "*") return null;
    const exact = supported.find((code) => code.toLowerCase() === tag);
    if (exact) return exact;
    const base = tag.split("-")[0];
    const byBase = supported.find((code) => code.toLowerCase() === base);
    if (byBase) return byBase;
  }
  return null;
}

export default async function RootIndex() {
  const requestHeaders = await headers();
  const supported = getLocales().map((locale) => locale.code);
  const cookieLocale = requestHeaders.get("cookie")?.match(/uf_locale=([^;]+)/)?.[1];
  const locale =
    (cookieLocale && supported.includes(cookieLocale) ? cookieLocale : null) ??
    negotiate(requestHeaders.get("accept-language"), supported) ??
    getDefaultLocale();

  redirect(`/${locale}`);
}
