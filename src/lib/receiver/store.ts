import { getBrowserClient, OFFER_PHOTOS_BUCKET } from "@/lib/supabase/browser";
import type { AvailableOffer, Claim, ClaimWithOffer, ReceiverDocument, ReceiverProfile, ReceiverStatus } from "./types";

/**
 * Receiver side. The same rules the database enforces in 0009 are checked here
 * first, so the UI gives a clear message instead of a raw error: a receiver
 * claims only in their own city, only once verified, never their own offer,
 * and only while the offer is published and not expired.
 */

const RECEIVERS_KEY = "uf.demo.receivers";
const CLAIMS_KEY = "uf.demo.claims";
const DOCUMENTS_BUCKET = "receiver-documents";

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

function readReceivers(): Record<string, ReceiverProfile> {
  return read<Record<string, ReceiverProfile>>(RECEIVERS_KEY, {});
}

export async function getReceiver(profileId: string): Promise<ReceiverProfile | null> {
  const client = getBrowserClient();

  if (client) {
    const { data } = await client.from("receiver_profiles").select("*").eq("profile_id", profileId).maybeSingle();
    if (!data) return null;
    const { data: documents } = await client.from("receiver_documents").select("*").eq("profile_id", profileId);
    return {
      profileId: data.profile_id,
      receiverTypeKey: data.receiver_type_key,
      orgName: data.org_name,
      countryId: data.country_id,
      cityId: data.city_id,
      status: data.status,
      submittedAt: data.submitted_at,
      verifiedAt: data.verified_at,
      rejectionReason: data.rejection_reason,
      documents: (documents ?? []).map((row) => ({
        key: row.document_key,
        fileName: row.file_path.split("/").pop() ?? row.document_key,
        previewDataUrl: null,
        uploadedAt: row.uploaded_at,
      })),
    };
  }

  return readReceivers()[profileId] ?? null;
}

export async function submitReceiver(input: {
  profileId: string;
  receiverTypeKey: string;
  orgName: string;
  countryId: string;
  cityId: string;
  documents: ReceiverDocument[];
}): Promise<{ receiver: ReceiverProfile | null; error?: string }> {
  const client = getBrowserClient();

  if (client) {
    const { error } = await client.from("receiver_profiles").upsert({
      profile_id: input.profileId,
      receiver_type_key: input.receiverTypeKey,
      org_name: input.orgName,
      country_id: input.countryId,
      city_id: input.cityId,
      status: "pending",
    });
    if (error) return { receiver: null, error: error.message };
    return { receiver: await getReceiver(input.profileId) };
  }

  const existing = readReceivers()[input.profileId];
  const receiver: ReceiverProfile = {
    profileId: input.profileId,
    receiverTypeKey: input.receiverTypeKey,
    orgName: input.orgName,
    countryId: input.countryId,
    cityId: input.cityId,
    status: "pending",
    submittedAt: existing?.submittedAt ?? new Date().toISOString(),
    verifiedAt: null,
    rejectionReason: null,
    documents: input.documents,
  };
  const all = readReceivers();
  all[input.profileId] = receiver;
  write(RECEIVERS_KEY, all);
  return { receiver };
}

export async function listReceiversForReview(cityId: string): Promise<ReceiverProfile[]> {
  const client = getBrowserClient();

  if (client) {
    // A global admin reviews every city; a city or country admin reviews the
    // console's current city, which is the same scope RLS gives them anyway.
    const { data: isGlobal } = await client.rpc("is_super_admin");
    let query = client.from("receiver_profiles").select("*").order("submitted_at");
    if (!isGlobal) query = query.eq("city_id", cityId);
    const { data } = await query;

    // Whether the account behind each row has confirmed its email. The flag
    // lives in auth.users; the function returns it only for rows this admin can
    // already see.
    const { data: confirmations } = await client.rpc("receiver_confirmations");
    const confirmed = new Map<string, boolean>(
      ((confirmations ?? []) as Array<{ profile_id: string; email_confirmed: boolean }>).map((row) => [
        row.profile_id,
        row.email_confirmed,
      ]),
    );

    return (data ?? []).map((row) => ({
      profileId: row.profile_id,
      receiverTypeKey: row.receiver_type_key,
      orgName: row.org_name,
      countryId: row.country_id,
      cityId: row.city_id,
      status: row.status,
      submittedAt: row.submitted_at,
      verifiedAt: row.verified_at,
      rejectionReason: row.rejection_reason,
      emailConfirmed: confirmed.get(row.profile_id) ?? null,
      documents: [],
    }));
  }

  return Object.values(readReceivers())
    .filter((receiver) => receiver.cityId === cityId)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
}

export async function setReceiverStatus(
  profileId: string,
  status: ReceiverStatus,
  reason?: string,
): Promise<{ error?: string }> {
  const client = getBrowserClient();

  if (client) {
    // verified_by is the audit trail: which admin signed off on this receiver.
    const { data: auth } = await client.auth.getUser();
    const { error } = await client
      .from("receiver_profiles")
      .update({
        status,
        verified_at: status === "verified" ? new Date().toISOString() : null,
        verified_by: status === "verified" ? auth?.user?.id ?? null : null,
        rejection_reason: reason ?? null,
      })
      .eq("profile_id", profileId);
    return error ? { error: error.message } : {};
  }

  const all = readReceivers();
  const receiver = all[profileId];
  if (!receiver) return { error: "NOT_FOUND" };
  all[profileId] = {
    ...receiver,
    status,
    verifiedAt: status === "verified" ? new Date().toISOString() : null,
    rejectionReason: reason ?? null,
  };
  write(RECEIVERS_KEY, all);
  return {};
}

export async function browseOffers(cityId: string, selfId: string): Promise<AvailableOffer[]> {
  const client = getBrowserClient();

  if (client) {
    const { data } = await client
      .from("food_offers")
      .select("id, category, quantity_meals, notes, photo_url, expires_at, donor_id, lat, lng, pickup_hint, profiles(display_name)")
      .eq("city_id", cityId)
      .eq("status", "published")
      .gt("expires_at", new Date().toISOString())
      .order("expires_at");
    return (data ?? [])
      .filter((row) => row.donor_id !== selfId)
      .map((row) => ({
        id: row.id,
        category: row.category,
        quantityMeals: row.quantity_meals,
        notes: row.notes ?? "",
        photo: row.photo_url,
        expiresAt: row.expires_at,
        donorId: row.donor_id,
        lat: (row as { lat?: number | null }).lat ?? null,
        lng: (row as { lng?: number | null }).lng ?? null,
        pickupHint: (row as { pickup_hint?: string | null }).pickup_hint ?? "",
        donorName: (row as { profiles?: { display_name?: string } }).profiles?.display_name ?? "",
      }));
  }

  const offers = read<Array<Record<string, unknown>>>("uf.demo.offers", []);
  const users = read<Record<string, { profile: { id: string; displayName: string } }>>("uf.demo.users", {});
  const nameById = new Map(Object.values(users).map((user) => [user.profile.id, user.profile.displayName]));

  return offers
    .filter(
      (offer) =>
        offer.cityId === cityId &&
        offer.status === "published" &&
        offer.donorId !== selfId &&
        new Date(String(offer.expiresAt)).getTime() > Date.now(),
    )
    .map((offer) => ({
      id: String(offer.id),
      category: String(offer.category),
      quantityMeals: Number(offer.quantityMeals),
      notes: String(offer.notes ?? ""),
      photo: (offer.photoDataUrl as string | null) ?? null,
      expiresAt: String(offer.expiresAt),
      donorId: String(offer.donorId),
      donorName: nameById.get(String(offer.donorId)) ?? "",
      lat: typeof offer.lat === "number" ? offer.lat : null,
      lng: typeof offer.lng === "number" ? offer.lng : null,
      pickupHint: String(offer.pickupHint ?? ""),
    }))
    .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
}

export async function claimOffer(offerId: string, receiverId: string): Promise<{ claim: Claim | null; error?: string }> {
  const client = getBrowserClient();

  if (client) {
    const { data, error } = await client.rpc("claim_offer", { target_offer: offerId });
    if (error) return { claim: null, error: error.message };
    return {
      claim: {
        id: String(data),
        offerId,
        receiverId,
        status: "claimed",
        claimedAt: new Date().toISOString(),
        pickedUpAt: null,
      },
    };
  }

  const receiver = readReceivers()[receiverId];
  if (!receiver) return { claim: null, error: "NOT_A_RECEIVER" };
  if (receiver.status !== "verified") return { claim: null, error: "RECEIVER_NOT_VERIFIED" };

  const offers = read<Array<Record<string, unknown>>>("uf.demo.offers", []);
  const offer = offers.find((row) => row.id === offerId);
  if (!offer) return { claim: null, error: "OFFER_NOT_FOUND" };
  if (offer.status !== "published") return { claim: null, error: "OFFER_NOT_AVAILABLE" };
  if (new Date(String(offer.expiresAt)).getTime() <= Date.now()) return { claim: null, error: "OFFER_EXPIRED" };
  if (offer.donorId === receiverId) return { claim: null, error: "OWN_OFFER" };
  if (offer.cityId !== receiver.cityId) return { claim: null, error: "OUTSIDE_CITY" };

  const claims = read<Claim[]>(CLAIMS_KEY, []);
  if (claims.some((claim) => claim.offerId === offerId && claim.status !== "cancelled")) {
    return { claim: null, error: "OFFER_NOT_AVAILABLE" };
  }

  const claim: Claim = {
    id: crypto.randomUUID(),
    offerId,
    receiverId,
    status: "claimed",
    claimedAt: new Date().toISOString(),
    pickedUpAt: null,
  };
  claims.unshift(claim);
  write(CLAIMS_KEY, claims);

  offer.status = "claimed";
  write("uf.demo.offers", offers);
  return { claim };
}

export async function myClaims(receiverId: string): Promise<ClaimWithOffer[]> {
  const client = getBrowserClient();
  if (client) {
    const { data } = await client
      .from("offer_claims")
      .select("*, food_offers(category, quantity_meals, expires_at)")
      .eq("receiver_id", receiverId)
      .order("claimed_at", { ascending: false });
    return (data ?? []).map((row) => {
      const offer = (row as { food_offers?: { category?: string; quantity_meals?: number; expires_at?: string } }).food_offers;
      return {
        id: row.id,
        offerId: row.offer_id,
        receiverId: row.receiver_id,
        status: row.status,
        claimedAt: row.claimed_at,
        pickedUpAt: row.picked_up_at,
        category: offer?.category ?? "",
        quantityMeals: offer?.quantity_meals ?? 0,
        expiresAt: offer?.expires_at ?? "",
      };
    });
  }

  const offers = read<Array<Record<string, unknown>>>("uf.demo.offers", []);
  return read<Claim[]>(CLAIMS_KEY, [])
    .filter((claim) => claim.receiverId === receiverId)
    .map((claim) => {
      const offer = offers.find((row) => row.id === claim.offerId);
      return {
        ...claim,
        category: String(offer?.category ?? ""),
        quantityMeals: Number(offer?.quantityMeals ?? 0),
        expiresAt: String(offer?.expiresAt ?? ""),
      };
    });
}

export async function confirmPickup(claimId: string): Promise<{ error?: string }> {
  const client = getBrowserClient();
  if (client) {
    const { error } = await client.rpc("confirm_pickup", { target_claim: claimId });
    return error ? { error: error.message } : {};
  }

  const claims = read<Claim[]>(CLAIMS_KEY, []);
  const claim = claims.find((row) => row.id === claimId);
  if (!claim) return { error: "CLAIM_NOT_FOUND" };
  claim.status = "picked_up";
  claim.pickedUpAt = new Date().toISOString();
  write(CLAIMS_KEY, claims);

  const offers = read<Array<Record<string, unknown>>>("uf.demo.offers", []);
  const offer = offers.find((row) => row.id === claim.offerId);
  if (offer) {
    offer.status = "collected";
    write("uf.demo.offers", offers);
  }
  return {};
}

/** Donor view: who claimed this offer. */
export async function claimForOffer(offerId: string): Promise<{ claim: Claim; orgName: string } | null> {
  const client = getBrowserClient();
  if (client) {
    const { data } = await client
      .from("offer_claims")
      .select("*")
      .eq("offer_id", offerId)
      .neq("status", "cancelled")
      .maybeSingle();
    if (!data) return null;

    // Two queries rather than an embedded select: offer_claims.receiver_id
    // points at profiles, not at receiver_profiles, so PostgREST cannot resolve
    // the embed and would return nothing.
    const { data: receiverRow } = await client
      .from("receiver_profiles")
      .select("org_name")
      .eq("profile_id", data.receiver_id)
      .maybeSingle();

    return {
      claim: {
        id: data.id,
        offerId: data.offer_id,
        receiverId: data.receiver_id,
        status: data.status,
        claimedAt: data.claimed_at,
        pickedUpAt: data.picked_up_at,
      },
      orgName: receiverRow?.org_name ?? "",
    };
  }

  const claim = read<Claim[]>(CLAIMS_KEY, []).find((row) => row.offerId === offerId && row.status !== "cancelled");
  if (!claim) return null;
  const receiver = readReceivers()[claim.receiverId];
  return { claim, orgName: receiver?.orgName ?? "" };
}

export { DOCUMENTS_BUCKET, OFFER_PHOTOS_BUCKET };
