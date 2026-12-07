import { apiOk, withApiErrors } from "@/lib/manufacturer/http";
import { assertCsrf, assertSafeMutation } from "@/lib/manufacturer/security";
import { requireApiPermission, revokeSession } from "@/lib/manufacturer/session";
import { ApiError } from "@/lib/manufacturer/http";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function DELETE(request: Request, routeContext: RouteContext) {
  return withApiErrors(async () => {
    assertSafeMutation(request);
    const context = await requireApiPermission(request);
    assertCsrf(request);
    const { sessionId } = await routeContext.params;

    if (sessionId === context.sessionId) {
      throw new ApiError(
        400,
        "CURRENT_SESSION",
        "Geçerli oturumu buradan kapatamazsınız. Çıkış yap seçeneğini kullanın.",
      );
    }

    if (!revokeSession(context, sessionId)) {
      throw new ApiError(404, "SESSION_NOT_FOUND", "Oturum bulunamadı.");
    }

    return apiOk({ revoked: true });
  });
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";