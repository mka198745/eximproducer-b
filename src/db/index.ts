import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Central EXIMERA CORE (PostgreSQL) connection.
 *
 * The Manufacturer Portal itself lives in an independent SQLite database
 * (see `src/lib/manufacturer-db`). This module only serves the core
 * health/integration boundary, so it must never crash the whole application
 * when the core database is not configured.
 *
 * Connections are therefore created lazily on first use instead of at import
 * time. `next build` and every portal route keep working without a core
 * database; only `/api/health` reports the missing configuration.
 */

type CoreDatabase = ReturnType<typeof drizzle>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: CoreDatabase;
};

export function isCoreDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL);
}

function createPool() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  return new Pool({ connectionString: databaseUrl });
}

function getPool() {
  if (!globalForDb.__arenaNextJsPostgresqlPool) {
    globalForDb.__arenaNextJsPostgresqlPool = createPool();
  }
  return globalForDb.__arenaNextJsPostgresqlPool;
}

export function getCoreDb() {
  if (!globalForDb.__arenaNextJsPostgresqlDb) {
    globalForDb.__arenaNextJsPostgresqlDb = drizzle(getPool());
  }
  return globalForDb.__arenaNextJsPostgresqlDb;
}

export async function checkCoreDatabase() {
  if (!isCoreDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      reason: "DATABASE_URL_NOT_CONFIGURED" as const,
    };
  }

  try {
    await getCoreDb().execute("select 1");
    return { configured: true, connected: true };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      reason: error instanceof Error ? error.message : "CORE_DATABASE_UNREACHABLE",
    };
  }
}

/**
 * Lazy stand-ins so existing `import { db, pool } from "@/db"` call sites keep
 * working while imports stay side-effect free.
 */
export const db = new Proxy({} as CoreDatabase, {
  get(_target, property) {
    const instance = getCoreDb();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export const pool = new Proxy({} as Pool, {
  get(_target, property) {
    const instance = getPool();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
