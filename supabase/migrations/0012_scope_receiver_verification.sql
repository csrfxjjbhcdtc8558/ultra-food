-- Ultra Food · 0012 · Receiver verification stays inside the admin's scope
--
-- 0009 guarded the receiver policies with
--   public.can_admin_city(city_id) or public.can_admin_country(country_id)
-- and can_admin_country() is true for a city-scoped admin for every city in
-- their country. So a Cairo city admin could read, and verify, an Alexandria
-- receiver: the app filtered by city, but the app is not the boundary.
--
-- City scope stays can_admin_city(city_id), which matches only the admin's own
-- city (and still lets a country or global admin through, because a city in
-- their country is theirs to review). Country scope now goes through a real
-- country check, so only a country-scoped admin of that country reaches across
-- cities. can_admin_country() itself is left alone: other policies use it and
-- 0012 does not touch them.

create or replace function public.is_country_admin_of(target_country uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_scope() s
    where s.scope = 'country'
      and s.country_id = target_country
  );
$$;

comment on function public.is_country_admin_of(uuid) is
  'True only for an active country-scoped admin of that country. City admins never pass; global admins reach every row through can_admin_city().';

grant execute on function public.is_country_admin_of(uuid) to authenticated;

drop policy if exists receiver_profiles_read on public.receiver_profiles;

create policy receiver_profiles_read on public.receiver_profiles
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.can_admin_city(city_id)
    or public.is_country_admin_of(country_id)
  );

drop policy if exists receiver_profiles_verify on public.receiver_profiles;

create policy receiver_profiles_verify on public.receiver_profiles
  for update to authenticated
  using (
    public.has_permission('receiver.verify')
    and (public.can_admin_city(city_id) or public.is_country_admin_of(country_id))
  )
  with check (
    public.has_permission('receiver.verify')
    and (public.can_admin_city(city_id) or public.is_country_admin_of(country_id))
  );

-- The uploaded verification documents follow the same scope: a city admin reads
-- the documents of the receivers in their own city, not of the whole country.
drop policy if exists receiver_documents_read on public.receiver_documents;

create policy receiver_documents_read on public.receiver_documents
  for select to authenticated
  using (
    exists (
      select 1 from public.receiver_profiles rp
      where rp.profile_id = receiver_documents.profile_id
        and (
          rp.profile_id = auth.uid()
          or public.can_admin_city(rp.city_id)
          or public.is_country_admin_of(rp.country_id)
        )
    )
  );
