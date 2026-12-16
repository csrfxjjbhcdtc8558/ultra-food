-- Ultra Food · 0013 · Web Push subscriptions
--
-- One row per browser that agreed to receive notifications. The row belongs to
-- the signed-in user and to nobody else: every policy pins profile_id to
-- auth.uid(), so one receiver can never read, write or delete another's
-- endpoint. The sender does not go through these policies - it runs with the
-- service role inside an Edge Function - so nothing here is exposed to anon.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- The push service endpoint is unique per browser install, so it is the key
  -- a repeat subscribe updates instead of duplicating.
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

comment on table public.push_subscriptions is
  'Web Push endpoints per user. RLS: a user sees and edits only their own rows. The sender reads them with the service role.';

create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id);

alter table public.push_subscriptions enable row level security;

create policy push_subscriptions_read on public.push_subscriptions
  for select to authenticated
  using (profile_id = auth.uid());

create policy push_subscriptions_insert on public.push_subscriptions
  for insert to authenticated
  with check (profile_id = auth.uid());

create policy push_subscriptions_update on public.push_subscriptions
  for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

create policy push_subscriptions_delete on public.push_subscriptions
  for delete to authenticated
  using (profile_id = auth.uid());

-- No anon grant on purpose: an anonymous visitor has no profile to attach to.
-- Supabase's default privileges hand anon table access anyway, so revoke it
-- explicitly: RLS already returns no rows to anon, and this closes the door
-- twice.
grant select, insert, update, delete on public.push_subscriptions to authenticated;
revoke all on public.push_subscriptions from anon;
