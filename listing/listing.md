# Ultra Food — listing copy

Marketplace-neutral. Everything here is written to be pasted into Gumroad, Paddle
or any store page; nothing in it is tied to one marketplace's field names.

---

## Title (72 characters)

Ultra Food — Surplus Food Donation Platform, Next.js + Supabase, Arabic/English

Shorter alternative for a store that caps titles at 60 characters:
Ultra Food — Surplus Food Donation Platform (Next.js + Supabase)

## Tagline (one line)

Post surplus food, verify the people who need it, and let them claim it — a complete donation platform with an admin console, a live city map and Arabic-first RTL.

---

## Description

**Stop throwing food away. Start handing it to someone verified.**

Ultra Food is a complete, working web application for surplus-food donation. A restaurant, hotel, bakery or supermarket posts what it has left. A verified receiver — a food bank, a charity, a community kitchen — sees it on a map, claims it, and the donor sees exactly who is coming and when.

It is not a mockup and not a UI kit. The database policies are written, the admin console works, the map is live, and the whole thing runs on a free tier.

### Who it is for

- **Charities and food banks** that want to stop coordinating donations over WhatsApp.
- **Restaurants, hotels, bakeries and supermarkets** with daily surplus and no system for it.
- **NGOs, municipalities and mosque or church committees** running a food programme.
- **Developers** who have a client in this space and would rather start from a working product than an empty folder.

### What the app does

**For donors**
- Post an offer in under a minute: category, quantity, pickup window, notes, optional photo and map pin.
- The expiry is never typed by hand. It is calculated from the country's food-safety rule for that category, and a database trigger refuses anything longer.
- See your own offers, who claimed each one, and withdraw an offer.
- A profile that stays private until a receiver actually claims your food.

**For receivers**
- Sign up, submit verification documents, and get approved by an admin.
- Browse available offers in your city, sorted nearest first, on a list or on a map with a pin per offer.
- Locate-me button using the device GPS, with a clean fallback to the city view when permission is denied.
- Claim an offer, see the pickup address and the donor's contact details after the claim.

**For admins**
- A console with a scope: global, country or city, enforced in the database, not in the interface.
- Review receiver applications, open the uploaded documents, approve or reject with a reason.
- Manage countries, cities, food-safety rules, categories and receiver types.
- A support desk: read tickets, reply once, and the writer sees the reply on the same reference code.

**Across the whole app**
- **Arabic first, English second.** Every screen exists in both, with real RTL and LTR from the same markup, Arabic-Indic numerals where Arabic expects them, and all copy in two JSON files.
- **Light and dark theme.** Follows the device on the first visit, remembers the choice afterwards, and covers every screen including the map and the admin console.
- **Installable PWA** with web push: a verified receiver can turn on notifications and get one when a new offer appears in their city.
- **Works on a phone first.** Bottom navigation, thumb-sized controls, no horizontal scrolling at 390px.

### Built on

Next.js 15 (App Router, static export) · TypeScript · Supabase (Postgres, Auth, Storage, Edge Functions) · Leaflet with OpenStreetMap · plain CSS with design tokens, no UI framework · GitHub Actions for deploys.

No server to run. The whole site is static files; Supabase is the backend.

### Security is in the database, not the interface

Row-level security is enabled on every table, and the policies are the boundary:

- A donor sees their own offers; a verified receiver sees published offers in their city; nobody else sees either.
- A profile is visible to its owner, to the receiver who claimed their food, and to admins in scope.
- Documents are readable by their owner and by admins who can verify them, nothing else.
- Admin rights are scoped by country or city and checked by database functions, so a city admin cannot read another city's rows even with a crafted request.
- Test accounts can be deleted; a real account cannot be deleted by accident (a trigger refuses it unless the session explicitly opts in).

### What you get

- The full source, no obfuscation, no licence check, no call home.
- 18 SQL migrations, in order, that build the whole schema with its policies and seed data.
- An install guide that starts from an empty Supabase project and ends with a live site.
- A licence that lets you use it for one end product, change it however you like, and charge your clients for your work.
- The demo build, which runs with no backend at all and is how you show the app before you have a database.

### What you must supply

| You need | Why | Cost to start |
| --- | --- | --- |
| A Supabase project | database, auth, file storage | free tier is enough |
| Your own SMTP (Brevo is the cheapest) | confirmation and password-reset mail at any volume | free tier |
| A VAPID key pair | web push notifications | free, generated once |
| A static host | GitHub Pages, Netlify, Cloudflare Pages, S3 | free tier |
| Map tiles for real traffic | OpenStreetMap's public tiles are for light use only | free tiers exist |

### What is not included

- **No native iOS or Android app.** This is a responsive, installable web app. If you need App Store and Play Store builds, that is a separate project.
- **No payment gateway.** There is no checkout, no subscription and no commission model in the code. Donations here are food, not money.
- **One country and one city are seeded** (Egypt, Cairo). Everything is rows in tables, so a second country is data entry, not code — but you do the data entry.
- **No automated test suite.** There is a documented manual verification path instead.
- **iOS web push is implemented but not verified on real hardware.** On iOS, Safari only delivers push to a home-screen install on 16.4 or later, and the app shows the install steps instead of a button that would fail.
- **City and country context is resolved at build time** from the first active city. Adding a city means a redeploy.

### Honest note on the map

The map ships with OpenStreetMap's public tile server: no API key, no billing account, nothing to configure. That is fine for a demo and for light traffic, but OpenStreetMap's tile policy does not allow heavy production use. For real volume, point the same layer at MapTiler, Thunderforest, Stadia or your own tile server and keep the attribution. A true dark basemap needs one of those providers too; the dark theme dims the standard tiles rather than swapping them.

---

## Tags

food donation, surplus food, food waste, food bank, charity, Next.js, Supabase, TypeScript, React, RTL, Arabic, multilingual, admin dashboard, map, PWA, web push, responsive, SaaS starter, marketplace, donation platform

## Categories

Primary: Web application / full application. Secondary: food and drink, non-profit, admin dashboards.

## Price recommendation

**List at $49. Launch at $39 for the first weeks if he wants early reviews.**

Reasoning, against items live on CodeCanyon today:

| Comparable | Price | Why it matters |
| --- | --- | --- |
| SaasPilot — Next.js + Supabase starter kit | $21 | a starter kit, not a finished app: fewer screens, no domain logic |
| Jampack — Next.js SaaS starter with billing | $29 | starter plus billing, still no real domain |
| Grostore — React/Next.js eCommerce script | $18 | small script, 41 sales |
| QuickBite — Flutter food delivery with Supabase | $43 | closest domain match: food plus Supabase, but mobile-only, no RTL |
| CareNova — clinic management web app | $49 | single-purpose full web app with roles and an admin side |
| TaskHive / Chattrix / Windel — JS SaaS platforms | $39–$59 | full platforms with roles, admin and dashboards |
| 6amMart / StackFood / WooCommerce Food | $99–$109 | multi-vendor systems with native apps and years of updates |

The item sits above a starter kit and below a multi-vendor platform. It has what the $39–$59 group has — roles, an admin console, database-enforced permissions, a domain model — plus something none of them have: a genuinely Arabic-first RTL implementation, which is a small but real market with almost no competition on these marketplaces. It has less than the $99 group: no native apps, no payments, one seeded country.

$49 is the price of a single-purpose full application, and it leaves room for a launch discount without dropping into starter-kit territory.

---

## Buyer-readiness notes (internal, not for the listing)

- Secrets: nothing committed. `.env.example` carries empty placeholders only. The service role key, VAPID private key and webhook secret live in Supabase function secrets. The anon key is set as a build variable, so a buyer must supply their own.
- The VAPID public key used to be a constant in the source; it is now a build variable (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), so a buyer does not edit code to turn push on.
- Demo credentials verified live on the demo build: `receiver@demo.local` and `donor@demo.local`, password `demo1234`, both land on the account page.
- Licence: `LICENSE.md`, one end product, no resale of the source.
- What a strict reviewer could still object to: no automated tests, no native apps, and documentation that lives as one INSTALL.md rather than a styled PDF manual.
