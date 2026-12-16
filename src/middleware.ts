import { NextResponse, type NextRequest } from "next/server";

/**
 * The locale lives in the URL, so every screen is linkable and shareable in its
 * own language and direction. This middleware only echoes the path segment to
 * the root layout (which owns <html lang dir>); it deliberately does not hold a
 * list of languages, because that list is the translation files themselves.
 */
const LOCALE_SEGMENT = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/").filter(Boolean)[0];
  const locale = first && LOCALE_SEGMENT.test(first) ? first : "";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-uf-path", pathname);
  if (locale) requestHeaders.set("x-uf-locale", locale);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (locale) {
    response.cookies.set("uf_locale", locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico|txt|xml)$).*)"],
};
