import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertSafeMutation } from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  createSession,
  csrfCookieOptions,
  getRequestSession,
  getRequestToken,
  mintHandoffNonce,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { createCsrfToken } from "@/lib/manufacturer/security";

/**
 * Resolves the current identity using the carrier chain:
 * cookie → Authorization: Bearer → X-Auth-Token.
 *
 * Body may carry `{ token, handoff? }` for clients that cannot send headers.
 * With `handoff: true` a single-use nonce is minted so guarded pages can be
 * opened inside an iframe where cookies are blocked.
 */
export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);

    let body: { token?: string; handoff?: boolean } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    const bodyToken = typeof body.token === "string" && body.token.length ? body.token : null;
    const session = await getRequestSession(request) ?? (bodyToken
      ? await getRequestSession(new Request(request.url, {
          headers: { "x-auth-token": bodyToken },
        }))
      : null);

    if (!session) {
      return apiOk({ authenticated: false, tokenPresent: Boolean(getRequestToken(request)) });
    }

    const csrfToken = createCsrfToken();
    const payload: Record<string, unknown> = {
      authenticated: true,
      csrfToken,
      user: {
        id: session.userId,
        email: session.email,
        fullName: session.fullName,
        role: session.role,
      },
      organization: session.organization,
      permissions: session.permissions,
      expiresAt: session.expiresAt,
    };

    if (body.handoff) {
      const handoff = mintHandoffNonce({
        userId: session.userId,
        organizationId: session.organizationId,
        request,
      });
      payload.handoff = { nonce: handoff.nonce, path: `/uretici/panel/genel-bakis?kt=${handoff.nonce}` };
    }

    const response = apiOk(payload);
    response.cookies.set("eximera_mp_csrf", csrfToken, csrfCookieOptions(new Date(session.expiresAt)));
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export { SESSION_COOKIE, createSession, sessionCookieOptions };
