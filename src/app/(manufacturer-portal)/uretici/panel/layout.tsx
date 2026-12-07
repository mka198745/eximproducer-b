import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";

import { AuthGuard } from "@/components/manufacturer/auth-guard";
import { PortalShell } from "@/components/manufacturer/portal-shell";
import { resolvePanelSession } from "@/lib/manufacturer/panel-access";
import { SESSION_COOKIE } from "@/lib/manufacturer/session";
import { describeRequest, trace } from "@/lib/manufacturer/request-log";

export const dynamic = "force-dynamic";

/**
 * Panel guard — server side.
 *
 * Two authentication carriers are accepted, matching the reference design:
 *
 *   1. the `HttpOnly` session cookie (normal browser), or
 *   2. the client-held token in the `eximera_mp_token` cookie.
 *
 * The second one exists because a third-party iframe preview may refuse the
 * `Partitioned` session cookie. `login()` stores the token in localStorage
 * *and* mirrors it into a JS-writable cookie, so the server can still resolve
 * the session on the very first document request — no bounce, no loss.
 *
 * When neither carrier resolves, the user is sent to sign-in. `AuthGuard` then
 * makes the same decision client-side for subsequent navigations.
 */
export default async function ManufacturerPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const cookieStore = await cookies();
  const fallbackToken = cookieStore.get("eximera_mp_token")?.value ?? null;

  const { session } = await resolvePanelSession(fallbackToken);

  // Why did the guard pass or fail? The preview proxy rewrites Host, so this
  // trace is the only reliable record of what the browser actually sent.
  trace({
    tag: session ? "panel.session.ok" : "panel.session.missing",
    path: "panel-layout",
    detail: {
      ...describeRequest(await headers()),
      hasSessionCookie: Boolean(cookieStore.get(SESSION_COOKIE)?.value),
      hasTokenCookie: Boolean(fallbackToken),
    },
  });

  if (!session) {
    // Keep the requested page so sign-in can return the user there.
    redirect(`/uretici/giris`);
  }

  // Never let a stale fallback outlive a real cookie session.
  if (cookieStore.get(SESSION_COOKIE)?.value) {
    return <PortalShell session={session}>{children}</PortalShell>;
  }

  return (
    <PortalShell session={session}>
      <AuthGuard>{children}</AuthGuard>
    </PortalShell>
  );
}
