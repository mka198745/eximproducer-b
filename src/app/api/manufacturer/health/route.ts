import { getManufacturerDatabaseHealth } from "@/lib/manufacturer-db";

export async function GET() {
  try {
    const health = getManufacturerDatabaseHealth();
    return Response.json({
      ok: true,
      portal: "manufacturer",
      database: {
        connected: health.connected,
        file: health.file,
        journalMode: health.journalMode,
        foreignKeys: health.foreignKeys,
        migrationVersion: health.migrationVersion,
      },
    });
  } catch {
    return Response.json(
      {
        ok: false,
        portal: "manufacturer",
        database: { connected: false },
      },
      { status: 503 },
    );
  }
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";