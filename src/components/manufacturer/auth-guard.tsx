"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { clearStoredSession, getStoredToken } from "@/lib/manufacturer/client-auth";

/**
 * Client-side half of the reference auth design.
 *
 * Mirrors `AuthContext` from the preview-grade reference implementation:
 *
 *   1. `document.cookie` is never consulted for the session itself — the
 *      session cookie is `HttpOnly`. The client's source of truth is the token
 *      that `login()` stored, so a normal browser and a cookie-blocked iframe
 *      follow the exact same path.
 *   2. Token present → the panel renders and `authFetch` replays the token on
 *      every request as `Authorization: Bearer` + `X-Auth-Token`.
 *   3. Token absent → full page load to the sign-in screen.
 *
 * The server remains the authority: the panel layout validates the session
 * against the database, and every API route resolves cookie → Bearer →
 * X-Auth-Token before doing any work.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [token] = useState(() => getStoredToken());
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (token) return;

    clearStoredSession();
    // Full page load, not router.replace: the sign-in page decides server-side.
    window.location.replace(`/uretici/giris?next=${encodeURIComponent(pathname)}`);
  }, [token, pathname]);

  // Defer the first paint until the client token check has run, so a token-less
  // browser never flashes panel markup before the redirect.
  useEffect(() => {
    const id = window.setTimeout(() => setChecked(true), 0);
    return () => window.clearTimeout(id);
  }, []);

  if (token && checked) return <>{children}</>;

  return (
    <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-[#1F5EFF]" />
        <span className="text-xs font-medium">Oturum doğrulanıyor…</span>
      </div>
    </div>
  );
}
