-- Ultra Food · 0009 · Receiver verification and claims
--
-- Designed to fit 14.5 and 14.8: the receiver type comes from receiver_types,
-- the required documents come from that row, and a receiver can only claim once
-- a city admin has verified them.

create table public.receiver_profiles (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  -- Global types have country_id NULL; a country can override a type row.
  receiver_type_key text not null,
  org_name text not null,
  country_id uuid not null references public.countries (id) on delete cascade,
  city_id uuid not null references public.cities (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint receiver_profiles_verified_check check (
    (status = 'verified' and verified_at is not null)
    or (status <> 'verified')
  )
);

comment on table public.receiver_profiles is
  'Receiver identity and verification state. A receiver cannot claim an offer until status = verified.';

create index receiver_profiles_city_status_idx on public.receiver_profiles (city_id, status);

create trigger receiver_profiles_set_updated_at
  before update on public.receiver_profiles
  for each row execute function public.set_updated_at();

-- One row per uploaded verification document. document_key matches an entry in
-- the receiver type's requires_documents list, so the checklist is data-driven.
create table public.receiver_documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.receiver_profiles (profile_id) on delete cascade,
  document_key text not null,
  file_path text not null,
  uploaded_at timestamptz not null default now()
);

create unique index receiver_documents_unique on public.receiver_documents (profile_id, document_key);

create table public.offer_claims (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.food_offers (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'claimed' check (status in ('claimed', 'picked_up', 'cancelled')),
  claimed_at timestamptz not null default now(),
  picked_up_at timestamptz,
  cancelled_at timestamptz
);

comment on table public.offer_claims is
  'A receiver claim on an offer. One active claim per offer, enforced by the partial unique index.';

create unique index offer_claims_one_active on public.offer_claims (offer_id)
  where status in ('claimed', 'picked_up');
create index offer_claims_receiver_idx on public.offer_claims (receiver_id, claimed_at desc);

-- ---------- helper: is this user a verified receiver? ----------
create or replace function public.is_verified_receiver()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.receiver_profiles rp
    where rp.profile_id = auth.uid() and rp.status = 'verified'
  );
$$;

grant execute on function public.is_verified_receiver() to authenticated;

-- ---------- claiming ----------
-- security definer so the status flip on food_offers happens atomically with
-- the claim insert; the checks below are the same ones the UI enforces.
create or replace function public.claim_offer(target_offer uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claim_id uuid;
  offer_row public.food_offers;
  receiver_row public.receiver_profiles;
begin
  select * into offer_row from public.food_offers where id = target_offer for update;
  if offer_row is null then
    raise exception 'OFFER_NOT_FOUND';
  end if;
  if offer_row.status <> 'published' then
    raise exception 'OFFER_NOT_AVAILABLE';
  end if;
  if offer_row.expires_at <= now() then
    raise exception 'OFFER_EXPIRED';
  end if;

  select * into receiver_row from public.receiver_profiles where profile_id = auth.uid();
  if receiver_row is null then
    raise exception 'NOT_A_RECEIVER';
  end if;
  if receiver_row.status <> 'verified' then
    raise exception 'RECEIVER_NOT_VERIFIED';
  end if;
  if receiver_row.city_id <> offer_row.city_id then
    raise exception 'OUTSIDE_CITY';
  end if;
  if offer_row.donor_id = auth.uid() then
    raise exception 'OWN_OFFER';
  end if;

  insert into public.offer_claims (offer_id, receiver_id)
  values (target_offer, auth.uid())
  returning id into claim_id;

  update public.food_offers set status = 'claimed' where id = target_offer;

  return claim_id;
end;
$$;

grant execute on function public.claim_offer(uuid) to authenticated;

create or replace function public.confirm_pickup(target_claim uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claim_row public.offer_claims;
begin
  select * into claim_row from public.offer_claims where id = target_claim for update;
  if claim_row is null then
    raise exception 'CLAIM_NOT_FOUND';
  end if;
  if claim_row.receiver_id <> auth.uid() then
    raise exception 'NOT_YOUR_CLAIM';
  end if;
  if claim_row.status <> 'claimed' then
    raise exception 'CLAIM_NOT_OPEN';
  end if;

  update public.offer_claims
  set status = 'picked_up', picked_up_at = now()
  where id = target_claim;
end;
$$;

grant execute on function public.confirm_pickup(uuid) to authenticated;

-- ---------- RLS ----------
alter table public.receiver_profiles enable row level security;
alter table public.receiver_documents enable row level security;
alter table public.offer_claims enable row level security;

-- A receiver reads and edits their own row; a city or country admin reads the
-- rows inside their scope, which is what verification needs.
create policy receiver_profiles_read on public.receiver_profiles
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

create policy receiver_profiles_insert on public.receiver_profiles
  for insert to authenticated
  with check (profile_id = auth.uid() and status = 'pending');

-- The receiver may edit their own submission but cannot verify themselves: the
-- status check pins it to pending for self-service updates.
create policy receiver_profiles_update_own on public.receiver_profiles
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and status in ('pending', 'rejected'));

create policy receiver_profiles_verify on public.receiver_profiles
  for update to authenticated
  using (
    public.has_permission('receiver.verify')
    and (public.can_admin_city(city_id) or public.can_admin_country(country_id))
  )
  with check (
    public.has_permission('receiver.verify')
    and (public.can_admin_city(city_id) or public.can_admin_country(country_id))
  );

create policy receiver_documents_read on public.receiver_documents
  for select to authenticated
  using (
    exists (
      select 1 from public.receiver_profiles rp
      where rp.profile_id = receiver_documents.profile_id
        and (
          rp.profile_id = auth.uid()
          or public.can_admin_city(rp.city_id)
          or public.can_admin_country(rp.country_id)
        )
    )
  );

create policy receiver_documents_write on public.receiver_documents
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- Claims: the receiver sees their own, the donor sees claims on their offers.
create policy offer_claims_read on public.offer_claims
  for select to authenticated
  using (
    receiver_id = auth.uid()
    or exists (
      select 1 from public.food_offers o
      where o.id = offer_claims.offer_id and o.donor_id = auth.uid()
    )
    or exists (
      select 1 from public.food_offers o
      where o.id = offer_claims.offer_id
        and (public.can_admin_city(o.city_id) or public.can_admin_country(o.country_id))
    )
  );

-- Inserts and status changes go through the two functions above, so no direct
-- insert or update policy is granted here on purpose.
grant select on public.offer_claims to authenticated;
grant select, insert, update, delete on public.receiver_profiles to authenticated;
grant select, insert, update, delete on public.receiver_documents to authenticated;

-- ---------- receivers can see available offers in their city ----------
-- Replaces the donor-only read policy: a verified or pending receiver reads
-- published offers in their own city, which is what the browse screen needs.
drop policy if exists food_offers_read on public.food_offers;

create policy food_offers_read on public.food_offers
  for select to authenticated
  using (
    donor_id = auth.uid()
    or (
      status = 'published'
      and exists (
        select 1 from public.receiver_profiles rp
        where rp.profile_id = auth.uid() and rp.city_id = food_offers.city_id
      )
    )
    or exists (
      select 1 from public.offer_claims c
      where c.offer_id = food_offers.id and c.receiver_id = auth.uid()
    )
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

-- Verification documents live in a private bucket: only the owner and the
-- reviewing admin read them.
insert into storage.buckets (id, name, public)
values ('receiver-documents', 'receiver-documents', false)
on conflict (id) do nothing;

create policy receiver_documents_upload on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receiver-documents' and (storage.foldername(name))[1] = auth.uid()::text);

create policy receiver_documents_download on storage.objects
  for select to authenticated
  using (bucket_id = 'receiver-documents' and (storage.foldername(name))[1] = auth.uid()::text);
