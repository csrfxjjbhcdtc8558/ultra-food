import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/browser";
import type { AuthResult, DonorProfile } from "./types";

/**
 * One interface, two implementations: Supabase Auth when the project is wired,
 * a clearly-labelled local demo otherwise, so the static build keeps working
 * before a database exists.
 *
 * v1 sign-in is email + password only. No OTP, no SMS.
 */

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const USERS_KEY = "uf.demo.users";
const SESSION_KEY = "uf.demo.session";

interface DemoUser {
  profile: DonorProfile;
  passwordHash: string;
}

async function hashPassword(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`ultra-food.demo::${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readUsers(): Record<string, DemoUser> {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) ?? "{}") as Record<string, DemoUser>;
  } catch {
    return {};
  }
}

function writeUsers(users: Record<string, DemoUser>) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function readSession(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

function writeSession(email: string | null) {
  if (email) localStorage.setItem(SESSION_KEY, email);
  else localStorage.removeItem(SESSION_KEY);
}

export function authMode(): "supabase" | "demo" {
  return isSupabaseConfigured() ? "supabase" : "demo";
}

function emptyProfile(email: string, displayName: string, countryIso: string, cityId: string, language: string): DonorProfile {
  return {
    id: crypto.randomUUID(),
    email,
    displayName,
    phone: "",
    countryIso,
    cityId,
    preferredLanguage: language,
    donorType: "",
    createdAt: new Date().toISOString(),
  };
}

/**
 * Supabase returns its own English sentences. Passing them straight to the UI
 * means the person reads "Invalid login credentials" in English, or, worse, the
 * generic "something went wrong" for a case we can name. These are the ones the
 * app can act on; anything else keeps its message and falls back to the generic
 * copy. Nothing here ever claims an account does not exist, because a password
 * endpoint cannot know that.
 */
function authErrorCode(message: string): string {
  if (/invalid login credentials/i.test(message)) return "INVALID_CREDENTIALS";
  if (/email not confirmed/i.test(message)) return "EMAIL_NOT_CONFIRMED";
  if (/user already registered/i.test(message)) return "EMAIL_TAKEN";
  if (/password should be at least/i.test(message)) return "SHORT_PASSWORD";
  if (/unable to validate email|invalid email/i.test(message)) return "INVALID_EMAIL";
  if (/rate limit|over_email_send_rate_limit/i.test(message)) return "RATE_LIMIT";
  return message;
}

export async function signUp(input: {
  email: string;
  password: string;
  displayName: string;
  countryIso: string;
  cityId: string;
  language: string;
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const client = getBrowserClient();

  if (client) {
    const { data, error } = await client.auth.signUp({
      email,
      password: input.password,
      options: {
        data: { display_name: input.displayName, locale: input.language },
        emailRedirectTo:
          typeof window === "undefined"
            ? undefined
            : `${window.location.origin}${BASE_PATH}/${input.language}/confirm/`,
      },
    });
    if (error) return { profile: null, error: authErrorCode(error.message) };

    // The profile row is created by the on_auth_user_created trigger.
    if (data.user && data.session) {
      const { error: profileError } = await client.from("profiles").upsert({
        id: data.user.id,
        email,
        display_name: input.displayName,
        preferred_language: input.language,
        is_donor: true,
      });
      if (profileError) return { profile: null, error: authErrorCode(profileError.message) };
      return { profile: await getProfile(), needsEmailConfirmation: false };
    }
    return { profile: null, needsEmailConfirmation: true };
  }

  const users = readUsers();
  if (users[email]) return { profile: null, error: "EMAIL_TAKEN" };
  const profile = emptyProfile(email, input.displayName, input.countryIso, input.cityId, input.language);
  users[email] = { profile, passwordHash: await hashPassword(input.password) };
  writeUsers(users);
  writeSession(email);
  return { profile };
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase();
  const client = getBrowserClient();

  if (client) {
    const { error } = await client.auth.signInWithPassword({ email: normalized, password });
    if (error) return { profile: null, error: authErrorCode(error.message) };
    return { profile: await getProfile() };
  }

  const users = readUsers();
  const user = users[normalized];
  if (!user) return { profile: null, error: "DEMO_NO_ACCOUNT" };
  const hash = await hashPassword(password);
  if (hash !== user.passwordHash) return { profile: null, error: "WRONG_PASSWORD" };
  writeSession(normalized);
  return { profile: user.profile };
}

export async function signOut(): Promise<void> {
  const client = getBrowserClient();
  if (client) {
    await client.auth.signOut();
    return;
  }
  writeSession(null);
}

export async function getProfile(): Promise<DonorProfile | null> {
  const client = getBrowserClient();
  if (client) {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return null;
    const { data } = await client.from("profiles").select("*").eq("id", userData.user.id).maybeSingle();
    if (!data) return null;
    return {
      id: data.id,
      email: data.email,
      displayName: data.display_name ?? "",
      phone: data.phone_e164 ?? "",
      countryIso: "",
      cityId: data.city_id ?? "",
      preferredLanguage: data.preferred_language ?? "",
      donorType: "",
      createdAt: data.created_at,
    };
  }

  const email = readSession();
  if (!email) return null;
  const users = readUsers();
  return users[email]?.profile ?? null;
}

export async function updateProfile(patch: Partial<DonorProfile>): Promise<AuthResult> {
  const client = getBrowserClient();

  if (client) {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) return { profile: null, error: "NO_SESSION" };
    const { error } = await client
      .from("profiles")
      .update({
        display_name: patch.displayName,
        phone_e164: patch.phone ? patch.phone : null,
        preferred_language: patch.preferredLanguage,
        city_id: patch.cityId || null,
      })
      .eq("id", userData.user.id);
    if (error) return { profile: null, error: error.message };
    return { profile: await getProfile() };
  }

  const email = readSession();
  if (!email) return { profile: null, error: "NO_SESSION" };
  const users = readUsers();
  const user = users[email];
  if (!user) return { profile: null, error: "NO_ACCOUNT" };
  const profile = { ...user.profile, ...patch, id: user.profile.id, email: user.profile.email };
  users[email] = { ...user, profile };
  writeUsers(users);
  return { profile };
}

/**
 * Password recovery. The link in the mail lands on the locale's reset page,
 * where supabase-js turns the recovery token into a session and the page calls
 * updatePassword().
 */
export async function requestPasswordReset(email: string, redirectTo: string): Promise<{ ok: boolean; error?: string }> {
  const normalized = email.trim().toLowerCase();
  const client = getBrowserClient();
  if (!client) return { ok: false, error: "NO_BACKEND" };
  const { error } = await client.auth.resetPasswordForEmail(normalized, { redirectTo });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updatePassword(password: string): Promise<{ ok: boolean; error?: string }> {
  const client = getBrowserClient();
  if (!client) return { ok: false, error: "NO_BACKEND" };
  const { error } = await client.auth.updateUser({ password });
  return error ? { ok: false, error: error.message } : { ok: true };
}
