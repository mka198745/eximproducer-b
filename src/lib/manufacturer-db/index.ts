import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { runManufacturerMigrations } from "./migration-runner";
import * as schema from "./schema";
import { seedManufacturerDatabase } from "./seed";

const globalForManufacturerDb = globalThis as typeof globalThis & {
  __eximeraManufacturerSqlite?: Database.Database;
  __eximeraManufacturerDbReady?: boolean;
};

/**
 * The portal database path must be stable regardless of the process working
 * directory. Next.js standalone builds change the cwd to `.next/standalone`,
 * which would otherwise silently create a second, empty database.
 */
function resolveDatabaseFile() {
  const projectRoot = process.env.PROJECT_ROOT ?? process.cwd();
  const configured = process.env.MANUFACTURER_DATABASE_PATH;

  if (!configured) {
    return path.join(projectRoot, "data", "eximera-manufacturer.db");
  }

  return path.isAbsolute(configured)
    ? configured
    : path.resolve(projectRoot, configured);
}

export const MANUFACTURER_DATABASE_FILE = resolveDatabaseFile();

function createConnection() {
  mkdirSync(path.dirname(MANUFACTURER_DATABASE_FILE), { recursive: true });

  const sqlite = new Database(MANUFACTURER_DATABASE_FILE);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("synchronous = NORMAL");
  return sqlite;
}

const sqlite = globalForManufacturerDb.__eximeraManufacturerSqlite ?? createConnection();

if (process.env.NODE_ENV !== "production") {
  globalForManufacturerDb.__eximeraManufacturerSqlite = sqlite;
}

export const manufacturerDb: BetterSQLite3Database<typeof schema> = drizzle(sqlite, {
  schema,
});

export function getManufacturerDb() {
  if (!globalForManufacturerDb.__eximeraManufacturerDbReady) {
    runManufacturerMigrations(sqlite);
    seedManufacturerDatabase(manufacturerDb);
    globalForManufacturerDb.__eximeraManufacturerDbReady = true;
  }
  return manufacturerDb;
}

export function getManufacturerDatabaseHealth() {
  const db = getManufacturerDb();
  db.select({ value: schema.systemSettings.id }).from(schema.systemSettings).limit(1).get();
  const migration = sqlite
    .prepare("SELECT COALESCE(MAX(version), 0) AS version FROM migration_history")
    .get() as { version: number } | undefined;

  return {
    connected: true,
    file: path.basename(MANUFACTURER_DATABASE_FILE),
    journalMode: sqlite.pragma("journal_mode", { simple: true }) as string,
    foreignKeys: sqlite.pragma("foreign_keys", { simple: true }) === 1,
    migrationVersion: migration?.version ?? 0,
  };
}