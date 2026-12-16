-- Ultra Food · 0002 · Regions as data (14.2)
--
-- A country is a row, not a constant. Currency, language, phone code, timezone
-- and units are all read from here at runtime, so adding a market is an insert
-- from the admin console with no code change and no deployment (14.12).

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  iso_code text not null unique check (iso_code ~ '^[A-Z]{2}$'),
  name_ar text not null,
  name_en text not null,
  -- Extra locales beyond the two launch languages: {"fr": "Égypte"}.
  -- Adding a language to the app never needs a schema change.
  names jsonb not null default '{}'::jsonb,
  phone_code text not null check (phone_code ~ '^\+[0-9]{1,4}$'),
  default_language text not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  timezone text not null,
  distance_unit text not null default 'km' check (distance_unit in ('km', 'mi')),
  weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  -- Editable per country; feeds the CO2e figures of section 14.9.
  co2_factor_kg_per_meal numeric(8, 4) not null default 2.5 check (co2_factor_kg_per_meal >= 0),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.countries is
  'Regions as data. No country-specific value (currency, language, phone code) may be hardcoded in application code.';
comment on column public.countries.names is
  'Locale keyed display names for languages beyond name_ar/name_en.';

create index countries_active_idx on public.countries (iso_code) where is_active;

create trigger countries_set_updated_at
  before update on public.countries
  for each row execute function public.set_updated_at();

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  name text not null,
  names jsonb not null default '{}'::jsonb,
  lat numeric(9, 6) not null check (lat between -90 and 90),
  lng numeric(9, 6) not null check (lng between -180 and 180),
  -- Maintained by the sync_point trigger from lat/lng.
  location geography(Point, 4326) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.cities is
  'The unit of geo matching: an offer and a receiver only match inside the same city (14.2).';

create unique index cities_country_name_key on public.cities (country_id, lower(name));
create index cities_location_gix on public.cities using gist (location);
create index cities_country_active_idx on public.cities (country_id) where is_active;

create trigger cities_sync_point
  before insert or update of lat, lng on public.cities
  for each row execute function public.sync_point();

create trigger cities_set_updated_at
  before update on public.cities
  for each row execute function public.set_updated_at();
