-- Ultra Food · 0005 · Profiles, admin hierarchy, roles and permissions (14.8)
--
-- v1 authentication is email + password through Supabase Auth (changed from
-- section 14.4's phone OTP by the product owner on 2026-12-16). There is no OTP
-- path and no SMS provider abstraction in this release. The phone number stays
-- as an optional profile field: `profiles.phone_e164`, never an identity and
-- never required to sign in.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Sign-in identity in v1. Mirrors auth.users.email so reports and admin
  -- screens never need the auth schema.
  email text not null,
  display_name text,
  -- Optional. E.164, e.g. +201065451708. Not used for authentication.
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{6,14}$'),
  country_id uuid references public.countries (id) on delete set null,
  city_id uuid references public.cities (id) on delete set null,
  -- NULL means "follow the country default", which is what the app does.
  preferred_language text,
  is_donor boolean not null default false,
  is_receiver boolean not null default false,
  -- Version of the terms the user accepted, per country and language (14.10).
  accepted_terms_version text,
  accepted_terms_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per authenticated user. v1 sign-in is email only; phone_e164 is an optional profile field.';

create index profiles_country_city_idx on public.profiles (country_id, city_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z_]+$'),
  names jsonb not null,
  scope text not null check (scope in ('global', 'country', 'city')),
  rank integer not null default 100,
  created_at timestamptz not null default now()
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z_.]+$'),
  description jsonb not null default '{}'::jsonb
);

create table public.role_permissions (
  role_key text not null references public.admin_roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role_key text not null references public.admin_roles (key),
  -- super_admin: both NULL. country_admin: country only. city_admin: city only.
  country_id uuid references public.countries (id) on delete cascade,
  city_id uuid references public.cities (id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.admin_users is
  'Admin grants. The scope columns are enforced by enforce_admin_scope() and then used by the RLS policies on country_id/city_id.';

create unique index admin_users_grant_key on public.admin_users (
  user_id,
  role_key,
  coalesce(country_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(city_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

create index admin_users_user_idx on public.admin_users (user_id) where is_active;

create trigger admin_users_set_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- The three tiers must be consistent with their own scope.
create or replace function public.enforce_admin_scope()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  role_scope text;
begin
  select scope into role_scope from public.admin_roles where key = new.role_key;
  if role_scope is null then
    raise exception 'Unknown admin role %', new.role_key;
  end if;

  if role_scope = 'global' and (new.country_id is not null or new.city_id is not null) then
    raise exception 'A global admin cannot be scoped to a country or a city';
  elsif role_scope = 'country' and (new.country_id is null or new.city_id is not null) then
    raise exception 'A country admin needs country_id and must not have city_id';
  elsif role_scope = 'city' and new.city_id is null then
    raise exception 'A city admin needs city_id';
  end if;

  return new;
end;
$$;

create trigger admin_users_enforce_scope
  before insert or update on public.admin_users
  for each row execute function public.enforce_admin_scope();

-- ---------- scope helpers used by RLS ----------
-- security definer so a policy can read admin_users without recursing into its
-- own policies. auth.uid() is NULL for anonymous requests, which yields no row.

create or replace function public.admin_scope()
returns table (role_key text, scope text, country_id uuid, city_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.role_key, r.scope, a.country_id, a.city_id
  from public.admin_users a
  join public.admin_roles r on r.key = a.role_key
  where a.user_id = auth.uid()
    and a.is_active
  order by r.rank asc
  limit 1;
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admin_scope() s where s.scope = 'global');
$$;

create or replace function public.can_admin_country(target_country uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_scope() s
    where s.scope = 'global'
       or (s.scope = 'country' and s.country_id = target_country)
       or (
         s.scope = 'city'
         and exists (
           select 1 from public.cities c
           where c.id = s.city_id and c.country_id = target_country
         )
       )
  );
$$;

create or replace function public.can_admin_city(target_city uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_scope() s
    where s.scope = 'global'
       or (s.scope = 'city' and s.city_id = target_city)
       or (
         s.scope = 'country'
         and exists (
           select 1 from public.cities c
           where c.id = target_city and c.country_id = s.country_id
         )
       )
  );
$$;

create or replace function public.has_permission(permission text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_users a
    join public.role_permissions rp on rp.role_key = a.role_key
    where a.user_id = auth.uid()
      and a.is_active
      and rp.permission_key = permission
  );
$$;

grant execute on function public.admin_scope() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.can_admin_country(uuid) to anon, authenticated;
grant execute on function public.can_admin_city(uuid) to anon, authenticated;
grant execute on function public.has_permission(text) to authenticated;

-- ---------- profile provisioning for email sign-up ----------
-- v1 sign-up is email + password. The profile row is created by the database so
-- the app never has a user without one, and so the phone number can stay empty.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, display_name, preferred_language)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    nullif(new.raw_user_meta_data ->> 'locale', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
