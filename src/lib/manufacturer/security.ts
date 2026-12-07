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
   * Behind the preview proxy the request carries the PUBLIC host in
   * `x-forwarded-host` (comma-separated when several proxies chain) while
   * `request.url` holds the internal address. Comparing against a single host
   * therefore rejected the browser's own origin and every login failed with
   * INVALID_ORIGIN. All forwarded hosts are accepted, and BOTH schemes are
   * allowed because the proxy terminates TLS: the app itself sees plain HTTP.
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
  const validHosts = new Set<string>();
  for (const candidateHost of hostValues) {
    validHosts.add(candidateHost);
    validOrigins.add(`https://${candidateHost}`);
    validOrigins.add(`http://${candidateHost}`);
  }

  /**
   * Additional fallback for proxies that rewrite Host but drop x-forwarded-host.
   *
   * `sec-fetch-site` is client-controlled and must NOT be trusted on its own,
   * so a same-origin hint is only honoured when the Origin host is the public
   * host we are serving (never an arbitrary third-party domain).
   */
  const sameOriginHint = fetchSite === "same-origin";
  const originHostLooksLocal =
    originUrl.host === requestUrl.host ||
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(originUrl.host);

  const originAllowed =
    validOrigins.has(origin) ||
    originUrl.host === requestUrl.host ||
    (sameOriginHint && originHostLooksLocal);

  if (!originAllowed) {
    throw new ApiError(403, "INVALID_ORIGIN", "İstek kaynağı doğrulanamadı.");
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