import fixtures from "@/data/seed.json";
import { getSupabase } from "@/lib/supabase/server";
import type {
  AdminRole,
  City,
  Country,
  FoodCategory,
  FoodSafetyRule,
  Permission,
  ReceiverType,
  RegionData,
} from "@/lib/types/db";

/**
 * Region data access. Countries, cities, safety rules and receiver types are
 * configuration, never constants: this module is the only place that knows
 * where they come from, so adding a country is a row and nothing else (14.2,
 * 14.12).
 */

type RoleRow = AdminRole & { role_permissions: Array<{ permission_key: string }> };

export interface RoleWithPermissions extends AdminRole {
  permissions: string[];
}

export interface RegionBundle extends Omit<RegionData, "roles"> {
  roles: RoleWithPermissions[];
}

function fromFixtures(): RegionBundle {
  return {
    categories: fixtures.categories as unknown as FoodCategory[],
    countries: fixtures.countries as unknown as Country[],
    cities: fixtures.cities as unknown as City[],
    safetyRules: fixtures.safetyRules as unknown as FoodSafetyRule[],
    receiverTypes: fixtures.receiverTypes as unknown as ReceiverType[],
    permissions: fixtures.permissions as unknown as Permission[],
    roles: fixtures.roles.map((role) => ({ ...role }) as unknown as RoleWithPermissions),
    source: "fixtures",
  };
}

export async function loadRegionData(): Promise<RegionBundle> {
  const supabase = getSupabase();
  if (!supabase) return fromFixtures();

  const [categories, countries, cities, rules, receiverTypes, permissions, roles] = await Promise.all([
    supabase.from("food_categories").select("*").order("sort_order"),
    supabase.from("countries").select("*").order("name_en"),
    supabase.from("cities").select("*").order("name"),
    supabase.from("food_safety_rules").select("*").order("category"),
    supabase.from("receiver_types").select("*").order("key"),
    supabase.from("permissions").select("*").order("key"),
    supabase.from("admin_roles").select("*, role_permissions(permission_key)").order("rank"),
  ]);

  const failure = [categories, countries, cities, rules, receiverTypes, permissions, roles].find(
    (result) => result.error,
  );
  if (failure?.error) {
    throw new Error(`Region data read failed: ${failure.error.message}`);
  }

  return {
    categories: (categories.data ?? []) as FoodCategory[],
    countries: (countries.data ?? []) as Country[],
    cities: (cities.data ?? []) as City[],
    safetyRules: (rules.data ?? []) as FoodSafetyRule[],
    receiverTypes: (receiverTypes.data ?? []) as ReceiverType[],
    permissions: (permissions.data ?? []) as Permission[],
    roles: ((roles.data ?? []) as RoleRow[]).map(({ role_permissions, ...role }) => ({
      ...role,
      permissions: role_permissions.map((row) => row.permission_key),
    })),
    source: "database",
  };
}

export function activeCountries(data: RegionBundle): Country[] {
  return data.countries.filter((country) => country.is_active);
}

export function activeCities(data: RegionBundle, countryId?: string): City[] {
  return data.cities.filter((city) => city.is_active && (!countryId || city.country_id === countryId));
}

export function rulesForCountry(data: RegionBundle, countryId: string): FoodSafetyRule[] {
  return data.safetyRules.filter((rule) => rule.country_id === countryId && rule.is_active);
}

export function receiverTypesForCountry(data: RegionBundle, countryId: string): ReceiverType[] {
  return data.receiverTypes.filter(
    (type) => type.is_active && (type.country_id === null || type.country_id === countryId),
  );
}
