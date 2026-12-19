# Ultra Food — install and handover guide

Ultra Food is a surplus-food app: a donor posts an offer, a verified receiver in
the same city claims it, and the donor sees who is coming. Arabic first, English
second, RTL and LTR from the same markup. Cairo is the only seeded city; nothing
about Egypt is hardcoded, so a second country is rows in a table.

Stack: Next.js 15 (static export) + TypeScript, Supabase (Postgres, Auth, Storage,
Edge Functions), GitHub Pages for hosting. No server of your own to run.

---

## 0. First ten minutes: clone to a running copy

Follow this in order. Each step says what you should see when it worked, so you
can stop at the first thing that looks wrong instead of at the end.

**You need:** Node 20 or newer, git, and a free Supabase account.

### 1. Get the code and install

```bash
git clone <your-repo-url> ultra-food
cd ultra-food
npm ci
```

You should see a `node_modules` folder and no errors. `npm ci` installs exactly
the versions in `package-lock.json`.

### 2. Create the Supabase project

1. Go to supabase.com, sign in, and choose **New project**.
2. Pick the region closest to your users, set a database password, and save that
   password somewhere safe. You will rarely need it, but you cannot recover it.
3. Wait about two minutes while the project is provisioned.

### 3. Build the database

In the Supabase dashboard, open **SQL Editor**, then **New query**. In your
editor, open the files in `supabase/migrations/` in order, from `0001` to `0018`.
For each one: paste the whole file into the query box and press **Run**.

- Run them in order. Later files depend on earlier ones.
- Expect a few "destructive operation" warnings; those are the migrations
  replacing functions and policies, which is normal on a fresh project.
- When `0007` finishes, the project has one country (Egypt), one city (Cairo),
  five food-safety rules, eight receiver types and five food categories.

You should see, at the end, the query `select count(*) from public.countries;`
return `1`.

### 4. Copy the two values the app needs

In Supabase: **Project Settings → API** (or the **Connect** button on the
project home). Copy the **Project URL** and the **anon / publishable** key.

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<the anon or publishable key>
NEXT_PUBLIC_BASE_PATH=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
```

Leave `BASE_PATH` empty for local work. Leave the VAPID key empty for now; that
is step 9. The anon key is meant to be public: it ships in the browser bundle and
row-level security is what protects the data. Never put the service role key in
this file.

### 5. Run it

```bash
npm run dev
```

Open `http://localhost:3000/ar` (Arabic) or `http://localhost:3000/en`.

You should see the Cairo home page with the seeded city in the header. If the
page loads but says it is in demo mode, `.env.local` was not picked up: check the
two values and restart `npm run dev`.

### 6. Create your own account and make it the first admin

1. In the app, sign up with your email at `/ar/signup/`. If confirmation email is
   on, open the mail and follow the link; if it is off, you land signed in.
2. In Supabase **SQL Editor**, run:

```sql
insert into public.admin_users (user_id, role_key)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

3. Reload `/ar/admin/`. You should see the console with countries and cities
   listed.

### 7. Prove it is really using the database

1. Post an offer from `/ar/offers/new/`.
2. Reload the page. The offer is still there, which means it is in Postgres and
   not in the browser.
3. In SQL: `select count(*) from public.food_offers;` returns the number you
   posted.

### 8. Email, push and deploy

Those are steps of their own: §7 for email, §9 for push, §5 for deploying to
GitHub Pages. Nothing before them depends on them.

If something does not work, the two most common causes are migrations run out of
order, and `.env.local` values pasted with a trailing space.

---

## 1. What runs where

| Piece | Where | Notes |
| --- | --- | --- |
| App | GitHub Pages, static export | `out/` is the whole site |
| Data, auth, files | Supabase project | RLS is the boundary, not the UI |
| Push sender | Supabase Edge Function + database webhook | fires on `food_offers` insert |
| Email | Supabase Auth (built-in mailer or your SMTP) | confirm + reset |

Public by design and safe in the bundle: the Supabase anon (publishable) key and
the VAPID **public** key. Never in the bundle: the service role key, the VAPID
private key, the push webhook secret, SMTP credentials. All four live in Supabase
secrets.

---

## 2. Run it locally

```bash
npm ci
cp .env.example .env.local      # then fill the two Supabase values
npm run dev                     # http://localhost:3000/ar
```

With no Supabase values the app runs in **demo mode** on device storage: it is
fully clickable, nothing is shared, and every auth screen says so. That is also
how the public demo build is produced.

---

## 3. Supabase setup

1. Create a project (any region near your users).
2. Open **SQL Editor** and run the migrations in `supabase/migrations/` **in
   order**, `0001` through `0018`. Each file is a plain SQL script; run them one
   at a time in the same project. `0016` adds the support desk, `0017` adds offer
   coordinates for the map, and `0018` adds a guard that refuses to delete a real
   account by accident (see §12).
   - `0007` seeds Egypt and Cairo: one country, one city, five food-safety rules,
     eight receiver types, five categories.
3. Check the boundary before you trust it: with the anon key, `countries`,
   `cities` and the other configuration tables read fine, while `profiles`,
   `food_offers`, `admin_users` and `push_subscriptions` return nothing or 401.
4. Promote your own account to global admin after you sign up (see §8).

Timestamps are stored UTC and rendered in the country's timezone. An offer's
expiry is never typed by the user: it is `cooked_at` plus the country's
`food_safety_rules.max_hours_after_cooking` for that category, and a trigger
refuses anything longer.

---

## 4. Environment variables

`.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable / anon key>
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your own VAPID public key, §9>
NEXT_PUBLIC_BASE_PATH=            # "" locally, "/<repo>" on a project site
```

The anon key is meant to ship in the bundle. RLS is what protects the data.

---

## 5. Deploy the static build

The app is a static export, so it can be served by anything that serves files.
Only build output is published; the source stays in your private repository.

1. Push the repo to GitHub.
2. Repo **Settings → Variables**: `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (variables, not secrets), and
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY` if you use push.
3. Repo **Settings → Secrets**: `DEPLOY_TOKEN`, a token with `repo` scope on the
   account that owns the site repository.
4. Create a site repository and enable **Settings → Pages → Deploy from a branch
   → main / (root)**. It holds generated files only.
5. Push to `main`. `.github/workflows/deploy.yml` builds twice:
   - the real app with your Supabase keys at the site root,
   - the open demo with **no** keys at `/demo/`,
   then pushes `out/` to the site repository.

To host somewhere else instead (Netlify, Cloudflare Pages, S3, a VPS), build
with `NEXT_PUBLIC_BASE_PATH=""` and upload `out/`; skip step 4 and replace the
last step of the workflow with that host's upload.

`scripts/postbuild-static.mjs` adds the root redirect and `.nojekyll`.

---

## 6. The open demo

`/<repo>/demo/ar/` is the same app built with no Supabase keys. It opens without
signup and seeds itself on first visit: three published offers, two donors, one
verified receiver and one pending receiver for the admin console.

Demo logins (also printed on the sign-in screen):

- receiver: `receiver@demo.local` / `demo1234`
- donor: `donor@demo.local` / `demo1234`

Everything stays in that browser's storage. Clearing site data resets the demo.
To change the seed, edit `src/components/DemoSeed.tsx`.

---

## 7. Email: confirmation and password reset

The app has `/ar/confirm/`, `/en/confirm/`, `/ar/reset-password/` and
`/en/reset-password/`, and sign-up sends the confirmation mail with the right
redirect already.

In Supabase:

1. **Authentication → Sign In / Providers**: turn **Confirm email** on.
2. **Authentication → URL Configuration**:
   - Site URL: `https://<your-host>/<repo>/`
   - Redirect URLs: `https://<your-host>/<repo>/*`
3. **Authentication → Emails → SMTP Settings**: the built-in mailer works for
   testing but allows only a couple of messages per hour, and it does **not**
   let you edit the mail body. For real use, set custom SMTP (Brevo is the
   cheapest option that verifies a single sender address without a domain):
   - Host `smtp-relay.brevo.com`, port `587`
   - Username: the SMTP login from Brevo, password: the SMTP key (not the API key)
   - Sender address: one you verified at Brevo; sender name of your choice
4. With custom SMTP in place, **Emails → Templates** unlocks: write the confirm
   and reset mails in your own words, keeping `{{ .ConfirmationURL }}`.

Test it end to end: sign up a fresh address, open the mail, follow the link, and
you should land on the confirm page already signed in. Then use "forgot your
password", set a new one, and sign in with it.

---

## 8. First admin

Every admin screen is guarded by RLS, so the first admin has to be granted in SQL:

```sql
insert into public.admin_users (user_id, role_key)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

Scopes: `super_admin` (everything), `country_admin` (needs `country_id`),
`city_admin` (needs `city_id`). A city admin sees and verifies only their city; a
country admin their country; a global admin every city. That is enforced in
`0009`, `0012` and `0014`, not in the UI.

---

## 9. Push notifications

Already wired; here is what a fresh install needs:

1. Generate a VAPID pair (P-256). Set the public half as the build variable
   `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (locally in `.env.local`, on GitHub as a repo
   variable in the workflow). It is public by design and ships in the bundle.
   Leave it empty and the app reports push as unsupported instead of prompting
   for permission and failing.
2. Deploy `supabase/functions/notify-new-offer/index.ts` as an Edge Function.
3. Function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `PUSH_WEBHOOK_SECRET` (any long random string), optional `VAPID_SUBJECT`
   (`mailto:you@example.com`).
4. Fire it on new offers:

```sql
select supabase_functions.http_request(
  'https://<project-ref>.supabase.co/functions/v1/notify-new-offer',
  'POST',
  '{"Content-Type":"application/json","x-webhook-secret":"<PUSH_WEBHOOK_SECRET>","Authorization":"Bearer <anon key>"}',
  '{}',
  5000
);
```

or create the same webhook from **Integrations → Database Webhooks**.

The function refuses any request without the secret header, so it cannot be used
to push to arbitrary devices. A receiver enables notifications from their own
page once verified; the subscription is theirs alone under RLS.

iOS: Safari delivers web push only from a home-screen install on 16.4+. The app
detects that case and shows the install steps instead of a button that would
fail silently.

---

## 10. Known limits

- City and country context is resolved at **build time** (the first active city).
  Adding or removing a city needs a redeploy.
- The receiver review list in the admin console shows the console's current city
  for a city admin, and every city for a global admin.
- iOS push is implemented but unproven on real hardware.
- One city is seeded. Adding a country means rows, not code: `countries`,
  `cities`, `food_safety_rules`, `receiver_types`.
- The map uses OpenStreetMap's public tile server. That is fine for a demo and
  for low traffic, but OpenStreetMap's tile usage policy does not allow heavy
  production use: for real traffic, put a tile provider (MapTiler,
  Thunderforest, Stadia) or your own tile server behind the same layer, and keep
  the attribution. No API key is needed as shipped.
- Email needs your own SMTP for anything beyond testing: the built-in mailer is
  capped per hour and cannot be edited.

---

## 11. Repo layout

```
src/app/[locale]/      pages, one tree per language
src/components/        UI (receiver, donor, admin, nav)
src/lib/               supabase client, stores, formatting, push
src/i18n/messages/     ar.json, en.json - all copy lives here
supabase/migrations/   0001-0018, run in order
supabase/functions/    notify-new-offer (push sender)
public/                logo lockups, icons, service worker
scripts/               postbuild-static.mjs, new-locale.mjs
```

Adding a language: copy `src/i18n/messages/en.json`, translate it, register it in
`src/i18n/config.ts`, run `npm run add-locale`. Nothing else knows about a
specific language.

---

## 12. Deleting an account on purpose

`0018` installs a trigger on `auth.users` that refuses to delete an account whose
email is not on a test domain (`@ultra-food.test`, `@euploading.com`). That is
deliberate: an account deleted by a careless `delete from auth.users` takes the
person's profile, offers and claims with it and cannot be restored. To delete a
real account on purpose, opt in inside the same transaction:

```sql
begin;
set local uf.allow_account_delete = 'on';
delete from auth.users where email = 'person@example.com';
commit;
```

## 13. What you must supply

| Item | Why | Where |
| --- | --- | --- |
| Supabase project | database, auth, storage | §3 |
| Your own SMTP (Brevo is cheapest) | confirmation and reset mail at any volume | §7 |
| A VAPID key pair | web push | §9 |
| A host | GitHub Pages free, or any static host | §5 |
| Map tiles for real traffic | OpenStreetMap's public tiles are for light use | §10 |

Nothing else. There is no server to run and no paid service required to start.
