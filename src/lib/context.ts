import { loadRegionData, type RegionBundle } from "./repositories/regions";
import type { City, Country } from "./types/db";

export interface AppContext {
  data: RegionBundle;
  country: Country;
  city: City;
}

export const LOCALE_COOKIE = "uf_locale";

/**
 * The viewer's country and city, resolved from data. A static build has no
 * request cookies, so this resolves at build time to the first active region;
 * once a country picker exists it becomes a client-side choice.
 */
export async function getAppContext(): Promise<AppContext> {
  const data = await loadRegionData();

  const country = data.countries.find((row) => row.is_active) ?? data.countries[0];

  if (!country) throw new Error("No country is seeded. Run the migrations and the seed.");

  const city =
    data.cities.find((row) => row.country_id === country.id && row.is_active) ??
    data.cities.find((row) => row.country_id === country.id);

  if (!city) throw new Error(`No city is seeded for ${country.iso_code}.`);

  return { data, country, city };
}
