-- Ultra Food · 0003 · Food safety rules and receiver types (14.3, 14.5)

-- Category labels live in data so a new language or a new category is a row,
-- never a string in a screen.
create table public.food_categories (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  names jsonb not null,
  sort_order integer not null default 0
);

comment on table public.food_categories is 'Food categories, localized in JSONB so screens hold no category copy.';

create table public.food_safety_rules (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete cascade,
  category text not null references public.food_categories (key),
  max_hours_after_cooking integer not null check (max_hours_after_cooking between 1 and 720),
  requires_sealed_packaging boolean not null default false,
  -- Locale keyed legal text: {"ar": "...", "en": "..."} (14.3).
  required_disclaimer_text jsonb not null default '{}'::jsonb,
  allowed_donor_types text[] not null default '{}'::text[],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint food_safety_rules_country_category_key unique (country_id, category)
);

comment on table public.food_safety_rules is
  'Per country and category. Section 5 values are defaults only: a country admin edits them and the change applies to publishing immediately (14.13).';

create index food_safety_rules_country_idx on public.food_safety_rules (country_id) where is_active;

create trigger food_safety_rules_set_updated_at
  before update on public.food_safety_rules
  for each row execute function public.set_updated_at();

create table public.receiver_types (
  id uuid primary key default gen_random_uuid(),
  key text not null check (key ~ '^[a-z0-9_]+$'),
  names jsonb not null,
  -- NULL means the type applies in every country; a row with a country_id
  -- overrides the global one for that country (14.5).
  country_id uuid references public.countries (id) on delete cascade,
  -- Array of locale keyed labels: [{"ar": "سجل الجمعية", "en": "Registration"}].
  requires_documents jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.receiver_types is
  'Receiver kinds as data: association, food bank, orphanage, community kitchen, place of worship, shelter, refugee camp, verified family, and whatever an admin adds next.';

create unique index receiver_types_global_key on public.receiver_types (key) where country_id is null;
create unique index receiver_types_country_key on public.receiver_types (country_id, key) where country_id is not null;

create trigger receiver_types_set_updated_at
  before update on public.receiver_types
  for each row execute function public.set_updated_at();
