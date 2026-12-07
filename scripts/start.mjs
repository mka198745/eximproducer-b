#!/usr/bin/env node
/**
 * Production launcher for the EXIMERA Manufacturer Portal.
 *
 *   npm run deploy     → ensure CORE PostgreSQL, build, then serve
 *   npm start          → serve the existing build (bootstraps the DB too)
 *
 * It wires up the pieces that a bare `next start` does not handle for this
 * deployment:
 *   - loads `.env.local` / `.env` before the server starts
 *   - guarantees the embedded CORE PostgreSQL is running with `app_db`
 *   - copies static assets next to the standalone server output
 *   - binds to 0.0.0.0 so the hosted live preview can reach it
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

const ROOT = path.resolve(import.meta.dirname, "..");
const STANDALONE = path.join(ROOT, ".next", "standalone");
const SERVER = path.join(STANDALONE, "server.js");

dotenv.config({ path: [path.join(ROOT, ".env.local"), path.join(ROOT, ".env")], quiet: true });

const PORT = process.env.PORT ?? "3000";
const HOSTNAME = process.env.HOSTNAME ?? "0.0.0.0";

/**
 * Decide whether session cookies must be `Secure`.
 *
 * The Next.js standalone server rewrites `x-forwarded-proto` to `http`, so the
 * app cannot sniff the public scheme per request. Instead we infer it here:
 * a PUBLIC_ORIGIN / APP_BASE_URL wins, then the hosting-provided addresses
 * (E2B preview sets E2B_PUBLIC_ORIGIN / E2B_SANDBOX_URL, all HTTPS).
 */
const env = (name) => {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
};

const declaredOrigin =
  env("PUBLIC_ORIGIN") ?? env("APP_BASE_URL") ?? env("E2B_PUBLIC_ORIGIN") ?? "";

/**
 * Ports published by the hosting platform are exposed over HTTPS only. Treating
 * a published port as plain-HTTP localhost produced non-Secure cookies in the
 * preview, the browser discarded them, and the panel stayed on
 * "Oturum doğrulanıyor" forever.
 */
const isHostedPreview = Boolean(
  process.env.E2B_SANDBOX_ID ||
    process.env.E2B_PUBLIC_ORIGIN ||
    process.env.E2B_SANDBOX_URL ||
    process.env.VERCEL_URL ||
    process.env.ARENA_SANDBOX_ID,
);

const hostingOrigin = [
  env("E2B_PUBLIC_ORIGIN"),
  env("E2B_SANDBOX_URL"),
  env("VERCEL_URL") ? `https://${env("VERCEL_URL")}` : undefined,
].find(Boolean);

const publicOrigin =
  declaredOrigin ||
  (hostingOrigin ? hostingOrigin.replace(/^http:\/\//, "https://") : `http://localhost:${PORT}`);

const cookieSecure =
  env("COOKIE_SECURE") ??
  (isHostedPreview || publicOrigin.startsWith("https://") ? "true" : "false");

console.log(`i Cookie scheme: ${cookieSecure === "true" ? "Secure" : "insecure-local"} (detected origin hint: ${publicOrigin})`);

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

if (!existsSync(SERVER)) {
  fail("No production build found. Run `npm run build` (or `npm run deploy`) first.");
}

// Keep the standalone output self-contained.
const staticSource = path.join(ROOT, ".next", "static");
const staticTarget = path.join(STANDALONE, ".next", "static");
if (existsSync(staticSource) && !existsSync(staticTarget)) {
  cpSync(staticSource, staticTarget, { recursive: true });
}
const publicSource = path.join(ROOT, "public");
const publicTarget = path.join(STANDALONE, "public");
if (existsSync(publicSource) && !existsSync(publicTarget)) {
  cpSync(publicSource, publicTarget, { recursive: true });
}

// CORE PostgreSQL is optional: without DATABASE_URL the portal still runs and
// /api/health reports `core.status = "not_configured"`.
if (process.env.DATABASE_URL) {
  const db = spawnSync(process.execPath, [path.join(ROOT, "scripts", "postgres.mjs"), "ensure-db"], {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  });
  if (db.status !== 0) {
    console.warn("⚠ CORE PostgreSQL could not be started; continuing without it.");
  }
} else {
  console.log("i DATABASE_URL not set — starting without the central CORE database.");
}

const child = spawn(process.execPath, [SERVER], {
  cwd: ROOT,
  stdio: "inherit",
  env: {
    ...process.env,
    // Standalone builds should not be flagged as dev for cookie/security rules,
    // but the preview host is served over HTTPS so secure cookies are correct.
    NODE_ENV: "production",
    // Pin the project root so the SQLite database and storage paths stay
    // outside `.next/standalone` even though Next changes the server cwd.
    PROJECT_ROOT: ROOT,
    // PUBLIC_ORIGIN is intentionally NOT set: the real host differs per request
    // behind the preview proxy, and a pinned value would override detection.
    // Only the cookie scheme is decided at boot.
    COOKIE_SECURE: cookieSecure,
    MANUFACTURER_DATABASE_PATH:
      process.env.MANUFACTURER_DATABASE_PATH ?? path.join(ROOT, "data", "eximera-manufacturer.db"),
    PORT,
    HOSTNAME,
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code) => process.exit(code ?? 0));
