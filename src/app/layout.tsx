import { headers } from "next/headers";
import type { ReactNode } from "react";
import { directionFor, getDefaultLocale } from "@/i18n/config";
import "./globals.css";

/**
 * The root layout owns <html lang dir>. The locale comes from the URL segment
 * that middleware echoes here, so the document is born in the right direction
 * and nothing has to flip after hydration.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const locale = requestHeaders.get("x-uf-locale") || getDefaultLocale();
  const dir = directionFor(locale);

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
