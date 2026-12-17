"use client";

import { useEffect } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Demo data for the open demo build (the one built without Supabase keys).
 *
 * It writes the same localStorage shapes the app already reads, so the demo
 * behaves like a used app on first open: offers to browse, a verified receiver
 * who can claim, a pending receiver for the admin console, and one claim
 * already made. Nothing here runs against a real project.
 */
const SEEDED_KEY = "uf.demo.seeded.v1";

export const DEMO_ACCOUNTS = {
  receiver: { email: "receiver@demo.local", password: "demo1234" },
  donor: { email: "donor@demo.local", password: "demo1234" },
};

/**
 * sha256("ultra-food.demo::demo1234") in hex, the same hash the demo auth uses.
 * Hardcoded so seeding is synchronous: sibling components read this storage in
 * their own mount effects and must find the data already there.
 */
const DEMO_PASSWORD_HASH = "b66ed251436b011206b2cb717fe384dd8625bc7db56a180076d8e0c6e7964717";

export function DemoSeed({ cityId, countryId }: { cityId: string; countryId: string }) {
  useEffect(() => {
    if (getBrowserClient()) return;
    if (localStorage.getItem(SEEDED_KEY)) return;

    {
      const now = Date.now();
      const hours = (n: number) => new Date(now + n * 3_600_000).toISOString();
      const ago = (n: number) => new Date(now - n * 60_000).toISOString();

      const donorA = "demo-donor-nile";
      const donorB = "demo-donor-bakery";
      const receiverId = "demo-receiver-rahma";
      const pendingId = "demo-receiver-orphanage";
      const passwordHash = DEMO_PASSWORD_HASH;

      const profile = (id: string, email: string, displayName: string) => ({
        id,
        email,
        displayName,
        phone: "",
        countryIso: "",
        cityId,
        preferredLanguage: "ar",
        donorType: "",
        createdAt: ago(60 * 24 * 12),
      });

      const users = {
        [DEMO_ACCOUNTS.receiver.email]: { profile: profile(receiverId, DEMO_ACCOUNTS.receiver.email, "جمعية الرحمة"), passwordHash },
        [DEMO_ACCOUNTS.donor.email]: { profile: profile(donorA, DEMO_ACCOUNTS.donor.email, "مطعم النيل"), passwordHash },
        "bakery@demo.local": { profile: profile(donorB, "bakery@demo.local", "مخبز الصباح"), passwordHash },
      };

      const offers = [
        {
          id: "demo-offer-1", donorId: donorA, category: "cooked_meal", quantityMeals: 24,
          notes: "أرز وخضار ولحمة، معبأ في علب مقفولة.", cookedAt: ago(40), expiresAt: hours(3),
          photoDataUrl: null, countryId, cityId, status: "published", createdAt: ago(35),
        },
        {
          id: "demo-offer-2", donorId: donorB, category: "bakery", quantityMeals: 60,
          notes: "عيش فينو وكرواسون من إنتاج النهارده.", cookedAt: ago(180), expiresAt: hours(6),
          photoDataUrl: null, countryId, cityId, status: "published", createdAt: ago(170),
          lat: 30.0626, lng: 31.2497, pickupHint: "مخبز الصباح - شارع الجيش، العتبة",
        },
        {
          id: "demo-offer-3", donorId: donorA, category: "produce", quantityMeals: 15,
          notes: "خضار وفاكهة سليمة، مش تالفة.", cookedAt: ago(90), expiresAt: hours(10),
          photoDataUrl: null, countryId, cityId, status: "published", createdAt: ago(80),
          lat: 30.0459, lng: 31.2243, pickupHint: "سوق الخضار - الزمالك",
        },
      ];

      const receivers = {
        [receiverId]: {
          profileId: receiverId, receiverTypeKey: "association", orgName: "جمعية الرحمة",
          countryId, cityId, status: "verified", submittedAt: ago(60 * 24 * 9),
          verifiedAt: ago(60 * 24 * 8), rejectionReason: null, documents: [],
        },
        [pendingId]: {
          profileId: pendingId, receiverTypeKey: "orphanage", orgName: "دار الأيتام - طلب جديد",
          countryId, cityId, status: "pending", submittedAt: ago(90),
          verifiedAt: null, rejectionReason: null, documents: [],
        },
      };

      const claims = [
        {
          id: "demo-claim-1", offerId: "demo-offer-2", receiverId, status: "claimed",
          claimedAt: ago(25), pickedUpAt: null,
        },
      ];

      localStorage.setItem("uf.demo.users", JSON.stringify(users));
      localStorage.setItem("uf.demo.offers", JSON.stringify(offers));
      localStorage.setItem("uf.demo.receivers", JSON.stringify(receivers));
      localStorage.setItem("uf.demo.claims", JSON.stringify(claims));

      // One support ticket waiting in the admin inbox and one already answered,
      // so both halves of the Help page have something to show on first open.
      if (!localStorage.getItem("uf.demo.support.seeded.v1")) {
        const tickets = [
          {
            id: "UF-DEMO24", reference: "UF-DEMO24", name: "مطعم النيل", contact: "0100 123 4567",
            topic: "offer", body: "نشرت عرض مخبوزات والوقت المسموح ظهر ٢٤ ساعة، عايز أتأكد إن الرقم ده بيتحسب من قواعد الدولة.",
            locale: "ar", status: "open", adminReply: null, repliedAt: null,
            createdAt: ago(35), cityId, countryId,
          },
          {
            id: "UF-DEMO11", reference: "UF-DEMO11", name: "جمعية الرحمة", contact: "rahma@demo.local",
            topic: "claim", body: "الحجز كان بيقول إن العرض مقفول، وطلع إني كنت لسه مستنية التوثيق.",
            locale: "ar", status: "resolved",
            adminReply: "التوثيق اتفعل خلاص، وجربتي تحجزي تاني والعرض ظهر عندك. أي مشكلة تانية ابعتلنا هنا.",
            repliedAt: ago(50), createdAt: ago(120), cityId, countryId,
          },
        ];
        localStorage.setItem("uf.demo.support", JSON.stringify(tickets));
        localStorage.setItem("uf.demo.support.seeded.v1", "1");
      }

      localStorage.setItem(SEEDED_KEY, "1");
    }
  }, [cityId, countryId]);

  return null;
}
