-- Ultra Food · 0004 · Phase 2 tables, modelled now (14.6, 14.7)
--
-- Nothing reads or writes these in v1. They exist so the phase 2 features land
-- as screens and endpoints, not as a migration that rewrites the schema.

create table public.community_points (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id) on delete cascade,
  name text not null,
  type text not null default 'fridge' check (type in ('fridge', 'pantry', 'collection_point')),
  lat numeric(9, 6) not null check (lat between -90 and 90),
  lng numeric(9, 6) not null check (lng between -180 and 180),
  location geography(Point, 4326) not null,
  -- {"mon": "09:00-21:00", "fri": "closed"} or 24/7 in any shape the UI needs.
  opening_hours jsonb not null default '{}'::jsonb,
  photo_url text,
  managed_by uuid references auth.users (id) on delete set null,
  -- Updated by volunteers or the point's manager; drives the map state (14.6).
  stock_state text not null default 'unknown' check (stock_state in ('stocked', 'empty', 'unknown')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index community_points_location_gix on public.community_points using gist (location);
create index community_points_city_idx on public.community_points (city_id) where is_active;

create trigger community_points_sync_point
  before insert or update of lat, lng on public.community_points
  for each row execute function public.sync_point();

create trigger community_points_set_updated_at
  before update on public.community_points
  for each row execute function public.set_updated_at();

create table public.emergencies (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  city_id uuid references public.cities (id) on delete set null,
  type text not null check (type in ('earthquake', 'flood', 'fire', 'crisis')),
  title text not null,
  -- The affected area. Offers inside it get priority and a wider notification
  -- radius while the emergency is active (14.7).
  area_polygon geography(Polygon, 4326),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint emergencies_window_check check (ends_at is null or ends_at > starts_at)
);

create index emergencies_area_gix on public.emergencies using gist (area_polygon);
create index emergencies_active_idx on public.emergencies (country_id, city_id, starts_at desc) where is_active;

create trigger emergencies_set_updated_at
  before update on public.emergencies
  for each row execute function public.set_updated_at();
