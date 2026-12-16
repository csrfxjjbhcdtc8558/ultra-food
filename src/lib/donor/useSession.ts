"use client";

import { useEffect, useState } from "react";
import { getProfile } from "./auth";
import type { DonorProfile } from "./types";

export function useSession() {
  const [profile, setProfile] = useState<DonorProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getProfile()
      .then((result) => {
        if (alive) setProfile(result);
      })
      .catch(() => {
        if (alive) setProfile(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { profile, loading, setProfile };
}
