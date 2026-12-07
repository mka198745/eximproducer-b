import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  consumeHandoffNonce,
  createSession,
  csrfCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { createCsrfToken } from "@/lib/manufacturer/security";

/**
 * Server-side handoff: `?kt=` → real cookie session → redirect into the panel.
 *
 * This is a Route Handler (not a page) because cookies can only be written on a
 * real HTTP response. A single-use nonce is consumed here, the session cookie
 * is set, and the browser is sent to the panel *without* the nonce in the URL.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const nonce = url.searchParams.get("kt");
  const target = url.searchParams.get("next") ?? "/uretici/panel/genel-bakis";

  const loginRedirect = NextResponse.redirect(new URL("/uretici/giris", url.origin));
  if (!nonce) return loginRedirect;

  const claimed = consumeHandoffNonce(nonce);
  if (!claimed) return loginRedirect;

  const session = createSession({
    userId: claimed.userId,
    organizationId: claimed.organizationId,
    request,
  });
  const csrfToken = createCsrfToken();

  const response = NextResponse.redirect(new URL(target, url.origin));
  response.cookies.set(
    SESSION_COOKIE,
    session.token,
    sessionCookieOptions(new Date(session.expiresAt), request),
  );
  response.cookies.set(
    "eximera_mp_csrf",
    csrfToken,
    csrfCookieOptions(new Date(session.expiresAt), request),
  );
  return response;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
