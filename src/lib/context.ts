import { cookies } from "next/headers";
import { loadRegionData, type RegionBundle } from "./repositories/regions";
import type { City, Country } from "./types/db";

export interface AppContext {
  data: RegionBundle;
  country: Country;
  city: City;
}

export const COUNTRY_COOKIE = "uf_country";
export const CITY_COOKIE = "uf_city";
export const LOCALE_COOKIE = "uf_locale";

/**
 * The viewer's country and city. Both are data: the cookie only narrows an
 * already-seeded list, and an unknown or inactive value falls back to the first
 * active region instead of failing.
 */
export async function getAppContext(): Promise<AppContext> {
  const data = await loadRegionData();
  const store = await cookies();

  const wantedCountry = store.get(COUNTRY_COOKIE)?.value;
  const country =
    data.countries.find((row) => row.iso_code === wantedCountry && row.is_active) ??
    data.countries.find((row) => row.is_active) ??
    data.countries[0];

  if (!country) throw new Error("No country is seeded. Run the migrations and the seed.");

  const wantedCity = store.get(CITY_COOKIE)?.value;
  const city =
    data.cities.find((row) => row.id === wantedCity && row.country_id === country.id) ??
    data.cities.find((row) => row.country_id === country.id && row.is_active) ??
    data.cities.find((row) => row.country_id === country.id);

  if (!city) throw new Error(`No city is seeded for ${country.iso_code}.`);

  return { data, country, city };
}
