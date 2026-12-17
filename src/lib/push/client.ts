import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Web Push from the browser side.
 *
 * The public VAPID key is public by design: it is the key the push service uses
 * to check that a message really came from this app. The private half lives in
 * Supabase function secrets and never reaches the bundle.
 */
/**
 * Your own VAPID public key, set at build time as NEXT_PUBLIC_VAPID_PUBLIC_KEY.
 * It ships in the bundle by design; the private half belongs in Supabase
 * function secrets. When it is empty, push is simply reported as unsupported
 * instead of failing halfway through a permission prompt.
 */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export type PushState = "ready" | "subscribed" | "ios-install" | "denied" | "unsupported";

function keyBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length)) as Uint8Array<ArrayBuffer>;
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * What this device can honestly do. iOS only delivers web push from a
 * home-screen install on 16.4+, so an iPhone in a browser tab gets the install
 * instruction instead of a button that would silently fail.
 */
export function pushState(): PushState {
  if (typeof window === "undefined") return "unsupported";
  if (!VAPID_PUBLIC_KEY) return "unsupported";

  const nav = navigator as Navigator & { standalone?: boolean };
  const isIOS = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1);
  const standalone =
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    nav.standalone === true;

  if (isIOS && !standalone) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ready";
}

export async function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` });
  } catch {
    return null;
  }
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration(`${BASE_PATH}/`);
    return (await registration?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

export async function enablePush(profileId: string): Promise<{ ok: boolean; state: PushState; error?: string }> {
  const before = pushState();
  if (before === "ios-install" || before === "unsupported") return { ok: false, state: before };
  if (before === "denied") return { ok: false, state: "denied" };

  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, state: permission === "denied" ? "denied" : before };

  const registration = (await registerWorker()) ?? (await navigator.serviceWorker.ready);
  if (!registration) return { ok: false, state: "unsupported" };

  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(VAPID_PUBLIC_KEY),
    }));

  const json = subscription.toJSON();
  const client = getBrowserClient();
  if (!client) return { ok: false, state: before, error: "NO_BACKEND" };

  const { error } = await client.from("push_subscriptions").upsert(
    {
      profile_id: profileId,
      endpoint: subscription.endpoint,
      p256dh: json.keys?.p256dh ?? "",
      auth: json.keys?.auth ?? "",
      user_agent: navigator.userAgent.slice(0, 300),
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );

  if (error) return { ok: false, state: before, error: error.message };
  return { ok: true, state: "subscribed" };
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  const client = getBrowserClient();
  if (client) await client.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  await subscription.unsubscribe();
}
