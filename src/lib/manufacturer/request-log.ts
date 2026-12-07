import { appendFileSync, mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Minimal, privacy-safe request trace for diagnosing the hosted preview.
 *
 * The preview runs behind a proxy that rewrites the Host header, so the app
 * cannot tell from its own logs whether the browser arrived over HTTPS, whether
 * it is a third-party iframe, or whether the cookie it was issued came back on
 * the next navigation. Those three facts decide the whole auth strategy, so we
 * record them explicitly.
 *
 * Only names/flags are recorded — never cookie values or credentials.
 */
const LOG_DIR = join(process.cwd(), "data");
const LOG_FILE = join(LOG_DIR, "auth-trace.log");
const MAX_LINES = 400;

function ensure() {
  try {
    mkdirSync(LOG_DIR, { recursive: true });
  } catch {
    /* directory already exists */
  }
}

export type TraceEntry = {
  tag: string;
  path: string;
  status?: number;
  detail?: Record<string, unknown>;
};

export function trace(entry: TraceEntry) {
  try {
    ensure();
    const line = JSON.stringify({
      t: new Date().toISOString(),
      ...entry,
    });
    appendFileSync(LOG_FILE, line + "\n", "utf8");
  } catch {
    /* tracing must never break a request */
  }
}

export function readTrace(limit = 60): string[] {
  try {
    if (!existsSync(LOG_FILE)) return [];
    const lines = readFileSync(LOG_FILE, "utf8").trim().split("\n").filter(Boolean);
    return lines.slice(-limit);
  } catch {
    return [];
  }
}

export function clearTrace() {
  try {
    ensure();
    writeFileSync(LOG_FILE, "", "utf8");
  } catch {
    /* ignore */
  }
}

/**
 * Describes the transport facts of an incoming request without leaking secrets.
 */
type HeaderSource = {
  headers: { get(name: string): string | null };
};

export function describeRequest(
  source: Request | HeaderSource | { get(name: string): string | null },
) {
  // `headers()` returns a proxied object in Next.js; destructuring `get` or
  // relying on `this` throws "j.get is not a function". Always call through a
  // plain function bound to the original object.
  const raw = "headers" in source ? source.headers : source;
  const read = (name: string): string | null => {
    try {
      const fn = raw.get;
      return typeof fn === "function" ? fn.call(raw, name) : null;
    } catch {
      return null;
    }
  };
  const h = { get: read };

  const cookieNames = (read("cookie") ?? "")
    .split(";")
    .map((part) => part.split("=")[0]?.trim())
    .filter((name): name is string => Boolean(name));

  return {
    host: h.get("host") ?? null,
    xfh: h.get("x-forwarded-host") ?? null,
    xfp: h.get("x-forwarded-proto") ?? null,
    origin: h.get("origin") ?? null,
    referer: h.get("referer") ?? null,
    fetchSite: h.get("sec-fetch-site") ?? null,
    fetchMode: h.get("sec-fetch-mode") ?? null,
    fetchDest: h.get("sec-fetch-dest") ?? null,
    url: "url" in source ? source.url : null,
    cookies: cookieNames,
    ua: (h.get("user-agent") ?? "").slice(0, 40),
  };
}
