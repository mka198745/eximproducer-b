import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { createCsrfToken } from "@/lib/manufacturer/security";
import {
  csrfCookieOptions,
  getRequestSession,
} from "@/lib/manufacturer/session";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const session = await getRequestSession(request);
    if (!session) return apiOk({ authenticated: false });

    const csrfToken = createCsrfToken();
    const response = apiOk({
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
    });
    response.cookies.set(
      "eximera_mp_csrf",
      csrfToken,
      csrfCookieOptions(new Date(session.expiresAt), request),
    );
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";