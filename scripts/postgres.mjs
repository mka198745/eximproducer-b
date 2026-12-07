#!/usr/bin/env node
/**
 * Starts (or stops) the embedded PostgreSQL instance used by EXIMERA CORE.
 *
 * This machine has no system PostgreSQL and no root access, so the deployment
 * ships a self-contained PostgreSQL 16 binary through the `pgserver` Python
 * package (installed in `.venv`). The cluster lives in `data/pg` and listens on
 * 127.0.0.1:55432 — never exposed publicly.
 *
 * Usage:
 *   node scripts/postgres.mjs start
 *   node scripts/postgres.mjs stop
 *   node scripts/postgres.mjs status
 *   node scripts/postgres.mjs ensure-db
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PGDATA = path.join(ROOT, "data", "pg");
const BIN = path.join(ROOT, ".venv/lib/python3.11/site-packages/pgserver/pginstall/bin");
const PG_PORT = process.env.POSTGRES_PORT ?? "55432";
const PG_HOST = "127.0.0.1";
const APP_DB = process.env.POSTGRES_APP_DB ?? "app_db";
const PYTHON = path.join(ROOT, ".venv", "bin", "python");

function bin(name) {
  return path.join(BIN, name);
}

function run(name, args, options = {}) {
  return spawnSync(bin(name), args, {
    encoding: "utf8",
    ...options,
  });
}

function isRunning() {
  const result = run("pg_isready", ["-h", PG_HOST, "-p", PG_PORT]);
  return result.status === 0;
}

function primaryInstance() {
  if (!existsSync(path.join(PGDATA, "PG_VERSION"))) return null;
  // Find a running postmaster for this data directory.
  const ps = spawnSync("ps", ["-eo", "pid,args"], { encoding: "utf8" });
  const line = ps.stdout
    .split("\n")
    .find((entry) => entry.includes("postgres") && entry.includes(`-D ${PGDATA}`));
  if (!line) return null;
  return Number(line.trim().split(/\s+/)[0]);
}

function warmBoot() {
  // A stopped cluster has no configured port, so let pgserver bring it up
  // (it starts a port-less localhost server and configures data/pg).
  if (!existsSync(PYTHON)) {
    throw new Error(
      "Embedded PostgreSQL runtime is missing. Run: python3 -m venv .venv && .venv/bin/pip install pgserver",
    );
  }
  const script = `
import warnings
warnings.filterwarnings("ignore")
import pgserver
server = pgserver.get_server(${JSON.stringify(PGDATA)}, cleanup_mode=None)
print(server.get_uri())
`;
  const result = spawnSync(PYTHON, ["-c", script], { encoding: "utf8", cwd: ROOT });
  if (result.status !== 0) {
    throw new Error(result.stderr || "pgserver bootstrap failed");
  }
}

function ensureConfigured() {
  const confPath = path.join(PGDATA, "postgresql.conf");
  const conf = readFileSync(confPath, "utf8");
  if (conf.includes(`port = ${PG_PORT}`)) return;

  let updated = conf.replace(/^#?port\s*=.*$/m, `port = ${PG_PORT}`);
  if (!/^port\s*=/m.test(updated)) updated += `\nport = ${PG_PORT}\n`;
  updated = updated.replace(
    /^#?listen_addresses\s*=.*$/m,
    "listen_addresses = '127.0.0.1'",
  );
  if (!/^listen_addresses\s*=/m.test(updated)) {
    updated += "listen_addresses = '127.0.0.1'\n";
  }
  writeFileSync(confPath, updated);
}

function start() {
  if (isRunning() && primaryInstance()) {
    console.log(`PostgreSQL already running on ${PG_HOST}:${PG_PORT}`);
    return;
  }

  const pid = primaryInstance();
  if (pid) {
    // Running but on an unexpected port/state; restart cleanly.
    console.log("PostgreSQL running with unexpected configuration, restarting...");
    run("pg_ctl", ["-D", PGDATA, "stop", "-m", "fast"]);
  }

  if (!existsSync(path.join(PGDATA, "PG_VERSION"))) {
    console.log("Initialising PostgreSQL cluster in data/pg ...");
    warmBoot();
    // pgserver leaves a handle-held server running; stop it before reconfiguring.
    run("pg_ctl", ["-D", PGDATA, "stop", "-m", "fast"]);
  }

  ensureConfigured();

  const started = run("pg_ctl", ["-D", PGDATA, "-l", path.join(PGDATA, "log"), "start"]);
  if (started.status !== 0) {
    console.error(started.stdout, started.stderr);
    throw new Error("PostgreSQL failed to start");
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (isRunning()) break;
    spawnSync("sleep", ["0.5"]);
  }
  console.log(`PostgreSQL ready on ${PG_HOST}:${PG_PORT}`);
}

function stop() {
  if (!existsSync(path.join(PGDATA, "PG_VERSION"))) {
    console.log("No PostgreSQL cluster found, nothing to stop.");
    return;
  }
  run("pg_ctl", ["-D", PGDATA, "stop", "-m", "fast"]);
  console.log("PostgreSQL stopped.");
}

function status() {
  console.log(
    JSON.stringify(
      {
        running: isRunning(),
        pid: primaryInstance(),
        host: PG_HOST,
        port: Number(PG_PORT),
        pgdata: PGDATA,
      },
      null,
      2,
    ),
  );
}

function ensureDb() {
  start();
  const exists = run("psql", [
    "-h", PG_HOST, "-p", PG_PORT, "-U", "postgres", "-tAc",
    `SELECT 1 FROM pg_database WHERE datname = '${APP_DB}'`,
  ]);
  if (exists.stdout.trim() === "1") {
    console.log(`Database "${APP_DB}" already exists.`);
    return;
  }
  const created = run("createdb", [
    "-h", PG_HOST, "-p", PG_PORT, "-U", "postgres", APP_DB,
  ]);
  if (created.status !== 0) {
    throw new Error(created.stderr || `Failed to create database ${APP_DB}`);
  }
  console.log(`Database "${APP_DB}" created.`);
}

const command = process.argv[2] ?? "start";
if (command === "start") start();
else if (command === "stop") stop();
else if (command === "status") status();
else if (command === "ensure-db") ensureDb();
else {
  console.error(`Unknown command: ${command}`);
  process.exit(1);
}
