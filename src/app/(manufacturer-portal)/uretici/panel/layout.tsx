import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PortalShell } from "@/components/manufacturer/portal-shell";
import { resolvePanelSession } from "@/lib/manufacturer/panel-access";

export const dynamic = "force-dynamic";

/**
 * Panel guard.
 *
 * Session resolution is cookie-first, with no side effects. A `?kt=` handoff
 * nonce never reaches this component: middleware rewrites it to the handoff
 * route handler, which writes the session cookie and redirects back here
 * (see src/middleware.ts).
 *
 * If no session exists the user goes straight to the sign-in screen. There is
 * no client-side spinner or bridge, so the flow always terminates.
 */
export default async function ManufacturerPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { session } = await resolvePanelSession();

  if (!session) redirect("/uretici/giris");

  return <PortalShell session={session}>{children}</PortalShell>;
}
