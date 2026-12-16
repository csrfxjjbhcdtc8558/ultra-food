// Ultra Food · notify-new-offer
//
// Fires when a new offer is inserted. Supabase calls this from a database
// webhook on food_offers INSERT, with a shared secret header. Anyone else gets
// 401, so the endpoint cannot be used to push arbitrary messages to receivers.
//
// It reads the subscriptions with the service role (bypassing RLS on purpose:
// it must see every receiver in the city), sends with the VAPID keys held in
// function secrets, and returns counts only - never an endpoint, never a key.
//
// Shape: one job = "new offer in city X". Email, or any other channel, slots in
// next to sendPush() without touching the trigger or the payload.

import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:notifications@ultra-food.app";
const WEBHOOK_SECRET = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

type OfferRow = {
  id: string;
  city_id: string;
  category: string;
  quantity_meals: number;
  expires_at: string;
  status: string;
};

type SubscriptionRow = { id: string; endpoint: string; p256dh: string; auth: string };

async function sendPush(subscriptions: SubscriptionRow[], payload: Record<string, string>) {
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  let sent = 0;
  const stale: string[] = [];

  await Promise.all(
    subscriptions.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(payload),
          { TTL: 3600, urgency: "high" },
        );
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // 404 and 410 mean the browser dropped the subscription for good.
        if (status === 404 || status === 410) stale.push(row.id);
      }
    }),
  );

  if (stale.length) await admin.from("push_subscriptions").delete().in("id", stale);
  return { sent, failed: subscriptions.length - sent, removed: stale.length };
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!WEBHOOK_SECRET || request.headers.get("x-webhook-secret") !== WEBHOOK_SECRET) {
    return json({ error: "forbidden" }, 401);
  }
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return json({ error: "vapid_missing" }, 500);

  let body: { record?: OfferRow; type?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }

  const offer = body.record;
  if (!offer || (body.type && body.type !== "INSERT")) return json({ skipped: "not_an_insert" }, 200);
  if (offer.status !== "published") return json({ skipped: "not_published" }, 200);
  if (new Date(offer.expires_at).getTime() <= Date.now()) return json({ skipped: "expired" }, 200);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const [city, category, receivers] = await Promise.all([
    admin.from("cities").select("names, name").eq("id", offer.city_id).maybeSingle(),
    admin.from("food_categories").select("names, key").eq("key", offer.category).maybeSingle(),
    admin.from("receiver_profiles").select("profile_id").eq("city_id", offer.city_id).eq("status", "verified"),
  ]);

  const receiverIds = (receivers.data ?? []).map((row: { profile_id: string }) => row.profile_id);
  if (!receiverIds.length) return json({ sent: 0, receivers: 0, reason: "no_verified_receivers" }, 200);

  const { data: subscriptions } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("profile_id", receiverIds);

  const rows = (subscriptions ?? []) as SubscriptionRow[];
  if (!rows.length) return json({ sent: 0, receivers: receiverIds.length, reason: "no_subscriptions" }, 200);

  const cityName = (city.data?.names?.ar as string | undefined) ?? (city.data?.name as string | undefined) ?? "";
  const categoryName = (category.data?.names?.ar as string | undefined) ?? offer.category;
  const meals = new Intl.NumberFormat("ar-EG").format(offer.quantity_meals ?? 1);

  const result = await sendPush(rows, {
    title: cityName ? `أكل جديد في ${cityName}` : "أكل جديد على ألترا فود",
    body: `${categoryName} · ${meals} وجبة · اطلبها قبل ما تخلص`,
    url: "receiver/",
    tag: `offer-${offer.id}`,
  });

  return json({ receivers: receiverIds.length, subscriptions: rows.length, ...result }, 200);
});
