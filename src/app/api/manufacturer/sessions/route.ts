import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { listUserSessions } from "@/modules/manufacturer/organization/service";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const context = await requireApiPermission(request);
    return apiOk({ sessions: listUserSessions(context) });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";