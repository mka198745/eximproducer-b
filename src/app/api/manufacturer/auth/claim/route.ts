import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertJsonRequest, assertSafeMutation, createCsrfToken } from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  consumeHandoffNonce,
  createSession,
  csrfCookieOptions,
  getRequestSession,
  isSecureRequest,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
  hintCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { checkHandoffSchema } from "@/lib/manufacturer/validation";

/**
 * Exchanges a single-use handoff nonce for a real session.
 *
 * Used when the browser refused the login cookie (cross-site iframe preview):
 * the nonce arrives as `?kt=`, is consumed exactly once, and a fresh session
 * cookie is issued inside the framed context.
 */
export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    assertJsonRequest(request);

    const { nonce } = checkHandoffSchema.parse(await request.json());
    const claimed = consumeHandoffNonce(nonce);

    if (!claimed) {
      return apiOk({ claimed: false, reason: "INVALID_OR_EXPIRED_NONCE" }, 410);
    }

    const session = createSession({
      userId: claimed.userId,
      organizationId: claimed.organizationId,
      request,
    });
    const csrfToken = createCsrfToken();

    const response = apiOk({
      claimed: true,
      userId: claimed.userId,
      organizationId: claimed.organizationId,
      token: session.token,
      expiresAt: session.expiresAt,
      csrfToken,
    });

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
    return response;
  });
}

/** Diagnostic endpoint: does the supplied session resolve right now? */
export async function GET(request: Request) {
  return withApiErrors(async () => {
    const session = await getRequestSession(request);
    return apiOk({
      ok: Boolean(session),
      authenticated: Boolean(session),
      email: session?.email ?? null,
      organization: session?.organization.name ?? null,
      cookieHeaderPresent: Boolean(request.headers.get("cookie")),
      authorizationPresent: Boolean(request.headers.get("authorization")),
      xAuthTokenPresent: Boolean(request.headers.get("x-auth-token")),
      // Deployment diagnostics: explains the cookie flags that were chosen.
      cookieDiagnostics: {
        secureCookie: isSecureRequest(request),
        forwardedProto: request.headers.get("x-forwarded-proto"),
        forwardedHost: request.headers.get("x-forwarded-host"),
        host: request.headers.get("host"),
        nodeEnv: process.env.NODE_ENV,
        cookieSecureOverride: process.env.COOKIE_SECURE ?? null,
      },
    });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
