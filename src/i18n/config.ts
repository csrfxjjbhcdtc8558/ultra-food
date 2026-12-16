import fs from "node:fs";
import path from "node:path";

/**
 * i18n core.
 *
 * The translation files ARE the language registry: nothing else lists the
 * supported locales. Dropping a new JSON file into src/i18n/messages adds a
 * language, its direction, its BCP47 tag and its UI strings in one step, with
 * no code change anywhere (acceptance criterion 14.13).
 */

export type Direction = "rtl" | "ltr";

export interface LocaleMeta {
  code: string;
  nativeName: string;
  englishName: string;
  bcp47: string;
  dir: Direction;
  isDefault: boolean;
}

export type Dictionary = { [key: string]: string | Dictionary };

export interface LocaleBundle {
  meta: LocaleMeta;
  messages: Dictionary;
}

const MESSAGES_DIR = path.join(process.cwd(), "src", "i18n", "messages");

let cache: Map<string, LocaleBundle> | null = null;

function isPlainObject(value: unknown): value is Dictionary {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeMeta(fileCode: string, raw: unknown): LocaleMeta {
  const meta: Record<string, unknown> = isPlainObject(raw) ? raw : {};
  const dir: Direction = meta.dir === "ltr" ? "ltr" : "rtl";
  return {
    code: fileCode,
    nativeName: typeof meta.nativeName === "string" ? meta.nativeName : fileCode,
    englishName: typeof meta.englishName === "string" ? meta.englishName : fileCode,
    bcp47: typeof meta.bcp47 === "string" ? meta.bcp47 : fileCode,
    dir,
    isDefault: meta.isDefault === true,
  };
}

function load(): Map<string, LocaleBundle> {
  if (cache) return cache;
  const bundles = new Map<string, LocaleBundle>();
  if (!fs.existsSync(MESSAGES_DIR)) {
    cache = bundles;
    return bundles;
  }
  for (const file of fs.readdirSync(MESSAGES_DIR).sort()) {
    if (!file.endsWith(".json")) continue;
    const code = file.slice(0, -".json".length);
    const raw = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, file), "utf8")) as Dictionary;
    const meta = normalizeMeta(code, raw._meta);
    const messages = { ...raw };
    delete messages._meta;
    bundles.set(code, { meta, messages });
  }
  cache = bundles;
  return bundles;
}

export function getLocales(): LocaleMeta[] {
  return [...load().values()].map((bundle) => bundle.meta);
}

export function getLocaleMeta(code: string): LocaleMeta | null {
  return load().get(code)?.meta ?? null;
}

export function hasLocale(code: string): boolean {
  return load().has(code);
}

export function getDefaultLocale(): string {
  const bundles = [...load().values()];
  const flagged = bundles.find((bundle) => bundle.meta.isDefault);
  return (flagged ?? bundles[0])?.meta.code ?? "en";
}

/** Direction for a locale, from its own translation file. Used by the root layout. */
export function directionFor(code: string): Direction {
  return getLocaleMeta(code)?.dir ?? "ltr";
}

export function getMessages(code: string): Dictionary {
  const bundle = load().get(code);
  if (bundle) return bundle.messages;
  const fallback = load().get(getDefaultLocale());
  return fallback ? fallback.messages : {};
}
