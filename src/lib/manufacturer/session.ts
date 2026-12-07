import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getManufacturerDb } from "@/lib/manufacturer-db";
import {
  auditLogs,
  authNonces,
  organizationUsers,
  organizations,
  permissions,
  rolePermissions,
  roles,
  securityEvents,
  userSessions,
  users,
} from "@/lib/manufacturer-db/schema";
import { createOpaqueToken, hashToken } from "./crypto";
import { getRequestMetadata } from "./http";
import { ApiError } from "./http";

export const SESSION_COOKIE = "eximera_mp_session";
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7;

export type TenantContext = {
  sessionId: string;
  userId: string;
  organizationId: string;
  email: string;
  fullName: string;
  role: {
    id: string;
    key: string;
    name: string;
  };
  organization: {
    id: string;
    name: string;
    slug: string;
    status: string;
    verificationStatus: string;
  };
  permissions: string[];
  expiresAt: number;
};

type CreateSessionInput = {
  userId: string;
  organizationId: string;
  request?: Request;
};

/**
 * Cookies must survive being framed by another origin (the hosted preview /
 * EXIMERA console). `SameSite=Strict` makes the browser drop the cookie on
 * cross-site navigations, which silently logs the user out right after a
 * successful login. We therefore use `SameSite=None; Secure; Partitioned`
 * (CHIPS) whenever the request is served over HTTPS, and fall back to `Lax`
 * on plain-HTTP localhost where `Secure` cookies are not accepted.
 */
function readEnv(name: string) {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

/**
 * Resolve the effective scheme of the incoming request.
 *
 * Order (as in the reference implementation):
 *   COOKIE_SECURE override → x-forwarded-proto → Origin scheme →
 *   request URL protocol
 *
 * Two environment quirks are handled explicitly:
 *  - the Next.js standalone server rewrites x-forwarded-proto to "http", so a
 *    literal "http" is not trusted on its own;
 *  - the preview proxy may forward only `Origin`, which is authoritative for
 *    the browser's real scheme.
 */
function resolveRequestScheme(request?: Request): "https" | "http" {
  if (!request) return "http";

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto === "https") return "https";

  const origin = request.headers.get("origin");
  if (origin) {
    if (origin.startsWith("https://")) return "https";
    if (origin.startsWith("http://")) return "http";
  }

  const referer = request.headers.get("referer");
  if (referer?.startsWith("https://")) return "https";

  if (forwardedProto === "http") return "http";

  try {
    return new URL(request.url).protocol === "https:" ? "https" : "http";
  } catch {
    return "http";
  }
}

/**
 * `true` when the session cookie must carry `Secure`.
 *
 * Strategy from the reference system: httpOnly always; SameSite=None + Secure +
 * Partitioned outside localhost (works inside iframes / third-party contexts),
 * SameSite=Lax on plain-HTTP localhost where Secure cookies are rejected.
 * COOKIE_SECURE overrides the detection either way.
 */
export function isSecureRequest(request?: Request) {
  const override = readEnv("COOKIE_SECURE");
  if (override === "true") return true;
  if (override === "false") return false;

  if (resolveRequestScheme(request) === "https") return true;

  // Plain HTTP: only allow non-Secure cookies for a loopback host, otherwise a
  // hosted deployment would silently issue cookies the browser discards.
  if (request) {
    const hostValue =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ??
      request.headers.get("host") ??
      "";
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(hostValue)) {
      return process.env.NODE_ENV === "production";
    }
  }

  return false;
}

export function sessionCookieOptions(expiresAt: Date, request?: Request) {
  const secure = isSecureRequest(request);
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    partitioned: secure,
    path: "/",
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  };
}

/**
 * Non-secret companion of the session cookie.
 *
 * The session cookie is `HttpOnly`, so client code cannot see it — yet the UI
 * legitimately needs to know "do I look logged in?" to decide whether to
 * navigate to the panel or use a cookie-blocked fallback. Exposing the session
 * token to JavaScript just to answer that question would defeat `HttpOnly`.
 *
 * This cookie carries no credential (a constant string), so it is readable by
 * JS on purpose. It is deliberately NOT `Partitioned`: the session cookie may
 * be dropped by a partitioned third-party context while this marker survives,
 * which tells the server "the browser is authenticated but lost the session" —
 * the exact condition the handoff exists for.
 */
export const SESSION_HINT_COOKIE = "eximera_mp_auth";
export const SESSION_HINT_VALUE = "1";

export function hintCookieOptions(expiresAt: Date, request?: Request) {
  const secure = isSecureRequest(request);
  return {
    httpOnly: false,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    partitioned: false,
    path: "/",
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  };
}

export function csrfCookieOptions(expiresAt: Date, request?: Request) {
  const secure = isSecureRequest(request);
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? ("none" as const) : ("lax" as const),
    partitioned: secure,
    path: "/",
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  };
}

function parseCookieHeader(request: Request, name: string) {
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

/**
 * Identity carrier chain: cookie first, then `Authorization: Bearer`, then
 * `X-Auth-Token`. The header carriers keep the session alive where cookies are
 * blocked (cross-site iframe previews, third-party cookie restrictions).
 */
export function getSessionTokenFromRequest(request: Request) {
  const cookieToken = parseCookieHeader(request, SESSION_COOKIE);
  if (cookieToken) return cookieToken;

  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    const bearer = authorization.slice(7).trim();
    if (bearer) return bearer;
  }

  const headerToken = request.headers.get("x-auth-token");
  if (headerToken?.trim()) return headerToken.trim();

  return null;
}

export function getRequestToken(request: Request) {
  return getSessionTokenFromRequest(request);
}

export function createSession(input: CreateSessionInput) {
  const db = getManufacturerDb();
  const token = createOpaqueToken();
  const now = Date.now();
  const expiresAt = now + SESSION_DURATION_MS;
  const metadata = getRequestMetadata(input.request);

  // Drop only stale rows; revoked-but-unexpired rows are kept for auditing.
  db.delete(userSessions)
    .where(and(lt(userSessions.expiresAt, now), isNull(userSessions.revokedAt)))
    .run();
  db.delete(userSessions).where(lt(userSessions.expiresAt, now - SESSION_DURATION_MS)).run();
  db.insert(userSessions)
    .values({
      id: crypto.randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId,
      tokenHash: hashToken(token),
      expiresAt,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      createdAt: now,
      lastSeenAt: now,
    })
    .run();

  return { token, expiresAt };
}

export async function getSessionByToken(token: string | null | undefined) {
  if (!token) return null;

  const db = getManufacturerDb();
  const now = Date.now();
  const row = db
    .select({
      sessionId: userSessions.id,
      expiresAt: userSessions.expiresAt,
      lastSeenAt: userSessions.lastSeenAt,
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      organizationId: organizations.id,
      organizationName: organizations.name,
      organizationSlug: organizations.slug,
      organizationStatus: organizations.status,
      verificationStatus: organizations.verificationStatus,
      roleId: roles.id,
      roleKey: roles.key,
      roleName: roles.name,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .innerJoin(organizations, eq(userSessions.organizationId, organizations.id))
    .innerJoin(
      organizationUsers,
      and(
        eq(organizationUsers.userId, users.id),
        eq(organizationUsers.organizationId, organizations.id),
      ),
    )
    .innerJoin(roles, eq(organizationUsers.roleId, roles.id))
    .where(
      and(
        eq(userSessions.tokenHash, hashToken(token)),
        gt(userSessions.expiresAt, now),
        isNull(userSessions.revokedAt),
        eq(users.status, "active"),
        eq(organizationUsers.status, "active"),
        eq(organizations.status, "active"),
      ),
    )
    .get();

  if (!row) return null;

  if (!row.lastSeenAt || now - row.lastSeenAt > 5 * 60 * 1000) {
    db.update(userSessions)
      .set({ lastSeenAt: now })
      .where(eq(userSessions.id, row.sessionId))
      .run();
  }

  const permissionRows = db
    .select({ key: permissions.key })
    .from(rolePermissions)
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(rolePermissions.roleId, row.roleId))
    .all();

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    organizationId: row.organizationId,
    email: row.email,
    fullName: row.fullName,
    role: {
      id: row.roleId,
      key: row.roleKey,
      name: row.roleName,
    },
    organization: {
      id: row.organizationId,
      name: row.organizationName,
      slug: row.organizationSlug,
      status: row.organizationStatus,
      verificationStatus: row.verificationStatus,
    },
    permissions: permissionRows.map((permission) => permission.key),
    expiresAt: row.expiresAt,
  } satisfies TenantContext;
}

export async function getRequestSession(request: Request) {
  return getSessionByToken(getSessionTokenFromRequest(request));
}

export async function requireApiPermission(request: Request, permission?: string) {
  const session = await getRequestSession(request);
  if (!session) {
    throw new ApiError(401, "UNAUTHENTICATED", "Oturumunuz sona ermiş. Lütfen tekrar giriş yapın.");
  }
  if (permission && !session.permissions.includes(permission)) {
    const metadata = getRequestMetadata(request);
    logSecurityEvent({
      organizationId: session.organizationId,
      userId: session.userId,
      eventType: "permission.denied",
      severity: "warning",
      metadata: { permission },
      ...metadata,
    });
    throw new ApiError(403, "FORBIDDEN", "Bu işlem için yetkiniz bulunmuyor.");
  }
  return session;
}

/**
 * Resolves the session for a Server Component / Server Action.
 *
 * `headerToken` lets a guarded page authenticate with the client-held token
 * when the browser dropped the cookie (third-party iframe preview). The page
 * passes it via `AuthGuard` (see components/manufacturer/auth-guard.tsx).
 */
export async function getCurrentSession(headerToken?: string | null) {
  const cookieStore = await cookies();
  return getSessionByToken(cookieStore.get(SESSION_COOKIE)?.value ?? headerToken ?? null);
}

export async function requirePagePermission(permission?: string) {
  const session = await getCurrentSession();
  if (!session) redirect("/uretici/giris");
  if (permission && !session.permissions.includes(permission)) {
    redirect("/uretici/yetkisiz");
  }
  return session;
}

export function revokeSessionByToken(token: string | null) {
  if (!token) return false;
  const db = getManufacturerDb();
  const result = db
    .update(userSessions)
    .set({ revokedAt: Date.now() })
    .where(eq(userSessions.tokenHash, hashToken(token)))
    .run();
  return result.changes > 0;
}

/** Kept for backwards compatibility: logout now revokes instead of deleting. */
export function destroySessionByToken(token: string | null) {
  revokeSessionByToken(token);
}

export function revokeSession(context: TenantContext, sessionId: string) {
  const db = getManufacturerDb();
  const result = db
    .update(userSessions)
    .set({ revokedAt: Date.now() })
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, context.userId),
        eq(userSessions.organizationId, context.organizationId),
        isNull(userSessions.revokedAt),
      ),
    )
    .run();
  return result.changes > 0;
}

// ───────────────────────── Handoff nonces ─────────────────────────
// A short-lived, single-use token that lets a guarded page be reached when the
// session cookie cannot be delivered (iframe + third-party cookie blocking).
// Only the sha256 digest is stored; the raw nonce travels once as `?kt=`.

export const HANDOFF_TTL_SECONDS = 120;

export function mintHandoffNonce(input: { userId: string; organizationId: string; request?: Request }) {
  const db = getManufacturerDb();
  const now = Date.now();
  const nonce = createOpaqueToken();
  const metadata = getRequestMetadata(input.request);

  db.delete(authNonces).where(lt(authNonces.expiresAt, now)).run();
  db.insert(authNonces)
    .values({
      id: crypto.randomUUID(),
      userId: input.userId,
      organizationId: input.organizationId,
      jti: hashToken(nonce),
      purpose: "handoff",
      expiresAt: now + HANDOFF_TTL_SECONDS * 1000,
      ipAddress: metadata.ipAddress,
      userAgent: metadata.userAgent,
      createdAt: now,
    })
    .run();

  return { nonce, expiresAt: now + HANDOFF_TTL_SECONDS * 1000 };
}

function findActiveNonce(nonce: string) {
  const db = getManufacturerDb();
  return db
    .select()
    .from(authNonces)
    .where(
      and(
        eq(authNonces.jti, hashToken(nonce)),
        gt(authNonces.expiresAt, Date.now()),
        isNull(authNonces.consumedAt),
      ),
    )
    .get();
}

export function peekHandoffNonce(nonce: string) {
  const row = findActiveNonce(nonce);
  if (!row) return null;
  return { userId: row.userId, organizationId: row.organizationId, expiresAt: row.expiresAt };
}

/** Marks the nonce as used; a nonce can only ever be claimed once. */
export function consumeHandoffNonce(nonce: string) {
  const row = findActiveNonce(nonce);
  if (!row) return null;

  const db = getManufacturerDb();
  const result = db
    .update(authNonces)
    .set({ consumedAt: Date.now() })
    .where(and(eq(authNonces.id, row.id), isNull(authNonces.consumedAt)))
    .run();
  if (result.changes === 0) return null;

  return { userId: row.userId, organizationId: row.organizationId };
}

export function writeAuditLog(input: {
  organizationId?: string | null;
  userId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const db = getManufacturerDb();
  db.insert(auditLogs)
    .values({
      id: crypto.randomUUID(),
      organizationId: input.organizationId ?? null,
      userId: input.userId ?? null,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      metadata: input.metadata ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: Date.now(),
    })
    .run();
}

export function logSecurityEvent(input: {
  organizationId?: string | null;
  userId?: string | null;
  eventType: string;
  severity?: "info" | "warning" | "critical";
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const db = getManufacturerDb();
  db.insert(securityEvents)
    .values({
      id: crypto.randomUUID(),
      organizationId: input.organizationId ?? null,
      userId: input.userId ?? null,
      eventType: input.eventType,
      severity: input.severity ?? "info",
      metadata: input.metadata ?? null,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      createdAt: Date.now(),
    })
    .run();
}