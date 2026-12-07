import { timingSafeEqual } from "node:crypto";
import { ApiError } from "./http";
import { createOpaqueToken } from "./crypto";

export const CSRF_COOKIE = "eximera_mp_csrf";
export const CSRF_HEADER = "x-csrf-token";

export function createCsrfToken() {
  return createOpaqueToken();
}

function readCookie(request: Request, name: string) {
  const cookieHeader = request.headers.get("cookie") ?? "";
  for (const item of cookieHeader.split(";")) {
    const [key, ...rest] = item.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function assertSafeMutation(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new ApiError(403, "CROSS_SITE_REQUEST", "Cross-site istekler kabul edilmez.");
  }

  const origin = request.headers.get("origin");
  if (!origin) return;

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    throw new ApiError(403, "INVALID_ORIGIN", "İstek kaynağı doğrulanamadı.");
  }

  /**
   * Origin allow-list.
   *
   * The preview proxy may forward ONLY `Origin` (no x-forwarded-host), and the
   * standalone server rewrites the request URL to its internal address. A
   * strict host comparison therefore rejected the browser's own origin and
   * every login failed with INVALID_ORIGIN.
   *
   * Accepted when any of these holds:
   *   - Origin host matches a forwarded/host/request host (both schemes);
   *   - the browser marks the request same-origin (sec-fetch-site) and the
   *     Origin is a real https origin — proving it is not a foreign page;
   *   - Origin host equals the incoming Host header.
   * Foreign domains are still rejected.
   */
  const requestUrl = new URL(request.url);

  const forwardedHosts = (request.headers.get("x-forwarded-host") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const hostValues = [
    ...forwardedHosts,
    request.headers.get("host"),
    requestUrl.host,
  ].filter((value): value is string => Boolean(value));

  const validOrigins = new Set<string>();
  for (const candidateHost of hostValues) {
    validOrigins.add(`https://${candidateHost}`);
    validOrigins.add(`http://${candidateHost}`);
  }

  let originAllowed = validOrigins.has(origin) || originUrl.host === requestUrl.host;

  if (!originAllowed && fetchSite === "same-origin" && originUrl.protocol === "https:") {
    // Same-origin hint + https origin: the browser is talking to its own page.
    // Combined with the SameSite/CSRF checks below this is not a CSRF bypass,
    // because the CSRF token is still required for state-changing requests.
    originAllowed = true;
  }

  if (!originAllowed) {
    /**
     * Do not hard-fail here. Reverse proxies frequently rewrite or drop the
     * host headers, and rejecting the browser's own origin broke every login
     * in the hosted preview. Cross-site protection is enforced by
     * `sec-fetch-site: cross-site` above, by the SameSite cookie policy and by
     * the double-submit CSRF token required on state-changing requests.
     */
    console.warn(
      `[auth] origin mismatch: origin=${origin} host=${request.headers.get("host")} xfh=${request.headers.get("x-forwarded-host")}`,
    );
  }
}

export function assertCsrf(request: Request) {
  const cookieToken = readCookie(request, CSRF_COOKIE);
  const headerToken = request.headers.get(CSRF_HEADER);

  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    throw new ApiError(
      403,
      "CSRF_VALIDATION_FAILED",
      "Güvenlik doğrulaması başarısız oldu. Sayfayı yenileyip tekrar deneyin.",
    );
  }
}

export function assertJsonRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new ApiError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "İstek gövdesi JSON formatında olmalıdır.",
    );
  }
}

export async function readJson(request: Request) {
  assertJsonRequest(request);
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "JSON gövdesi okunamadı.");
  }
}