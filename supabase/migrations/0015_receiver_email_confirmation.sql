-- Ultra Food · 0015 · Tell the admin when a receiver has not confirmed yet
--
-- With email confirmation on, a brand-new receiver has a profile and can submit
-- their documents before they open the confirmation mail. The admin console has
-- to say so, otherwise the row looks broken: a real person waiting for a mail,
-- not an error.
--
-- The flag lives in auth.users, which the console cannot read, so this exposes
-- exactly one bit - confirmed or not - for the receivers the caller can already
-- admin. The guard mirrors the read policy on receiver_profiles: a city admin
-- gets their own city, a country admin their country, a global admin everything.

create or replace function public.receiver_confirmations()
returns table (profile_id uuid, email_confirmed boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select rp.profile_id, (u.email_confirmed_at is not null)
  from public.receiver_profiles rp
  join auth.users u on u.id = rp.profile_id
  where public.can_admin_city(rp.city_id) or public.is_country_admin_of(rp.country_id);
$$;

comment on function public.receiver_confirmations() is
  'One boolean per receiver in the caller''s admin scope: has this account confirmed its email yet?';

grant execute on function public.receiver_confirmations() to authenticated;
