import type { ReactNode } from "react";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { PortalShell } from "@/components/manufacturer/portal-shell";
import { SessionBridge, SessionWatchdog } from "@/components/manufacturer/session-bridge";
import { getCurrentSession } from "@/lib/manufacturer/session";

export const dynamic = "force-dynamic";

export default async function ManufacturerPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getCurrentSession();

  /**
   * No cookie session: do NOT redirect straight away. The browser may still
   * hold a token in localStorage (cookies blocked inside an iframe preview),
   * and redirecting here would bounce the user between /panel and /giris
   * forever while the client bridge never gets a chance to run.
   *
   * Instead we render a bare shell with the bridge, which claims a handoff
   * nonce and reloads with a real session cookie. The bridge falls back to a
   * normal redirect only when no token exists at all.
   */
  if (!session) {
    return (
      <div className="min-h-screen bg-[#F5F7FA]">
        <Suspense fallback={null}>
          <SessionBridge />
        </Suspense>
        <div className="grid min-h-screen place-items-center">
          <div className="flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#1F5EFF]" />
            <p className="text-sm">Oturum doğrulanıyor…</p>
            <SessionWatchdog />
          </div>
        </div>
      </div>
    );
  }

  return (
    <PortalShell session={session}>
      <Suspense fallback={null}>
        <SessionBridge />
      </Suspense>
      {children}
    </PortalShell>
  );
}
