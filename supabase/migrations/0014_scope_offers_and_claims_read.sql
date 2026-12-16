-- Ultra Food · 0014 · Offers and claims stay inside the admin's scope
--
-- 0011 read offers and claims with
--   public.can_admin_city(o.city_id) or public.can_admin_country(o.country_id)
-- and can_admin_country() is true for a city admin for every city in their
-- country, so a Cairo city admin could read an Alexandria offer and the claims
-- on it. 0012 closed the same gap on receiver_profiles and receiver_documents;
-- this closes the two read policies that were left.
--
-- The policies keep 0011's SECURITY DEFINER shape, because a policy on
-- food_offers that reads offer_claims (and the reverse) recurses. Only the
-- country half changes: can_admin_city() stays as it is, and the country check
-- becomes is_country_admin_of() from 0012.
--
-- Writes were never open: claims go through claim_offer()/confirm_pickup(), and
-- offers are written by their donor. This is read scope only.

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
      and (public.can_admin_city(o.city_id) or public.is_country_admin_of(o.country_id))
  );
$$;

grant execute on function public.can_admin_offer(uuid) to authenticated;

drop policy if exists food_offers_read on public.food_offers;

create policy food_offers_read on public.food_offers
  for select to authenticated
  using (
    donor_id = auth.uid()
    or (status = 'published' and public.is_receiver_in_city(city_id))
    or public.is_my_claim(id)
    or public.can_admin_city(city_id)
    or public.is_country_admin_of(country_id)
  );

drop policy if exists offer_claims_read on public.offer_claims;

create policy offer_claims_read on public.offer_claims
  for select to authenticated
  using (
    receiver_id = auth.uid()
    or public.owns_offer(offer_id)
    or public.can_admin_offer(offer_id)
  );
