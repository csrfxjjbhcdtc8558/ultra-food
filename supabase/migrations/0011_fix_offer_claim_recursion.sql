-- Ultra Food · 0011 · Break the recursion between the offers and claims policies
--
-- 0009 gave food_offers a policy that read offer_claims, and offer_claims a
-- policy that read food_offers. Postgres evaluates each through the other's
-- RLS and reports "infinite recursion detected in policy for relation
-- food_offers", so every insert failed.
--
-- The fix is the same shape the admin helpers already use: a SECURITY DEFINER
-- function that answers the question without re-entering row level security.

create or replace function public.is_my_claim(target_offer uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.offer_claims c
    where c.offer_id = target_offer and c.receiver_id = auth.uid()
  );
$$;

create or replace function public.owns_offer(target_offer uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.food_offers o
    where o.id = target_offer and o.donor_id = auth.uid()
  );
$$;

create or replace function public.can_admin_offer(target_offer uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.food_offers o
    where o.id = target_offer
      and (public.can_admin_city(o.city_id) or public.can_admin_country(o.country_id))
  );
$$;

create or replace function public.is_receiver_in_city(target_city uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.receiver_profiles rp
    where rp.profile_id = auth.uid() and rp.city_id = target_city
  );
$$;

grant execute on function public.is_my_claim(uuid) to authenticated;
grant execute on function public.owns_offer(uuid) to authenticated;
grant execute on function public.can_admin_offer(uuid) to authenticated;
grant execute on function public.is_receiver_in_city(uuid) to authenticated;

drop policy if exists food_offers_read on public.food_offers;
create policy food_offers_read on public.food_offers
  for select to authenticated
  using (
    donor_id = auth.uid()
    or (status = 'published' and public.is_receiver_in_city(city_id))
    or public.is_my_claim(id)
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

drop policy if exists offer_claims_read on public.offer_claims;
create policy offer_claims_read on public.offer_claims
  for select to authenticated
  using (
    receiver_id = auth.uid()
    or public.owns_offer(offer_id)
    or public.can_admin_offer(offer_id)
  );
