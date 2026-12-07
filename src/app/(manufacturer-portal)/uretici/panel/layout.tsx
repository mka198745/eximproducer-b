import type { ReactNode } from "react";
import { Suspense } from "react";
import { PortalShell } from "@/components/manufacturer/portal-shell";
import { SessionBridge } from "@/components/manufacturer/session-bridge";
import { requirePagePermission } from "@/lib/manufacturer/session";

export const dynamic = "force-dynamic";

export default async function ManufacturerPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requirePagePermission();
  return (
    <PortalShell session={session}>
      <Suspense fallback={null}>
        <SessionBridge />
      </Suspense>
      {children}
    </PortalShell>
  );
}
