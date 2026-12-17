export type SupportStatus = "open" | "resolved";
export type SupportTopic = "account" | "claim" | "offer" | "other";

export type SupportTicket = {
  id: string;
  reference: string;
  name: string;
  contact: string;
  topic: SupportTopic;
  body: string;
  locale: string;
  status: SupportStatus;
  adminReply: string | null;
  repliedAt: string | null;
  createdAt: string;
  cityId: string | null;
  countryId: string | null;
};

export type NewTicket = {
  name: string;
  contact: string;
  topic: SupportTopic;
  body: string;
  locale: string;
  countryId: string | null;
  cityId: string | null;
};
