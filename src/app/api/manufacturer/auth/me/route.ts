import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertSafeMutation, createCsrfToken } from "@/lib/manufacturer/security";
import {
  csrfCookieOptions,
  getRequestSession,
  mintHandoffNonce,
} from "@/lib/manufacturer/session";

/**
 * Identity endpoint used by the client bridge.
 *
 * GET  — cookie-only probe. The browser attaches the cookie automatically, and
 *        the response is always 200 so the client can branch without treating
 *        "not logged in" as an error.
 * POST — same, plus optional body `{ token, handoff }` so cookie-blocked
 *        clients can authenticate with a header/localStorage token and mint a
 *        single-use handoff nonce for server-rendered panel pages.
 */
async function resolve(request: Request, body: { token?: string; handoff?: boolean }) {
  let session = await getRequestSession(request);

  if (!session && body.token) {
    const synthetic = new Request(request.url, {
      headers: {
        authorization: `Bearer ${body.token}`,
        "x-auth-token": body.token,
      },
    });
    session = await getRequestSession(synthetic);
  }

  if (!session) return { authenticated: false as const };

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
    payload.handoff = { nonce: handoff.nonce };
  }

  return { authenticated: true as const, payload, csrfToken, expiresAt: session.expiresAt };
}

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const result = await resolve(request, {});
    if (!result.authenticated) {
      return apiOk({ authenticated: false, cookieSession: false });
    }
    const response = apiOk({ ...result.payload, cookieSession: true });
    response.cookies.set(
      "eximera_mp_csrf",
      result.csrfToken,
      csrfCookieOptions(new Date(result.expiresAt), request),
    );
    return response;
  });
}

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);

    let body: { token?: string; handoff?: boolean } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    const result = await resolve(request, body);
    if (!result.authenticated) {
      return apiOk({ authenticated: false });
    }

    const response = apiOk(result.payload);
    response.cookies.set(
      "eximera_mp_csrf",
      result.csrfToken,
      csrfCookieOptions(new Date(result.expiresAt), request),
    );
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";