"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  getStoredToken,
  rememberAuthPayload,
  storeCsrfToken,
} from "@/lib/manufacturer/client-auth";

/**
 * Bridges the header/localStorage session back to the server-rendered panel.
 *
 * The panel layout is server-rendered and can only read cookies. When cookies
 * are blocked (cross-site iframe preview) the browser still holds a token in
 * localStorage, so this component:
 *
 *   1. if `?kt=` is present, trades the single-use nonce for a fresh cookie
 *   2. otherwise asks /api/manufacturer/auth/me with the header token to mint a
 *      handoff nonce, then navigates once with `?kt=`
 *
 * Either path ends with the server seeing a real session cookie, so guarded
 * pages stop redirecting to the sign-in screen.
 */
export function SessionBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const kt = searchParams.get("kt");
      const token = getStoredToken();
      if (!token && !kt) return;

      // 1) Nonce present → exchange it for a cookie session.
      if (kt) {
        try {
          const response = await fetch("/api/manufacturer/auth/claim", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ nonce: kt }),
            credentials: "include",
          });
          const payload = await response.json();
          if (payload?.data?.claimed) {
            rememberAuthPayload(payload.data);
            if (payload.data.csrfToken) storeCsrfToken(payload.data.csrfToken);
            if (!cancelled) {
              // Strip the nonce from the URL and re-render with the new cookie.
              const params = new URLSearchParams(searchParams.toString());
              params.delete("kt");
              const query = params.toString();
              router.replace(query ? `${pathname}?${query}` : pathname);
              router.refresh();
            }
            return;
          }
        } catch {
          /* fall through to the token path */
        }
      }

      if (!token) return;

      // 2) Header token present → mint a nonce for the guarded page.
      try {
        const response = await fetch("/api/manufacturer/auth/me", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${token}`,
            "x-auth-token": token,
          },
          body: JSON.stringify({ token, handoff: true }),
          credentials: "include",
        });
        const payload = await response.json();
        if (!payload?.data?.authenticated) return;
        if (payload.data.csrfToken) storeCsrfToken(payload.data.csrfToken);

        const nonce = payload.data.handoff?.nonce;
        if (nonce && !cancelled) {
          router.replace(`${pathname}?kt=${nonce}`);
        }
      } catch {
        /* stay on the page; the server redirect will show the sign-in form */
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [pathname, router, searchParams]);

  return null;
}
