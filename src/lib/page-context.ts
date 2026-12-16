import { cache } from "react";
import { createTranslator, type Translator } from "@/i18n/translate";
import { getLocales, type LocaleMeta } from "@/i18n/config";
import { createFormatters, type Formatters } from "./format";
import { getAppContext, type AppContext } from "./context";

export interface PageContext extends AppContext {
  t: Translator["t"];
  meta: LocaleMeta;
  locales: LocaleMeta[];
  fmt: Formatters;
}

const cachedAppContext = cache(getAppContext);

export async function getPageContext(locale: string): Promise<PageContext> {
  const translator = createTranslator(locale);
  const context = await cachedAppContext();

  return {
    ...context,
    t: translator.t,
    meta: translator.meta,
    locales: getLocales(),
    fmt: createFormatters(translator.meta.bcp47, context.country, translator.meta.dir),
  };
}
