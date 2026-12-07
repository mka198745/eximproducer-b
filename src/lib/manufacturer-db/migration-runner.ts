import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { manufacturerMigrations } from "./migrations/0001_initial";

type SqliteDatabase = Database.Database;

function checksum(sql: string) {
  return createHash("sha256").update(sql).digest("hex");
}

export function runManufacturerMigrations(sqlite: SqliteDatabase) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS migration_history (
      version INTEGER PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = sqlite
    .prepare("SELECT version, checksum FROM migration_history")
    .all() as Array<{ version: number; checksum: string }>;
  const appliedByVersion = new Map(applied.map((row) => [row.version, row.checksum]));

  for (const migration of manufacturerMigrations) {
    const migrationChecksum = checksum(migration.sql);
    const previousChecksum = appliedByVersion.get(migration.version);

    if (previousChecksum) {
      if (previousChecksum !== migrationChecksum) {
        throw new Error(
          `Manufacturer migration ${migration.version} checksum uyuşmazlığı. Uygulanmış migration değiştirilemez.`,
        );
      }
      continue;
    }

    const applyMigration = sqlite.transaction(() => {
      sqlite.exec(migration.sql);
      sqlite
        .prepare(
          "INSERT INTO migration_history (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)",
        )
        .run(migration.version, migration.name, migrationChecksum, Date.now());
    });

    applyMigration();
  }
}