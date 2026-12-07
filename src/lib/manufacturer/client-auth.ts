"use client";

/**
 * Client-side auth carrier for the manufacturer portal.
 *
 * Browsers block cookies inside cross-site iframes (hosted preview, EXIMERA
 * console) and increasingly restrict third-party cookies even outside iframes.
 * The session is therefore mirrored into localStorage and replayed on every
 * request as `Authorization: Bearer` + `X-Auth-Token`, so a successful login
 * never bounces back to the sign-in screen.
 */

const TOKEN_KEY = "eximera_mp_token";
const CSRF_KEY = "eximera_mp_csrf";

type StoredSession = {
  token: string;
  expiresAt: number;
};

function readStorage<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be unavailable (private mode / blocked) — cookies still work */
  }
}

/**
 * `true` when the browser accepted our non-secret login marker.
 *
 * This is only a diagnostic hint (e.g. for the handoff fallback); the routing
 * decision is made from the stored token, exactly like the reference client
 * context. The session cookie itself is `HttpOnly`, so it is not inspectable.
 */
export function hasAuthMarker() {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((entry) => entry.trim().startsWith("eximera_mp_auth="));
}

export const hasSessionCookie = hasAuthMarker;

/**
 * JS-writable mirror of the stored token.
 *
 * `eximera_mp_session` is `HttpOnly`, so the server cannot receive it on the
 * first navigation if the browser dropped it (third-party iframe). This cookie
 * is written by `login()` and readable by the server layout, which is what lets
 * a cookie-blocked preview open the panel on the very first request instead of
 * bouncing. It is not the primary carrier: `authFetch` still sends the token as
 * a header, and the server always validates it against the database.
 */
const TOKEN_COOKIE = "eximera_mp_token";

function cookieFlags(expiresAt: number) {
  const secure = typeof window !== "undefined" && window.location.protocol === "https:";
  const parts = [
    `Path=/`,
    `Max-Age=${Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))}`,
    // SameSite=None is required for the cross-site iframe preview; browsers only
    // accept it together with Secure, which we set whenever the page is HTTPS.
    `SameSite=${secure ? "None" : "Lax"}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function writeTokenCookie(token: string, expiresAt: number) {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; ${cookieFlags(expiresAt)}`;
  } catch {
    /* cookie writes may be blocked — headers still carry the token */
  }
}

export function clearTokenCookie() {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

export function getStoredToken(): string | null {
  const stored = readStorage<StoredSession>(TOKEN_KEY);
  if (!stored?.token) return null;
  if (stored.expiresAt && stored.expiresAt < Date.now()) {
    clearStoredSession();
    return null;
  }
  return stored.token;
}

export function storeSession(token: string, expiresAt: number) {
  writeStorage(TOKEN_KEY, { token, expiresAt });
}

export function storeCsrfToken(csrfToken: string | null | undefined) {
  if (csrfToken) writeStorage(CSRF_KEY, csrfToken);
}

export function getStoredCsrfToken(): string | null {
  return readStorage<string>(CSRF_KEY);
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(CSRF_KEY);
    clearTokenCookie();
  } catch {
    /* ignore */
  }
}

/** Adds the identity headers to any outgoing request. */
export function withAuthHeaders(init: RequestInit = {}): RequestInit {
  const token = getStoredToken();
  if (!token) return init;

  const headers = new Headers(init.headers ?? {});
  headers.set("authorization", `Bearer ${token}`);
  headers.set("x-auth-token", token);

  const csrf = getStoredCsrfToken();
  if (csrf && !headers.has("x-csrf-token")) headers.set("x-csrf-token", csrf);

  return { ...init, headers };
}

/**
 * fetch() wrapper that carries the session. Returns `sessionExpired` when the
 * API answers 401 so callers can send the user back to the login screen.
 */
export async function authFetch(input: string, init: RequestInit = {}) {
  const response = await fetch(input, withAuthHeaders(init));

  if (response.status === 401) {
    clearStoredSession();
    return { response, sessionExpired: true as const };
  }

  return { response, sessionExpired: false as const };
}

/** Remembers the tokens returned by login / invitation-accept / claim. */
export function rememberAuthPayload(payload: {
  token?: string;
  expiresAt?: number;
  csrfToken?: string;
}) {
  if (payload.token && payload.expiresAt) {
    storeSession(payload.token, payload.expiresAt);
    writeTokenCookie(payload.token, payload.expiresAt);
  }
  if (payload.csrfToken) storeCsrfToken(payload.csrfToken);
}

/** Authenticated file download (blob + <a download>). */
export async function downloadAuthenticated(url: string, filename: string) {
  const response = await fetch(url, withAuthHeaders());
  if (!response.ok) throw new Error("Dosya indirilemedi.");

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
