# Account and data safety

## What happened

The first account the product owner registered disappeared between visits: the
app told him the email had no account, and registering again with the same
address worked. The auth logs show why, and it is not a deleted row.

Only one sign-up for that address ever reached the database, and it is the
account that still exists. No auth row was deleted, and there was not a single
failed sign-in for that address. The registration he lost was made in the
browser-only demo build, which keeps accounts in `localStorage` under the key
`uf.demo.users` and never contacts a server. Coming back from another browser
or device means an empty store, and the demo answers "no account with that
email", which reads exactly like a deleted account.

## Where accounts live

| Build | URL | Accounts stored in |
| --- | --- | --- |
| Real app | `/ultra-food/` | Supabase Auth (`auth.users`), Postgres for everything else |
| Demo | `/ultra-food/demo/` | The browser's `localStorage` only |

The demo is for showing the product. It says so on the sign-in screen. Never
send the demo link to someone who is meant to keep their account.

## Rules for cleanup

1. Test accounts live on `@ultra-food.test` (and the disposable inbox domain
   used for mail-flow tests). Nothing else is test data.
2. A cleanup statement must name its target. `delete from auth.users` with no
   `where`, or with a pattern wider than a test domain, is never run against the
   live project.
3. Migration `0018_guard_account_deletion.sql` enforces rule 2 in the database:
   deleting a real address raises an error unless the session opts in with
   `set local uf.allow_account_delete = 'on';` inside the same transaction.
4. Nothing in this repository deletes accounts, resets the database or truncates
   a table. Deploys rebuild the static site only; data lives in Supabase and is
   untouched by a deploy.
