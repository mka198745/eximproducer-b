import { checkCoreDatabase } from "@/db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const core = await checkCoreDatabase();

  // The portal is healthy even when the central CORE database is not wired up
  // yet. Only report 503 when a configured core database is unreachable.
  if (!core.configured) {
    return Response.json(
      {
        ok: true,
        portal: "manufacturer",
        core: {
          configured: false,
          connected: false,
          status: "not_configured",
        },
      },
      { status: 200 },
    );
  }

  if (!core.connected) {
    return Response.json(
      {
        ok: false,
        portal: "manufacturer",
        core: { configured: true, connected: false, status: "unreachable" },
      },
      { status: 503 },
    );
  }

  return Response.json({
    ok: true,
    portal: "manufacturer",
    core: { configured: true, connected: true, status: "ok" },
  });
}
