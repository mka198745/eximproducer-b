/**
 * Resolve the PUBLIC base URL for redirects.
 *
 * `new URL(request.url).origin` is unusable here: the Next.js standalone
 * server is started with `-H 0.0.0.0`, so the origin becomes
 * `http://0.0.0.0:3000` — a host the browser can never load. Redirecting there
 * produced "…adresindeki web sayfası geçici olarak kullanılamıyor".
 *
 * Preference order:
 *   1. PUBLIC_ORIGIN / APP_BASE_URL (explicit deployment configuration)
 *   2. Origin header (the browser's own address — most accurate per request)
 *   3. x-forwarded-proto + x-forwarded-host / host
 *   4. Referer
 *   5. request.url (last resort, only when the host is usable)
 */
const UNUSABLE_HOSTS = /^(0\.0\.0\.0|\[::\]|::)(:\d+)?$/;

function isUsableHost(value: string | null | undefined): value is string {
  if (!value) return false;
  const host = value.split(",")[0]?.trim();
  if (!host) return false;
  return !UNUSABLE_HOSTS.test(host);
}

function readEnv(name: string) {
  const value = process.env[name];
  return value && value.trim() ? value.trim().replace(/\/$/, "") : undefined;
}

export function getPublicBaseUrl(request?: Request): string {
  const configured = readEnv("PUBLIC_ORIGIN") ?? readEnv("APP_BASE_URL");
  if (configured) return configured;

  if (request) {
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        const parsed = new URL(origin);
        if (isUsableHost(parsed.host)) return `${parsed.protocol}//${parsed.host}`;
      } catch {
        /* fall through */
      }
    }

    const forwardedHost = request.headers.get("x-forwarded-host");
    const hostHeader = request.headers.get("host");
    const host = isUsableHost(forwardedHost) ? forwardedHost : isUsableHost(hostHeader) ? hostHeader : undefined;

    if (host) {
      const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const proto = forwardedProto === "https" ? "https" : forwardedProto === "http" ? "http" : "https";
      return `${proto}://${host.split(",")[0].trim()}`;
    }

    const referer = request.headers.get("referer");
    if (referer) {
      try {
        const parsed = new URL(referer);
        if (isUsableHost(parsed.host)) return `${parsed.protocol}//${parsed.host}`;
      } catch {
        /* fall through */
      }
    }

    try {
      const parsed = new URL(request.url);
      if (isUsableHost(parsed.host)) return `${parsed.protocol}//${parsed.host}`;
    } catch {
      /* fall through */
    }
  }

  return `http://localhost:${process.env.PORT ?? "3000"}`;
}

/** Builds an absolute URL on the public origin. */
export function publicUrl(pathname: string, request?: Request): string {
  const base = getPublicBaseUrl(request);
  return new URL(pathname, base).toString();
}
