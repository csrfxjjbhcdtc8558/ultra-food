"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Client-side so the active item follows the URL in a static export, where no
 * server sees the request path.
 */
export function NavLinks({ items }: { items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname() ?? "";
  const normalized = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;

  return (
    <nav className="nav">
      {items.map((item) => {
        const target = item.href.endsWith("/") ? item.href.slice(0, -1) : item.href;
        return (
          <Link key={item.href} href={item.href} aria-current={normalized === target ? "page" : undefined}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
