"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { clearStoredSession, getStoredToken } from "@/lib/manufacturer/client-auth";

/**
 * Skips the sign-in form when a usable session already exists.
 *
 * Only redirects when the server confirms a real **cookie** session: if we
 * redirected on a localStorage token alone, the panel layout would not see that
 * session, bounce back to /giris, and the two would loop. Verifying with the
 * cookie-only GET keeps the flow acyclic.
 */
export function LoginBridge() {
  const router = useRouter();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;

    let cancelled = false;

    (async () => {
      try {
        const response = await fetch("/api/manufacturer/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const payload = await response.json();

        if (!cancelled && payload?.data?.authenticated) {
          router.replace("/uretici/panel/genel-bakis");
          router.refresh();
          return;
        }

        // Cookie is gone: a token that cannot be bridged is dead weight and
        // would only cause another round trip, so discard it here.
        if (!payload?.data?.authenticated && getStoredToken()) {
          clearStoredSession();
        }
      } catch {
        /* stay on the form */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
