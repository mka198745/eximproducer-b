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
 * `true` when the browser kept our login marker cookie.
 *
 * The session cookie is `HttpOnly` by design, so JavaScript cannot see it —
 * checking `document.cookie` for `eximera_mp_session` always returns false and
 * would mark every successful login as "cookie dropped". The server therefore
 * sets a companion cookie (`eximera_mp_auth`) that holds no secret and is
 * readable on purpose. It is also NOT `Partitioned`, so it survives in contexts
 * where the partitioned session cookie is discarded — exactly the case we need
 * to detect.
 */
export function hasSessionCookie() {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((entry) => entry.trim().startsWith("eximera_mp_auth="));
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
  if (payload.token && payload.expiresAt) storeSession(payload.token, payload.expiresAt);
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
