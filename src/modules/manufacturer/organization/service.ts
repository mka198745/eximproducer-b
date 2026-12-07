import { and, count, desc, eq, gt, ne } from "drizzle-orm";
import { getManufacturerDb } from "@/lib/manufacturer-db";
import {
  auditLogs,
  invitations,
  manufacturerProfiles,
  organizationUsers,
  organizations,
  roles,
  userSessions,
  users,
} from "@/lib/manufacturer-db/schema";
import { createOpaqueToken, hashPassword, hashToken } from "@/lib/manufacturer/crypto";
import { ApiError } from "@/lib/manufacturer/http";
import { SYSTEM_ROLES } from "@/lib/manufacturer/permissions";
import type { TenantContext } from "@/lib/manufacturer/session";
import { writeAuditLog } from "@/lib/manufacturer/session";
import { emptyToNull } from "@/lib/manufacturer/validation";
import type { z } from "zod";
import type {
  invitationSchema,
  membershipUpdateSchema,
  organizationUpdateSchema,
} from "@/lib/manufacturer/validation";
import { getRoleIdByKey } from "@/modules/manufacturer/auth/service";

const INVITATION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export function getOrganizationProfile(context: TenantContext) {
  const db = getManufacturerDb();
  const organization = db
    .select()
    .from(organizations)
    .where(eq(organizations.id, context.organizationId))
    .get();
  const profile = db
    .select()
    .from(manufacturerProfiles)
    .where(eq(manufacturerProfiles.organizationId, context.organizationId))
    .get();

  if (!organization || !profile) {
    throw new ApiError(404, "ORGANIZATION_NOT_FOUND", "Firma kaydı bulunamadı.");
  }

  return { organization, profile };
}

export function updateOrganizationProfile(
  context: TenantContext,
  input: z.infer<typeof organizationUpdateSchema>,
) {
  const db = getManufacturerDb();
  const now = Date.now();

  db.transaction((tx) => {
    const organizationResult = tx
      .update(organizations)
      .set({
        name: input.name,
        country: input.country,
        city: emptyToNull(input.city),
        email: emptyToNull(input.email),
        phone: emptyToNull(input.phone),
        website: emptyToNull(input.website),
        taxNumber: emptyToNull(input.taxNumber),
        tradeRegistryNumber: emptyToNull(input.tradeRegistryNumber),
        updatedAt: now,
      })
      .where(eq(organizations.id, context.organizationId))
      .run();

    if (organizationResult.changes !== 1) {
      throw new ApiError(404, "ORGANIZATION_NOT_FOUND", "Firma kaydı bulunamadı.");
    }

    tx.update(manufacturerProfiles)
      .set({
        legalName: input.name,
        brandName: emptyToNull(input.brandName),
        address: emptyToNull(input.address),
        foundedYear: input.foundedYear ?? null,
        companyType: emptyToNull(input.companyType),
        mainSector: emptyToNull(input.mainSector),
        employeeCount: input.employeeCount ?? null,
        factoryCount: input.factoryCount ?? null,
        exportExperience: emptyToNull(input.exportExperience),
        about: emptyToNull(input.about),
        updatedAt: now,
      })
      .where(eq(manufacturerProfiles.organizationId, context.organizationId))
      .run();

    tx.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        organizationId: context.organizationId,
        userId: context.userId,
        action: "organization.profile_updated",
        entityType: "organization",
        entityId: context.organizationId,
        metadata: { fields: Object.keys(input) },
        createdAt: now,
      })
      .run();
  });

  return getOrganizationProfile(context);
}

export function listOrganizationMembers(context: TenantContext) {
  const db = getManufacturerDb();
  return db
    .select({
      membershipId: organizationUsers.id,
      userId: users.id,
      fullName: users.fullName,
      email: users.email,
      userStatus: users.status,
      membershipStatus: organizationUsers.status,
      title: organizationUsers.title,
      roleId: roles.id,
      roleKey: roles.key,
      roleName: roles.name,
      joinedAt: organizationUsers.joinedAt,
      lastLoginAt: users.lastLoginAt,
      createdAt: organizationUsers.createdAt,
    })
    .from(organizationUsers)
    .innerJoin(users, eq(organizationUsers.userId, users.id))
    .innerJoin(roles, eq(organizationUsers.roleId, roles.id))
    .where(eq(organizationUsers.organizationId, context.organizationId))
    .orderBy(desc(organizationUsers.createdAt))
    .all();
}

export function listAssignableRoles(context: TenantContext) {
  const db = getManufacturerDb();
  return db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
      description: roles.description,
      isSystem: roles.isSystem,
    })
    .from(roles)
    .where(eq(roles.isSystem, true))
    .orderBy(roles.name)
    .all()
    .filter((role) => role.key !== "manufacturer_owner" || context.role.key === "manufacturer_owner");
}

export function createOrganizationInvitation(
  context: TenantContext,
  input: z.infer<typeof invitationSchema>,
) {
  const db = getManufacturerDb();
  const roleId = getRoleIdByKey(input.roleKey, context.organizationId);
  if (!roleId) throw new ApiError(400, "INVALID_ROLE", "Seçilen rol bulunamadı.");

  const token = createOpaqueToken();
  const now = Date.now();
  const expiresAt = now + INVITATION_DURATION_MS;
  const invitationId = crypto.randomUUID();

  db.transaction((tx) => {
    tx.update(invitations)
      .set({ status: "revoked" })
      .where(
        and(
          eq(invitations.organizationId, context.organizationId),
          eq(invitations.email, input.email),
          eq(invitations.status, "pending"),
        ),
      )
      .run();

    tx.insert(invitations)
      .values({
        id: invitationId,
        organizationId: context.organizationId,
        email: input.email,
        roleId,
        tokenHash: hashToken(token),
        status: "pending",
        expiresAt,
        invitedBy: context.userId,
        createdAt: now,
      })
      .run();

    tx.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        organizationId: context.organizationId,
        userId: context.userId,
        action: "organization.invitation_created",
        entityType: "invitation",
        entityId: invitationId,
        metadata: { email: input.email, roleKey: input.roleKey },
        createdAt: now,
      })
      .run();
  });

  return { invitationId, token, expiresAt };
}

export function listOrganizationInvitations(context: TenantContext) {
  const db = getManufacturerDb();
  return db
    .select({
      id: invitations.id,
      email: invitations.email,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
      createdAt: invitations.createdAt,
      roleKey: roles.key,
      roleName: roles.name,
      invitedBy: users.fullName,
    })
    .from(invitations)
    .innerJoin(roles, eq(invitations.roleId, roles.id))
    .innerJoin(users, eq(invitations.invitedBy, users.id))
    .where(eq(invitations.organizationId, context.organizationId))
    .orderBy(desc(invitations.createdAt))
    .limit(50)
    .all();
}

export function revokeOrganizationInvitation(
  context: TenantContext,
  invitationId: string,
) {
  const db = getManufacturerDb();
  const result = db
    .update(invitations)
    .set({ status: "revoked" })
    .where(
      and(
        eq(invitations.id, invitationId),
        eq(invitations.organizationId, context.organizationId),
        eq(invitations.status, "pending"),
      ),
    )
    .run();

  if (!result.changes) {
    throw new ApiError(404, "INVITATION_NOT_FOUND", "Aktif davet bulunamadı.");
  }

  writeAuditLog({
    organizationId: context.organizationId,
    userId: context.userId,
    action: "organization.invitation_revoked",
    entityType: "invitation",
    entityId: invitationId,
  });
}

export function acceptOrganizationInvitation(input: {
  token: string;
  fullName?: string;
  password?: string;
}) {
  const db = getManufacturerDb();
  const now = Date.now();
  const invitation = db
    .select({
      id: invitations.id,
      organizationId: invitations.organizationId,
      email: invitations.email,
      roleId: invitations.roleId,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
      invitedBy: invitations.invitedBy,
      organizationStatus: organizations.status,
      organizationName: organizations.name,
      roleName: roles.name,
    })
    .from(invitations)
    .innerJoin(organizations, eq(invitations.organizationId, organizations.id))
    .innerJoin(roles, eq(invitations.roleId, roles.id))
    .where(eq(invitations.tokenHash, hashToken(input.token)))
    .get();

  if (!invitation || invitation.status !== "pending") {
    throw new ApiError(400, "INVALID_INVITATION", "Davet bağlantısı geçersiz veya kullanılmış.");
  }

  if (invitation.expiresAt <= now || invitation.organizationStatus !== "active") {
    db.update(invitations)
      .set({ status: "expired" })
      .where(eq(invitations.id, invitation.id))
      .run();
    throw new ApiError(400, "EXPIRED_INVITATION", "Davet bağlantısının süresi dolmuş.");
  }

  const existingUser = db
    .select()
    .from(users)
    .where(eq(users.email, invitation.email))
    .get();

  if (!existingUser && (!input.fullName || !input.password)) {
    throw new ApiError(
      400,
      "INVITEE_DETAILS_REQUIRED",
      "Daveti kabul etmek için ad soyad ve parola belirlemelisiniz.",
    );
  }

  const userId = existingUser?.id ?? crypto.randomUUID();
  const membershipId = crypto.randomUUID();

  db.transaction((tx) => {
    if (!existingUser) {
      tx.insert(users)
        .values({
          id: userId,
          email: invitation.email,
          passwordHash: hashPassword(input.password!),
          fullName: input.fullName!,
          status: "active",
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    const membership = tx
      .select()
      .from(organizationUsers)
      .where(
        and(
          eq(organizationUsers.organizationId, invitation.organizationId),
          eq(organizationUsers.userId, userId),
        ),
      )
      .get();

    if (membership) {
      tx.update(organizationUsers)
        .set({ roleId: invitation.roleId, status: "active", updatedAt: now })
        .where(eq(organizationUsers.id, membership.id))
        .run();
    } else {
      tx.insert(organizationUsers)
        .values({
          id: membershipId,
          organizationId: invitation.organizationId,
          userId,
          roleId: invitation.roleId,
          status: "active",
          invitedBy: invitation.invitedBy,
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }

    tx.update(invitations)
      .set({ status: "accepted", acceptedAt: now })
      .where(eq(invitations.id, invitation.id))
      .run();

    tx.insert(auditLogs)
      .values({
        id: crypto.randomUUID(),
        organizationId: invitation.organizationId,
        userId,
        action: "organization.invitation_accepted",
        entityType: "invitation",
        entityId: invitation.id,
        metadata: { role: invitation.roleName },
        createdAt: now,
      })
      .run();
  });

  return {
    userId,
    organizationId: invitation.organizationId,
    email: invitation.email,
    organizationName: invitation.organizationName,
  };
}

export function updateOrganizationMembership(
  context: TenantContext,
  membershipId: string,
  input: z.infer<typeof membershipUpdateSchema>,
) {
  const db = getManufacturerDb();
  const member = db
    .select({
      membershipId: organizationUsers.id,
      userId: organizationUsers.userId,
      roleId: organizationUsers.roleId,
      roleKey: roles.key,
      status: organizationUsers.status,
    })
    .from(organizationUsers)
    .innerJoin(roles, eq(organizationUsers.roleId, roles.id))
    .where(
      and(
        eq(organizationUsers.id, membershipId),
        eq(organizationUsers.organizationId, context.organizationId),
      ),
    )
    .get();

  if (!member) throw new ApiError(404, "MEMBER_NOT_FOUND", "Kullanıcı üyeliği bulunamadı.");

  if (member.userId === context.userId && (input.roleKey || input.status)) {
    throw new ApiError(
      400,
      "SELF_MEMBERSHIP_CHANGE",
      "Kendi rolünüzü veya üyelik durumunuzu değiştiremezsiniz.",
    );
  }

  let nextRoleId = member.roleId;
  if (input.roleKey) {
    const resolvedRoleId = getRoleIdByKey(input.roleKey, context.organizationId);
    if (!resolvedRoleId) throw new ApiError(400, "INVALID_ROLE", "Seçilen rol bulunamadı.");
    nextRoleId = resolvedRoleId;
  }

  const removesOwner =
    member.roleKey === "manufacturer_owner" &&
    (input.status === "suspended" ||
      (input.roleKey !== undefined && input.roleKey !== "manufacturer_owner"));

  if (removesOwner) {
    const activeOwners = db
      .select({ id: organizationUsers.id })
      .from(organizationUsers)
      .innerJoin(roles, eq(organizationUsers.roleId, roles.id))
      .where(
        and(
          eq(organizationUsers.organizationId, context.organizationId),
          eq(organizationUsers.status, "active"),
          eq(roles.key, "manufacturer_owner"),
        ),
      )
      .all();
    if (activeOwners.length <= 1) {
      throw new ApiError(
        400,
        "LAST_OWNER_PROTECTED",
        "Son aktif firma sahibinin rolü veya durumu değiştirilemez.",
      );
    }
  }

  const now = Date.now();
  db.update(organizationUsers)
    .set({
      roleId: nextRoleId,
      status: input.status ?? member.status,
      title:
        input.title === undefined ? undefined : emptyToNull(input.title),
      updatedAt: now,
    })
    .where(
      and(
        eq(organizationUsers.id, membershipId),
        eq(organizationUsers.organizationId, context.organizationId),
      ),
    )
    .run();

  writeAuditLog({
    organizationId: context.organizationId,
    userId: context.userId,
    action: "organization.membership_updated",
    entityType: "organization_user",
    entityId: membershipId,
    metadata: {
      roleChanged: Boolean(input.roleKey),
      status: input.status,
      titleChanged: input.title !== undefined,
    },
  });
}

export function listUserSessions(context: TenantContext) {
  const db = getManufacturerDb();
  return db
    .select({
      id: userSessions.id,
      ipAddress: userSessions.ipAddress,
      userAgent: userSessions.userAgent,
      expiresAt: userSessions.expiresAt,
      createdAt: userSessions.createdAt,
      lastSeenAt: userSessions.lastSeenAt,
    })
    .from(userSessions)
    .where(
      and(
        eq(userSessions.organizationId, context.organizationId),
        eq(userSessions.userId, context.userId),
        gt(userSessions.expiresAt, Date.now()),
      ),
    )
    .orderBy(desc(userSessions.createdAt))
    .all()
    .map((session) => ({ ...session, isCurrent: session.id === context.sessionId }));
}

export function getAuditLogs(context: TenantContext, page = 1) {
  const db = getManufacturerDb();
  const pageSize = 30;
  const safePage = Math.max(1, Math.min(page, 1000));
  const rows = db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      userFullName: users.fullName,
      userEmail: users.email,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(eq(auditLogs.organizationId, context.organizationId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize)
    .all();

  const totalResult = db
    .select({ value: count() })
    .from(auditLogs)
    .where(eq(auditLogs.organizationId, context.organizationId))
    .get();

  return {
    rows,
    page: safePage,
    pageSize,
    total: totalResult?.value ?? 0,
  };
}

export function getDashboardData(context: TenantContext) {
  const db = getManufacturerDb();
  const memberCount = db
    .select({ value: count() })
    .from(organizationUsers)
    .where(
      and(
        eq(organizationUsers.organizationId, context.organizationId),
        eq(organizationUsers.status, "active"),
      ),
    )
    .get();

  const activeSessionCount = db
    .select({ value: count() })
    .from(userSessions)
    .where(
      and(
        eq(userSessions.organizationId, context.organizationId),
        gt(userSessions.expiresAt, Date.now()),
      ),
    )
    .get();

  const recentAudit = db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      createdAt: auditLogs.createdAt,
      userFullName: users.fullName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(eq(auditLogs.organizationId, context.organizationId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(6)
    .all();

  return {
    memberCount: memberCount?.value ?? 0,
    activeSessionCount: activeSessionCount?.value ?? 0,
    recentAudit,
  };
}

export function getSystemRoleByKey(roleKey: string) {
  return SYSTEM_ROLES.find((role) => role.key === roleKey) ?? null;
}

export function hasActiveMembershipInAnotherOrganization(
  userId: string,
  organizationId: string,
) {
  const db = getManufacturerDb();
  const membership = db
    .select({ id: organizationUsers.id })
    .from(organizationUsers)
    .where(
      and(
        eq(organizationUsers.userId, userId),
        ne(organizationUsers.organizationId, organizationId),
        eq(organizationUsers.status, "active"),
      ),
    )
    .get();
  return Boolean(membership);
}