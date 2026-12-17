import { getBrowserClient } from "@/lib/supabase/browser";
import type { NewTicket, SupportTicket, SupportTopic } from "./types";

/**
 * Support tickets. The same shape works against Supabase and against the open
 * demo build, which keeps its tickets in localStorage.
 *
 * A ticket can be opened without an account, so the way back to it is the
 * reference code: the page remembers the codes it created on this device and
 * looks each one up (the database function does the same lookup for anyone who
 * types the code on another device).
 */

const DEMO_KEY = "uf.demo.support";
const REFS_KEY = "uf.support.refs";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the ticket itself is already saved server side */
  }
}

export function makeReference(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  const code = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  return `UF-${code}`;
}

function rememberReference(reference: string) {
  const refs = read<string[]>(REFS_KEY, []);
  if (!refs.includes(reference)) write(REFS_KEY, [reference, ...refs].slice(0, 20));
}

function readDemo(): SupportTicket[] {
  return read<SupportTicket[]>(DEMO_KEY, []);
}

function mapRow(row: Record<string, unknown>): SupportTicket {
  return {
    id: String(row.id),
    reference: String(row.reference),
    name: String(row.name),
    contact: String(row.contact),
    topic: (row.topic as SupportTopic) ?? "other",
    body: String(row.body),
    locale: String(row.locale ?? "ar"),
    status: row.status === "resolved" ? "resolved" : "open",
    adminReply: (row.admin_reply as string | null) ?? null,
    repliedAt: (row.replied_at as string | null) ?? null,
    createdAt: String(row.created_at),
    cityId: (row.city_id as string | null) ?? null,
    countryId: (row.country_id as string | null) ?? null,
  };
}

export async function createTicket(input: NewTicket): Promise<{ ticket?: SupportTicket; error?: string }> {
  const reference = makeReference();
  const client = getBrowserClient();

  if (client) {
    let profileId: string | null = null;
    try {
      const { data } = await client.auth.getUser();
      profileId = data?.user?.id ?? null;
    } catch {
      profileId = null;
    }

    // No .select() on purpose: a ticket opened without an account may not read
    // its own row back through RLS, so the client builds the ticket it sent.
    const { error } = await client.from("support_tickets").insert({
      reference,
      name: input.name.trim(),
      contact: input.contact.trim(),
      topic: input.topic,
      body: input.body.trim(),
      locale: input.locale,
      profile_id: profileId,
      country_id: input.countryId,
      city_id: input.cityId,
    });
    if (error) return { error: error.message };
    rememberReference(reference);
    return {
      ticket: {
        id: reference,
        reference,
        name: input.name.trim(),
        contact: input.contact.trim(),
        topic: input.topic,
        body: input.body.trim(),
        locale: input.locale,
        status: "open",
        adminReply: null,
        repliedAt: null,
        createdAt: new Date().toISOString(),
        cityId: input.cityId,
        countryId: input.countryId,
      },
    };
  }

  const ticket: SupportTicket = {
    id: reference,
    reference,
    name: input.name.trim(),
    contact: input.contact.trim(),
    topic: input.topic,
    body: input.body.trim(),
    locale: input.locale,
    status: "open",
    adminReply: null,
    repliedAt: null,
    createdAt: new Date().toISOString(),
    cityId: input.cityId,
    countryId: input.countryId,
  };
  write(DEMO_KEY, [ticket, ...readDemo()]);
  rememberReference(reference);
  return { ticket };
}

export async function getTicketByReference(reference: string): Promise<SupportTicket | null> {
  const client = getBrowserClient();

  if (client) {
    const { data, error } = await client.rpc("support_ticket_by_reference", { ticket_ref: reference });
    if (error || !data) return null;
    const rows = Array.isArray(data) ? data : [data];
    return rows.length > 0 ? mapRow(rows[0] as Record<string, unknown>) : null;
  }

  return readDemo().find((ticket) => ticket.reference === reference) ?? null;
}

/** The tickets this device opened, newest first. */
export async function listMyTickets(): Promise<SupportTicket[]> {
  const refs = read<string[]>(REFS_KEY, []);
  if (refs.length === 0) return [];
  const found = await Promise.all(refs.slice(0, 10).map((reference) => getTicketByReference(reference)));
  return found.filter((ticket): ticket is SupportTicket => ticket !== null);
}

/** Everything the current admin may answer. RLS narrows it to their scope. */
export async function listTicketsForAdmin(cityId: string): Promise<SupportTicket[]> {
  const client = getBrowserClient();

  if (client) {
    const { data, error } = await client
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return [];
    return (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
  }

  return readDemo()
    .filter((ticket) => !ticket.cityId || ticket.cityId === cityId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function answerTicket(
  id: string,
  reply: string,
  status: "open" | "resolved",
): Promise<{ error?: string }> {
  const client = getBrowserClient();

  if (client) {
    let adminId: string | null = null;
    try {
      const { data } = await client.auth.getUser();
      adminId = data?.user?.id ?? null;
    } catch {
      adminId = null;
    }
    const { error } = await client
      .from("support_tickets")
      .update({
        admin_reply: reply.trim() || null,
        replied_at: reply.trim() ? new Date().toISOString() : null,
        replied_by: reply.trim() ? adminId : null,
        status,
      })
      .eq("id", id);
    return error ? { error: error.message } : {};
  }

  const all = readDemo();
  const next = all.map((ticket) =>
    ticket.id === id
      ? {
          ...ticket,
          adminReply: reply.trim() || null,
          repliedAt: reply.trim() ? new Date().toISOString() : null,
          status,
        }
      : ticket,
  );
  write(DEMO_KEY, next);
  return {};
}
