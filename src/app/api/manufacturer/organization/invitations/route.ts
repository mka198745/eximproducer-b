import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertJsonRequest, assertSafeMutation, readJson } from "@/lib/manufacturer/security";
import { requireApiPermission } from "@/lib/manufacturer/session";
import { invitationSchema } from "@/lib/manufacturer/validation";
import {
  createOrganizationInvitation,
  listOrganizationInvitations,
} from "@/modules/manufacturer/organization/service";

export async function GET(request: Request) {
  return withApiErrors(async () => {
    const context = await requireApiPermission(request, "users.read");
    return apiOk({ invitations: listOrganizationInvitations(context) });
  });
}

export async function POST(request: Request) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const context = await requireApiPermission(request, "users.manage");
    assertCsrf(request);
    assertJsonRequest(request);
    const input = invitationSchema.parse(await readJson(request));
    const invitation = createOrganizationInvitation(context, input);
    return apiOk(
      {
        invitationId: invitation.invitationId,
        expiresAt: invitation.expiresAt,
        acceptPath: `/uretici/davet?token=${encodeURIComponent(invitation.token)}`,
      },
      201,
    );
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";