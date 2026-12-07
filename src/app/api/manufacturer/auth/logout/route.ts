import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertSafeMutation } from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  destroySessionByToken,
  getRequestSession,
  getSessionTokenFromRequest,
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

    destroySessionByToken(getSessionTokenFromRequest(request));
    const response = apiOk({ loggedOut: true });
    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
    response.cookies.set("eximera_mp_csrf", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 0,
    });
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";