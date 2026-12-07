import { and, eq } from "drizzle-orm";
import { getManufacturerDb } from "@/lib/manufacturer-db";
import {
  auditLogs,
  manufacturerProfiles,
  organizationUsers,
  organizations,
  roles,
  users,
} from "@/lib/manufacturer-db/schema";
import { hashPassword, hashToken, verifyPassword } from "@/lib/manufacturer/crypto";
import { ApiError } from "@/lib/manufacturer/http";
import { createSession, logSecurityEvent, writeAuditLog } from "@/lib/manufacturer/session";
import type { z } from "zod";
import type { loginSchema, registerSchema } from "@/lib/manufacturer/validation";

function slugify(value: string) {
  const slug = value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return slug || "uretici";
}

export function registerManufacturer(
  input: z.infer<typeof registerSchema>,
  request: Request,
) {
  const db = getManufacturerDb();
  const existingUser = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .get();

  if (existingUser) {
    throw new ApiError(
      409,
      "EMAIL_ALREADY_REGISTERED",
      "Bu e-posta adresiyle daha önce hesap oluşturulmuş.",
    );
  }

  const now = Date.now();
  const organizationId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const baseSlug = slugify(input.organizationName);
  const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
  const passwordHash = hashPassword(input.password);

  db.transaction((tx) => {
    tx.insert(organizations)
      .values({
        id: organizationId,
        name: input.organizationName,
        slug,
        status: "active",
        verificationStatus: "draft",
        country: input.country,
        city: input.city || null,
        email: input.email,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    tx.insert(manufacturerProfiles)
      .values({
        organizationId,
        legalName: input.organizationName,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    tx.insert(users)
      .values({
        id: userId,
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        status: "active",
        createdAt: now,
        updatedAt: now,
      })
      .run();

    tx.insert(organizationUsers)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        userId,
        roleId: "role_manufacturer_owner",
        status: "active",
        title: "Firma Yetkilisi",
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    tx.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        organizationId,
        userId,
        action: "manufacturer.registered",
        entityType: "organization",
        entityId: organizationId,
        metadata: { verificationStatus: "draft" },
        createdAt: now,
      })
      .run();
  });

  const session = createSession({ userId, organizationId, request });
  return { userId, organizationId, session };
}

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

/** A throwaway hash so unknown accounts cost the same time as real ones. */
const DUMMY_HASH = hashPassword("timing-equalisation-placeholder");

function isLocked(user: { lockedUntil: number | null }) {
  return Boolean(user.lockedUntil && user.lockedUntil > Date.now());
}

function registerFailedLogin(userId: string, current: number) {
  const db = getManufacturerDb();
  const nextCount = current + 1;
  const now = Date.now();
  db.update(users)
    .set({
      failedLoginCount: nextCount,
      lockedUntil: nextCount >= MAX_FAILED_LOGINS ? now + LOCK_DURATION_MS : null,
      updatedAt: now,
    })
    .where(eq(users.id, userId))
    .run();
}

export function loginManufacturer(
  input: z.infer<typeof loginSchema>,
  request: Request,
) {
  const db = getManufacturerDb();
  const user = db.select().from(users).where(eq(users.email, input.email)).get();

  // Always run a scrypt comparison: an unknown e-mail must not be faster than a
  // wrong password, otherwise response timing reveals which accounts exist.
  const passwordValid = verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);

  if (!user) {
    logSecurityEvent({
      eventType: "auth.login_failed",
      severity: "warning",
      metadata: { emailHash: hashToken(input.email), reason: "unknown_account" },
    });
    throw new ApiError(401, "INVALID_CREDENTIALS", "E-posta veya parola hatalı.");
  }

  if (isLocked(user)) {
    const minutes = Math.ceil(((user.lockedUntil ?? 0) - Date.now()) / 60000);
    logSecurityEvent({
      organizationId: null,
      userId: user.id,
      eventType: "auth.login_locked",
      severity: "critical",
      metadata: { minutesRemaining: minutes },
    });
    throw new ApiError(
      423,
      "ACCOUNT_TEMPORARILY_LOCKED",
      `Çok fazla başarısız deneme. Hesap ${minutes} dakika kilitli.`,
    );
  }

  if (!passwordValid) {
    registerFailedLogin(user.id, user.failedLoginCount);
    logSecurityEvent({
      userId: user.id,
      eventType: "auth.login_failed",
      severity: "warning",
      metadata: { emailHash: hashToken(input.email), attempt: user.failedLoginCount + 1 },
    });
    throw new ApiError(401, "INVALID_CREDENTIALS", "E-posta veya parola hatalı.");
  }

  if (user.status !== "active") {
    logSecurityEvent({
      userId: user.id,
      eventType: "auth.login_failed",
      severity: "warning",
      metadata: { reason: "account_disabled" },
    });
    throw new ApiError(403, "ACCOUNT_DISABLED", "Hesabınız devre dışı. Yöneticinizle iletişime geçin.");
  }

  const membership = db
    .select({
      organizationId: organizationUsers.organizationId,
      membershipStatus: organizationUsers.status,
      organizationStatus: organizations.status,
    })
    .from(organizationUsers)
    .innerJoin(organizations, eq(organizationUsers.organizationId, organizations.id))
    .where(
      and(
        eq(organizationUsers.userId, user.id),
        eq(organizationUsers.status, "active"),
        eq(organizations.status, "active"),
      ),
    )
    .get();

  if (!membership) {
    throw new ApiError(
      403,
      "NO_ACTIVE_ORGANIZATION",
      "Aktif bir firma üyeliğiniz bulunmuyor. EXIMERA yöneticinizle iletişime geçin.",
    );
  }

  const now = Date.now();
  db.update(users)
    .set({ lastLoginAt: now, failedLoginCount: 0, lockedUntil: null, updatedAt: now })
    .where(eq(users.id, user.id))
    .run();

  const session = createSession({
    userId: user.id,
    organizationId: membership.organizationId,
    request,
  });

  writeAuditLog({
    organizationId: membership.organizationId,
    userId: user.id,
    action: "auth.login_succeeded",
    entityType: "user",
    entityId: user.id,
  });

  return { userId: user.id, organizationId: membership.organizationId, session };
}

export function getRoleIdByKey(roleKey: string, organizationId: string) {
  const db = getManufacturerDb();
  const role = db
    .select()
    .from(roles)
    .where(and(eq(roles.key, roleKey), eq(roles.isSystem, true)))
    .get();

  if (role) return role.id;

  const customRole = db
    .select()
    .from(roles)
    .where(and(eq(roles.key, roleKey), eq(roles.organizationId, organizationId)))
    .get();
  return customRole?.id ?? null;
}