-- Ultra Food · 0010 · Read access for the admin configuration tables
--
-- The admin console is part of the public app and the static build reads these
-- rows to render it, so `anon` needs both the table grant and a policy that
-- includes it. They are configuration, not personal data: role names,
-- permission keys and their descriptions.
--
-- Nothing here grants write access, and nothing here touches a table that holds
-- a person's data: food_offers, profiles, receiver_profiles and offer_claims
-- stay closed to anonymous callers.

grant select on public.admin_roles to anon, authenticated;
grant select on public.permissions to anon, authenticated;
grant select on public.role_permissions to anon, authenticated;

drop policy if exists admin_roles_read on public.admin_roles;
create policy admin_roles_read on public.admin_roles
  for select to anon, authenticated
  using (true);

drop policy if exists permissions_read on public.permissions;
create policy permissions_read on public.permissions
  for select to anon, authenticated
  using (true);

drop policy if exists role_permissions_read on public.role_permissions;
create policy role_permissions_read on public.role_permissions
  for select to anon, authenticated
  using (true);
