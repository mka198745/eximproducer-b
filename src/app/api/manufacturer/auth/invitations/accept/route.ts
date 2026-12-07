import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import {
  assertJsonRequest,
  assertSafeMutation,
  createCsrfToken,
  readJson,
} from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  createSession,
  csrfCookieOptions,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
  hintCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { enforceRequestRateLimit } from "@/lib/manufacturer/rate-limit";
import { invitationAcceptanceSchema } from "@/lib/manufacturer/validation";
import { acceptOrganizationInvitation } from "@/modules/manufacturer/organization/service";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    assertJsonRequest(request);
    const input = invitationAcceptanceSchema.parse(await readJson(request));
    enforceRequestRateLimit(request, "auth.invitation_accept", input.token, 8, 15 * 60 * 1000);

    const result = acceptOrganizationInvitation(input);
    const session = createSession({
      userId: result.userId,
      organizationId: result.organizationId,
      request,
    });
    const csrfToken = createCsrfToken();
    const response = apiOk({
      userId: result.userId,
      organizationId: result.organizationId,
      organizationName: result.organizationName,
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";