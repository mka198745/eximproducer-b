import { NextResponse } from "next/server";
import { publicUrl } from "@/lib/manufacturer/public-url";
import {
  SESSION_COOKIE,
  consumeHandoffNonce,
  createSession,
  csrfCookieOptions,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
  hintCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { createCsrfToken } from "@/lib/manufacturer/security";

/**
 * Server-side handoff: `?kt=` → real cookie session → redirect into the panel.
 *
 * This is a Route Handler (not a page) because cookies can only be written on a
 * real HTTP response. A single-use nonce is consumed here, the session cookie
 * is set, and the browser is sent to the panel *without* the nonce in the URL.
 *
 * Redirects use the public origin, never `request.url` — the server binds to
 * 0.0.0.0, which is not a host a browser can load.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nonce = url.searchParams.get("kt");
  const nextPath = url.searchParams.get("next") ?? "/uretici/panel/genel-bakis";

  // Only allow same-site redirect targets.
  const target = nextPath.startsWith("/") ? nextPath : "/uretici/panel/genel-bakis";

  if (!nonce) {
    return NextResponse.redirect(publicUrl("/uretici/giris", request), 307);
  }

  const claimed = consumeHandoffNonce(nonce);
  if (!claimed) {
    return NextResponse.redirect(publicUrl("/uretici/giris", request), 307);
  }

  const session = createSession({
    userId: claimed.userId,
    organizationId: claimed.organizationId,
    request,
  });
  const csrfToken = createCsrfToken();

  const response = NextResponse.redirect(publicUrl(target, request), 307);
  response.cookies.set(
    SESSION_COOKIE,
    session.token,
    sessionCookieOptions(new Date(session.expiresAt), request),
  )
  response.cookies.set(
    "eximera_mp_csrf",
    csrfToken,
    csrfCookieOptions(new Date(session.expiresAt), request),
  );
    // Readable marker (holds no secret) so the UI can detect a dropped cookie.
    response.cookies.set(
      SESSION_HINT_COOKIE,
      SESSION_HINT_VALUE,
      hintCookieOptions(new Date(session.expiresAt), request),
    );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
