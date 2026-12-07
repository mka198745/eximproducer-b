import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const createdAt = () => integer("created_at").notNull().$defaultFn(() => Date.now());
const updatedAt = () => integer("updated_at").notNull().$defaultFn(() => Date.now());

export const organizations = sqliteTable(
  "organizations",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    status: text("status").notNull().default("active"),
    verificationStatus: text("verification_status").notNull().default("draft"),
    country: text("country"),
    city: text("city"),
    email: text("email"),
    phone: text("phone"),
    website: text("website"),
    taxNumber: text("tax_number"),
    tradeRegistryNumber: text("trade_registry_number"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("organizations_slug_unique").on(table.slug)],
);

export const manufacturerProfiles = sqliteTable("manufacturer_profiles", {
  organizationId: text("organization_id")
    .primaryKey()
    .references(() => organizations.id, { onDelete: "cascade" }),
  legalName: text("legal_name").notNull(),
  brandName: text("brand_name"),
  address: text("address"),
  foundedYear: integer("founded_year"),
  companyType: text("company_type"),
  mainSector: text("main_sector"),
  employeeCount: integer("employee_count"),
  factoryCount: integer("factory_count"),
  annualRevenueRange: text("annual_revenue_range"),
  exportExperience: text("export_experience"),
  about: text("about"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = sqliteTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    status: text("status").notNull().default("active"),
    lastLoginAt: integer("last_login_at"),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: integer("locked_until"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const roles = sqliteTable(
  "roles",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("roles_organization_key_unique").on(table.organizationId, table.key),
    index("roles_organization_idx").on(table.organizationId),
  ],
);

export const permissions = sqliteTable(
  "permissions",
  {
    id: id(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    module: text("module").notNull(),
    description: text("description"),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex("permissions_key_unique").on(table.key)],
);

export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: text("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [primaryKey({ columns: [table.roleId, table.permissionId] })],
);

export const organizationUsers = sqliteTable(
  "organization_users",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id),
    status: text("status").notNull().default("active"),
    title: text("title"),
    invitedBy: text("invited_by").references(() => users.id),
    joinedAt: integer("joined_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("organization_users_org_user_unique").on(
      table.organizationId,
      table.userId,
    ),
    index("organization_users_user_idx").on(table.userId),
    index("organization_users_org_idx").on(table.organizationId),
  ],
);

export const userSessions = sqliteTable(
  "user_sessions",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: integer("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    lastSeenAt: integer("last_seen_at"),
    revokedAt: integer("revoked_at"),
  },
  (table) => [
    uniqueIndex("user_sessions_token_hash_unique").on(table.tokenHash),
    index("user_sessions_user_idx").on(table.userId),
    index("user_sessions_expires_idx").on(table.expiresAt),
  ],
);

export const authNonces = sqliteTable(
  "auth_nonces",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    jti: text("jti").notNull(),
    purpose: text("purpose").notNull().default("handoff"),
    expiresAt: integer("expires_at").notNull(),
    consumedAt: integer("consumed_at"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("auth_nonces_jti_unique").on(table.jti),
    index("auth_nonces_expires_idx").on(table.expiresAt),
  ],
);

export const invitations = sqliteTable(
  "invitations",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id),
    tokenHash: text("token_hash").notNull(),
    status: text("status").notNull().default("pending"),
    expiresAt: integer("expires_at").notNull(),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => users.id),
    acceptedAt: integer("accepted_at"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("invitations_token_hash_unique").on(table.tokenHash),
    index("invitations_org_email_idx").on(table.organizationId, table.email),
    index("invitations_status_idx").on(table.status),
  ],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (table) => [
    index("audit_logs_org_created_idx").on(table.organizationId, table.createdAt),
    index("audit_logs_user_idx").on(table.userId),
  ],
);

export const securityEvents = sqliteTable(
  "security_events",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    eventType: text("event_type").notNull(),
    severity: text("severity").notNull().default("info"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (table) => [
    index("security_events_org_created_idx").on(table.organizationId, table.createdAt),
    index("security_events_type_idx").on(table.eventType),
  ],
);

export const rateLimitBuckets = sqliteTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: integer("reset_at").notNull(),
  updatedAt: updatedAt(),
});

export const externalSystems = sqliteTable(
  "external_systems",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    baseUrl: text("base_url"),
    status: text("status").notNull().default("inactive"),
    lastSyncAt: integer("last_sync_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("external_systems_code_unique").on(table.code)],
);

export const integrationEvents = sqliteTable(
  "integration_events",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    direction: text("direction").notNull(),
    sourceSystem: text("source_system").notNull(),
    targetSystem: text("target_system").notNull(),
    eventType: text("event_type").notNull(),
    externalReference: text("external_reference"),
    idempotencyKey: text("idempotency_key").notNull(),
    payload: text("payload", { mode: "json" }).$type<Record<string, unknown>>(),
    status: text("status").notNull().default("received"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    occurredAt: integer("occurred_at").notNull(),
    processedAt: integer("processed_at"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("integration_events_idempotency_unique").on(table.idempotencyKey),
    index("integration_events_org_status_idx").on(table.organizationId, table.status),
  ],
);

export const idempotencyRecords = sqliteTable(
  "idempotency_records",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    scope: text("scope").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(),
    responseStatus: integer("response_status"),
    responseBody: text("response_body", { mode: "json" }).$type<Record<string, unknown>>(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("idempotency_scope_key_unique").on(table.scope, table.idempotencyKey),
    index("idempotency_expires_idx").on(table.expiresAt),
  ],
);

export const systemSettings = sqliteTable(
  "system_settings",
  {
    id: id(),
    organizationId: text("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    value: text("value", { mode: "json" }).$type<unknown>(),
    isSensitive: integer("is_sensitive", { mode: "boolean" }).notNull().default(false),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex("system_settings_org_key_unique").on(table.organizationId, table.key)],
);

export const migrationHistory = sqliteTable("migration_history", {
  version: integer("version").primaryKey(),
  name: text("name").notNull(),
  checksum: text("checksum").notNull(),
  appliedAt: integer("applied_at")
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type Organization = typeof organizations.$inferSelect;
export type User = typeof users.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type OrganizationUser = typeof organizationUsers.$inferSelect;