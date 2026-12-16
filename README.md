# Ultra Food

منصة تبرع بالأكل الزيادة من متبرعين لمستفيدين متحقق منهم. النسخة الأولى في القاهرة، والبنية عالمية من أول يوم: أي دولة أو مدينة أو لغة جديدة تتضاف من البيانات، مش من الكود.

**اللي متبني في الأسطوانة دي (القسم 14):**

- **i18n كامل:** كل النصوص في ملفات JSON، العربي أساسي والإنجليزي ثاني، RTL/LTR تلقائي، والأرقام والتواريخ والعملات كلها عبر Intl API.
- **الدول والمدن كبيانات:** `countries` و`cities` مع فهارس PostGIS، ومصر/القاهرة فقط مفعّلة.
- **قواعد سلامة الغذاء لكل دولة:** `food_safety_rules` قابلة للتعديل من الأدمن، وزر النشر مقفول لحد ما يتقبل إقرار الدولة.
- **أنواع المستفيدين كبيانات:** `receiver_types` بمستندات توثيق مختلفة لكل نوع.
- **هرمية الأدمن:** أدمن عام / دولة / مدينة، بصلاحيات مفعّلة عبر RLS على `country_id` و`city_id`.
- **جداول المرحلة 2 جاهزة:** `community_points` و`emergencies` متعرّفة في الـschema من غير شاشات.
- **كل الأوقات UTC** وبتتعرض بمنطقة المستخدم.

**تغيير عن الأسطوانة الأصلية:** في v1 التسجيل والدخول بالإيميل والباسورد فقط (بدل OTP بالموبايل). الرقم لسه موجود كحقل اختياري في `profiles.phone_e164`، ومش مستخدم في المصادقة.

---

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 15 (App Router) + TypeScript + React 19 |
| Data | Supabase: Postgres + PostGIS + RLS |
| i18n | Filesystem translation files, no framework |
| Formatting | `Intl` (numbers, currency, dates, relative time, units) |

## Run it

```bash
npm install
npm run dev          # http://localhost:3000 → redirects to /ar
```

The app runs with **no database**: region data falls back to `src/data/seed.json`, which mirrors the SQL seed. Screens show a "fixtures" data-source chip so you always know which source you are looking at.

```bash
npm run build && npm start   # production
npm run typecheck
```

## Connect Supabase

```bash
cp .env.example .env.local     # fill NEXT_PUBLIC_SUPABASE_URL + ANON_KEY
supabase link --project-ref <ref>
supabase db push               # applies supabase/migrations/*.sql in order
```

Migrations are written for a Supabase project (they reference `auth.users`). Order:

| File | Contents |
| --- | --- |
| `0001_extensions_and_helpers.sql` | PostGIS, pgcrypto, `set_updated_at()`, `sync_point()` |
| `0002_countries_cities.sql` | `countries`, `cities` + GIST index on the point |
| `0003_safety_rules_receiver_types.sql` | `food_categories`, `food_safety_rules`, `receiver_types` |
| `0004_community_points_emergencies.sql` | phase 2 tables, modelled now |
| `0005_profiles_and_admin.sql` | `profiles` (email identity), roles, permissions, scope helpers |
| `0006_rls_policies.sql` | RLS on every table, write policies gated by permission + scope |
| `0007_seed_egypt_cairo.sql` | Egypt + Cairo, categories, rules, receiver types, roles |

Then make yourself super admin (see the commented block at the end of `0007`).

## How the pieces fit

### Languages are files, nothing else

`src/i18n/messages/ar.json` and `en.json` are the registry: each file's `_meta` carries the code, native name, BCP47 tag and direction. `src/i18n/config.ts` reads the directory at request time, so:

```bash
npm run add-locale -- fr     # scaffolds fr.json from the default file
```

…is the entire change. Translate the file and French is live, with its own direction, at `/fr`. Missing keys fall back to the default language, so a half-translated language never shows raw keys.

Locale lives in the URL (`/ar`, `/en`), so every screen is linkable in its own language. `src/middleware.ts` echoes the segment to the root layout, which sets `<html lang dir>` on the server; nothing flips after hydration. `/` negotiates from `Accept-Language`, then the cookie, then the default.

### No country value in the code

Currency, timezone, units, phone code and language all come from the `countries` row. `src/lib/format.ts` builds one `Intl` formatter set per request from `language + country.iso_code` (e.g. `ar-EG`): Arabic words with Egyptian number and date conventions. Weight and distance convert from the country's `kg/lb` and `km/mi`.

Adding a country is an insert. Adding a safety rule is an insert. Neither needs a deploy.

### Direction-safe layout

CSS uses logical properties only (`padding-inline`, `margin-inline-start`, `text-align: start`, `inset-inline`), so one stylesheet serves both directions. Values that must keep their internal order inside RTL text (phone codes, coordinates, ids, timezone names) are wrapped in `.ltr` (`direction: ltr; unicode-bidi: bidi-override`), because `isolate` alone still reorders Arabic-Indic digits around a separator.

### Row level security

`admin_users` grants a user a role plus a scope; `enforce_admin_scope()` refuses inconsistent grants (a global admin with a country, a country admin without one). Policies then use `can_admin_country()`, `can_admin_city()` and `has_permission()`:

| Tier | Reads | Writes |
| --- | --- | --- |
| `super_admin` | everything | everything |
| `country_admin` | own country | cities, safety rules, receiver types, emergencies in own country |
| `city_admin` | own city | receiver verification, complaints, community points in own city |

Configuration tables are readable by `anon` (filtered to active rows) because the disclaimer and the language list must render before sign-in.

### Time

Every timestamp is `timestamptz`. Postgres stores UTC; screens render in the viewer's country timezone through `Intl.DateTimeFormat` with an explicit `timeZone`.

## Layout

```
src/
  app/[locale]/            screens: home, receivers, admin
  app/layout.tsx           <html lang dir>
  middleware.ts            locale segment → request headers
  i18n/config.ts           reads the translation directory (the language registry)
  i18n/translate.ts        lookup + fallback + interpolation
  i18n/messages/*.json     one file per language
  lib/format.ts            all Intl formatting
  lib/repositories/        region data: Supabase or fixtures
  components/              header, language switcher, disclaimer gate
  data/seed.json           fixture mirror of the SQL seed
supabase/migrations/       schema, RLS, seed
scripts/new-locale.mjs     add a language in one command
```

## Not in this release

- Sections 1–13 of the spec are not implemented yet (offers, claims, notifications, verification flow). This build is the section 14 foundation they will sit on.
- The five safety-rule values seeded for Egypt are placeholders until section 5's defaults are supplied. They are rows, so correcting them is a SQL update, not a code change.
- `allowed_donor_types` renders as raw keys (`restaurant`, `bakery`, …) in the admin table; a `donor_types` table would localize them.
- Impact counters on the home screen come from fixtures until the 14.9 aggregation tables exist.
- Phase 2: community fridge screens, emergency mode screens, donor reports, more countries and languages.
