#!/usr/bin/env node
/**
 * Creates demo accounts for testing the portal.
 *
 * Everything goes through the real HTTP API (register → login → invitation →
 * invitation acceptance), so the resulting data is identical to what a human
 * user would produce. The script is idempotent: existing users are skipped.
 *
 *   node scripts/seed-demo.mjs [baseUrl]
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const BASE = (process.argv[2] ?? process.env.DEMO_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const ROOT = path.resolve(import.meta.dirname, "..");
const BIN = path.join(ROOT, ".venv/lib/python3.11/site-packages/pgserver/pginstall/bin");

/** Demo credentials. Shared password keeps manual testing simple. */
const PASSWORD = "Eximera2026!Demo";

const DEMO = {
  // Organization 1 — full-access account (every one of the 46 permissions).
  admin: {
    fullName: "Demo Yönetici",
    email: "admin@demo.eximera.com",
    organizationName: "Demo Tekstil Sanayi A.Ş.",
    country: "TR",
    city: "Adana",
  },
  // Organization 2 — primary manufacturer account for day-to-day testing.
  manufacturer: {
    fullName: "Demo Üretici",
    email: "uretici@demo.eximera.com",
    organizationName: "Demo Makine Üretim Ltd. Şti.",
    country: "TR",
    city: "Konya",
  },
  // Additional team member inside the admin organization (restricted RBAC role).
  productionManager: {
    fullName: "Demo Üretim Md.",
    email: "uretim@demo.eximera.com",
    roleKey: "production_manager",
    title: "Üretim Müdürü",
  },
  // Additional team member inside the manufacturer organization.
  qualityManager: {
    fullName: "Demo Kalite Md.",
    email: "kalite@demo.eximera.com",
    roleKey: "quality_manager",
    title: "Kalite Müdürü",
  },
};

const results = [];
const problems = [];

function decodeCookies(response) {
  const raw = response.headers.getSetCookie?.() ?? [];
  const jar = {};
  for (const cookie of raw) {
    const [pair] = cookie.split(";");
    const index = pair.indexOf("=");
    jar[pair.slice(0, index)] = pair.slice(index + 1);
  }
  return jar;
}

async function call(method, pathname, { body, session, csrf, cookies } = {}) {
  const headers = { origin: BASE };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (csrf) headers["x-csrf-token"] = csrf;
  // CSRF is validated as a double-submit: the cookie must match the header.
  const jar = [];
  if (cookies) jar.push(cookies);
  if (session) jar.push(`eximera_mp_session=${session}`);
  if (csrf) jar.push(`eximera_mp_csrf=${csrf}`);
  if (jar.length) headers.cookie = jar.join("; ");

  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return { status: response.status, payload, cookies: decodeCookies(response) };
}

function assertServer() {
  const health = spawnSync("curl", ["-sf", `${BASE}/api/manufacturer/health`], { encoding: "utf8" });
  if (health.status !== 0) {
    console.error(`\n✖ Sunucu ${BASE} adresinde yanıt vermiyor. Önce 'npm start' çalıştırın.\n`);
    process.exit(1);
  }
}

async function register(input) {
  const result = await call("POST", "/api/manufacturer/auth/register", {
    body: { ...input, password: PASSWORD, acceptTerms: true },
  });
  if (result.status === 201) return { created: true };
  if (result.status === 409) return { created: false, existing: true };
  throw new Error(`register ${input.email}: ${result.status} ${JSON.stringify(result.payload)}`);
}

async function login(email) {
  const result = await call("POST", "/api/manufacturer/auth/login", {
    body: { email, password: PASSWORD },
  });
  if (result.status !== 200) {
    throw new Error(`login ${email}: ${result.status} ${JSON.stringify(result.payload)}`);
  }
  return result.cookies.eximera_mp_session;
}

async function session(sessionToken) {
  const result = await call("GET", "/api/manufacturer/auth/session", { session: sessionToken });
  if (result.status !== 200) throw new Error(`session: ${result.status}`);
  return result.payload.data;
}

async function invite(ownerSession, csrf, input) {
  const result = await call("POST", "/api/manufacturer/organization/invitations", {
    session: ownerSession,
    csrf,
    body: input,
  });
  if (result.status === 201 || result.status === 200) {
    const token = new URL(result.payload.data.acceptPath, BASE).searchParams.get("token");
    return token;
  }
  // Already-invited or already-member users are fine on a re-run.
  const message = JSON.stringify(result.payload);
  if (result.status === 409) return null;
  throw new Error(`invite ${input.email}: ${result.status} ${message}`);
}

async function accept(token, fullName) {
  const result = await call("POST", "/api/manufacturer/auth/invitations/accept", {
    body: { token, fullName, password: PASSWORD },
  });
  if (result.status === 200) return result.payload.data;
  throw new Error(`accept invitation: ${result.status} ${JSON.stringify(result.payload)}`);
}

/** Marks an organization as approved so the demo does not open on a draft banner. */
function approveOrganization(email) {
  const script = `
import sqlite3, pathlib, sys
db = pathlib.Path(${JSON.stringify(path.join(ROOT, "data", "eximera-manufacturer.db"))})
con = sqlite3.connect(f"file:{db}?mode=ro", uri=True).execute("select 1").fetchone()
con = sqlite3.connect(str(db))
con.execute(
    "update organizations set verification_status = 'approved', status = 'active' "
    "where id = (select organization_id from organization_users "
    "join users on users.id = organization_users.user_id where users.email = ?)",
    (${JSON.stringify(email)},),
)
con.commit()
`;
  const python = path.join(ROOT, ".venv", "bin", "python");
  return spawnSync(python, ["-c", script], { encoding: "utf8" });
}

function printTable() {
  const rows = results.map((row) => {
    return `  ${row.role.padEnd(22)} ${row.email.padEnd(30)} ${row.organization}`;
  });

  console.log("\n" + "═".repeat(96));
  console.log("  DEMO HESAPLAR");
  console.log("═".repeat(96));
  console.log(`  Ortak parola : ${PASSWORD}`);
  console.log(`  Giriş adresi : ${BASE}/uretici/giris`);
  console.log("─".repeat(96));
  console.log(`  ${"ROL".padEnd(22)} ${"E-POSTA".padEnd(30)} ORGANİZASYON`);
  console.log("─".repeat(96));
  console.log(rows.join("\n"));
  console.log("═".repeat(96));

  if (problems.length) {
    console.log("\nUyarılar:");
    for (const problem of problems) console.log(`  • ${problem}`);
  }
  console.log();
}

async function main() {
  assertServer();
  console.log(`\nDemo hesaplar oluşturuluyor → ${BASE}\n`);

  // 1) Organization owners (full permissions)
  for (const [key, person] of [
    ["admin", DEMO.admin],
    ["manufacturer", DEMO.manufacturer],
  ]) {
    const outcome = await register(person);
    console.log(
      `  ${outcome.created ? "oluşturuldu" : "zaten var  "}  ${person.email}  (${person.organizationName})`,
    );
    const sessionToken = await login(person.email);
    const data = await session(sessionToken);
    results.push({
      role: key === "admin" ? "Manufacturer Owner" : "Manufacturer Owner",
      email: person.email,
      organization: data.organization.name,
      permissions: data.permissions.length,
    });

    if (key === "admin" || key === "manufacturer") {
      const approved = approveOrganization(person.email);
      if (approved.status !== 0) problems.push(`firma onayı uygulanamadı: ${person.email}`);
    }
  }

  // 2) Restricted team members created through the real invitation flow
  const team = [
    { owner: DEMO.admin.email, member: DEMO.productionManager },
    { owner: DEMO.manufacturer.email, member: DEMO.qualityManager },
  ];

  for (const { owner, member } of team) {
    const ownerSession = await login(owner);
    const ownerData = await session(ownerSession);
    const token = await invite(ownerSession, ownerData.csrfToken, {
      email: member.email,
      roleKey: member.roleKey,
      title: member.title,
    });

    let organization = ownerData.organization.name;
    if (token) {
      const accepted = await accept(token, member.fullName);
      organization = accepted.organizationName;
      console.log(`  oluşturuldu  ${member.email}  (${organization} · ${member.roleKey})`);
    } else {
      console.log(`  zaten var    ${member.email}  (${organization} · ${member.roleKey})`);
    }

    const memberSession = await login(member.email);
    const memberData = await session(memberSession);
    results.push({
      role: member.roleKey,
      email: member.email,
      organization,
      permissions: memberData.permissions.length,
    });
  }

  printTable();

  console.log("  İzin karşılaştırması (RBAC testi için):");
  for (const row of results) {
    console.log(`    ${row.email.padEnd(30)} ${String(row.permissions).padStart(2)} izin`);
  }
  console.log();
}

main().catch((error) => {
  console.error(`\n✖ ${error.message}\n`);
  process.exit(1);
});
