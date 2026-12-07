import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertSafeMutation } from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  SESSION_HINT_COOKIE,
  getRequestSession,
  getSessionTokenFromRequest,
  isSecureRequest,
  revokeSessionByToken,
  writeAuditLog,
} from "@/lib/manufacturer/session";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const session = await getRequestSession(request);
    if (session) {
      assertCsrf(request);
      writeAuditLog({
        organizationId: session.organizationId,
        userId: session.userId,
        action: "auth.logout",
        entityType: "user",
        entityId: session.userId,
      });
    }

    // Revoke every carrier that could still hold this identity: the cookie
    // token, the Authorization header and any body-provided token.
    let bodyToken: string | null = null;
    try {
      const body = (await request.clone().json()) as { token?: unknown };
      if (typeof body.token === "string" && body.token.length) bodyToken = body.token;
    } catch {
      bodyToken = null;
    }

    for (const token of [getSessionTokenFromRequest(request), bodyToken]) {
      revokeSessionByToken(token);
    }

    const response = apiOk({ loggedOut: true });
    // Security flags must match how the cookie was issued, otherwise browsers
    // ignore the deletion and the stale cookie keeps being sent.
    const secure = isSecureRequest(request);
    const cleared = {
      httpOnly: true,
      secure,
      sameSite: secure ? ("none" as const) : ("lax" as const),
      path: "/",
      maxAge: 0,
    };
    response.cookies.set(SESSION_COOKIE, "", cleared);
    // The marker is readable by JS, so it must be cleared explicitly.
    response.cookies.set(SESSION_HINT_COOKIE, "", { ...cleared, httpOnly: false });
    response.cookies.set("eximera_mp_csrf", "", cleared);
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";