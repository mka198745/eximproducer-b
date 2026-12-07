import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { registerSchema } from "@/lib/manufacturer/validation";
import { registerManufacturer } from "@/modules/manufacturer/auth/service";
import {
  assertJsonRequest,
  assertSafeMutation,
  createCsrfToken,
  readJson,
} from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  csrfCookieOptions,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
  hintCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { enforceRequestRateLimit } from "@/lib/manufacturer/rate-limit";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    assertJsonRequest(request);
    const input = registerSchema.parse(await readJson(request));
    enforceRequestRateLimit(request, "auth.register", input.email, 5, 60 * 60 * 1000);

    const result = registerManufacturer(input, request);
    const csrfToken = createCsrfToken();
    const response = apiOk(
      {
        userId: result.userId,
        organizationId: result.organizationId,
        csrfToken,
      },
      201,
    );

    response.cookies.set(
      SESSION_COOKIE,
      result.session.token,
      sessionCookieOptions(new Date(result.session.expiresAt), request),
    )
    response.cookies.set(
      "eximera_mp_csrf",
      csrfToken,
      csrfCookieOptions(new Date(result.session.expiresAt), request),
    );
      // Readable marker (holds no secret) so the UI can detect a dropped cookie.
      response.cookies.set(
        SESSION_HINT_COOKIE,
        SESSION_HINT_VALUE,
        hintCookieOptions(new Date(result.session.expiresAt), request),
      );
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
