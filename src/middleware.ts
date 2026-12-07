import { NextResponse, type NextRequest } from "next/server";

import { publicUrl } from "@/lib/manufacturer/public-url";

/**
 * Handoff catch-all.
 *
 * Cookie-blocked browsers (third-party iframe previews) cannot carry the
 * session cookie, so they arrive at a guarded page with a single-use `?kt=`
 * nonce. Middleware runs before rendering and can rewrite the request to the
 * handoff route handler, which is the only place able to *write* cookies.
 *
 * Keeping this here — instead of inside a Server Component — is what makes the
 * reference "?kt=" design work: the cookie is set on a real HTTP response.
 */
export function middleware(request: NextRequest) {
  const { searchParams, pathname } = request.nextUrl;
  const nonce = searchParams.get("kt");

  if (!nonce) return NextResponse.next();

  // Already the handoff endpoint → let it run.
  if (pathname.startsWith("/api/manufacturer/auth/handoff")) return NextResponse.next();

  /**
   * Build the redirect on the PUBLIC origin. `request.url` carries the bind
   * address (0.0.0.0) in standalone deployments, and redirecting a browser
   * there yields "site temporarily unavailable".
   */
  const base = publicUrl("/api/manufacturer/auth/handoff", request);
  const target = new URL(base);
  target.searchParams.set("kt", nonce);
  target.searchParams.set("next", pathname);

  const response = NextResponse.redirect(target);
  // Never let a nonce end up in a cache.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: ["/uretici/:path*"],
};
