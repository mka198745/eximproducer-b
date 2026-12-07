#!/usr/bin/env node
/**
 * Deletes the Manufacturer Portal SQLite database so the next request recreates
 * it from scratch (migrations + RBAC seed run automatically on first access).
 *
 *   npm run db:reset
 */
import { rmSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const ROOT = path.resolve(import.meta.dirname, "..");
dotenv.config({ path: [path.join(ROOT, ".env.local"), path.join(ROOT, ".env")], quiet: true });

const configured = process.env.MANUFACTURER_DATABASE_PATH ?? path.join(ROOT, "data", "eximera-manufacturer.db");
const target = path.isAbsolute(configured) ? configured : path.resolve(ROOT, configured);

for (const suffix of ["", "-shm", "-wal"]) {
  rmSync(`${target}${suffix}`, { force: true });
}

console.log(`Manufacturer portal database removed: ${target}`);
console.log("It will be recreated with a clean schema on the next server request.");
