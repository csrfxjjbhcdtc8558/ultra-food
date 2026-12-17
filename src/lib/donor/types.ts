export type DonorType = "restaurant" | "hotel" | "bakery" | "grocery" | "caterer" | "farm" | "market" | "wholesaler" | "dairy" | "community_kitchen";

export interface DonorProfile {
  id: string;
  email: string;
  displayName: string;
  /** Optional. Never an identity in v1: sign-in is email only. */
  phone: string;
  countryIso: string;
  cityId: string;
  preferredLanguage: string;
  donorType: DonorType | "";
  createdAt: string;
}

export type OfferStatus = "published" | "claimed" | "collected" | "expired";

export interface FoodOffer {
  id: string;
  donorId: string;
  category: string;
  quantityMeals: number;
  notes: string;
  /** ISO strings. Stored UTC, rendered in the country timezone. */
  cookedAt: string;
  expiresAt: string;
  photoDataUrl: string | null;
  countryId: string;
  cityId: string;
  /** Pickup point, chosen on the map. Null for offers posted before 0017. */
  lat: number | null;
  lng: number | null;
  pickupHint: string;
  status: OfferStatus;
  createdAt: string;
}

export interface AuthResult {
  profile: DonorProfile | null;
  error?: string;
  needsEmailConfirmation?: boolean;
}
