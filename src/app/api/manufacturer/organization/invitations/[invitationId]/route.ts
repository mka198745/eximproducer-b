import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertSafeMutation } from "@/lib/manufacturer/security";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { revokeOrganizationInvitation } from "@/modules/manufacturer/organization/service";

type RouteContext = { params: Promise<{ invitationId: string }> };

export async function DELETE(request: Request, routeContext: RouteContext) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const context = await requireApiPermission(request, "users.manage");
    assertCsrf(request);
    const { invitationId } = await routeContext.params;
    revokeOrganizationInvitation(context, invitationId);
    return apiOk({ revoked: true });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";