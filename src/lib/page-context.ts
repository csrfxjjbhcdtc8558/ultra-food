import { cache } from "react";
import { headers } from "next/headers";
import { createTranslator, type Translator } from "@/i18n/translate";
import { getLocales, type LocaleMeta } from "@/i18n/config";
import { createFormatters, type Formatters } from "./format";
import { getAppContext, type AppContext } from "./context";

export interface PageContext extends AppContext {
  t: Translator["t"];
  meta: LocaleMeta;
  locales: LocaleMeta[];
  fmt: Formatters;
  pathname: string;
}

const cachedAppContext = cache(getAppContext);

export async function getPageContext(locale: string): Promise<PageContext> {
  const translator = createTranslator(locale);
  const context = await cachedAppContext();
  const requestHeaders = await headers();

  return {
    ...context,
    t: translator.t,
    meta: translator.meta,
    locales: getLocales(),
    fmt: createFormatters(translator.meta.bcp47, context.country, translator.meta.dir),
    pathname: requestHeaders.get("x-uf-path") ?? `/${locale}`,
  };
}
