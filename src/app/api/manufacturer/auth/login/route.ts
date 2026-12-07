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
  mintHandoffNonce,
  SESSION_HINT_COOKIE,
  SESSION_HINT_VALUE,
  hintCookieOptions,
  sessionCookieOptions,
} from "@/lib/manufacturer/session";
import { cookies } from "next/headers";
import { enforceRequestRateLimit } from "@/lib/manufacturer/rate-limit";
import { describeRequest, trace } from "@/lib/manufacturer/request-log";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    assertJsonRequest(request);
    const input = loginSchema.parse(await readJson(request));
    enforceRequestRateLimit(request, "auth.login", input.email, 10, 15 * 60 * 1000);

    const result = loginManufacturer(input, request);
    // Record the transport facts of a real browser attempt (no secrets).
    trace({ tag: "login.ok", path: "/api/manufacturer/auth/login", detail: describeRequest(request) });
    const csrfToken = createCsrfToken();
    const handoff = mintHandoffNonce({
      userId: result.userId,
      organizationId: result.organizationId,
      request,
    });

    const response = apiOk({
      userId: result.userId,
      organizationId: result.organizationId,
      csrfToken,
      // Token is exposed so cookie-blocked environments can authenticate with
      // `Authorization: Bearer` / `X-Auth-Token` (see lib/client-auth.ts).
      token: result.session.token,
      expiresAt: result.session.expiresAt,
      /**
       * Single-use handoff URL: if the browser refused the cookie (third-party
       * iframe), opening this lets the guarded page claim the nonce itself and
       * receive a real session cookie.
       */
      handoffPath: `/api/manufacturer/auth/handoff?kt=${handoff.nonce}`,
    });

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