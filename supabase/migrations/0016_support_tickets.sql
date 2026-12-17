-- Customer support inside the app: a ticket opened from the Help page, answered
-- from the admin console, and readable by the person who wrote it.
--
-- A ticket can be opened without an account (someone who cannot sign in still
-- needs help), so reading it back does not depend on auth: the writer keeps the
-- ticket reference and the function below returns that one row for it. Admins
-- read and answer by their existing scope.

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  -- Short code the writer keeps: UF-XXXXXX.
  reference text not null unique check (reference ~ '^UF-[A-Z0-9]{6}$'),
  name text not null check (length(trim(name)) between 1 and 120),
  contact text not null check (length(trim(contact)) between 3 and 160),
  topic text not null default 'other' check (topic in ('account', 'claim', 'offer', 'other')),
  body text not null check (length(trim(body)) between 4 and 4000),
  locale text not null default 'ar',
  profile_id uuid references auth.users (id) on delete set null,
  country_id uuid references public.countries (id) on delete set null,
  city_id uuid references public.cities (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  admin_reply text,
  replied_at timestamptz,
  replied_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists support_tickets_created_idx on public.support_tickets (created_at desc);
create index if not exists support_tickets_city_idx on public.support_tickets (city_id);
create index if not exists support_tickets_profile_idx on public.support_tickets (profile_id);

drop trigger if exists support_tickets_set_updated_at on public.support_tickets;
create trigger support_tickets_set_updated_at
  before update on public.support_tickets
  for each row execute function public.set_updated_at();

alter table public.support_tickets enable row level security;

-- Anyone may open a ticket. A client cannot open one already marked resolved or
-- already carrying a reply, so an insert cannot forge a support answer.
drop policy if exists "anyone can open a ticket" on public.support_tickets;
create policy "anyone can open a ticket" on public.support_tickets
  for insert to anon, authenticated
  with check (status = 'open' and admin_reply is null and replied_at is null and replied_by is null);

-- A signed-in writer sees their own tickets.
drop policy if exists "writers read their tickets" on public.support_tickets;
create policy "writers read their tickets" on public.support_tickets
  for select to authenticated
  using (profile_id = auth.uid());

-- Admins read and answer inside their scope, the same helpers the receiver
-- console uses: city admin for its city, country admin for the country,
-- global admin for everything.
drop policy if exists "admins read tickets in scope" on public.support_tickets;
create policy "admins read tickets in scope" on public.support_tickets
  for select to authenticated
  using (
    public.is_super_admin()
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

drop policy if exists "admins answer tickets in scope" on public.support_tickets;
create policy "admins answer tickets in scope" on public.support_tickets
  for update to authenticated
  using (
    public.is_super_admin()
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  )
  with check (
    public.is_super_admin()
    or public.can_admin_city(city_id)
    or public.can_admin_country(country_id)
  );

-- The writer's way back in without an account: the reference is the key.
create or replace function public.support_ticket_by_reference(ticket_ref text)
returns setof public.support_tickets
language sql
stable
security definer
set search_path = public
as $$
  select *
  from public.support_tickets
  where reference = upper(btrim(ticket_ref))
  limit 1;
$$;

revoke all on function public.support_ticket_by_reference(text) from public;
grant execute on function public.support_ticket_by_reference(text) to anon, authenticated;

comment on table public.support_tickets is
  'Support tickets opened from the Help page; answered from the admin console and readable by reference.';
