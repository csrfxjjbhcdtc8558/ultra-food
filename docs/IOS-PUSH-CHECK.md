# iOS push check

Web push is the one part of the app that cannot be proved from a laptop: Safari on
iOS only delivers notifications to a web app installed on the home screen, from
iOS 16.4 onwards. This is the check that closes that gap.

**His part takes about a minute.** Mine takes a few minutes afterwards.

## What he does, on his iPhone

1. Open **Safari** (not Chrome, not an in-app browser) and go to
   `https://csrfxjjbhcdtc8558.github.io/ultra-food/ar/`.
2. Tap the **Share** button, scroll down, tap **Add to Home Screen**, then **Add**.
3. **Close the Safari tab** and open the app from the new icon on the home screen.
   This matters: in a Safari tab the app deliberately shows install instructions
   instead of a notifications button.
4. Sign in with his own account.
5. Open **استلام** (receiver) from the bottom bar and scroll to the notifications
   card. It should offer a button to turn notifications on, not the "install
   first" text.
6. Tap it, and **Allow** when iOS asks.
7. Reply to me with a screenshot of that card, and tell me whether the iOS
   permission prompt appeared.

If step 5 shows the install instructions instead of a button, the app thinks it
is still running in a Safari tab: close it fully and reopen from the home-screen
icon.

## What I check afterwards

1. **The subscription reached the database.** In SQL:
   `select profile_id, endpoint, user_agent, created_at from public.push_subscriptions order by created_at desc limit 5;`
   A row for his profile, with an `apple` / `iPhone` user agent, means the browser
   handed over a real push subscription.
2. **The sender can reach it.** Insert a published offer as another donor (or
   approve a test offer) so the database webhook fires the
   `notify-new-offer` function, then check the function's logs in the Supabase
   dashboard for a 200 and a sent count above zero.
3. **The phone actually received it.** He confirms the banner appeared on the
   lock screen, or sends a screenshot of it.
4. **A denied or expired subscription is handled.** If the push service answers
   410 Gone, the function deletes the row; I check that the row is gone and the
   card returns to its "turn on" state.

## What would count as a pass

A row in `push_subscriptions` for his device, a 200 from the function on a new
offer, and a notification on his lock screen that opens the app when tapped.

## What would count as a fail, and what it would mean

- **No permission prompt after tapping the button**: iOS is not treating it as an
  installed web app. Almost always the app was opened from Safari rather than the
  home-screen icon.
- **Permission granted but no row in `push_subscriptions`**: the browser refused
  the subscription, usually a VAPID key mismatch between the build and the
  function secrets.
- **Row exists but no notification arrives**: the function is not firing on
  insert, or its private VAPID key does not match the public key in the build.
- **Notification arrives but tapping it opens nothing**: the service worker's
  click handler is not matching the app's base path.

Each of those has a specific cause and a specific fix; none of them is "iOS does
not support it", because it does from 16.4.

## Cleanup after the check

Nothing to remove from his phone beyond deleting the home-screen icon if he does
not want it. The test subscription row can be left (it is his own device) or
deleted with:

```sql
delete from public.push_subscriptions where profile_id = (select id from public.profiles where email = 'zakyadham7@gmail.com');
```
