/* Ultra Food service worker.
 *
 * Lives at <base path>/sw.js, so its default scope is the whole app under the
 * GitHub Pages project path. It only handles Web Push: a push wakes it, it
 * records a receipt and shows a notification. Tapping the notification focuses
 * an open tab on the receiver page or opens one.
 */

const RECEIPT_CACHE = "uf-push-receipts";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function scopeUrl(path) {
  try {
    return new URL(path, self.registration.scope).toString();
  } catch (error) {
    return self.registration.scope;
  }
}

self.addEventListener("push", (event) => {
  let payload = { title: "ألترا فود", body: "", url: "receiver/", tag: "ultra-food-offer" };
  try {
    if (event.data) payload = Object.assign(payload, event.data.json());
  } catch (error) {
    if (event.data) payload.body = event.data.text();
  }

  event.waitUntil(
    (async () => {
      // A receipt the page can read back, so delivery is provable and a
      // receiver who missed the banner still has a record.
      try {
        const cache = await caches.open(RECEIPT_CACHE);
        await cache.put(
          new Request(scopeUrl("__push-receipt")),
          new Response(
            JSON.stringify({ at: new Date().toISOString(), title: payload.title, body: payload.body, tag: payload.tag }),
            { headers: { "content-type": "application/json" } },
          ),
        );
      } catch (error) {
        /* the notification below still matters more than the receipt */
      }

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        tag: payload.tag,
        icon: scopeUrl("icon-192.png"),
        badge: scopeUrl("icon-192.png"),
        data: { url: scopeUrl(payload.url || "receiver/") },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || scopeUrl("receiver/");

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope) && "focus" in client) {
          if ("navigate" in client) await client.navigate(target);
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
