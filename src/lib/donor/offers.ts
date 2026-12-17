import { getBrowserClient, OFFER_PHOTOS_BUCKET } from "@/lib/supabase/browser";
import type { FoodOffer } from "./types";

/**
 * Offers. The expiry window is never a constant: the caller passes the
 * max_hours_after_cooking of the country's food_safety_rules row for the
 * chosen category, and this module only does the arithmetic.
 */

const OFFERS_KEY = "uf.demo.offers";

export interface NewOfferInput {
  donorId: string;
  category: string;
  quantityMeals: number;
  notes: string;
  cookedAt: string;
  maxHoursAfterCooking: number;
  photoDataUrl: string | null;
  countryId: string;
  cityId: string;
  lat: number | null;
  lng: number | null;
  pickupHint: string;
}

export function computeExpiry(cookedAt: string, maxHoursAfterCooking: number): string {
  return new Date(new Date(cookedAt).getTime() + maxHoursAfterCooking * 3_600_000).toISOString();
}

function readLocal(): FoodOffer[] {
  try {
    return JSON.parse(localStorage.getItem(OFFERS_KEY) ?? "[]") as FoodOffer[];
  } catch {
    return [];
  }
}

function writeLocal(offers: FoodOffer[]) {
  localStorage.setItem(OFFERS_KEY, JSON.stringify(offers));
}

function withStatus(offer: FoodOffer): FoodOffer {
  if (offer.status === "published" && new Date(offer.expiresAt).getTime() < Date.now()) {
    return { ...offer, status: "expired" };
  }
  return offer;
}

export async function createOffer(input: NewOfferInput): Promise<{ offer: FoodOffer | null; error?: string }> {
  const expiresAt = computeExpiry(input.cookedAt, input.maxHoursAfterCooking);
  if (new Date(expiresAt).getTime() <= Date.now()) {
    return { offer: null, error: "WINDOW_PASSED" };
  }

  const client = getBrowserClient();

  if (client) {
    let photoUrl: string | null = null;
    if (input.photoDataUrl) {
      const blob = await (await fetch(input.photoDataUrl)).blob();
      const path = `${input.donorId}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await client.storage
        .from(OFFER_PHOTOS_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (uploadError) return { offer: null, error: uploadError.message };
      photoUrl = client.storage.from(OFFER_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;
    }

    const { data, error } = await client
      .from("food_offers")
      .insert({
        donor_id: input.donorId,
        category: input.category,
        quantity_meals: input.quantityMeals,
        notes: input.notes,
        cooked_at: input.cookedAt,
        expires_at: expiresAt,
        photo_url: photoUrl,
        country_id: input.countryId,
        city_id: input.cityId,
        lat: input.lat,
        lng: input.lng,
        pickup_hint: input.pickupHint || null,
        status: "published",
      })
      .select()
      .single();

    if (error) return { offer: null, error: error.message };
    return {
      offer: {
        id: data.id,
        donorId: data.donor_id,
        category: data.category,
        quantityMeals: data.quantity_meals,
        notes: data.notes ?? "",
        cookedAt: data.cooked_at,
        expiresAt: data.expires_at,
        photoDataUrl: data.photo_url,
        countryId: data.country_id,
        cityId: data.city_id,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        pickupHint: data.pickup_hint ?? "",
        status: data.status,
        createdAt: data.created_at,
      },
    };
  }

  const offer: FoodOffer = {
    id: crypto.randomUUID(),
    donorId: input.donorId,
    category: input.category,
    quantityMeals: input.quantityMeals,
    notes: input.notes,
    cookedAt: input.cookedAt,
    expiresAt,
    photoDataUrl: input.photoDataUrl,
    countryId: input.countryId,
    cityId: input.cityId,
    lat: input.lat,
    lng: input.lng,
    pickupHint: input.pickupHint,
    status: "published",
    createdAt: new Date().toISOString(),
  };
  const offers = readLocal();
  offers.unshift(offer);
  writeLocal(offers);
  return { offer };
}

export async function listOffers(donorId: string): Promise<FoodOffer[]> {
  const client = getBrowserClient();

  if (client) {
    const { data, error } = await client
      .from("food_offers")
      .select("*")
      .eq("donor_id", donorId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id,
      donorId: row.donor_id,
      category: row.category,
      quantityMeals: row.quantity_meals,
      notes: row.notes ?? "",
      cookedAt: row.cooked_at,
      expiresAt: row.expires_at,
      photoDataUrl: row.photo_url,
      countryId: row.country_id,
      cityId: row.city_id,
      lat: row.lat ?? null,
      lng: row.lng ?? null,
      pickupHint: row.pickup_hint ?? "",
      status: row.status,
      createdAt: row.created_at,
    })).map(withStatus);
  }

  return readLocal().filter((offer) => offer.donorId === donorId).map(withStatus);
}

export async function withdrawOffer(offerId: string): Promise<{ error?: string }> {
  const client = getBrowserClient();
  if (client) {
    const { error } = await client.from("food_offers").delete().eq("id", offerId);
    return error ? { error: error.message } : {};
  }
  writeLocal(readLocal().filter((offer) => offer.id !== offerId));
  return {};
}
