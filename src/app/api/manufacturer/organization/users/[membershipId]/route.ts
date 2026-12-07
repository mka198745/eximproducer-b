import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertJsonRequest, assertSafeMutation, readJson } from "@/lib/manufacturer/security";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { membershipUpdateSchema } from "@/lib/manufacturer/validation";
import { updateOrganizationMembership } from "@/modules/manufacturer/organization/service";

type RouteContext = { params: Promise<{ membershipId: string }> };

export async function PATCH(request: Request, routeContext: RouteContext) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const context = await requireApiPermission(request, "users.manage");
    assertCsrf(request);
    assertJsonRequest(request);
    const { membershipId } = await routeContext.params;
    const input = membershipUpdateSchema.parse(await readJson(request));
    updateOrganizationMembership(context, membershipId, input);
    return apiOk({ updated: true });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";