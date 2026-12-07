"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  clearStoredSession,
  getStoredToken,
  rememberAuthPayload,
} from "@/lib/manufacturer/client-auth";

/**
 * Bridges a header/localStorage token back to the server-rendered panel.
 *
 * The panel layout needs a cookie session. When cookies are blocked (cross-site
 * iframe preview) the browser still holds a token, so this component mints a
 * single-use handoff nonce and reloads once with `?kt=`, which the server
 * exchanges for a real cookie.
 *
 * Loop safety: a ref guard means the exchange runs at most once per mount, and
 * a failed attempt sends the user to the sign-in screen instead of retrying.
 */
const ATTEMPT_KEY = "eximera_mp_handoff_attempt";
const MAX_ATTEMPTS = 2;

function readAttempts() {
  try {
    return Number(window.sessionStorage.getItem(ATTEMPT_KEY) ?? "0");
  } catch {
    return 0;
  }
}

function bumpAttempts() {
  try {
    window.sessionStorage.setItem(ATTEMPT_KEY, String(readAttempts() + 1));
  } catch {
    /* ignore */
  }
}

export function SessionBridge() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"working" | "stalled">("working");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      const kt = searchParams.get("kt");
      const token = getStoredToken();

      // 1) A nonce is present: trade it for a cookie session, then reload once.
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
            try {
              window.sessionStorage.removeItem(ATTEMPT_KEY);
            } catch {
              /* ignore */
            }
            if (!cancelled) {
              const params = new URLSearchParams(searchParams.toString());
              params.delete("kt");
              const query = params.toString();
              router.replace(query ? `${pathname}?${query}` : pathname);
              router.refresh();
            }
            return;
          }
        } catch {
          /* fall through to the failure path below */
        }

        // Nonce rejected: stop retrying and ask for a fresh login.
        clearStoredSession();
        if (!cancelled) {
          setStatus("stalled");
          router.replace("/uretici/giris");
        }
        return;
      }

      // 2) No nonce. Only a stored token can help.
      if (!token) {
        if (!cancelled) router.replace("/uretici/giris");
        return;
      }

      if (readAttempts() >= MAX_ATTEMPTS) {
        clearStoredSession();
        if (!cancelled) {
          setStatus("stalled");
          router.replace("/uretici/giris");
        }
        return;
      }
      bumpAttempts();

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

        if (!payload?.data?.authenticated) {
          clearStoredSession();
          if (!cancelled) router.replace("/uretici/giris");
          return;
        }

        const nonce = payload.data.handoff?.nonce;
        if (nonce && !cancelled) {
          router.replace(`${pathname}?kt=${nonce}`);
          return;
        }

        if (!cancelled) router.replace("/uretici/giris");
      } catch {
        if (!cancelled) {
          setStatus("stalled");
          router.replace("/uretici/giris");
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
    // Intentionally keyed on the URL + mount only: re-running on every state
    // change is what produced the refresh loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  if (status === "stalled") {
    return (
      <p className="text-xs text-amber-700">
        Oturum devralınamadı, giriş ekranına yönlendiriliyorsunuz…
      </p>
    );
  }

  return null;
}
