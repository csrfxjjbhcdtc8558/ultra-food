-- Offers get a place. Until now an offer knew its city and nothing finer, so
-- a map could only show "somewhere in Cairo". The pickup point is chosen on the
-- map in the post-offer form and stored here.
--
-- The city stays the scope: RLS in 0008/0014 already decides which offers a
-- receiver may read, and the point is only ever rendered for offers that query
-- already returned. A point outside the city is therefore never visible to
-- another city, and the check below keeps the pair honest.

alter table public.food_offers add column if not exists lat numeric(9, 6);
alter table public.food_offers add column if not exists lng numeric(9, 6);
alter table public.food_offers add column if not exists pickup_hint text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'food_offers_lat_range') then
    alter table public.food_offers
      add constraint food_offers_lat_range check (lat is null or lat between -90 and 90);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'food_offers_lng_range') then
    alter table public.food_offers
      add constraint food_offers_lng_range check (lng is null or lng between -180 and 180);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'food_offers_point_pair') then
    alter table public.food_offers
      add constraint food_offers_point_pair check ((lat is null) = (lng is null));
  end if;
end $$;

create index if not exists food_offers_city_point_idx
  on public.food_offers (city_id, expires_at)
  where status = 'published';

comment on column public.food_offers.lat is 'Pickup point latitude, chosen on the map in the post-offer form.';
comment on column public.food_offers.lng is 'Pickup point longitude.';
comment on column public.food_offers.pickup_hint is 'Short human hint shown next to the pin, e.g. a street or landmark.';
