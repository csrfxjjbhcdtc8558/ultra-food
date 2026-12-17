"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getBrowserClient } from "@/lib/supabase/browser";

/**
 * Phone navigation. The top bar keeps the logo, the language switch and the
 * city; the destinations move to a fixed bar at the bottom, the way a phone app
 * does it. The admin item only exists for an admin, so a normal visitor gets
 * four items and no empty slot.
 */

type Item = { href: string; label: string; icon: "home" | "map" | "receivers" | "receiver" | "account" | "help" | "admin" };

const ICONS: Record<Item["icon"], string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  map: "M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4m0 0v13m6-10.5v13",
  receivers: "M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11.5a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5M20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4M15.5 4.2a3.75 3.75 0 0 1 0 7.1",
  receiver: "M4 6h16v9H7l-3 3z",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M5 21a7 7 0 0 1 14 0",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1 1-1.1 1.7v.4M12 17h.01",
  admin: "M12 3 4 6v5c0 4.4 3.1 8.3 8 10 4.9-1.7 8-5.6 8-10V6z",
};

export function BottomNav({
  locale,
  labels,
}: {
  locale: string;
  labels: { home: string; map: string; receivers: string; receiver: string; account: string; help: string; admin: string };
}) {
  const pathname = usePathname() ?? "";
  const normalized = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let alive = true;
    const client = getBrowserClient();
    if (!client) return;
    void Promise.resolve(client.rpc("is_super_admin"))
      .then(({ data }: { data: boolean | null }) => {
        if (alive) setIsAdmin(Boolean(data));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const items: Item[] = [
    { href: `/${locale}`, label: labels.home, icon: "home" },
    { href: `/${locale}/map/`, label: labels.map, icon: "map" },
    { href: `/${locale}/receivers`, label: labels.receivers, icon: "receivers" },
    { href: `/${locale}/receiver/`, label: labels.receiver, icon: "receiver" },
    { href: `/${locale}/account/`, label: labels.account, icon: "account" },
    { href: `/${locale}/support/`, label: labels.help, icon: "help" },
  ];
  if (isAdmin) items.push({ href: `/${locale}/admin`, label: labels.admin, icon: "admin" });

  return (
    <nav className="bottom-nav" aria-label={labels.home}>
      {items.map((item) => {
        const target = item.href.endsWith("/") ? item.href.slice(0, -1) : item.href;
        const active = normalized === target;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="bottom-nav__item"
            aria-current={active ? "page" : undefined}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={ICONS[item.icon]} />
              </svg>
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
