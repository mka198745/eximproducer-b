import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { loginSchema } from "@/lib/manufacturer/validation";
import { loginManufacturer } from "@/modules/manufacturer/auth/service";
import {
  assertJsonRequest,
  assertSafeMutation,
  createCsrfToken,
  readJson,
} from "@/lib/manufacturer/security";
import {
  SESSION_COOKIE,
  csrfCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { cookies } from "next/headers";
import { enforceRequestRateLimit } from "@/lib/manufacturer/rate-limit";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    assertJsonRequest(request);
    const input = loginSchema.parse(await readJson(request));
    enforceRequestRateLimit(request, "auth.login", input.email, 10, 15 * 60 * 1000);

    const result = loginManufacturer(input, request);
    const csrfToken = createCsrfToken();
    const response = apiOk({
      userId: result.userId,
      organizationId: result.organizationId,
      csrfToken,
      // Token is exposed so cookie-blocked environments can authenticate with
      // `Authorization: Bearer` / `X-Auth-Token` (see lib/client-auth.ts).
      token: result.session.token,
      expiresAt: result.session.expiresAt,
    });

    response.cookies.set(
      SESSION_COOKIE,
      result.session.token,
      sessionCookieOptions(new Date(result.session.expiresAt), request),
    );
    response.cookies.set(
      "eximera_mp_csrf",
      csrfToken,
      csrfCookieOptions(new Date(result.session.expiresAt), request),
    );
    return response;
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";