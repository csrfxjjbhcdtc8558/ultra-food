-- Ultra Food · 0007 · Launch seed: Egypt / Cairo only
--
-- This is the only place a country-specific value appears in the repository,
-- and it is a row, not a constant: the application reads currency, language,
-- phone code, timezone and units from this table at runtime (14.12).

insert into public.food_categories (key, names, sort_order) values
  ('cooked_meal', '{"ar": "أكل مطبوخ", "en": "Cooked meal"}', 1),
  ('bakery',      '{"ar": "مخبوزات", "en": "Bakery"}', 2),
  ('produce',     '{"ar": "خضار وفاكهة", "en": "Produce"}', 3),
  ('packaged',    '{"ar": "عبوات مقفولة", "en": "Packaged"}', 4),
  ('dairy',       '{"ar": "ألبان", "en": "Dairy"}', 5)
on conflict (key) do nothing;

insert into public.countries (
  id, iso_code, name_ar, name_en, names, phone_code, default_language,
  currency, timezone, distance_unit, weight_unit, co2_factor_kg_per_meal, is_active
) values (
  '11111111-1111-4111-8111-111111111111',
  'EG',
  'مصر',
  'Egypt',
  '{"ar": "مصر", "en": "Egypt"}',
  '+20',
  'ar',
  'EGP',
  'Africa/Cairo',
  'km',
  'kg',
  2.5,
  true
)
on conflict (iso_code) do nothing;

insert into public.cities (id, country_id, name, names, lat, lng, is_active) values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111',
  'القاهرة',
  '{"ar": "القاهرة", "en": "Cairo"}',
  30.044400,
  31.235700,
  true
)
on conflict (id) do nothing;

-- Defaults for Egypt. Section 5 of the spec supplies these values; they are
-- rows so a country admin can change them and have the change apply at once.
insert into public.food_safety_rules (
  id, country_id, category, max_hours_after_cooking, requires_sealed_packaging,
  required_disclaimer_text, allowed_donor_types
) values
  (
    '33333333-3333-4333-8333-000000000001',
    '11111111-1111-4111-8111-111111111111',
    'cooked_meal', 4, true,
    '{"ar": "أقر بأن الأكل مطبوخ اليوم، واتحفظ في درجة حرارة آمنة، وملتزم بحد أقصى ٤ ساعات من وقت الطبخ.",
      "en": "I confirm the food was cooked today, kept at a safe temperature, and is offered within 4 hours of cooking."}',
    array['restaurant', 'hotel', 'caterer', 'community_kitchen']
  ),
  (
    '33333333-3333-4333-8333-000000000002',
    '11111111-1111-4111-8111-111111111111',
    'bakery', 24, false,
    '{"ar": "أقر بأن المخبوزات من إنتاج اليوم ومخزنة في مكان جاف بعيد عن التلوث.",
      "en": "I confirm the baked goods are from today''s production and stored dry and free of contamination."}',
    array['bakery', 'restaurant', 'hotel', 'grocery']
  ),
  (
    '33333333-3333-4333-8333-000000000003',
    '11111111-1111-4111-8111-111111111111',
    'produce', 48, false,
    '{"ar": "أقر بأن الخضار والفاكهة سليمة وصالحة للأكل، ومش تالفة ولا متعفنة.",
      "en": "I confirm the produce is sound and fit to eat, not damaged or spoiled."}',
    array['grocery', 'farm', 'market', 'restaurant']
  ),
  (
    '33333333-3333-4333-8333-000000000004',
    '11111111-1111-4111-8111-111111111111',
    'packaged', 168, true,
    '{"ar": "أقر بأن العبوات مقفولة ومكتوب عليها تاريخ الصلاحية، ولسه في المدة.",
      "en": "I confirm the packages are sealed, labelled with an expiry date, and still within it."}',
    array['grocery', 'wholesaler', 'restaurant', 'hotel']
  ),
  (
    '33333333-3333-4333-8333-000000000005',
    '11111111-1111-4111-8111-111111111111',
    'dairy', 6, true,
    '{"ar": "أقر بأن منتجات الألبان كانت مبردة باستمرار ولسه في مدة صلاحيتها.",
      "en": "I confirm the dairy was kept refrigerated throughout and is still within date."}',
    array['grocery', 'dairy', 'restaurant']
  )
on conflict (country_id, category) do nothing;

insert into public.receiver_types (id, key, names, country_id, requires_documents) values
  ('44444444-4444-4444-8444-000000000001', 'association',
   '{"ar": "جمعية خيرية", "en": "Charity association"}', null,
   '[{"ar": "سجل الجمعية", "en": "Association registration"}, {"ar": "بطاقة الرقم القومي للمسؤول", "en": "Responsible person''s national ID"}]'),
  ('44444444-4444-4444-8444-000000000002', 'food_bank',
   '{"ar": "بنك طعام", "en": "Food bank"}', null,
   '[{"ar": "سجل بنك الطعام", "en": "Food bank registration"}, {"ar": "عنوان المخزن", "en": "Warehouse address"}]'),
  ('44444444-4444-4444-8444-000000000003', 'orphanage',
   '{"ar": "دار أيتام", "en": "Orphanage"}', null,
   '[{"ar": "ترخيص الدار", "en": "Care home licence"}]'),
  ('44444444-4444-4444-8444-000000000004', 'community_kitchen',
   '{"ar": "مطبخ مجتمعي", "en": "Community kitchen"}', null,
   '[{"ar": "إقرار المسؤول", "en": "Manager declaration"}]'),
  ('44444444-4444-4444-8444-000000000005', 'place_of_worship',
   '{"ar": "دار عبادة بتوزع أكل", "en": "Place of worship distributing food"}', null,
   '[{"ar": "خطاب من المسؤول", "en": "Letter from the responsible person"}]'),
  ('44444444-4444-4444-8444-000000000006', 'shelter',
   '{"ar": "ملجأ", "en": "Shelter"}', null,
   '[{"ar": "ترخيص الملجأ", "en": "Shelter licence"}]'),
  ('44444444-4444-4444-8444-000000000007', 'refugee_camp',
   '{"ar": "مخيم لاجئين", "en": "Refugee camp"}', null,
   '[{"ar": "خطاب من إدارة المخيم", "en": "Letter from camp management"}]'),
  ('44444444-4444-4444-8444-000000000008', 'verified_family',
   '{"ar": "أسرة موثقة", "en": "Verified family"}', null,
   '[{"ar": "بطاقة الرقم القومي", "en": "National ID"}, {"ar": "إثبات السكن", "en": "Proof of address"}]')
on conflict (id) do nothing;

insert into public.permissions (key, description) values
  ('country.manage',        '{"ar": "إضافة وتعديل الدول", "en": "Add and edit countries"}'),
  ('city.manage',           '{"ar": "إضافة وتعديل المدن", "en": "Add and edit cities"}'),
  ('safety_rule.manage',    '{"ar": "تعديل قواعد السلامة", "en": "Edit safety rules"}'),
  ('receiver_type.manage',  '{"ar": "إدارة أنواع المستفيدين", "en": "Manage receiver types"}'),
  ('receiver.verify',       '{"ar": "توثيق المستفيدين", "en": "Verify receivers"}'),
  ('complaint.handle',      '{"ar": "معالجة الشكاوى", "en": "Handle complaints"}'),
  ('community_point.manage','{"ar": "إدارة النقاط المجتمعية", "en": "Manage community points"}'),
  ('emergency.activate',    '{"ar": "تفعيل وضع الطوارئ", "en": "Activate emergency mode"}'),
  ('report.view',           '{"ar": "عرض التقارير", "en": "View reports"}'),
  ('admin.manage',          '{"ar": "إدارة أدمنة النظام", "en": "Manage admins"}')
on conflict (key) do nothing;

insert into public.admin_roles (id, key, names, scope, rank) values
  ('55555555-5555-4555-8555-000000000001', 'super_admin',
   '{"ar": "أدمن عام", "en": "Super admin"}', 'global', 1),
  ('55555555-5555-4555-8555-000000000002', 'country_admin',
   '{"ar": "أدمن دولة", "en": "Country admin"}', 'country', 2),
  ('55555555-5555-4555-8555-000000000003', 'city_admin',
   '{"ar": "أدمن مدينة", "en": "City admin"}', 'city', 3)
on conflict (key) do nothing;

insert into public.role_permissions (role_key, permission_key) values
  ('super_admin', 'country.manage'),
  ('super_admin', 'city.manage'),
  ('super_admin', 'safety_rule.manage'),
  ('super_admin', 'receiver_type.manage'),
  ('super_admin', 'receiver.verify'),
  ('super_admin', 'complaint.handle'),
  ('super_admin', 'community_point.manage'),
  ('super_admin', 'emergency.activate'),
  ('super_admin', 'report.view'),
  ('super_admin', 'admin.manage'),
  ('country_admin', 'city.manage'),
  ('country_admin', 'safety_rule.manage'),
  ('country_admin', 'receiver_type.manage'),
  ('country_admin', 'receiver.verify'),
  ('country_admin', 'complaint.handle'),
  ('country_admin', 'emergency.activate'),
  ('country_admin', 'report.view'),
  ('city_admin', 'receiver.verify'),
  ('city_admin', 'complaint.handle'),
  ('city_admin', 'community_point.manage'),
  ('city_admin', 'report.view')
on conflict do nothing;

-- To make the first super admin, after creating the user with email + password
-- in Supabase Auth:
--
--   insert into public.admin_users (user_id, role_key)
--   select id, 'super_admin' from auth.users where email = 'owner@example.com';
--
-- A country admin:
--
--   insert into public.admin_users (user_id, role_key, country_id)
--   select id, 'country_admin', '11111111-1111-4111-8111-111111111111'
--   from auth.users where email = 'eg-admin@example.com';
