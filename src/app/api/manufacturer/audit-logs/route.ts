import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { getAuditLogs } from "@/modules/manufacturer/organization/service";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const context = await requireApiPermission(request, "audit.read");
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    return apiOk(getAuditLogs(context, Number.isFinite(page) ? page : 1));
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";