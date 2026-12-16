/**
 * Row shapes for the Supabase schema in supabase/migrations.
 * Timestamps are `timestamptz` in Postgres: stored UTC, rendered in the
 * viewer's timezone (14.11).
 */

export type LocalizedText = Record<string, string>;

export interface Country {
  id: string;
  iso_code: string;
  name_ar: string;
  name_en: string;
  names: LocalizedText;
  phone_code: string;
  default_language: string;
  currency: string;
  timezone: string;
  distance_unit: "km" | "mi";
  weight_unit: "kg" | "lb";
  co2_factor_kg_per_meal: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface City {
  id: string;
  country_id: string;
  name: string;
  names: LocalizedText;
  lat: number;
  lng: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FoodCategory {
  key: string;
  names: LocalizedText;
  sort_order: number;
}

export interface FoodSafetyRule {
  id: string;
  country_id: string;
  category: string;
  max_hours_after_cooking: number;
  requires_sealed_packaging: boolean;
  required_disclaimer_text: LocalizedText;
  allowed_donor_types: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReceiverType {
  id: string;
  key: string;
  names: LocalizedText;
  country_id: string | null;
  requires_documents: LocalizedText[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityPoint {
  id: string;
  city_id: string;
  name: string;
  type: "fridge" | "pantry" | "collection_point";
  lat: number;
  lng: number;
  opening_hours: Record<string, string>;
  photo_url: string | null;
  managed_by: string | null;
  stock_state: "stocked" | "empty" | "unknown";
  is_active: boolean;
}

export interface Emergency {
  id: string;
  country_id: string;
  city_id: string | null;
  type: "earthquake" | "flood" | "fire" | "crisis";
  title: string;
  area_polygon: unknown;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
}

export interface AdminRole {
  id: string;
  key: "super_admin" | "country_admin" | "city_admin";
  names: LocalizedText;
  scope: "global" | "country" | "city";
  rank: number;
}

export interface Permission {
  key: string;
  description: LocalizedText;
}

export interface AdminUser {
  id: string;
  user_id: string;
  role_key: AdminRole["key"];
  country_id: string | null;
  city_id: string | null;
  is_active: boolean;
}

export interface RegionData {
  categories: FoodCategory[];
  countries: Country[];
  cities: City[];
  safetyRules: FoodSafetyRule[];
  receiverTypes: ReceiverType[];
  roles: AdminRole[];
  permissions: Permission[];
  source: "database" | "fixtures";
}
