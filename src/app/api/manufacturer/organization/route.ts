import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertJsonRequest, assertSafeMutation, readJson } from "@/lib/manufacturer/security";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { organizationUpdateSchema } from "@/lib/manufacturer/validation";
import {
  getOrganizationProfile,
  updateOrganizationProfile,
} from "@/modules/manufacturer/organization/service";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const context = await requireApiPermission(request, "organization.read");
    return apiOk(getOrganizationProfile(context));
  });
}

export async function PATCH(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const context = await requireApiPermission(request, "organization.update");
    assertCsrf(request);
    assertJsonRequest(request);
    const input = organizationUpdateSchema.parse(await readJson(request));
    return apiOk(updateOrganizationProfile(context, input));
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";