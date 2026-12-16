import type { Country } from "./types/db";

/**
 * Every user-visible number, date, currency, weight and distance goes through
 * here. Nothing in a screen calls Intl directly and nothing assumes a currency,
 * a timezone or a unit: all three are read from the country record (14.1, 14.11).
 */

const KG_PER_LB = 0.45359237;
const KM_PER_MILE = 1.609344;

export interface Formatters {
  localeTag: string;
  dir: "rtl" | "ltr";
  number: (value: number) => string;
  compact: (value: number) => string;
  percent: (value: number) => string;
  currency: (value: number) => string;
  date: (value: Date | string) => string;
  dateTime: (value: Date | string) => string;
  relative: (value: Date | string) => string;
  weight: (kg: number) => string;
  distance: (km: number) => string;
}

export function createFormatters(
  language: string,
  country: Pick<Country, "iso_code" | "currency" | "timezone" | "weight_unit" | "distance_unit">,
  dir: "rtl" | "ltr",
): Formatters {
  // Language + region, e.g. "ar-EG": the digits, separators and date order
  // follow the region while the words follow the language.
  const base = language.split("-")[0];
  const localeTag = `${base}-${country.iso_code.toUpperCase()}`;
  const zone = country.timezone;

  const numberFormat = new Intl.NumberFormat(localeTag);
  const compactFormat = new Intl.NumberFormat(localeTag, { notation: "compact", maximumFractionDigits: 1 });
  const percentFormat = new Intl.NumberFormat(localeTag, { style: "percent", maximumFractionDigits: 0 });
  const currencyFormat = new Intl.NumberFormat(localeTag, {
    style: "currency",
    currency: country.currency,
    maximumFractionDigits: 2,
  });
  const dateFormat = new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeZone: zone });
  const dateTimeFormat = new Intl.DateTimeFormat(localeTag, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: zone,
  });
  const relativeFormat = new Intl.RelativeTimeFormat(localeTag, { numeric: "auto" });
  const unitFormat = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1, style: "unit", unit: "kilogram" });
  const lbFormat = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1, style: "unit", unit: "pound" });
  const kmFormat = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1, style: "unit", unit: "kilometer" });
  const miFormat = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 1, style: "unit", unit: "mile" });

  const toDate = (value: Date | string) => (value instanceof Date ? value : new Date(value));

  const relative = (value: Date | string) => {
    const diffMs = toDate(value).getTime() - Date.now();
    const abs = Math.abs(diffMs);
    const table: Array<[Intl.RelativeTimeFormatUnit, number]> = [
      ["second", 1000],
      ["minute", 60_000],
      ["hour", 3_600_000],
      ["day", 86_400_000],
      ["week", 604_800_000],
      ["month", 2_592_000_000],
      ["year", 31_536_000_000],
    ];
    let chosen: [Intl.RelativeTimeFormatUnit, number] = table[table.length - 1];
    for (let i = 0; i < table.length; i += 1) {
      if (abs < table[i][1] * 1.5 || i === table.length - 1) {
        chosen = table[i];
        break;
      }
    }
    return relativeFormat.format(Math.round(diffMs / chosen[1]), chosen[0]);
  };

  return {
    localeTag,
    dir,
    number: (value) => numberFormat.format(value),
    compact: (value) => compactFormat.format(value),
    percent: (value) => percentFormat.format(value),
    currency: (value) => currencyFormat.format(value),
    date: (value) => dateFormat.format(toDate(value)),
    dateTime: (value) => dateTimeFormat.format(toDate(value)),
    relative,
    weight: (kg) => (country.weight_unit === "lb" ? lbFormat.format(kg / KG_PER_LB) : unitFormat.format(kg)),
    distance: (km) => (country.distance_unit === "mi" ? miFormat.format(km / KM_PER_MILE) : kmFormat.format(km)),
  };
}
