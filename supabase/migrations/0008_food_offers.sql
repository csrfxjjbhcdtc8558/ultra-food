-- Ultra Food · 0008 · Food offers
--
-- The expiry window is derived from the country's food_safety_rules row and the
-- database refuses an offer whose window is longer than that rule allows, so the
-- limit holds even if a client is out of date.

create table public.food_offers (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.profiles (id) on delete cascade,
  country_id uuid not null references public.countries (id) on delete cascade,
  city_id uuid not null references public.cities (id) on delete cascade,
  category text not null references public.food_categories (key),
  quantity_meals integer not null check (quantity_meals between 1 and 5000),
  notes text not null default '',
  photo_url text,
  cooked_at timestamptz not null,
  expires_at timestamptz not null,
  status text not null default 'published' check (status in ('published', 'claimed', 'expired', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint food_offers_window_check check (expires_at > cooked_at),
  constraint food_offers_cooked_not_future check (cooked_at <= now() + interval '5 minutes')
);

comment on table public.food_offers is
  'A donor offer. expires_at is cooked_at plus the max_hours_after_cooking of the country rule; never a value the client chooses freely.';

create index food_offers_city_status_idx on public.food_offers (city_id, status, expires_at);
create index food_offers_donor_idx on public.food_offers (donor_id, created_at desc);

create trigger food_offers_set_updated_at
  before update on public.food_offers
  for each row execute function public.set_updated_at();

-- The country rule is the ceiling, checked in the database.
create or replace function public.enforce_offer_window()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed_hours integer;
begin
  select max_hours_after_cooking into allowed_hours
  from public.food_safety_rules
  where country_id = new.country_id
    and category = new.category
    and is_active;

  if allowed_hours is null then
    raise exception 'No active food safety rule for country % and category %', new.country_id, new.category;
  end if;

  if new.expires_at > new.cooked_at + make_interval(hours => allowed_hours) then
    raise exception 'Expiry exceeds the % hour limit for % in this country', allowed_hours, new.category;
  end if;

  return new;
end;
$$;

create trigger food_offers_enforce_window
  before insert or update of expires_at, cooked_at, category, country_id on public.food_offers
  for each row execute function public.enforce_offer_window();

alter table public.food_offers enable row level security;

-- A donor sees and manages their own offers. City and country admins see the
-- offers inside their scope, which is what moderation and impact reporting need.
create policy food_offers_read on public.food_offers
  for select to authenticated
  using (
    donor_id = auth.uid()
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

create policy food_offers_insert on public.food_offers
  for insert to authenticated
  with check (donor_id = auth.uid());

create policy food_offers_update on public.food_offers
  for update to authenticated
  using (donor_id = auth.uid() or public.can_admin_city(city_id) or public.can_admin_country(country_id))
  with check (donor_id = auth.uid() or public.can_admin_city(city_id) or public.can_admin_country(country_id));

create policy food_offers_delete on public.food_offers
  for delete to authenticated
  using (donor_id = auth.uid() or public.can_admin_city(city_id));

grant select, insert, update, delete on public.food_offers to authenticated;
revoke all on public.food_offers from anon;

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public)
values ('offer-photos', 'offer-photos', true)
on conflict (id) do nothing;

-- Each donor writes only inside a folder named after their own user id.
create policy offer_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'offer-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy offer_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'offer-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy offer_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'offer-photos' and (storage.foldername(name))[1] = auth.uid()::text);
