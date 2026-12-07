import type Database from "better-sqlite3";
import { authHardeningMigration } from "./0002_auth_hardening";

export type ManufacturerMigration = {
  version: number;
  name: string;
  sql: string;
};

export const manufacturerMigrations: ManufacturerMigration[] = [
  {
    version: 1,
    name: "manufacturer_foundation",
    sql: `
      CREATE TABLE IF NOT EXISTS organizations (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        verification_status TEXT NOT NULL DEFAULT 'draft',
        country TEXT,
        city TEXT,
        email TEXT,
        phone TEXT,
        website TEXT,
        tax_number TEXT,
        trade_registry_number TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_unique ON organizations(slug);

      CREATE TABLE IF NOT EXISTS manufacturer_profiles (
        organization_id TEXT PRIMARY KEY NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        legal_name TEXT NOT NULL,
        brand_name TEXT,
        address TEXT,
        founded_year INTEGER,
        company_type TEXT,
        main_sector TEXT,
        employee_count INTEGER,
        factory_count INTEGER,
        annual_revenue_range TEXT,
        export_experience TEXT,
        about TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        last_login_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);

      CREATE TABLE IF NOT EXISTS roles (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        is_system INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS roles_organization_key_unique ON roles(organization_id, key);
      CREATE INDEX IF NOT EXISTS roles_organization_idx ON roles(organization_id);

      CREATE TABLE IF NOT EXISTS permissions (
        id TEXT PRIMARY KEY NOT NULL,
        key TEXT NOT NULL,
        name TEXT NOT NULL,
        module TEXT NOT NULL,
        description TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS permissions_key_unique ON permissions(key);

      CREATE TABLE IF NOT EXISTS role_permissions (
        role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (role_id, permission_id)
      );

      CREATE TABLE IF NOT EXISTS organization_users (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id TEXT NOT NULL REFERENCES roles(id),
        status TEXT NOT NULL DEFAULT 'active',
        title TEXT,
        invited_by TEXT REFERENCES users(id),
        joined_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS organization_users_org_user_unique ON organization_users(organization_id, user_id);
      CREATE INDEX IF NOT EXISTS organization_users_user_idx ON organization_users(user_id);
      CREATE INDEX IF NOT EXISTS organization_users_org_idx ON organization_users(organization_id);

      CREATE TABLE IF NOT EXISTS user_sessions (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        ip_address TEXT,
        user_agent TEXT,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER
      );
      CREATE UNIQUE INDEX IF NOT EXISTS user_sessions_token_hash_unique ON user_sessions(token_hash);
      CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions(user_id);
      CREATE INDEX IF NOT EXISTS user_sessions_expires_idx ON user_sessions(expires_at);

      CREATE TABLE IF NOT EXISTS invitations (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        role_id TEXT NOT NULL REFERENCES roles(id),
        token_hash TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        expires_at INTEGER NOT NULL,
        invited_by TEXT NOT NULL REFERENCES users(id),
        accepted_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS invitations_token_hash_unique ON invitations(token_hash);
      CREATE INDEX IF NOT EXISTS invitations_org_email_idx ON invitations(organization_id, email);
      CREATE INDEX IF NOT EXISTS invitations_status_idx ON invitations(status);

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity_type TEXT,
        entity_id TEXT,
        metadata TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS audit_logs_org_created_idx ON audit_logs(organization_id, created_at);
      CREATE INDEX IF NOT EXISTS audit_logs_user_idx ON audit_logs(user_id);

      CREATE TABLE IF NOT EXISTS security_events (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event_type TEXT NOT NULL,
        severity TEXT NOT NULL DEFAULT 'info',
        ip_address TEXT,
        user_agent TEXT,
        metadata TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS security_events_org_created_idx ON security_events(organization_id, created_at);
      CREATE INDEX IF NOT EXISTS security_events_type_idx ON security_events(event_type);

      CREATE TABLE IF NOT EXISTS rate_limit_buckets (
        key TEXT PRIMARY KEY NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        reset_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS external_systems (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        base_url TEXT,
        status TEXT NOT NULL DEFAULT 'inactive',
        last_sync_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS external_systems_code_unique ON external_systems(code);

      CREATE TABLE IF NOT EXISTS integration_events (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
        direction TEXT NOT NULL,
        source_system TEXT NOT NULL,
        target_system TEXT NOT NULL,
        event_type TEXT NOT NULL,
        external_reference TEXT,
        idempotency_key TEXT NOT NULL,
        payload TEXT,
        status TEXT NOT NULL DEFAULT 'received',
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        occurred_at INTEGER NOT NULL,
        processed_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS integration_events_idempotency_unique ON integration_events(idempotency_key);
      CREATE INDEX IF NOT EXISTS integration_events_org_status_idx ON integration_events(organization_id, status);

      CREATE TABLE IF NOT EXISTS idempotency_records (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
        scope TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        response_status INTEGER,
        response_body TEXT,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idempotency_scope_key_unique ON idempotency_records(scope, idempotency_key);
      CREATE INDEX IF NOT EXISTS idempotency_expires_idx ON idempotency_records(expires_at);

      CREATE TABLE IF NOT EXISTS system_settings (
        id TEXT PRIMARY KEY NOT NULL,
        organization_id TEXT REFERENCES organizations(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        value TEXT,
        is_sensitive INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS system_settings_org_key_unique ON system_settings(organization_id, key);
    `,
  },
  authHardeningMigration,
];

export type SqliteConnection = Database.Database;