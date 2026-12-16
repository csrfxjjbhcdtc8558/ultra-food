import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Browser client. A static build has no server, so the browser talks to
 * Supabase directly with the anon key and every read and write is filtered by
 * the RLS policies in supabase/migrations.
 */
let client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getBrowserClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (client) return client;
  client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

export const OFFER_PHOTOS_BUCKET = "offer-photos";
