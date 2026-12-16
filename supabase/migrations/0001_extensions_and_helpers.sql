-- Ultra Food · 0001 · Extensions and shared trigger helpers
--
-- PostGIS backs every geo column (14.11): offers are matched inside a city, so
-- the spatial indexes here are the ones that will carry thousands of rows.
-- pgcrypto supplies gen_random_uuid().
--
-- All timestamps in this schema are timestamptz: Postgres stores them as UTC
-- and every screen renders them in the viewer's timezone (14.11).

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- updated_at is maintained by the database, never by the application.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Keeps a geography point in sync with plain numeric lat/lng, so application
-- code writes two numbers and still gets a spatially indexed point.
create or replace function public.sync_point()
returns trigger
language plpgsql
as $$
begin
  if new.lat is null or new.lng is null then
    raise exception 'lat and lng are required';
  end if;
  new.location := st_setsrid(
    st_makepoint(new.lng::double precision, new.lat::double precision),
    4326
  )::geography;
  return new;
end;
$$;

comment on function public.sync_point() is
  'Fills a geography(Point,4326) column from numeric lat/lng on insert or update.';
