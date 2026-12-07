import type { ManufacturerMigration } from "./0001_initial";

/**
 * Auth hardening: durable revocation, brute-force counters and the one-time
 * handoff nonces used when third-party cookies are blocked (iframe previews).
 */
export const authHardeningMigration: ManufacturerMigration = {
  version: 2,
  name: "auth_hardening",
  sql: `
    -- Session revocation: rows stay for auditing instead of being deleted.
    ALTER TABLE user_sessions ADD COLUMN revoked_at INTEGER;
    CREATE INDEX IF NOT EXISTS user_sessions_revoked_idx ON user_sessions(revoked_at);

    -- Brute-force protection counters (column defaults keep existing rows valid).
    ALTER TABLE users ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN locked_until INTEGER;

    -- Single-use handoff/claim nonces. The raw nonce never reaches the database,
    -- only its sha256 digest (jti).
    CREATE TABLE IF NOT EXISTS auth_nonces (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      jti TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'handoff',
      expires_at INTEGER NOT NULL,
      consumed_at INTEGER,
      ip_address TEXT,
      user_agent TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS auth_nonces_jti_unique ON auth_nonces(jti);
    CREATE INDEX IF NOT EXISTS auth_nonces_expires_idx ON auth_nonces(expires_at);
  `,
};
