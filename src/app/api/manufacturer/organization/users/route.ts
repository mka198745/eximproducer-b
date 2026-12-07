import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { requireApiPermission } from "@/lib/manufacturer/session";
import {
  listAssignableRoles,
  listOrganizationMembers,
} from "@/modules/manufacturer/organization/service";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const context = await requireApiPermission(request, "users.read");
    return apiOk({
      members: listOrganizationMembers(context),
      roles: listAssignableRoles(context),
    });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";