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

  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host") ?? requestUrl.host;
  const forwardedProtocol = request.headers.get("x-forwarded-proto");
  const protocol = forwardedProtocol ?? requestUrl.protocol.replace(":", "");

  const validHosts = new Set([host, requestUrl.host]);
  const validOrigins = new Set<string>();
  for (const candidateHost of validHosts) {
    validOrigins.add(`https://${candidateHost}`);
    if (process.env.NODE_ENV !== "production") {
      validOrigins.add(`http://${candidateHost}`);
    }
  }
  if (forwardedProtocol) validOrigins.add(`${protocol}://${host}`);

  if (!validHosts.has(originUrl.host) || !validOrigins.has(origin)) {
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