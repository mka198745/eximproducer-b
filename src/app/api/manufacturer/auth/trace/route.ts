import { NextResponse } from "next/server";

import { clearTrace, readTrace, describeRequest, trace } from "@/lib/manufacturer/request-log";
import { isSecureRequest } from "@/lib/manufacturer/session";

/**
 * Auth diagnostics for the hosted preview.
 *
 * Returns what the server actually received from the browser instead of what we
 * assume it received: transport scheme, iframe hints, and which cookies came
 * back. No cookie values are exposed — only names.
 *
 *   GET  /api/manufacturer/auth/trace   → recent entries + a probe of this call
 *   POST /api/manufacturer/auth/trace   → clears the log
 */
export async function GET(request: Request) {
  const probe = {
    receivedAt: new Date().toISOString(),
    request: describeRequest(request),
    // What the cookie layer believes right now — the single most important
    // value: `true` means cookies are issued with `Secure`.
    secureCookies: isSecureRequest(request),
    env: {
      COOKIE_SECURE: process.env.COOKIE_SECURE ?? null,
      PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN ?? null,
      APP_BASE_URL: process.env.APP_BASE_URL ?? null,
      E2B_SANDBOX_ID: process.env.E2B_SANDBOX_ID ?? null,
      NODE_ENV: process.env.NODE_ENV ?? null,
    },
  };

  trace({ tag: "trace.view", path: "/api/manufacturer/auth/trace", detail: probe.request });

  return NextResponse.json(
    {
      ok: true,
      data: {
        probe,
        entries: readTrace(80).map((line) => {
          try {
            return JSON.parse(line);
          } catch {
            return line;
          }
        }),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST() {
  clearTrace();
  return NextResponse.json({ ok: true, data: { cleared: true } });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
