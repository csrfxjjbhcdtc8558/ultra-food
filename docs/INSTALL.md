# Ultra Food — install and handover guide

Ultra Food is a surplus-food app: a donor posts an offer, a verified receiver in
the same city claims it, and the donor sees who is coming. Arabic first, English
second, RTL and LTR from the same markup. Cairo is the only seeded city; nothing
about Egypt is hardcoded, so a second country is rows in a table.

Stack: Next.js 15 (static export) + TypeScript, Supabase (Postgres, Auth, Storage,
Edge Functions), GitHub Pages for hosting. No server of your own to run.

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
   order**, `0001` through `0015`. Each file is a plain SQL script; run them one
   at a time in the same project.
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
NEXT_PUBLIC_BASE_PATH=            # "" locally, "/<repo>" on a project site
```

The anon key is meant to ship in the bundle. RLS is what protects the data.

---

## 5. Deploy to GitHub Pages

A project site lives under `/<repo>/`, so every asset and link needs that prefix.

1. Push the repo to GitHub.
2. Repo **Settings → Variables**: `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (variables, not secrets).
3. Repo **Settings → Pages → Source: GitHub Actions**.
4. Push to `main`. `.github/workflows/deploy.yml` builds twice:
   - the real app with your Supabase keys at `/<repo>/`,
   - the open demo with **no** keys at `/<repo>/demo/`.
5. Free accounts need the repo to be public for Pages. If you would rather keep
   the source private, host the `out/` folder anywhere static instead (Netlify,
   Cloudflare Pages, S3) and set `NEXT_PUBLIC_BASE_PATH=""`.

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

1. Generate a VAPID pair (P-256). The public key goes in
   `src/lib/push/client.ts`; it is public by design.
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

---

## 11. Repo layout

```
src/app/[locale]/      pages, one tree per language
src/components/        UI (receiver, donor, admin, nav)
src/lib/               supabase client, stores, formatting, push
src/i18n/messages/     ar.json, en.json - all copy lives here
supabase/migrations/   0001-0015, run in order
supabase/functions/    notify-new-offer (push sender)
public/                logo lockups, icons, service worker
scripts/               postbuild-static.mjs, new-locale.mjs
```

Adding a language: copy `src/i18n/messages/en.json`, translate it, register it in
`src/i18n/config.ts`, run `npm run add-locale`. Nothing else knows about a
specific language.
