import { and, eq, gt, lt } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getManufacturerDb } from "@/lib/manufacturer-db";
import {
  auditLogs,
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
export const SESSION_DURATION_MS = 1000 * 60 * 60 * 12;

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

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    expires: expiresAt,
  };
}

export function csrfCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    expires: expiresAt,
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

export function getSessionTokenFromRequest(request: Request) {
  return parseCookieHeader(request, SESSION_COOKIE);
}

export function createSession(input: CreateSessionInput) {
  const db = getManufacturerDb();
  const token = createOpaqueToken();
  const now = Date.now();
  const expiresAt = now + SESSION_DURATION_MS;
  const metadata = getRequestMetadata(input.request);

  db.delete(userSessions).where(lt(userSessions.expiresAt, now)).run();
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

export async function getCurrentSession() {
  const cookieStore = await cookies();
  return getSessionByToken(cookieStore.get(SESSION_COOKIE)?.value);
}

export async function requirePagePermission(permission?: string) {
  const session = await getCurrentSession();
  if (!session) redirect("/uretici/giris");
  if (permission && !session.permissions.includes(permission)) {
    redirect("/uretici/yetkisiz");
  }
  return session;
}

export function destroySessionByToken(token: string | null) {
  if (!token) return;
  const db = getManufacturerDb();
  db.delete(userSessions).where(eq(userSessions.tokenHash, hashToken(token))).run();
}

export function revokeSession(context: TenantContext, sessionId: string) {
  const db = getManufacturerDb();
  const result = db
    .delete(userSessions)
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, context.userId),
        eq(userSessions.organizationId, context.organizationId),
      ),
    )
    .run();
  return result.changes > 0;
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