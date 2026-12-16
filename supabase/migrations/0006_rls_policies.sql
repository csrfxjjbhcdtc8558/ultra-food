-- Ultra Food · 0006 · Row level security (14.8)
--
-- Every table is closed by default. Configuration tables are readable so the
-- app can boot for anyone, including signed-out visitors; every write is gated
-- by a permission AND a scope, checked against country_id / city_id.
--
--   super_admin   → every row
--   country_admin → rows whose country_id is theirs
--   city_admin    → rows whose city_id is theirs (or belong to their city)

alter table public.countries enable row level security;
alter table public.cities enable row level security;
alter table public.food_categories enable row level security;
alter table public.food_safety_rules enable row level security;
alter table public.receiver_types enable row level security;
alter table public.community_points enable row level security;
alter table public.emergencies enable row level security;
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.admin_users enable row level security;

-- ---------- countries ----------
create policy countries_read on public.countries
  for select to anon, authenticated
  using (is_active or public.can_admin_country(id));

create policy countries_write on public.countries
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ---------- cities ----------
create policy cities_read on public.cities
  for select to anon, authenticated
  using (is_active or public.can_admin_country(country_id));

create policy cities_insert on public.cities
  for insert to authenticated
  with check (public.has_permission('city.manage') and public.can_admin_country(country_id));

create policy cities_update on public.cities
  for update to authenticated
  using (public.has_permission('city.manage') and public.can_admin_country(country_id))
  with check (public.has_permission('city.manage') and public.can_admin_country(country_id));

create policy cities_delete on public.cities
  for delete to authenticated
  using (public.has_permission('city.manage') and public.can_admin_country(country_id));

-- ---------- food_categories ----------
create policy food_categories_read on public.food_categories
  for select to anon, authenticated
  using (true);

create policy food_categories_write on public.food_categories
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- ---------- food_safety_rules ----------
-- Readable everywhere: the disclaimer of the current country has to render
-- before the user is signed in.
create policy food_safety_rules_read on public.food_safety_rules
  for select to anon, authenticated
  using (is_active or public.can_admin_country(country_id));

create policy food_safety_rules_insert on public.food_safety_rules
  for insert to authenticated
  with check (public.has_permission('safety_rule.manage') and public.can_admin_country(country_id));

create policy food_safety_rules_update on public.food_safety_rules
  for update to authenticated
  using (public.has_permission('safety_rule.manage') and public.can_admin_country(country_id))
  with check (public.has_permission('safety_rule.manage') and public.can_admin_country(country_id));

create policy food_safety_rules_delete on public.food_safety_rules
  for delete to authenticated
  using (public.has_permission('safety_rule.manage') and public.can_admin_country(country_id));

-- ---------- receiver_types ----------
create policy receiver_types_read on public.receiver_types
  for select to anon, authenticated
  using (
    is_active
    or public.is_super_admin()
    or (country_id is not null and public.can_admin_country(country_id))
  );

create policy receiver_types_write on public.receiver_types
  for all to authenticated
  using (
    public.has_permission('receiver_type.manage')
    and (
      public.is_super_admin()
      or (country_id is not null and public.can_admin_country(country_id))
    )
  )
  with check (
    public.has_permission('receiver_type.manage')
    and (
      public.is_super_admin()
      or (country_id is not null and public.can_admin_country(country_id))
    )
  );

-- ---------- community_points ----------
create policy community_points_read on public.community_points
  for select to anon, authenticated
  using (is_active or public.can_admin_city(city_id));

create policy community_points_write on public.community_points
  for all to authenticated
  using (public.has_permission('community_point.manage') and public.can_admin_city(city_id))
  with check (public.has_permission('community_point.manage') and public.can_admin_city(city_id));

-- ---------- emergencies ----------
create policy emergencies_read on public.emergencies
  for select to anon, authenticated
  using (is_active or public.can_admin_country(country_id));

create policy emergencies_write on public.emergencies
  for all to authenticated
  using (public.has_permission('emergency.activate') and public.can_admin_country(country_id))
  with check (public.has_permission('emergency.activate') and public.can_admin_country(country_id));

-- ---------- profiles ----------
-- A user reads and edits their own row. A city or country admin can read the
-- profiles inside their own scope, which is what receiver verification needs.
create policy profiles_read_own on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or (
      public.has_permission('receiver.verify')
      and (
        public.is_super_admin()
        or (city_id is not null and public.can_admin_city(city_id))
        or (country_id is not null and public.can_admin_country(country_id))
      )
    )
  );

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_delete_own on public.profiles
  for delete to authenticated
  using (id = auth.uid());

-- ---------- admin configuration ----------
create policy admin_roles_read on public.admin_roles
  for select to authenticated
  using (true);

create policy admin_roles_write on public.admin_roles
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy permissions_read on public.permissions
  for select to authenticated
  using (true);

create policy permissions_write on public.permissions
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy role_permissions_read on public.role_permissions
  for select to authenticated
  using (true);

create policy role_permissions_write on public.role_permissions
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- A user always sees their own grants; managing grants needs admin.manage.
create policy admin_users_read on public.admin_users
  for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin() or public.has_permission('admin.manage'));

create policy admin_users_write on public.admin_users
  for all to authenticated
  using (public.has_permission('admin.manage'))
  with check (public.has_permission('admin.manage'));

-- ---------- table grants ----------
-- RLS filters rows; these grants decide who may even reach the table.
grant select on public.countries, public.cities, public.food_categories,
  public.food_safety_rules, public.receiver_types, public.community_points,
  public.emergencies
  to anon, authenticated;

grant insert, update, delete on public.cities, public.food_safety_rules,
  public.receiver_types, public.community_points, public.emergencies
  to authenticated;

grant insert, update, delete on public.countries, public.food_categories,
  public.admin_roles, public.permissions, public.role_permissions
  to authenticated;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.admin_users to authenticated;

-- The anon role never touches identity or admin tables.
revoke all on public.profiles from anon;
revoke all on public.admin_users from anon;
revoke all on public.admin_roles from anon;
revoke all on public.permissions from anon;
revoke all on public.role_permissions from anon;
