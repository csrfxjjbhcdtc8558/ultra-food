export type ReceiverStatus = "pending" | "verified" | "rejected";
export type ClaimStatus = "claimed" | "picked_up" | "cancelled";

export interface ReceiverDocument {
  key: string;
  fileName: string;
  /** Image preview only, so a demo can show what was attached. */
  previewDataUrl: string | null;
  uploadedAt: string;
}

export interface ReceiverProfile {
  profileId: string;
  receiverTypeKey: string;
  orgName: string;
  countryId: string;
  cityId: string;
  status: ReceiverStatus;
  submittedAt: string;
  verifiedAt: string | null;
  rejectionReason: string | null;
  /** null when the caller is not allowed to know (a plain receiver). */
  emailConfirmed?: boolean | null;
  documents: ReceiverDocument[];
}

export interface Claim {
  id: string;
  offerId: string;
  receiverId: string;
  status: ClaimStatus;
  claimedAt: string;
  pickedUpAt: string | null;
}

export interface ClaimWithOffer extends Claim {
  category: string;
  quantityMeals: number;
  expiresAt: string;
}

export interface AvailableOffer {
  id: string;
  category: string;
  quantityMeals: number;
  notes: string;
  photo: string | null;
  expiresAt: string;
  donorName: string;
  donorId: string;
  lat: number | null;
  lng: number | null;
  pickupHint: string;
}
